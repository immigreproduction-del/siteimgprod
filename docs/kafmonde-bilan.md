# Kafmonde 2D · Guide des 34 lieux

**Version de bureau du 14 décembre 2026.** La branche `codex/kafmonde-metamorphose` part de `c312a4e`, après la première refonte et le retrait du bandeau continu. Les illustrations d’origine servent toujours de décor. Les changements les plus visibles au repos concernent l’interface et la lumière. Une partie du travail se voit en mouvement, en déclenchant une action ou à l’heure d’un spectacle.

[Commandes et tests de reprise](kafmonde-metamorphose.md) · [Plan et fiches d’intention](kafmonde-engagements.md)

## Essai à deux sur un seul ordinateur

1. Ouvrir **Visiter le Kafmonde.cmd** dans cette copie. L’application habituelle ouvre toujours le site hébergé.
2. À Kafville, utiliser **F3** pour Noël de nuit ou **F4** pour Noël de jour. Comparer avec **F2** et **F6** pour les deux éclairages classiques. Ouvrir l’horloge pour suivre la tournée des sapins.
3. Rebondir sur le cochon-bouée et regarder le ponton. Appuyer sur **F7** pour faire venir un autre joueur. Alterner les rebonds. Le carnet, onglet **Scènes**, distingue les deux réussites. À Noël, la première réussite d’un lieu donne sa décoration.
4. Essayer le Koffre. Pendant que le premier joueur actionne la grande pièce avec ↓, placer le second sur la balance. Le menu de visite donne accès aux lieux de départ. **F9** permet au second de rejoindre le premier. Le télésiège se prend à la station ou au pied des pistes.
5. Ouvrir **M** pour suivre un itinéraire, **E** pour les gestes et **F8** pour profiter du décor. Inviter l’autre joueur à une photo et accepter dans sa fenêtre. Exporter le PNG avant de fermer la visite, qui emploie des profils temporaires.

## Ce que couvrent les 21 chapitres

| Chapitre | Dans le client de bureau |
|---|---|
| 1 · Interface | Portrait, XP et Kafpoints, plaque du lieu, heure, indices repliables, raccourcis illustrés et modes classique, compact et immersif. |
| 2 · Fenêtres | Sac compartimenté, répertoire d’amis, missions, podium, fiches de défis, réglages, pads, essayage, profil, carnet et historique. Les panneaux compatibles se déplacent et gardent leur position. Les amis peuvent rester épinglés. |
| 3 · Atlas | Bâtiments miniatures, affluence, amis, éclairages, train et remontées en mouvement. Une destination choisie affiche le trajet et guide la marche. |
| 4 · Lieux | Six fichiers de récits couvrent les 34 lieux du tableau ci-dessous. L’indice sous le nom du lieu permet de choisir entre solo et groupe. |
| 5 · Lumière | Ombres et éclairages du sol, sources de lumière et effets de premier plan, avec ajustements selon le moment et le lieu. |
| 6 · Météo | Vent dans le désert, pluie et ruissellements, orage, réactions des personnages et neige saisonnière. |
| 7 · Noël | Variantes des scènes, quatre sapins, tournée des cadeaux, apparences d’hiver, pages saisonnières et 34 décorations. Les cadeaux gardent leurs conditions habituelles. |
| 8 · Personnages | Accélération, inertie visuelle, saut, réception, sortie de l’eau, regard et réactions aux intempéries. Les contrôles et les collisions restent ceux du jeu. |
| 9 · Dressing | Cabine privée, aperçu des dix silhouettes, rotation par glissement, poses, favoris, retour en arrière et validation. Vues de face et de dos en 2D. |
| 10 · Rencontres | Gestes à deux, invitation, refus et expiration, poignée de main, concert, ola et photo synchronisée. Pour la chenille et le cercle chacun prend sa place librement. Le profil distant utilise la tenue, le statut et la progression disponibles. Les titres locaux des autres joueurs restent privés. |
| 11 · Discussion | Bulles, mentions, réponses, indicateur de saisie et historique indépendant déplaçable. Les grenouilles restent muettes lorsqu’elles parlent. |
| 12 · Roue | Accès aux expressions, danses, gestes, sons, actions sociales et favoris. |
| 13 · Photo | Cadrage, zoom, retardateur, poses, cadres, filtres, trois proportions, déclenchement partagé, galerie locale et export PNG individuel. |
| 14 · Carnet | Journal, régions, bestiaire, personnages, objets, découvertes, scènes, photos et distinctions. Les réussites des scènes sont séparées par compte sur l’appareil. |
| 15 · Voyages | Passages selon le lieu et la porte, effets de sable, de neige, d’égout, de Koffre et de musique. À la remontée, un joueur embarque pendant que l’autre attend. La photo du pylône demande deux sièges successifs. |
| 16 · Son | 34 ambiances, stéréo, pas selon le sol, fondus et six voies de mixage avec réglages mémorisés. |
| 17 · Événements | Sept spectacles programmés à l’horloge et sept rencontres rares à découvrir dans le monde. |
| 18 · Activités | Pêche, mélodie, glisse, plongeon, mémoire, pesée, cache-cache, objets perdus, parcours des toits et reportage. Les records sont locaux. Aucun gain supplémentaire de Kafpoints. |
| 19 · Electron | Notifications, compagnon, préférences et raccourcis. Le lanceur Windows 1.7.0 gère le choix du moniteur, la déconnexion d’un écran et le retour de veille. |
| 20 · Performances | Quatre profils, mise en cache des cartes et contrôle du temps de dessin. Les animations communes s’appuient sur les informations déjà disponibles. Voir les limites des mesures ci-dessous. |
| 21 · Surprises | Une piste traverse plusieurs lieux, les visites répétées débloquent des distinctions et les rencontres rares laissent des souvenirs. |

## Déclencher les scènes

Les consignes correspondent au texte des 34 récits programmés. Elles priment pour jouer sur les esquisses d’origine. Les positions, certains gestes, les répliques et les enchaînements ont été adaptés à la géométrie et aux actions prises en charge. La première scène d’hiver réussie par lieu ajoute un objet au carnet, même si les deux variantes sont terminées.

| Lieu | Scène | En solo | À plusieurs | Décoration de Noël |
|---|---|---|---|---|
| Kafville | La tournée de Kafky | Rebondis sur le cochon-bouée. Suis la vague jusqu’au ponton. | À deux, alternez les rebonds avant que la vague ne s’éteigne. | Le grelot du ponton |
| Forêt | Les yeux dans le feuillage | Reste immobile deux secondes sur le tronc au-dessus du ruisseau. | Rebondissez à deux sur les champignons en moins de trois secondes. | La plume du solstice |
| QG | Le théâtre du hublot | Actionne le rideau à gauche du hublot avec ↓. | L’un joue avec la lanterne et l’autre tire le rideau dans les six secondes. | La lune du hublot |
| Toits | Le grand séchage | Atterris sur la tôle au-dessus de la laverie. | Un partenaire doit retomber sur le toit avant que la chaussette ne touche la benne. | La chaussette du facteur |
| Gare de Kafville | Le passager en retard | Sonne la cloche du quai pour rappeler le voyageur. | À deux, saluez le train ou asseyez-vous au départ pour la photo. | Le billet de minuit |
| Supermarché | La fuite des oranges | Appuie sur ↓ au rayon des fruits. | Un second joueur secoue les chariots à droite pendant la fuite. | La clémentine givrée |
| Kafé | Le service impossible | Prends le micro de la scène du Kafé. | Pendant la prestation, un autre joueur applaudit pour faire saluer la barista. | La tasse de cannelle |
| Studio Immigré | La session du canapé | Joue six notes de suite au piano. La lumière remonte vers le canapé. | Un autre joueur peut répondre sur les pads ou applaudir juste après la phrase. | Le disque du réveillon |
| Plateau | Retour d’antenne | Saute sur le buzzer pour rejoindre le quiz. | Répondez à plusieurs. La caméra attend la révélation avant de cadrer les pupitres. | L’étoile du générique |
| Kafboîte | Le solo de la piste | Lance ta danse au centre des dalles. | Dansez ensemble au milieu de la piste pour étendre le cercle. | La boule à facettes |
| Vieille Boîte | La soirée rétro | Tiens trois temps de danse sur la piste. | Gardez le rythme à deux pendant trois temps pour lancer le générique. | Le disque de décembre |
| Oubliettes | L’évasion de Tocar | Actionne le levier quand le verrou le permet. | Une personne s’installe sur la chaîne pendant que l’autre ouvre. | La clef en sucre |
| Égouts | La régate des objets perdus | Tourne une des deux vannes et regarde la chaussette. | Installe-toi sur la baignoire et demande à un ami de tourner la vanne. | La botte du capitaine |
| Salle du trône | L’audience royale | Fais le geste Salut devant le trône. | Saluez de part et d’autre du trône en moins de trois secondes. | Le diadème du banquet |
| Koffre | La monnaie du Bon Roi | Tourne la grande pièce K avec ↓ et surveille la goulotte. | Pendant que l’un tourne la pièce, que l’autre se place sur la balance. | La couronne de givre |
| Kafkanap | Silence, on tourne | Saute sur le clap. Rebondis ensuite sur un coussin. | Asseyez-vous à gauche et à droite du canapé pour composer l’affiche. | La carte du canapé |
| Kafkuisine | La grande lessive | Mets en marche le ventilateur à gauche de la cuisine. | Un joueur allume le ventilateur pendant qu’un autre fait couler le robinet. | La moufle du marmiton |
| Kafsetup | Le direct de poche | Assieds-toi sur la webcam du décor. | Le second joueur s’assoit sur le micro pendant le générique. | Le voyant du direct |
| Plage | Le vol du déjeuner | Plonge sous la mouette, près des poissons à gauche du toboggan. | Un ami peut rebondir sur le tremplin pendant que la pieuvre sort de l’eau. | Le goûter de la mouette |
| Oasis | Le mirage affamé | Entre dans le bassin entre les palmiers et plonge sous le reflet. | Nagez l’un vers l’autre sous les palmes. | La palme de glace |
| Grand Erg | La caravane minuscule | Cours vers la boule du scarabée ou regarde-la monter de loin. | Encadrez la boule sur les deux versants pour faire monter le scarabée. | La datte du scarabée |
| Sahara | Le panneau qui voyage | Remonte le vent sur la dune, vers la droite. | Rejoignez ensemble la pancarte qui glisse dans le sable. | La lune de sable |
| Armadillo | La consultation du docteur | Bois au robinet de la citerne et surveille le verre de Sky James. | Un joueur attend sur un banc pendant que l’autre boit à la citerne. | Le chocolat du docteur |
| Armadillo centre | Le courant d’air | Frôle les battants du Saloon depuis le porche. | Un ami peut renvoyer le chapeau depuis le balcon. | L’étoile du porche |
| Saloon | La dernière mesure | Quand le tabouret se libère, joue un air au piano. | Deux convives peuvent trinquer pendant l’air d’un troisième, ou l’un peut lever son verre avec le pianiste. | La dernière blanche |
| Bureau du shérif | L’affaire du portrait | Examine une lettre sur le bureau du shérif. | Lis un avis de recherche pendant qu’un autre joueur pose dans la cellule. | La clef de la cellule |
| Gare d’Armadillo | Le télégramme en retard | De jour, approche-toi du télégraphe à la fenêtre et demande le message. | Consultez le tableau et la fenêtre à deux, à moins de six secondes d’intervalle. | Le télégramme polaire |
| Pied des pistes | Les vacances de Marcel | Patiente sur le quai jusqu’au passage d’un siège. | Pendant que l’un embarque, l’autre attend le siège suivant sur le quai. | La cloche du départ |
| Station | Les arrivées en fanfare | Salue l’employé à la descente du télésiège. | Retrouvez-vous sur le perron du Chalet. | Le flocon de bienvenue |
| Chalet | La fondue filante | Assieds-toi sur l’un des bancs à la table de la fondue. | Asseyez-vous face à face pour faire apparaître les bois de Gérard. | La tasse de Gérard |
| Pistes | La trace impossible | En skis ou en luge, décolle sur une bosse. | Dévalez la pente côte à côte pour faire jaillir le fennec. | Le grelot du fennec |
| Lac gelé | La pêche à l’envers | Prends de l’élan et fais demi-tour sur la glace. | Lancez deux lignes dans le trou de pêche de Firmin en même temps. | La lune sous la glace |
| Sommet | Le salut d’en face | Regarde dans la longue-vue, puis salue depuis le promontoire. | Après la visée, saluez ensemble près du fanion ou de la longue-vue. | L’étoile du matin |
| Télésiège | La photo du pylône | Assis sur ton siège, salue ou applaudis pour prendre la pose. | Prenez la pose sur deux sièges successifs. Ouvre l’appareil photo pour garder le diptyque. | La photo des cimes |

## Ce qui a été vérifié

- Les 34 cartes ont passé 3 150 positions simulées et 1 123 itinéraires. Les tests de mouvement comparent l’inertie à 30, 60 et 144 Hz.
- Les essais des récits rejouent les déclencheurs solo et à deux en classique puis à Noël. Ils contrôlent les 136 résultats et les 34 noms de décoration dans Node puis avec le canevas d’Electron et les profils de terrain. Les positions et entrées des deux acteurs sont simulées.
- La visite de contrôle exécute deux fenêtres du client avec deux profils séparés, un déplacement, une danse, un geste consenti et une photo partagée. Un relais local remplace le serveur. Les refus, départs, expirations et le séquencement de groupe sont aussi testés en mémoire.
- Les tests du client couvrent dix jeux, dix silhouettes en quatre poses, les panneaux jusqu’à 560 × 420, les quatre profils de rendu, le mixage, le carnet et les trois formats de photo. Les quatre paquets d’hiver ont été ouverts et leurs doublons refusés en local.
- Le comparateur externe réunit 68 paires de captures à 1 280 × 720, onze vues de détail et huit planches. Les 155 images, les commandes avant/après et les largeurs de 320 et 1 280 pixels ont été contrôlées dans Electron. Les vêtements de la copie de Claude ont été essayés séparément avec `KAF_CLOTHES`. La visite standard utilise les fichiers de la branche.
- Les cinq tests de placement du lanceur Windows sont passés. La configuration multimoniteur et la reprise ont été simulées. Il reste à essayer un réveil sur deux écrans physiques et macOS.

## Coût du jeu à plusieurs

Pour une photo avec quatre clients dans la salle, deux invitations dans un message, une acceptation, un refus et le démarrage, le test local compte quatre envois (380 octets de JSON) et seize réceptions (1 916 octets de JSON, émetteur compris). Le volume dépend des identifiants et de la taille de la salle. Les images restent sur chaque appareil. Ces chiffres excluent le transport, le trafic de présence et les échanges ordinaires de la partie.

La branche de départ ne proposait pas cette invitation de groupe. Aucune mesure de facturation Cloudflare, de latence en ligne ou de persistance sur serveur n’a été effectuée. Le code du serveur et les comptes réels restent inchangés. Le carnet, les records et les photos ne se synchronisent pas entre appareils.

## Temps de dessin des décors

Deux exécutions consécutives du banc `tests/monde-rendu.cjs` sous Windows ont comparé le dossier `public` de la copie locale de départ et celui de cette branche. Définir `KAF_REFERENCE` avec le chemin absolu du premier dossier pour mesurer la référence, puis retirer cette variable pour relancer le banc complet.

Pour chaque lieu, le tableau donne la moyenne en millisecondes par image sur huit situations. Chaque saison passe par le jour, le crépuscule, la nuit et le mode de mouvement réduit. Chaque valeur de situation mesure dix dessins après cinq images de chauffe. Le temps porte sur les appels de dessin des calques, hors chargement initial, présentation à l’écran, interface complète et réseau. Ces mesures varient avec la charge du PC et ne permettent pas de déduire le nombre d’images par seconde en jeu.

Sur les 272 situations, la moyenne passe de **1,07 à 1,13 ms**. Le 95ᵉ percentile passe de 2,52 à 2,70 ms. Le Saloon, le Koffre et le Studio ont les plus fortes hausses moyennes dans cette série.

| Lieu | Départ (ms) | Refonte (ms) |
|---|---:|---:|
| Kafville | 1,52 | 1,63 |
| Forêt | 0,65 | 0,74 |
| QG | 0,02 | 0,06 |
| Toits | 0,70 | 0,77 |
| Gare de Kafville | 2,38 | 2,41 |
| Supermarché | 1,03 | 1,06 |
| Kafé | 2,06 | 2,13 |
| Studio Immigré | 0,38 | 0,54 |
| Plateau | 2,16 | 2,30 |
| Kafboîte | 1,12 | 1,17 |
| Vieille Boîte | 0,30 | 0,39 |
| Oubliettes | 0,74 | 0,78 |
| Égouts | 0,81 | 0,87 |
| Salle du trône | 0,60 | 0,65 |
| Koffre | 2,36 | 2,55 |
| Kafkanap | 0,19 | 0,21 |
| Kafkuisine | 0,07 | 0,09 |
| Kafsetup | 0,07 | 0,11 |
| Plage | 1,36 | 1,43 |
| Oasis | 0,93 | 1,06 |
| Grand Erg | 0,58 | 0,63 |
| Sahara | 0,26 | 0,30 |
| Armadillo | 1,16 | 1,20 |
| Armadillo centre | 0,56 | 0,56 |
| Saloon | 2,67 | 2,88 |
| Bureau du shérif | 0,52 | 0,55 |
| Gare d’Armadillo | 0,98 | 0,99 |
| Pied des pistes | 1,13 | 1,19 |
| Station | 1,29 | 1,31 |
| Chalet | 1,69 | 1,67 |
| Pistes | 2,04 | 2,13 |
| Lac gelé | 2,09 | 2,14 |
| Sommet | 1,46 | 1,45 |
| Télésiège | 0,46 | 0,47 |
