# Mise en place du fil social

## D1

Dans la base D1 liée au site, exécuter le contenu de `db/community-social-feed.sql`.
Puis exécuter `db/community-notifications.sql` pour activer les alertes de likes, commentaires et retweets.
Enfin, exécuter `db/community-social-v2.sql` pour activer les réactions keur/ouinouin, les favoris, les sondages et les réponses en fil.

## Cloudinary

Ajouter ces variables dans Cloudflare Pages, dans **Settings > Variables and Secrets** :

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_UPLOAD_PRESET`
- `CLOUDINARY_API_KEY` si le preset est signé
- `CLOUDINARY_API_SECRET` si le preset est signé

Pour une première version, un preset unsigned suffit. Pour un contrôle plus strict, utiliser un preset signed avec la clé API et le secret uniquement dans Cloudflare. Le secret ne doit jamais être placé dans `index.html` ou `script.js`.

Les posts stockent seulement l'URL et les métadonnées du média. La taille maximale côté interface est de 50 Mo par fichier.
