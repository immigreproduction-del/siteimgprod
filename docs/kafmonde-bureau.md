# Kafmonde sur ordinateur

## À essayer en premier

- Ouvrir la palette avec Ctrl + K ou Cmd + K. Choisir un itinéraire et retrouver les lieux visités dans le carnet. Les découvertes et les titres sont enregistrés localement par compte.
- Depuis la fiche d'un autre joueur, rejoindre une danse ou proposer un geste à deux. Le destinataire peut accepter, refuser ou laisser expirer la demande.
- Pour une photo de groupe, choisir le retardateur de 3, 5 ou 10 secondes, cadrer, régler le filtre et exporter en PNG. La copie dépend du presse-papiers disponible.
- Régler séparément l'ambiance et les effets, tester les pas et épingler les sons favoris.

## Parcours des 34 cartes

Tester à plusieurs pour les réactions collectives. Utiliser la flèche bas devant les objets signalés et essayer aussi les atterrissages.

- **Kafville** — rebonds coordonnés sur Kafky, gag collectif en atterrissant successivement sur la pièce ; fuite des papillons plus vive devant un joueur lancé.
- **Forêt** — duo de rebonds sur un même champignon, chouette qui réagit à un groupe en visite et s’effarouche davantage devant un joueur qui fonce ou saute.
- **Oasis** — palmiers secoués à deux, poissons qui réagissent aux nageurs groupés, banc qui valide un vœu lancé près de nageurs.
- **Plage** — mouette qui fuit selon l’approche et sa direction, échange collectif autour du ballon, rebonds coordonnés sur le parasol.
- **Sahara** — panneau déterré à deux, gag quand le vent contrarie un joueur qui avance contre lui.
- **coffre** — étincelles discrètes sur le tapis d’or, gag si deux joueurs montent ensemble sur les plateaux de la balance, réplique en atterrissant sur le coussin de la couronne.
- **gare** — aiguille rouge qui vacille quand on atterrit sur le bouton de l’horloge, gag si plusieurs joueurs attendent au guichet, vapeur qui se répand sur le quai à l’arrêt du train.
- **kafe** — réaction de la salle quand au moins deux personnes écoutent le micro, gag quand plusieurs places sont occupées, réaction des clients au spectacle déterminée par une graine stable.
- **supermarche** — fruits qui rebondissent quand on ouvre le bac de primeurs, réplique collective à la caisse, fruits qui s’échappent quand on s’assoit dans les chariots.
- **Armadillo** — boire à la citerne déclenche un gag et une gerbe si d’autres joueurs sont là, le chariot réagit à un groupe, les flaques se reflètent quand quelqu’un approche.
- **Armagare** — le tableau des départs réagit à ses lecteurs réunis, le télégraphe a un gag à plusieurs témoins, le bec d’eau réagit à la file, des insectes tournent près des lanternes la nuit.
- **Armaville** — les battants réagissent à une arrivée rapide ou à une file, le tonneau inspecté en groupe déclenche un gag.
- **Shérif** — le coffret devient une « commission d’enquête » en groupe, secouer les barreaux à plusieurs fait vibrer la grille, pousser la grille fermée la fait cliqueter.
- **Erg** — chamallows en équipe près du feu, appel collectif dans le puits, le fennec hésite avant de se cacher à l’approche.
- **Saloon** — pianiste interpellé devant son public, gag de table pleine au poker, toast et tintement au changement d’air.
- **chalet** — bûche qui rebondit après interaction, éclats sur les bois de Gérard, vapeur collective au-dessus des convives.
- **lac** — glaçons qui scintillent après une tape, échos visuels, poisson sous la glace quand plusieurs personnes pêchent.
- **piste** — « boing » graphique sur la bosse, signal partagé au départ, traînées de glisse.
- **pistes** — affiche qui se décolle quand on la consulte, voyant du guichet et signal du télésiège pour les groupes.
- **station** — givre en étoile sur la fenêtre touchée, tintement visuel des tasses à deux, lumière d’accueil.
- **telesiege** — salut à l’embarquement, reflet sur un siège partagé, gag visuel quand le siège est plein.
- **sommet** — étoile filante dans la longue-vue, constellation quand le groupe se rassemble.
- **Ancienne Kafboîte** — sauter sur les basses, passer aux platines et occuper le comptoir. Des ondes traversent la piste.
- **Kafboîte** — les enceintes répondent aux impacts, les éclairages suivent la fête et les clients trinquent ensemble.
- **Kafkanap** — les coussins soufflent à l'atterrissage, le clap relance la prise et le canapé s'éclaire.
- **Kafkuisine** — la poubelle éjecte une chaussette, l'évier éclabousse à deux et le mixeur dégage un parfum.
- **Kafsetup** — les pads et le micro pulsent, deux joueurs assis improvisent ensemble.
- **Studio** — les notes du piano s'affichent, les basses réagissent aux sauts, le frigo souffle et le canapé accueille une session.
- **Égouts** — la vanne éclabousse le voisin, la baignoire réagit au groupe et les nageurs dessinent des anneaux.
- **Plateau** — le buzzer s'illumine, le public se prépare et les pupitres se concertent quand les réponses divergent.
- **QG** — le cœur flotte, la photo de groupe se balance et la caisse à chaussettes secoue la couverture.
- **Toits** — le pigeon surveille la poubelle, deux cafés donnent trois soucoupes et le stock de l'étagère voisine saute.
- **Trône** — le joyau brille, des cœurs montent du banquet et l'armure salue le groupe.
- **Oubliettes** — le levier fait des étincelles, les cellules répondent en chœur et la flaque réagit à l'atterrissage.

## Vérification locale

Depuis la racine du dépôt, exécuter les deux commandes suivantes.

```sh
node tests/monde2d.test.mjs --parcours
node tests/monde2d.test.mjs --parcours --nuit
```

Le test simule trois personnages et les appels au canvas. Il vérifie les chemins dans le graphe, sans parcourir physiquement chaque liaison. Il ne valide ni le rendu des illustrations ni le son ni la synchronisation entre machines.

Les effets exploitent l'horloge et les positions déjà disponibles. Le carnet reste local. Pas de nouvelle interrogation périodique de D1. Vérifier séparément les statistiques Cloudflare après diffusion.

### Contrôles complémentaires

- `node tests/monde-cache.test.mjs` vérifie le catalogue et les lectures du cache sans accès au réseau.
- `node tests/monde-duo.test.mjs` relie deux contextes JS isolés par un relais en mémoire.
- Depuis la racine du site, lancer `../kafmonde-app/node_modules/electron/dist/electron.exe tests/monde-rendu.cjs` sous Windows. Sur Mac, utiliser le binaire Electron du projet avec le même fichier de test.

Le test Electron ouvre deux fenêtres invisibles, sert localement les illustrations, simule les réponses de la radio et du direct et bloque les requêtes externes du rendu. Le dossier temporaire annoncé contient jour.jpg, nuit.jpg et reduit.jpg. Le 7 septembre 2026 sert de date de référence pour reproduire les tours négatifs du train avant le 1er octobre. Les mesures portent sur dix dessins du décor après cinq images de chauffe. Elles excluent la présentation à l'écran, le dessin complet des avatars et le serveur. Le contrôle photo intercepte le téléchargement pour décoder le PNG en mémoire.

## Suivi du plan original du 13 décembre

Le texte source est conservé dans [le plan initial](kafmonde-plan-initial.txt). Ce tableau distingue les ajouts du périmètre encore à vérifier.

| Chapitre | Présent dans le code local | Limites et contrôle restant |
| --- | --- | --- |
| 1. Interface | Commandes repliables mémorisées, barres et panneaux harmonisés, portrait en tenue, jauge par tranche de 1 000 XP | Tester toutes les tailles de fenêtre. La jauge ne crée aucun niveau serveur. |
| 2. Plan | Vignettes par lieu, teintes nuit et fêtes, trajets, présences | Les rangées géographiques sont reliées par un tracé SVG calculé depuis les sorties. Le télésiège reste un trajet. |
| 3. Transitions | Sept familles, dont iris du Koffre prioritaire sur les Oubliettes | Le mode réduit suit le système ou le réglage de l’application. |
| 4. Personnages | Regards, bâillement, étirement, souffle, sueur, inertie | Réactions aux machines, enceintes et reflets colorés dans les zones musicales ciblées. |
| 5. Météo | Averses, flaques, brouillard, sable, neige, vent et ciel de plage | Feuilles sur les Toits, reflets sur sol mouillé et éclair au large de la plage. |
| 6. Cartes | Voir inventaire. Dans le Koffre, deux personnes actionnent la pièce et la balance en moins de six secondes. | Les 34 rendus ne prouvent pas chaque geste en partie réelle. |
| 7. Social | Salut dirigé, check, câlin, applaudissements, danse. Trois voisins à moins de 95 px sur le même pas déclenchent la chenille sans déplacement forcé. | Les invitations de la fiche permettent de s’asseoir sur deux places voisines ou de sourire pour une photo synchronisée après accord. Aucune téléportation. |
| 8. Photo | Cadre, date et lieu facultatifs. PNG 2560 × 1440, détail dépendant de la résolution source. | Copie système macOS à vérifier |
| 9. Carnet | Titres, bestiaire, statistiques, secrets, souvenirs illustrés par des pictogrammes | Stockage local par compte. Pas de synchronisation entre machines. |
| 10. Tchat | Évitement des bulles, réponses, mentions, messages regroupés, favoris des expressions par clic droit ou Maj + Entrée | La saisie publique requiert le serveur local voisin online/src/world.js, non déployé. |
| 11. Audio | Pas, mixage, échos souterrains, fondus et filtre sous l'eau | Écoute du piano entre deux machines à vérifier |
| 12. Mobile | Hors périmètre après recentrage sur le bureau | Aucun chantier mobile |
| 13. Moteur | Reprise ciblée des illustrations, cache local, redimensionnement, limitation en arrière-plan | Mesures de production D1, sessions longues, déconnexions et Mac à vérifier |
| 14. Surprises | Secrets collectifs, rencontres, horaires et fêtes | Tenue d’hiver au sommet et à la plage, titres d’inspection du Koffre reliés aux actions de la carte. |

Le test node tests/monde-invitations.test.mjs nécessite le dossier voisin online. Il exécute la logique de deux clients et du relais local. Les invitations sont éphémères et ciblées. Le serveur doit être livré avec le client pour les activer. Une proposition de place suppose deux joueurs déjà sur des surfaces assises voisines. Pour la photo, chacun conserve son aperçu sans publication automatique.

Le signal de saisie est limité à un envoi toutes les 5,5 secondes sur événement de saisie publique. Le serveur applique aussi un minimum de 5 secondes. Chaque diffusion touche les autres joueurs de la salle. Aucun texte du brouillon ni enregistrement D1. Le fichier du serveur est extérieur à ce dépôt et doit être livré séparément.
