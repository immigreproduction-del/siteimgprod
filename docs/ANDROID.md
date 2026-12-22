# Immigré App pour Android

L'application Android utilise Capacitor pour l'interface. Le lecteur web stable assure la lecture audio et une session multimédia Android séparée fournit les commandes système, Bluetooth et écran verrouillé.

## Choisir le bon type de mise à jour

Les évolutions HTML, CSS, JavaScript, Social, musique et API sont publiées directement sur Cloudflare. Elles ne doivent pas déclencher de nouvelle APK. Pour informer les utilisateurs, modifier uniquement les champs `contentVersion`, `contentTitle`, `contentMessage` et `contentNotes` dans `public/app-update.json`. Une nouvelle `contentVersion` affiche les notes une seule fois dans l'application.

Une nouvelle APK est réservée aux changements indispensables du code Java Android, des permissions, du manifeste ou des plugins Capacitor. Dans ce cas seulement, augmenter `versionCode` et `versionName`, construire l'APK puis modifier les champs Android de `public/app-update.json`.

## Construire l'APK

Prérequis : Node.js, JDK 21 et Android SDK 35. Si les outils portables sont présents dans `.android-tools`, les scripts les détectent automatiquement.

```powershell
npm install
npm run android:apk
```

L'APK signé est copié dans `releases/`. Il n'est copié dans `public/assets/downloads/` (site) qu'avec `npm run android:apk -- --publish`, une fois essayé sur un vrai téléphone.

Pour Android Studio :

```powershell
npm run android:sync
npm run android:open
```

## Signature et mises à jour

Les fichiers `android/immigre-release.keystore` et `android/keystore.properties` sont privés et ignorés par Git. Il faut les sauvegarder ensemble dans un emplacement sûr. Toutes les futures versions destinées à mettre l'application à jour doivent être signées avec cette même clé et utiliser un `versionCode` supérieur dans `android/app/build.gradle`.

L'application charge l'interface publiée sur `https://immigreprod.pages.dev/social-app/`. Les évolutions de l'interface sont donc disponibles sans réinstaller l'APK. Les changements de code Android natif exigent une nouvelle version de l'APK.
