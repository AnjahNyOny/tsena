# Tsena — consignes pour Claude

- Langue de travail : **français**, pour les échanges et pour la documentation.
- Le projet est en phase de conception. La référence est `docs/architecture.md` ; toute décision nouvelle va dans `docs/decisions.md` avec sa date et sa raison.
- Avant de modifier une version majeure d'un document, en garder une copie dans `docs/archive/`.
- Style de l'app : suivre `docs/design.md` (style « Sauge » figé) ; aucune couleur, taille ou icône hors de ce document, pas d'emoji.
- App dans `app/` (React + TypeScript + Vite, PWA). Le shell non interactif utilise un vieux Node système : préfixer les commandes npm par `source ~/.nvm/nvm.sh && nvm use 24`. Vérifier avec `npm run build` et `npm run lint` avant de proposer un commit.
- Base de données : toute modification passe par une nouvelle migration dans `supabase/migrations/` (ne jamais modifier une migration déjà appliquée), avec ses tests dans `scripts/schema/tests_*.sql`. Lancer `scripts/tester_schema.sh` avant de proposer un `db push`. Le projet Supabase ne donne aucun droit par défaut sur les nouvelles tables : chaque nouvelle table doit recevoir ses `grant` explicites pour `authenticated` (jamais pour `anon`), en plus de ses règles RLS.
- Les secrets Supabase (`service_role`, mot de passe de la base) ne vont jamais dans le dépôt ni dans `app/`.
- Reçus : suivre la procédure de `recus/README.md`, et lancer `python3 scripts/verifier_recus.py` après chaque transcription.
- Les photos de reçus contiennent des données personnelles (fin de numéro de carte, noms d'employés) : ne pas les reprendre dans les transcriptions ni les envoyer à un service externe sans accord explicite.
