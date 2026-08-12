# Rappels K kom Kalendar

Ce Worker gratuit appelle l'API du site toutes les 15 minutes. Il permet aux rappels push de partir même lorsque personne n'a ouvert Immigré App.

1. Créer une valeur aléatoire longue pour `CALENDAR_CRON_SECRET`.
2. Ajouter la même valeur aux secrets du projet Pages `immigreprod`.
3. Depuis ce dossier, exécuter `npx wrangler secret put CALENDAR_CRON_SECRET`.
4. Déployer avec `npx wrangler deploy`.

Les rappels sont idempotents : un utilisateur ne reçoit qu'une notification par événement et occurrence.
