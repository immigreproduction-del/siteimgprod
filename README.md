# Immigré Production

Le site, l'application et Kafmonde. Le site est hébergé sur Cloudflare Pages (`immigreprod.pages.dev`).

## Où mettre quoi

```text
public/        Le site en ligne. Son contenu est public et ses chemins sont les URL :
               public/monde/app.js est servi sur /monde/app.js
functions/     L'API et le code serveur (Cloudflare Pages Functions), jamais lisible en ligne
db/            Les scripts SQL de la base D1
docs/          La documentation (Android, iOS, sécurité, notifications, bascule Cloudflare)
tests/         Les tests
scripts/       Le serveur de dev et les scripts de build
lib/passport/  La génération des passeports, côté outils
android/  ios/  android-shell/   Les applications mobiles (Capacitor)
twitch-bot/    Le bot Twitch de la radio
calendar-reminder-worker/        Le worker Cloudflare des rappels
```

**Deux règles :**

- Un nouveau fichier du site va dans `public/`, sinon il ne sera pas servi.
- Rien de privé dans `public/` : tout ce qui s'y trouve se lit sans mot de passe. Les secrets vont dans les variables de Cloudflare (voir `docs/SECURITY.md`).

`tests/repo-layout.test.cjs` vérifie ces deux règles.

## Travailler en local

```bash
npm ci
npm run dev
```

Le serveur de dev sert `public/` sur http://127.0.0.1:5173, sans les API. `npm run preview:v2` ajoute un compte de démonstration.

Pour simuler Cloudflare avec les API et les règles de `_headers` et `_redirects` :

```bash
npx wrangler pages dev public
```

## Tests

Chaque test se lance seul, par exemple :

```bash
node tests/repo-layout.test.cjs
```

Les raccourcis sont dans `package.json` (`npm run test:security`, etc.).

## Déployer

Un push sur `main` déploie le site. Les applications mobiles affichent le site en ligne : un changement web ne demande pas de nouvelle APK (voir `docs/ANDROID.md`).
