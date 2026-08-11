# Immigré App pour Android

L'application Android utilise Capacitor pour l'interface et un lecteur audio natif basé sur Android Media3. La musique continue lorsque l'application est réduite ou que le téléphone est verrouillé. Les commandes Android, Bluetooth et écran verrouillé pilotent le même lecteur.

## Construire l'APK

Prérequis : Node.js, JDK 21 et Android SDK 35. Si les outils portables sont présents dans `.android-tools`, les scripts les détectent automatiquement.

```powershell
npm install
npm run android:apk
```

L'APK signé est copié dans `releases/Immigre-App-v1.2.1.apk` et dans `assets/downloads/Immigre-App-v1.2.1.apk` pour sa distribution par le site.

Pour Android Studio :

```powershell
npm run android:sync
npm run android:open
```

## Signature et mises à jour

Les fichiers `android/immigre-release.keystore` et `android/keystore.properties` sont privés et ignorés par Git. Il faut les sauvegarder ensemble dans un emplacement sûr. Toutes les futures versions destinées à mettre l'application à jour doivent être signées avec cette même clé et utiliser un `versionCode` supérieur dans `android/app/build.gradle`.

L'application charge l'interface publiée sur `https://immigreprod.pages.dev/social-app/`. Les évolutions de l'interface sont donc disponibles sans réinstaller l'APK. Les changements de code Android natif exigent une nouvelle version de l'APK.
