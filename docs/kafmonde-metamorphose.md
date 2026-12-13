# Kafmonde 2D • La Grande Métamorphose

## Reprise après interruption

Travail local sur `codex/kafmonde-metamorphose`, base `c312a4e` comprenant le correctif qui retire le bandeau continu. L’ancienne référence visuelle est `5acc8db`. Le jeu livré par Electron utilise encore /monde/. Aucun déploiement prévu pendant les travaux. L’arbre principal conserve les retouches de Claude sur art.js et habits.js sans les enregistrer dans cette branche.

Vérifier `git status --short --branch` et les derniers commits avant la reprise. Ne pas écraser le travail présent. Chaque lot est testé localement avant de servir de point de reprise. Les variantes classiques et Noël font partie du même lot.

## Lots à suivre

- Interface de jeu, fenêtres, icônes, roue, raccourcis et profils d’affichage.
- Atlas illustré, itinéraires et transports.
- Pilotes artistiques de l’Accueil, du Koffre et du Studio.
- Éclairage, météo, audio, déplacements, personnages et vêtements.
- Scènes des autres lieux, jeux et rendez-vous.
- Social, tchat, photos, carnet et continuité sur ordinateur.
- Vérifications du rendu, des performances, des trajets et du multijoueur.

Le détail du plan et la visite des 34 scènes sont dans la conversation du 14 décembre 2026. Un changement de serveur ou du programme Electron se livre séparément.

## État du 14 décembre

- `e65314e` capture le vrai jeu avec données locales et les accès externes coupés. Définir KAF_PUBLIC vers le dossier public initial pour comparer les rendus. KAF_VIEWS accepte par exemple `kafville:normal:13:1280:#mondeLookOpen,kafville:noel:20:960:#kmWheel`.
- `ea82138` ajoute les commandes illustrées, le portrait du joueur, l’horloge, l’accès photo et carnet, les profils d’interface et les fenêtres épinglables. F8 pour masquer ou rappeler les commandes. Le programme Electron garde ses régions réservées pour les boutons système.
- Cabine avec essai privé, dos, comparaison et choix de fond. Les changements ne sont envoyés qu’avec « Porter cette tenue ». Le bouton de fermeture abandonne les essais.
- Le banc `tests/monde-rendu.cjs` produit huit planches de 34 décors, jour, crépuscule, nuit et animations réduites, chacune en classique et Noël. Il utilise les modules de saison réels. Essai réussi avant intégration des nouvelles scènes. Contrôle du décor uniquement, pas du jeu en ligne.
- Le dossier frère du serveur est à côté du projet original, pas dans la copie Git isolée. Depuis Windows, lancer les fichiers .cjs avec le binaire Electron du projet kafmonde-app et attendre la fin du processus. Les profils éphémères et captures restent dans le répertoire temporaire Windows.

