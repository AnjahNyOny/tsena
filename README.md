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

## Prochaines étapes

1. Créer le projet Supabase et le squelette de la PWA.
2. Écrire le schéma de base de données de l'étape 1 (Base) de l'[ordre de développement](docs/architecture.md#ordre-de-développement).
3. Ajouter des reçus Super C, dépanneur, Dollarama et pharmacie lors des prochaines courses.
4. Tester Gemini sur le jeu de test et prototyper le masquage automatique des données de paiement.
