# Bot Twitch Immigré Radio

Ce bot écoute le chat Twitch et ajoute les liens envoyés avec `!addmusic` dans la queue radio du site.

## Installation

```bash
cd twitch-bot
npm install
copy .env.example .env
```

Remplis ensuite `.env`.

## Variables

- `TWITCH_USERNAME` : compte Twitch du bot.
- `TWITCH_OAUTH_TOKEN` : token OAuth du compte bot, au format `oauth:...`.
- `TWITCH_CHANNEL` : chaîne Twitch à écouter.
- `RADIO_QUEUE_API` : URL de l'API du site, par défaut `https://immigreprod.pages.dev/api/radio-queue`.
- `RADIO_QUEUE_SECRET` : clé obligatoire, identique dans Railway et Cloudflare Pages.
- `COMMAND_NAME` : commande du chat, par défaut `!addmusic`.
- `COMMAND_COOLDOWN_SECONDS` : anti-spam par utilisateur.

## Lancement

```bash
npm start
```

Dans le chat Twitch :

```txt
!addmusic https://soundcloud.com/...
!addmusic https://www.youtube.com/watch?v=...
!addmusic https://www.youtube.com/playlist?list=...
```

## Token Twitch

Le plus propre est d'utiliser un compte Twitch séparé pour le bot, par exemple `immigreprod_bot`.
Il faut générer un token OAuth avec accès au chat, puis le mettre dans `.env`.
