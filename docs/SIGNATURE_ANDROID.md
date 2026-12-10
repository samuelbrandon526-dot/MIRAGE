# Signer l'APK pour une publication

Un APK de publication doit être signé avec **votre** clé. Ne la perdez jamais (impossible de mettre à jour l'application sans elle) et ne la publiez jamais.

## 1. Créer la clé (une seule fois)
```bash
keytool -genkeypair -v -keystore mirage-release.keystore -alias mirage -keyalg RSA -keysize 2048 -validity 10000
```
Notez les mots de passe. Sauvegardez le fichier ailleurs (clé USB, coffre de mots de passe).

## 2. Signature en local
Copiez `mirage-release.keystore` dans `android/`, puis créez `android/keystore.properties` (ignoré par Git) :
```
storeFile=mirage-release.keystore
storePassword=VOTRE_MOT_DE_PASSE
keyAlias=mirage
keyPassword=VOTRE_MOT_DE_PASSE
```
Puis : `cd android && ./gradlew assembleRelease` → `android/app/build/outputs/apk/release/app-release.apk`.
`android/app/build.gradle` n'active la signature que si `keystore.properties` existe.

## 3. Signature dans GitHub Actions
1. Encodez la clé : `base64 -w0 mirage-release.keystore` (macOS : `base64 -i mirage-release.keystore`).
2. Dépôt → *Settings → Secrets and variables → Actions* → créez : `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
3. *Actions → Compiler l'APK Android → Run workflow* en cochant **release** : l'artifact **MIRAGE-release-apk** est produit.

Pour le Play Store, il faut en plus un compte développeur et généralement un `.aab` (`./gradlew bundleRelease`) ; ce point n'est pas automatisé ici.
