# Installation locale

1. **Node.js 24+** : installez-le depuis https://nodejs.org (ou avec `nvm install 24`). Contrôle : `node -v`.
2. **Récupérer le projet** : dézippez l'archive (ou `git clone`).
3. **Dépendances** : dans le dossier du projet, `npm ci`.
4. **Développement** : `npm run dev` puis ouvrez l'adresse affichée (http://localhost:5173).
5. **Tests** : `npm test` (tout doit passer).
6. **Version de production** : `npm run build` ; vérifiez avec `npm run preview`.

Problèmes fréquents
- *« Unsupported engine »* ou erreur Capacitor : votre Node est trop ancien → installez Node 24+.
- Écran « Impossible d'ouvrir la base de données » : le navigateur bloque le stockage local (navigation privée). Utilisez une fenêtre normale.
- Données absentes après un changement d'adresse (ex. `localhost:5173` → `localhost:4173`) : chaque adresse a son propre stockage ; utilisez Profil → Exporter / Importer pour les transférer.
