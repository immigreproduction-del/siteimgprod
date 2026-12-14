# Kafmonde 2D • La Grande Métamorphose

## Essayer la refonte sur ce PC

Dans la copie de travail `codex/kafmonde-metamorphose`, ouvrir **Visiter le Kafmonde.cmd**. Le script utilise Node et le binaire Electron du projet voisin. La visite lance le client du jeu, le compte fictif Explorateur et un profil temporaire. Elle ne contacte aucun serveur du jeu. Les achats, les autres joueurs, les comptes et les vidéos en ligne ne sont pas reproduits. Pour conserver un cliché de la visite, utiliser **Exporter PNG** avant de quitter.

| Commande | Effet |
| --- | --- |
| F2, F6 | Jour et nuit classiques |
| F3, F4 | Noël de nuit et de jour |
| Aller directement à… | 33 destinations. Pour la 34e, prendre le télésiège au Pied des pistes ou à la Station. |
| Horloge en haut | Sept spectacles, prochaine séance et trajet. À Noël, les quatre sapins et les paquets déjà ouverts sur cet appareil. |
| Trophée en bas | Dix jeux libres et records personnels |
| M, E, F8 | Atlas, roue d’actions et interface immersive |
| F1 ou Ctrl+K | Palette de commandes et accès aux raccourcis |
| Livre et appareil photo | Carnet d’exploration et galerie |

Le menu de visite recharge le lieu sélectionné. Les commandes de saison et de téléportation appartiennent au banc de démonstration. Dans le client normal, le choix de saison existant reste prioritaire.

## Reprise après interruption

Le dépôt du site est parti de `c312a4e`, qui inclut `de579d6` et le retrait du bandeau continu. Les fichiers de vêtements de Claude restent dans la copie principale. Ils ont été chargés pour les essais de compatibilité et les comparaisons au moyen de `KAF_CLOTHES`. Ils ne font pas partie des commits ci-dessous. Les 3 scènes principales ont été photographiées à 1 280 × 720, à 13 h en classique et à 20 h à Noël. L’animation et les compteurs évoluent entre deux captures.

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
$electron = Join-Path $bot 'kafmonde-app/node_modules/electron/dist/electron.exe'
Start-Process -FilePath $electron -ArgumentList 'tests/monde-rendu.cjs' -Wait -WindowStyle Hidden -PassThru
$env:KAF_VIEWS = 'kafville:noel:20:960'
$env:KAF_INTERACTIONS = '1'
$env:KAF_CLOTHES = Join-Path $bot 'site/public/monde'
Start-Process -FilePath $electron -ArgumentList 'tests/monde-bureau.cjs' -Wait -WindowStyle Hidden -PassThru
```

- 1 123 itinéraires vérifiés, inertie à 30, 60 et 144 Hz, cache des cartes, gestes à deux clients, consentement et expiration des invitations.
- 34 décors × deux saisons × jour, crépuscule, nuit et mouvements réduits. Les huit planches et les temps de dessin des calques sont écrits dans le répertoire temporaire Windows. Ces mesures n’incluent ni la totalité du jeu ni la latence réseau.
- Sept spectacles contrôlés au début, en cours et en fin de séance. Quatre paquets ouverts et quatre doublons refusés en local. Aucun changement de récompense, de Kafpoints ou de protocole multijoueur.
- Dix jeux, dix silhouettes × quatre poses, validation privée du dressing, quatre profils graphiques, son, carnet, trois tailles de photos, filtres et suppression confirmée d’une photo de test.
- Lanceur Windows compilé avec publication désactivée. Cinq tests de placement via `node --test placement.test.cjs` dans le dépôt du lanceur. Changement de moniteur et réveil simulés côté client.

## Limites de validation

La version en ligne, Cloudflare, le serveur partagé et les comptes réels n’ont pas été modifiés. Les autres joueurs sont simulés dans les tests. Les vérifications sur deux moniteurs physiques, en conditions réseau réelles et sur macOS restent à faire. Le client conserve la compatibilité avec les anciens lanceurs, qui ne proposent pas le changement de moniteur. Les galeries et les records restent locaux. Le client web simple et le mobile ne reçoivent pas l’interface de bureau.

En dehors du Kafmonde, le test historique `tests/app-continuity.test.cjs` attend `immigre-social-shell-v228` et la copie initiale utilise déjà `v252`. Ce décalage connu est indépendant de cette branche.
