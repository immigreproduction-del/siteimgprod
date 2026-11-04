# Bascule de Cloudflare Pages vers `public/`

À faire une seule fois, au moment de fusionner la réorganisation du repo. Une fois la bascule faite, ce document peut être supprimé.

**Ne pas fusionner dans `main` avant l'étape 2.** Tant que Cloudflare publie la racine du repo, le site se retrouverait sous `/public/...` et l'accueil ne fonctionnerait plus.

## Pourquoi

Cloudflare publie aujourd'hui tout le repo : les tests, le SQL, la doc ou le code du bot Twitch se lisent en ligne. Après la bascule, il ne publie plus que `public/`. Les URL du site ne changent pas, et les fichiers du site sont identiques à ceux d'avant.

## Il faut

- Un accès au tableau de bord Cloudflare, projet `immigreprod`.
- Un moment où personne ne pousse sur `main`.

## Étapes

1. **Mettre la branche à jour.** Fusionner `main` dans la branche, déplacer dans `public/` les fichiers ajoutés à la racine entre-temps, puis lancer les tests. `tests/repo-layout.test.cjs` signale ces fichiers. `tests/app-continuity.test.cjs` échouait déjà avant la réorganisation.

2. **Changer le réglage.** Dans Workers & Pages, projet `immigreprod`, Settings, Build : mettre **Build output directory** à `public`. Ne rien changer d'autre.

   Le réglage actuel n'a pas pu être consulté pendant la préparation. Si **Root directory** n'est pas vide (ou `/`), ou si **Build command** contient quelque chose, s'arrêter et vérifier avant de continuer.

3. **Tester la preview de la branche.** Relancer son déploiement (ou pousser un commit) puis contrôler l'adresse de preview indiquée par Cloudflare, comme à l'étape 5.

4. **Fusionner dans `main`.** Tout de suite après l'étape 3 : un push sur `main` avec l'ancienne organisation ne doit pas arriver tant que le réglage est changé.

5. **Contrôler le site en ligne.**
   - Ces pages s'affichent : `/`, `/social-app/`, `/monde/`, `/kafgames-web/`.
   - Une connexion fonctionne et `/api/app-config` renvoie du JSON.
   - La lecture audio, le service worker et l'application Android fonctionnent. Ces points n'ont pas pu être testés en local.
   - Ces adresses n'affichent plus le fichier, mais la page d'accueil : `/SECURITY.md`, `/community-schema.sql`, `/tests/security.test.mjs`, `/twitch-bot/src/bot.js`, `/android/app/build.gradle`.

## En cas de problème

1. Dans **Deployments**, revenir à l'ancien déploiement de production avec **Rollback**. Le site repart sans attendre de build.
2. Remettre **Build output directory** à sa valeur d'origine.
3. Annuler la fusion avec `git revert -m 1 <commit de fusion>` et pousser sur `main`.

Un changement de réglage et un rollback ne touchent ni la base D1 ni les variables de Cloudflare.

## Ce qui a été vérifié avant la bascule

Simulation locale avec `wrangler pages dev public` sur une copie de la branche, avec une base D1 vide :

- Les 829 fichiers du site sont identiques à ceux de `main`.
- `functions/` compile depuis la racine, y compris l'import de `public/al-marj-core.js`, et les API répondent.
- Les règles de `_headers` et `_redirects` sont lues dans `public/`.
- 23 URL sur 24 sont identiques à la production, en-têtes compris. La dernière (`/assets/downloads/Immigre-App-latest.apk`) ne diffère que par l'en-tête `nosniff`, que la production envoie aussi en double.
- Les fichiers privés ne sont plus servis, sauf `/_routes.json` en local. La production ne le sert pas aujourd'hui, à contrôler à l'étape 5.

Cette simulation ne remplace pas le contrôle sur Cloudflare, ni une session réelle, ni les applications mobiles.
