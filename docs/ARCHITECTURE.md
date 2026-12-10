# Architecture

```
src/
  app/          App, router (HashRouter), providers (démarrage BD, retours, thème, notifications)
  components/   common (UI), forms (FormModal, AudioRecorder), charts (SVG, sans lib), layout, navigation
  modules/      un dossier par espace/outil (dashboard, planning, studies, vision, progress, knowledge,
                projects, decisions, focus, books, skills, health, finance, profile, search, plus)
  database/     schema (tables, relations, index), migrations, drivers (IndexedDB, SQLite, mémoire), repositories
  services/     analytics (calculs purs et déterministes), notifications, backup, search, ai, demo, actions
  hooks/ utils/ styles/ types/ config/
tests/          Vitest : calculs, BD, relations, sauvegarde, notifications, recherche, navigation, formulaires, compilation
```

**Données** : magasin de documents JSON. Un cache mémoire (lecture synchrone pour l'UI et les calculs) est écrit en continu vers un `StorageDriver` : IndexedDB (Web), SQLite via `@capacitor-community/sqlite` (Android), mémoire (tests). Les relations (cascade / détachement) sont appliquées dans le code et l'`impact()` d'une suppression est montré avant confirmation. Les écritures échouées déclenchent une alerte visible (jamais silencieuses). Les migrations sont dans `src/database/migrations`.

**Calculs** : `services/analytics` ne dépend ni de React ni de la BD (entrée : un `Snapshot`) ; ils sont testés unitairement. Moyennes : toutes les matières ont le même poids ; les crédits (≥ 10/20) sont comptés à part et ne servent jamais de coefficient.

**IA** (`services/ai`) : interface + registre ; assistant « aucun » par défaut. Une IA ne pourrait que *proposer* ; rien n'est appliqué sans validation et les chiffres restent calculés par MIRAGE.
