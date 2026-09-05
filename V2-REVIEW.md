# V2 — revue locale

Cette version conserve le site statique, les fonctions Cloudflare Pages, D1 et le lecteur existant. Aucun déploiement, commit ou changement de données de production n'a été effectué.

## Livré

- Accueil partagé site/application : sélection musicale, missions, recherche clavier, raccourcis et reprise du lecteur existant.
- Carnet de six jalons calculés depuis l'historique existant, avec dates et états verrouillés.
- Saisons communautaires : objectif de participants distincts, dates, détail et souvenirs des saisons récentes. Configuration et aperçu depuis l'administration existante.
- Gestion des visiteurs, changements de compte, données absentes et erreurs réseau ; présentation mobile et mouvement réduit.

L'API `/api/experience` est en lecture seule et ne crée ni table ni récompense. Les saisons utilisent les opérations existantes de type `kommu_season`. Seules les huit saisons récentes sont consultées ; les souvenirs sont dérivés de l'historique, pas archivés dans une nouvelle table.

## Essayer

Avec Node.js 24 : `npm run preview:v2`, puis ouvrir http://127.0.0.1:5180/ ou http://127.0.0.1:5180/social-app/.

Le bandeau identifie explicitement le mode démonstration. Le compte Camille et la saison sont fictifs, stockés dans SQLite en mémoire. Les écritures API sont refusées et les API non simulées renvoient une indisponibilité ; cet aperçu ne remplace pas un serveur Cloudflare complet. Arrêter le serveur efface ses données de démonstration.

## Vérifications effectuées

- `npm run test:security`
- `npm run test:shuffle`
- `npm run test:experience` : requêtes SQLite réelles, isolation des comptes, bornes temporelles, participants uniques, schémas absents et absence d'écriture de récompenses.
- `node tests/experience-browser.cjs` et `node tests/experience-member.cjs`, avec le serveur local actif, Playwright accessible à Node et Chrome installé : recherche, navigation, carnet, missions, saisons, clavier et déconnexion. Site/application à 390 et 1440 pixels, sans erreur JavaScript non interceptée ni débordement horizontal dans les parcours testés.
- Syntaxe des scripts modifiés et `git diff --check`.

Les captures de contrôle restent locales dans `.tmp/v2-review/`, exclu de Git.

## Avant publication

Vérifier sur un environnement Cloudflare de préproduction les sessions réelles, la création d'une saison depuis l'administration et la lecture audio complète. Tester ensuite sur Android physique les mises à jour, notifications et interactions natives. Les tests navigateur isolent les services externes et ne prouvent pas leur fonctionnement réel.

La version de contenu passe à `2.0.0-studio.1`. Les versions APK et les mécanismes de mise à jour native obligatoire restent inchangés. Aucune saison n'a été créée en production.
