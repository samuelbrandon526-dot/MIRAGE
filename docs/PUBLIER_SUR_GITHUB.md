# Publier MIRAGE sur GitHub

1. Créez un compte sur https://github.com puis **New repository** : nom `mirage`, laissez-le vide (ni README, ni licence, ni .gitignore).
2. Installez Git (https://git-scm.com) puis, dans le dossier du projet :
   ```bash
   git init -b main
   git add .
   git commit -m "MIRAGE 1.0.0"
   git remote add origin https://github.com/<votre-compte>/mirage.git
   git push -u origin main
   ```
   (GitHub demande une authentification : utilisez un *Personal Access Token* ou GitHub Desktop.)
3. Ouvrez l'onglet **Actions** : la compilation Android démarre automatiquement (≈ 5–10 min la première fois).
4. **Site Web** : *Settings → Pages → Build and deployment → Source : GitHub Actions*, puis relancez le workflow « Déployer le site Web ». L'adresse sera `https://<votre-compte>.github.io/mirage/`.
5. **APK** : voir `docs/COMPILER_APK.md` (section « Télécharger l'APK de GitHub »).

Vérifications utiles : les fichiers `*.keystore`, `.env` et `keystore.properties` sont ignorés par `.gitignore` — ne les ajoutez jamais au dépôt.
