# Tsena

App de gestion de l'épicerie familiale : inventaire, liste de courses partagée en temps réel et budget. Le but : ne plus acheter en double, ne plus rien oublier et tenir un budget.

**État** : conception terminée pour l'étape 1. Stack choisie (PWA React + Supabase, tout gratuit) ; pas encore de code de l'app.

## Organisation du projet

| Chemin | Contenu |
| --- | --- |
| [`docs/architecture.md`](docs/architecture.md) | Architecture de référence (version 2) : besoins, fonctionnement, modules, modèle de données, ordre de développement |
| [`docs/analyse-recus.md`](docs/analyse-recus.md) | Ce que les vrais reçus apprennent : codes, rabais, taxes, règles de lecture par enseigne |
| [`docs/decisions.md`](docs/decisions.md) | Journal des décisions, avec leurs raisons |
| [`docs/archive/`](docs/archive/) | Versions précédentes des documents |
| [`recus/`](recus/) | Reçus de référence : photos, transcriptions JSON, abréviations observées |
| [`scripts/verifier_recus.py`](scripts/verifier_recus.py) | Contrôle des totaux des transcriptions (le même que fera l'app) |
| [`app/`](app/) | La PWA : React + TypeScript + Vite |
| [`supabase/migrations/`](supabase/migrations/) | Schéma de la base de données, migration par migration |
| [`scripts/tester_schema.sh`](scripts/tester_schema.sh) | Teste les migrations sur un Postgres local jetable (sans Docker) |

## Lancer l'app en local

Prérequis : Node 24 (`nvm use` à la racine lit `.nvmrc`).

```sh
cd app
cp .env.example .env.local   # puis remplir l'URL et la clé publique Supabase
npm install
npm run dev                  # http://localhost:5173
```

Autres commandes : `npm run build` (version de production), `npm run lint`, `npm run icons` (régénère les icônes depuis `public/logo.svg`).

## Base de données

```sh
scripts/tester_schema.sh     # teste les migrations en local (Postgres requis)
npx supabase db push         # applique les nouvelles migrations au projet Supabase (après login et link)
```

## Prochaines étapes

1. Appliquer le schéma de l'étape 1 au projet Supabase.
2. Construire les écrans de l'étape 1 (Base) de l'[ordre de développement](docs/architecture.md#ordre-de-développement) : connexion, foyer, inventaire, vérification, liste, mode magasin.
3. Ajouter des reçus Super C, dépanneur, Dollarama et pharmacie lors des prochaines courses.
4. Tester Gemini sur le jeu de test et prototyper le masquage automatique des données de paiement.
