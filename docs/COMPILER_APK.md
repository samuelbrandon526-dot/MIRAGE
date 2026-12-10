# Compiler l'APK

## A. Avec GitHub Actions (recommandé, rien à installer)
1. Poussez le projet sur GitHub (`docs/PUBLIER_SUR_GITHUB.md`).
2. Onglet **Actions** → *Compiler l'APK Android* → dernière exécution (verte).
3. En bas de la page, **Artifacts → MIRAGE-debug-apk** : téléchargez le zip, extrayez `app-debug.apk`.
4. Sur le téléphone : copiez le fichier, ouvrez-le, autorisez l'installation depuis cette source, installez.
5. Au premier lancement : Profil → Notifications → activez les rappels et acceptez l'autorisation Android.

Si l'exécution est rouge : ouvrez l'étape en échec et lisez le message ; les causes courantes sont un test qui échoue ou une version de Node/JDK différente de celle du workflow (Node 24, JDK 21).

## B. En local
Prérequis : Node 24+, JDK 21, Android SDK (Android Studio). Sous Linux/macOS, exportez `ANDROID_HOME` ; sous Windows, Android Studio configure le SDK.
```bash
npm ci
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```
Résultat : `android/app/build/outputs/apk/debug/app-debug.apk`. Pour ouvrir dans Android Studio : `npx cap open android`.

## Debug ou release ?
- **debug** : installable pour votre usage, signé avec la clé de débogage Android.
- **release signée** : nécessite votre propre clé, voir `docs/SIGNATURE_ANDROID.md`. Tant qu'aucune clé n'est configurée, MIRAGE ne produit **pas** d'APK de publication.
