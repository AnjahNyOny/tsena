# Feuille de route

Le suivi d'avancement, mis à jour après chaque fonctionnalité. Le détail de chaque étape est dans [architecture.md](architecture.md#ordre-de-développement), les raisons des choix dans [decisions.md](decisions.md).

**Prochaine étape** : mettre en ligne et tester les quantités précises, puis images et avis sur les produits, puis notification de rappel la veille des courses (date saisie à chaque fois).

Légende : ✅ fait · 🔨 en cours · ⏳ attend autre chose · ⬜ à faire

## Étape 1 — Base

| | Fonctionnalité | Notes |
| --- | --- | --- |
| ✅ | Comptes (courriel + mot de passe), foyer, invitations par code | |
| ✅ | Catalogue commun (72 produits), emplacements, catégories de budget | |
| ✅ | Inventaire par états (plein, bas, fini), quantité et seuil facultatifs, date de péremption | |
| ✅ | Première vérification guidée et mode Vérification | |
| ✅ | Liste de courses en temps réel, mode magasin hors ligne | |
| ✅ | Saisie manuelle (produits du catalogue ou propres au foyer) | |
| ✅ | Mise en ligne (Cloudflare Workers), installation sur iPhone | Mise à jour vérifiée à chaque retour dans l'app ; version affichée en bas de la page Foyer |
| ✅ | Tâche GitHub qui empêche la mise en pause de Supabase | Lundi et jeudi |
| ✅ | Refonte visuelle « Sauge » : style figé dans [design.md](design.md), icônes au trait, police embarquée | Validée sur iPhone le 2026-12-12 |
| 🔨 | Quantités précises avec unité par produit (remplace plein / bas / fini) | Migration testée ; à mettre en ligne |
| ⬜ | Notification de rappel la veille des courses | Web Push ; sur iPhone, seulement avec l'app installée ; date des courses saisie à chaque fois |

## Étape 2 — Argent

| | Fonctionnalité | Notes |
| --- | --- | --- |
| ⏳ | Reçus Super C, dépanneur, Dollarama, pharmacie | À photographier lors des prochaines courses |
| ⬜ | Tester Gemini sur le jeu de test | Critère : reçus qui passent le contrôle des totaux sans correction |
| ⬜ | Masquage automatique des données de paiement sur le téléphone | |
| ⬜ | Lecture des reçus (plusieurs photos, règles par enseigne, contrôle des totaux) | |
| ⬜ | Association automatique des lignes par code-barres et PLU | Les codes-barres de l'étape 3 servent déjà ici |
| ⬜ | Détection des magasins | |
| ⬜ | Achat rapide sans reçu | |
| ⬜ | Dépenses par catégorie, historique des prix | |
| ⬜ | Proposition de budget | Après 1 à 2 mois de reçus |

## Étape 3 — Confort (avancée avant l'étape 2)

| | Fonctionnalité | Notes |
| --- | --- | --- |
| ✅ | Scan des codes-barres : état du stock, plein / bas / fini, ajout à la liste, code tapé à la main | Testé sur iPhone le 2026-12-12. 35 codes connus d'avance grâce au reçu Maxi ; code inconnu → Open Food Facts puis choix du produit |
| ✅ | Formats des articles (2 L, 170 g…) | Saisis au scan ou trouvés dans Open Food Facts ; livres et onces converties |
| ✅ | Alertes de péremption dans l'app (bandeau « À consommer bientôt » de l'inventaire, date au scan) | La notification sur le téléphone viendra avec le rappel de l'étape 1 |
| ⬜ | Image des produits (aperçu) et avis de la famille (« on aime » / « à éviter » + commentaire) | Proposé le 2026-12-12 |
| ⏳ | Prix unitaires ($/kg, $/L) | Demande des prix : arrivent avec les reçus (étape 2) |
| ⏳ | Estimation du coût du panier | Idem |

## Étape 4 — Intelligence

| | Fonctionnalité | Notes |
| --- | --- | --- |
| ⬜ | Liste automatique selon la consommation | Demande quelques mois d'historique |
| ⬜ | Prédiction de la date des courses | |
| ⬜ | Comparaison des prix entre magasins | |
| ⬜ | Circulaires | Pas d'API officielle |

## Ménage

- Supprimer le foyer de test « 74 » (le vrai foyer est « 74 st jacques »).
