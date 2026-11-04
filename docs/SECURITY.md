# Sécurité Immigré Production

## Secrets de production

Les valeurs suivantes doivent être enregistrées comme secrets dans Cloudflare Pages et ne jamais être ajoutées au dépôt :

- `ADMIN_PASSWORD`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_SOCIAL2_API_SECRET`
- `RADIO_QUEUE_SECRET`
- `SPLITFORMS_ACCESS_KEY`
- `VAPID_PRIVATE_KEY`

`RADIO_QUEUE_SECRET` doit contenir au moins 32 caractères aléatoires et être strictement identique dans Cloudflare Pages et Railway.

## Administration du compte Luigi

Le premier accès mobile demande une session membre Luigi et les identifiants admin existants. `/api/admin-session` associe alors l’ID permanent de ce compte dans `community_admin_owner` sur D1. Les requêtes suivantes vérifient cette association et la session membre côté serveur à chaque action ; le pseudo affiché seul n’accorde aucun droit. Les identifiants admin classiques restent utilisables pour l’accès web et une nouvelle association contrôlée.

## Cloudinary

Le preset indiqué par `CLOUDINARY_UPLOAD_PRESET` doit être en mode **Signed**. Configure également dans Cloudinary :

- les formats autorisés (`jpg`, `jpeg`, `png`, `webp`, `mp4`, `webm`, `mp3`, `wav`) ;
- une taille maximale de 50 Mo ou moins ;
- un nom de fichier unique ;
- la suppression des métadonnées inutiles si disponible.

Le compte Social 2 (`x19ynm6a`) utilise `immigre_social2` pour les vidéos et fichiers audio. Configure dans Cloudflare Pages :

- `CLOUDINARY_SOCIAL2_API_KEY` ;
- `CLOUDINARY_SOCIAL2_API_SECRET` en secret ;
- facultativement `CLOUDINARY_SOCIAL2_CLOUD_NAME` et `CLOUDINARY_SOCIAL2_UPLOAD_PRESET` pour remplacer les valeurs par défaut.

Le preset `immigre_social2` doit être **Signed** et n'autoriser que `mp4`, `webm`, `mp3` et `wav`. Les images continuent d'utiliser le compte Social principal.

## Rotation requise

Révoque et remplace immédiatement tout secret publié dans un chat, une capture d'écran ou l'historique Git. Une suppression du fichier actuel ne retire pas un secret de l'historique.

## Vérifications locales

```powershell
npm.cmd run test:security
npm.cmd audit --omit=dev
npm.cmd run android:apk
```
