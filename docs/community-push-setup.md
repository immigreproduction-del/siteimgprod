# Notifications push Social

## 1. Initialiser D1

Exécuter une seule fois `db/community-push.sql` dans la base D1 qui contient déjà les tables `community_*`.

## 2. Générer les clés VAPID

Depuis la racine du projet, lancer :

```powershell
node scripts/generate-vapid.mjs
```

Ajouter les trois valeurs affichées dans les variables de l’environnement Cloudflare Pages :

- `VAPID_PUBLIC_KEY` : variable texte ;
- `VAPID_PRIVATE_KEY` : secret chiffré ;
- `VAPID_SUBJECT` : `mailto:immigreproduction@gmail.com`.

Ne jamais publier la valeur `VAPID_PRIVATE_KEY` dans GitHub ou dans le navigateur.

## 3. Utilisation

Une fois le prochain déploiement effectué, une cloche apparaît dans l’en-tête de l’app Social pour les membres connectés. Chaque téléphone doit accepter séparément les notifications.

Sur iPhone, l’utilisateur doit ouvrir l’app Social depuis l’écran d’accueil et autoriser les notifications. Sur Android, Chrome peut demander l’autorisation directement.
