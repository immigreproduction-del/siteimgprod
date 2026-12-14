# Kafmonde 2D • La Grande Métamorphose

## Essayer la refonte sur ce PC

Dans la copie de travail `codex/kafmonde-metamorphose`, ouvrir **Visiter le Kafmonde.cmd**. Le script utilise Node et le binaire Electron du projet voisin. La visite lance le client du jeu, le compte fictif Explorateur et un profil de visite hors ligne. Une deuxième fenêtre peut rejoindre la partie sur le même PC. Les achats, les comptes en ligne, les autres joueurs distants et les vidéos en ligne restent indisponibles. Les découvertes de l’Explorateur et du Compagnon sont conservées séparément dans `%APPDATA%\Kafmonde-visite` sous Windows. La visite ne garde ni photos ni records entre deux lancements. Utiliser **Exporter PNG** avant de quitter.

Voir [les actions des 34 lieux et le bilan des 21 chapitres](kafmonde-bilan.md) et [le plan de départ](kafmonde-engagements.md).

| Commande | Effet |
| --- | --- |
| F2, F6 | Jour et nuit classiques |
| F3, F4 | Noël de nuit et de jour |
| F7, F9 | Ouvrir un deuxième joueur sur ce PC, puis rejoindre la fenêtre principale après un changement de carte |
| Ctrl + Maj + B | Ouvrir les bobines de Miette sur la région actuelle |
| Ctrl + Maj + M | Alterner animations complètes et réduites pour la fenêtre active |
| Découvrir | Accéder aux deux commandes précédentes depuis le menu de la visite |
| Aller directement à… | 33 destinations. Pour la 34e, prendre le télésiège au Pied des pistes ou à la Station. |
| Horloge en haut | Sept spectacles, prochaine séance et trajet. À Noël, les quatre sapins et les paquets déjà ouverts sur cet appareil. |
| Trophée en bas | Dix jeux libres et records personnels |
| M, E, F8 | Atlas, roue d’actions et interface immersive |
| F1 ou Ctrl+K | Palette de commandes et accès aux raccourcis |
| Livre et appareil photo | Carnet d’exploration, indices, titres, sapin interactif de Noël et galerie |

Le menu de visite recharge le lieu sélectionné. Les commandes de saison et de téléportation appartiennent au banc de démonstration. Dans le client normal, le choix de saison existant reste prioritaire.

## Reprise après interruption

Le dépôt du site est parti de `c312a4e`, qui inclut `de579d6` et le retrait du bandeau continu. Les deux retouches de Claude sur la coupe des doudounes ont été intégrées dans la branche. Les 34 destinations ont été photographiées à 1 280 × 720, à 13 h en classique et à 20 h à Noël. L’animation et les compteurs évoluent entre deux captures.

| Point Git | Contenu |
| --- | --- |
| e65314e | Banc du client complet dans Electron, profils temporaires et accès externes coupés |
| ea82138, 0825f48 | Commandes illustrées, modes d’affichage, panneaux, amis épinglés et essayage privé |
| e727c1d | Scènes animées des 31 autres lieux, avec variantes saisonnières |
| 95e747f, 890846e | Dix jeux, sept spectacles, histoire itinérante, quatre profils graphiques, compagnon de bureau et notifications |
| b3aa301, 9978648 | Kafville, Koffre, Studio, atlas, itinéraires, gestes, tchat, galerie, lumière et mixage |
| b1951d8 | Favoris et annulation du dressing, indices et découvertes du carnet |
| 51a0580, d746ba0 | Château habité, mare, balance mobile, écran du Studio et oiseau au micro. Visite locale et contrôles élargis |
| a25a046 | Choix du moniteur et reprise après veille avec le lanceur 1.7 |
| 917888e | Programme à l’horloge, tournée des quatre sapins, itinéraires et aide |
| 3c7fc98 à 19ad36d | Récits, interactions et effets de saison des six ensembles de cartes |
| 251dd61, 68212a6, ecc1e6d | Groupes, rencontres rares et 34 décorations du carnet |
| 91b4ada, 3368ba6, 425712b | Exercices dans les cartes, météo, vue de dos et contrôle des tenues |
| 24cc176, bdb18f1, b83823b | Deux clients locaux, mesures de référence et distinctions du carnet |
| f0fabcf, 6b3a7fb, 8ad01ed | Décors et animations des 34 étapes, variantes de Noël et bivouac du Sahara |
| 03f3dd1 | Chenille, cercle et chorégraphie à quatre mesures |
| fccaa4a, 12424bd | Sauvegarde des découvertes par compte, confirmation et reprise sur erreur |
| 686a5ca, 0a25b8d | Sapin illustré, guidage, export de la carte de vœux et vérification des titres de Noël |
| 0e9150e | Indices des 28 titres et affichage facultatif sur la fiche du joueur |
| a9cf2b7 | Conservation des deux carnets hors ligne entre les visites |
| 2e7ec9f, a23cd01 | Écrans musicaux et trois décors dans l’Appartakaf |
| bbc2906, 9e1616c | Tournée postale, 12 lettres, vérification des six trajets dans les deux saisons |
| fd9666f, 2d9a7d3 | Marmottes du Sommet, éclairage de Noël et compagnons du courrier |
| ad5f24a, 8a8a73e | Mouvements réduits, simulation de cinq heures et reprise du carnet |
| d66569a | Doudounes ajustées de Claude |
| e53f600, 7f3e1a8, 3caf8b1 | Kafville, Koffre, Studio et les six scènes de ville, du QG au Kafé |
| 4d42dd2, 6b3a94b | Plage et désert, puis les cinq escales de l’Ouest |
| 333f44e | Rafales et variations sur la ligne des alpages |
| 52b48bc, 205e77b | Les neuf intérieurs de Miette, du carrosse royal au cinéma du canapé |
| bddb144, 5912d42 | Sept bobines par saison, cadres, indices et menu de visite |
| 71e8d40, 7ee47dc | Reflets après la pluie, lumière des lampes et effets du vent sur les tenues |
| 883cd23 | Limite du cache des tracés et contrôle sur 14 400 images simulées |

Avant de reprendre, consulter `git status --short --branch` et `git log -5 --oneline` dans chaque dépôt. Le lanceur est un dépôt distinct, branche `codex/kafmonde-ecrans`, commit `028f430`. Son installeur Windows local est dans `dist/preview-1.7.0`. L’exécutable ouvre toujours le site hébergé. La visite ci-dessus permet de voir le jeu de la branche avant publication.

## Contrôles locaux

À lancer depuis la copie du site sous PowerShell, avec le chemin du dossier contenant les dépôts voisins dans `$bot`.

```powershell
$bot = 'C:/Users/Luigi/Desktop/bot'
$env:KAF_ONLINE = Join-Path $bot 'online'
node tests/monde2d.test.mjs --parcours
node tests/monde2d.test.mjs --nuit
node tests/monde-cache.test.mjs
node tests/monde-duo.test.mjs
node tests/monde-invitations.test.mjs
node tests/monde-groupe.test.mjs
node tests/monde-audio.mjs
node tests/monde-carnet.test.cjs
node tests/monde-carnet-compte.test.mjs
node tests/monde-recits.cjs
node tests/monde-poste-terrain.mjs
node tests/monde-endurance.mjs
$env:KAF_VISITE = "essai"
node tests/visite-kafmonde.cjs
Remove-Item Env:KAF_VISITE
$electron = Join-Path $bot 'kafmonde-app/node_modules/electron/dist/electron.exe'
Start-Process -FilePath $electron -ArgumentList 'tests/monde-rendu.cjs' -Wait -WindowStyle Hidden -PassThru
Start-Process -FilePath $electron -ArgumentList 'tests/monde-ateliers.cjs' -Wait -WindowStyle Hidden -PassThru
$env:KAF_VIEWS = 'kafville:noel:20:960'
$env:KAF_INTERACTIONS = '1'
$env:KAF_MANNEQUINS = '1'
Start-Process -FilePath $electron -ArgumentList 'tests/monde-bureau.cjs' -Wait -WindowStyle Hidden -PassThru
Remove-Item Env:KAF_INTERACTIONS
Remove-Item Env:KAF_MANNEQUINS
$env:KAF_VIEWS = 'kafville:noel:20:1280'
$env:KAF_SAPIN = '1'
Start-Process -FilePath $electron -ArgumentList 'tests/monde-bureau.cjs' -Wait -WindowStyle Hidden -PassThru
Remove-Item Env:KAF_SAPIN
$env:KAF_VIEWS = 'kafville:normal:13:1280,kafville:noel:20:1280'
$env:KAF_POSTE = '1'
Start-Process -FilePath $electron -ArgumentList 'tests/monde-bureau.cjs' -Wait -WindowStyle Hidden -PassThru
Remove-Item Env:KAF_POSTE
$env:KAF_LIGHT = '1'
$env:KAF_BOBINES = '1'
$env:KAF_ANIMATE = '1'
Start-Process -FilePath $electron -ArgumentList 'tests/monde-bureau.cjs' -Wait -WindowStyle Hidden -PassThru
Remove-Item Env:KAF_LIGHT
Remove-Item Env:KAF_BOBINES
Remove-Item Env:KAF_ANIMATE
Remove-Item Env:KAF_VIEWS
```

- 1 123 itinéraires vérifiés, inertie à 30, 60 et 144 Hz, cache des cartes, gestes à deux clients, consentement et expiration des invitations.
- 34 décors × deux saisons × jour, crépuscule, nuit et mouvements réduits. Les huit planches et les temps de dessin des calques sont écrits dans le répertoire temporaire Windows. Ces mesures n’incluent ni la totalité du jeu ni la latence réseau.
- Sept spectacles contrôlés au début, en cours et en fin de séance. Quatre paquets ouverts et quatre doublons refusés en local. Les récompenses et Kafpoints des paquets restent identiques. Les groupes utilisent les messages éphémères existants.
- Dix jeux, dix silhouettes × quatre poses, validation privée du dressing, quatre profils graphiques, son, carnet, trois tailles de photos, filtres et suppression confirmée d’une photo de test.
- Sapin vide, première décoration, 34 motifs distincts, sélection au clavier, trajet, titres de Noël et carte exportée. La visite automatique teste aussi la récupération des découvertes sans toucher aux fichiers de visite du joueur.
- Fusion des découvertes sur SQLite et simulation d’une perte de connexion. Sur le client de bureau, le pied du carnet indique l’état de l’envoi au compte. La visite hors ligne utilise sa propre sauvegarde locale.
- Lanceur Windows compilé avec publication désactivée. Cinq tests de placement via `node --test placement.test.cjs` dans le dépôt du lanceur. Changement de moniteur et réveil simulés côté client.

## Limites de validation

Les fonctions de sauvegarde du site ont changé uniquement sur la branche locale. La version en ligne, Cloudflare, le relais partagé et les comptes réels n’ont pas été modifiés. Il reste à vérifier la création de la table D1, la reprise sur deux appareils et les coûts avec un environnement de préproduction. La visite à deux exécute deux clients indépendants reliés par un relais local. Les scénarios automatisés utilisent aussi des personnages simulés. Les vérifications sur deux moniteurs physiques, en conditions réseau réelles et sur macOS restent à faire. Le client conserve la compatibilité avec les anciens lanceurs, qui ne proposent pas le changement de moniteur. Les galeries et les records restent locaux. Le client web simple et le mobile ne reçoivent pas l’interface de bureau.

En dehors du Kafmonde, le test historique `tests/app-continuity.test.cjs` attend `immigre-social-shell-v228` et la copie initiale utilise déjà `v252`. Ce décalage connu est indépendant de cette branche.
