# Application iOS native

Le projet Capacitor iOS est dans `ios/App`. Il charge la même application hébergée que l’APK Android, à `https://immigreprod.pages.dev/social-app/`. Le compte Luigi y retrouve le centre de contrôle mobile et la connexion admin par session après l’association initiale.

Sur un Mac équipé de Xcode et de CocoaPods :

```sh
npm ci
npm run ios:sync
npm run ios:open
```

Dans Xcode, ouvrir `ios/App/App.xcworkspace`, choisir l’équipe Apple dans **Signing & Capabilities**, puis lancer l’app sur simulateur ou iPhone. Le bundle ID est `fr.immigreproduction.app`, la version préparée est `2.0.3` (build 23), et le déploiement minimal du projet est iOS 14. Le build signé et la distribution nécessitent un compte Apple Developer et un Mac. Les ressources d’icône et d’écran de lancement sont préparées automatiquement par `ios:sync` depuis l’identité visuelle actuelle.

La première association admin demande une session du compte membre Luigi et les identifiants admin existants. L’ID permanent de ce compte est ensuite enregistré dans D1 ; les ouvertures suivantes utilisent la session membre, et les API admin continuent de vérifier ce droit côté serveur.
