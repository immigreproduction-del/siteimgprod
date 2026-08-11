# Sécurité Immigré Production

## Secrets de production

Les valeurs suivantes doivent être enregistrées comme secrets dans Cloudflare Pages et ne jamais être ajoutées au dépôt :

- `ADMIN_PASSWORD`
- `CLOUDINARY_API_SECRET`
- `RADIO_QUEUE_SECRET`
- `SPLITFORMS_ACCESS_KEY`
- `VAPID_PRIVATE_KEY`

`RADIO_QUEUE_SECRET` doit contenir au moins 32 caractères aléatoires et être strictement identique dans Cloudflare Pages et Railway.

## Cloudinary

Le preset indiqué par `CLOUDINARY_UPLOAD_PRESET` doit être en mode **Signed**. Configure également dans Cloudinary :

- les formats autorisés (`jpg`, `jpeg`, `png`, `webp`, `mp4`, `webm`, `mp3`, `wav`) ;
- une taille maximale de 50 Mo ou moins ;
- un nom de fichier unique ;
- la suppression des métadonnées inutiles si disponible.

## Rotation requise

Révoque et remplace immédiatement tout secret publié dans un chat, une capture d'écran ou l'historique Git. Une suppression du fichier actuel ne retire pas un secret de l'historique.

## Vérifications locales

```powershell
npm.cmd run test:security
npm.cmd audit --omit=dev
npm.cmd run android:apk
```
