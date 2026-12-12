# Journal des décisions

Chaque décision avec sa date et sa raison. Les plus récentes en haut.

## 2026-12-11 — Après l'analyse des premiers reçus (Maxi, IGA)

| Décision | Raison |
| --- | --- |
| Les correspondances de reçu se cherchent d'abord par code (UPC, PLU), puis par texte abrégé | Maxi imprime le code UPC de chaque article et le PLU des fruits et légumes ; IGA n'imprime que du texte |
| Le scan des codes-barres devient un complément, utile surtout pour les enseignes sans code sur le reçu | Chez Maxi, le reçu seul identifie les produits emballés |
| Table partagée PLU → produit générique | Les codes PLU sont standards dans tous les magasins |
| Règles de lecture propres à chaque enseigne | Les rabais sont déjà inclus dans le prix chez IGA, mais à soustraire chez Maxi |
| Chaque ligne garde prix normal, rabais et prix payé ; les prix en promotion sont marqués | Ne pas comparer un prix soldé à un prix normal |
| Plusieurs photos par reçu | Le reçu Maxi de 71 articles a demandé deux photos |
| Contrôle automatique des totaux après chaque lecture | Les reçus contiennent de quoi vérifier leur propre lecture (sous-total, taxes, nombre d'articles, économies) |
| Les taxes sont lues sur le reçu, jamais recalculées | Les marqueurs et montants varient selon le magasin |
| La catégorie de budget est attachée au produit générique, pas au rayon imprimé | Papier hygiénique au rayon épicerie, Vache qui rit au rayon viande |
| Les produits à prix réglementé sont exclus de la comparaison de prix | Le lait coûte 8,53 $ au Maxi comme à l'IGA |
| Rien du bloc de paiement n'est extrait | Les reçus contiennent les derniers chiffres de la carte et des noms d'employés |

## 2026-12-11 — Revue de la version 1 de l'architecture

| Décision | Raison |
| --- | --- |
| `household_id` sur chaque donnée privée dès le départ ; catalogue partagé entre foyers, prix anonymes, workers et pub/sub reportés | Ces mécanismes ne servent qu'avec beaucoup de foyers ; seul le `household_id` est difficile à ajouter après coup |
| Événements internes à l'application, sans système de messages externe | Suffisant pour un monolithe modulaire |
| Stock par états (plein, bas, fini), quantité facultative | La vérification doit tenir en 2 à 3 minutes, sans compter |
| Table d'emplacements, emplacement par défaut par produit | Savoir où ranger ce qui arrive d'un reçu |
| Format et unité sur les articles ; comparaison de prix au niveau générique, en prix unitaire | Les marques maison diffèrent d'une enseigne à l'autre |
| Catégories de budget (alimentation, maison, hygiène…) | Les achats en pharmacie ou chez Dollarama ne doivent pas fausser le budget alimentaire |
| Mode magasin hors ligne | Le réseau est souvent mauvais dans les épiceries |
| À l'étape 2, une ligne de reçu peut être associée directement à un produit générique | La version 1 faisait dépendre l'étape 2 du scan, prévu seulement à l'étape 3 |
| Première vérification guidée à partir de produits courants | Éviter de tout saisir avant que l'app soit utile |
| Open Food Facts avec saisie manuelle comme repli normal | Couverture inégale des marques maison québécoises |
| Plan de repas retiré du périmètre | C'est un produit à part entière qui disperserait l'effort |

## En attente

- Stack technique : piste Supabase + PWA, à confirmer.
- Service d'IA pour les reçus : à choisir avec le jeu de test.
- Reçus Super C, dépanneur, Dollarama, pharmacie : à fournir lors des prochaines courses.
