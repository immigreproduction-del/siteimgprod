# Rappels K kom Kalendar

Ce Worker gratuit appelle l'API du site toutes les 15 minutes. Il permet aux rappels push de partir même lorsque personne n'a ouvert Immigré App.

1. Se connecter au compte Cloudflare qui possède le projet Pages `immigreprod` avec `npx wrangler login`.
2. Créer une valeur aléatoire longue pour `CALENDAR_CRON_SECRET` et l'ajouter aux secrets du projet Pages `immigreprod` ; redéployer Pages après ce changement.
3. Depuis ce dossier, exécuter `npx wrangler secret put CALENDAR_CRON_SECRET` avec exactement la même valeur.
4. Déployer avec `npx wrangler deploy`.

Les rappels sont idempotents : un utilisateur ne reçoit qu'une notification par événement et occurrence.

Le même déclencheur contrôle aussi la santé des services toutes les 15 minutes. Lorsque le compte Luigi est associé au panel et qu’un de ses appareils accepte les notifications, un nouveau passage en incident déclenche une alerte push. Un incident persistant ne renvoie pas l’alerte à chaque contrôle. Le secret `CALENDAR_CRON_SECRET` protège aussi `/api/admin-health-alerts`.
