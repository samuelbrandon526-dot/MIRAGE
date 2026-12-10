# MIRAGE — Personal Operating System

> Créé et développé par **Brandon Samuel**.

MIRAGE réunit en une seule application : études (répétition espacée, notes, TOEIC), planning, objectifs, projets, connaissances, habitudes, finances et santé. **Tout est local** : pas de compte, pas de serveur, pas de clé API, pas de CDN. L'application fonctionne hors ligne sur Android (APK via Capacitor) et sur le Web (PWA).

- Interface 100 % française, thèmes clair et sombre, bleu / noir / blanc, design géométrique.
- Stockage : **SQLite** sur Android, **IndexedDB** sur le Web, derrière une même couche d'accès (voir `src/database`).
- Rappels : notifications locales Android (examens J-7/J-3/J-1, révisions, TD, habitudes, rappel quotidien, pause vacances).
- Sauvegarde / restauration en un fichier JSON (données + pièces jointes), avec validation et confirmation.

## Les 7 espaces

| Espace | Contenu |
|---|---|
| Aujourd'hui | Briefing généré par règles locales, priorités, retards, habitudes, alertes |
| Planning | Mois / semaine / jour, emploi du temps, événements, tâches triées par échéance et priorité |
| Étudier | Matières, chapitres, fiches, répétition espacée (J+1 … J+120), examens, TD, notes et moyennes, anglais + TOEIC |
| Vision | Vision Board, Pourquoi, Gratitude, Aspirations (audio), Roadmap, Objectifs → Jalons → Projets → Tâches |
| Progrès | Habitudes (série, record, « jamais deux fois »), statistiques, 4 revues, détection de déséquilibres |
| Plus | Knowledge Hub, projets (Kanban/liste), décisions, Focus (sans Pomodoro), livres, compétences, santé, finances |
| Profil | Identité, préférences, notifications, sauvegarde, démonstration, À propos |

## 1. Installer Node.js

Il faut **Node.js 24 ou plus** (exigé par Capacitor 9) — https://nodejs.org (version LTS récente). Vérifiez :

```bash
node -v    # v24.x ou supérieur
npm -v
```

## 2. Installer les dépendances

```bash
cd mirage
npm ci          # ou : npm install
```

## 3. Lancer MIRAGE en développement

```bash
npm run dev     # ouvre http://localhost:5173
```

## 4. Vérifier, tester, construire la version Web

```bash
npm run typecheck   # TypeScript
npm test            # tests automatisés (Vitest)
npm run build       # typecheck + build dans dist/
npm run preview     # sert dist/ sur http://localhost:4173 (test du hors ligne : le service worker n'agit qu'en build)
```

## 5. Android avec Capacitor

Le dossier `android/` est déjà fourni dans le dépôt. Après chaque modification du code web :

```bash
npm run build
npx cap sync android      # copie dist/ et met à jour les plugins natifs
```

Pour recréer le dossier (rare) : `npx cap add android`, puis `npm run icons` et reportez les permissions de `android/app/src/main/AndroidManifest.xml` (voir ce fichier dans le dépôt).

## 6. Compiler un APK localement

Prérequis : **JDK 21** et **Android SDK** (Android Studio les installe ; sinon `ANDROID_HOME` doit pointer vers le SDK avec la plateforme `android-37`/build-tools).

```bash
npm run build && npx cap sync android
cd android
./gradlew assembleDebug          # Windows : gradlew.bat assembleDebug
```

L'APK est produit dans `android/app/build/outputs/apk/debug/app-debug.apk`. Copiez-le sur le téléphone et ouvrez-le (autoriser « sources inconnues »). Raccourci : `npm run android:debug`.

> Cet APK est signé avec la clé de **débogage** : il s'installe pour usage personnel mais n'est **pas** prêt pour une publication sur le Play Store. Voir `docs/SIGNATURE_ANDROID.md`.

## 7. Publier le projet sur GitHub

Guide détaillé : [`docs/PUBLIER_SUR_GITHUB.md`](docs/PUBLIER_SUR_GITHUB.md). En bref :

```bash
git init -b main
git add .
git commit -m "MIRAGE 1.0.0"
git remote add origin https://github.com/<votre-compte>/mirage.git
git push -u origin main
```

## 8. Compilation automatique de l'APK (GitHub Actions)

À chaque push sur `main`, le workflow **Compiler l'APK Android** (`.github/workflows/build-android.yml`) :
typecheck → tests → build Web → `cap sync` → Gradle `assembleDebug` → publie l'artifact **MIRAGE-debug-apk**.
Lancement manuel : onglet **Actions** → *Compiler l'APK Android* → **Run workflow**.

## 9. Télécharger l'APK

Onglet **Actions** → cliquez sur l'exécution réussie → section **Artifacts** en bas → **MIRAGE-debug-apk** (zip contenant `app-debug.apk`). Dézippez, transférez sur le téléphone, installez.

## Site Web (GitHub Pages)

Dans le dépôt : **Settings → Pages → Source : GitHub Actions**. Le workflow `deploy-web.yml` publie alors le site à chaque push. L'application fonctionne hors ligne après la première visite (service worker + IndexedDB).

## Guides

- [Installation locale](docs/INSTALLATION_LOCALE.md)
- [Publier sur GitHub](docs/PUBLIER_SUR_GITHUB.md)
- [Compiler l'APK](docs/COMPILER_APK.md)
- [Signature Android (publication)](docs/SIGNATURE_ANDROID.md)
- [Sauvegarde et restauration](docs/SAUVEGARDE_RESTAURATION.md)
- [Architecture](docs/ARCHITECTURE.md)

## Limites connues (à lire)

- **Notifications Android** : elles utilisent les notifications locales Capacitor. Android et certains fabricants (Xiaomi, Huawei, Samsung… économie de batterie) peuvent retarder ou bloquer des rappels : aucun envoi n'est garanti. Les alarmes exactes sont facultatives (Profil → Notifications).
- **Assistant IA** : seule l'interface est prévue (`src/services/ai`) ; aucun modèle n'est intégré. L'application n'en a pas besoin.
- Le code natif (SQLite, notifications, microphone) est typé et branché, mais n'a pu être exécuté que sur un vrai appareil Android — à valider lors de votre premier essai.

## Licence

MIT — © Brandon Samuel — MIRAGE. Voir [LICENSE](LICENSE).
