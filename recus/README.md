# Reçus de référence

Les vrais reçus de la famille, servant à concevoir la lecture automatique et à tester les services d'IA.

```
recus/
├── photos/            photos originales
├── transcriptions/    transcription de référence de chaque reçu (JSON)
└── abreviations.csv   abréviations observées → produit supposé
```

## Ajouter un reçu

1. Copier la ou les photos dans `photos/` avec le nom `AAAA-MM-JJ-enseigne-succursale.jpg`. Pour un reçu en plusieurs photos, ajouter `-1`, `-2`… dans l'ordre de lecture (haut en premier).
2. Écrire la transcription dans `transcriptions/AAAA-MM-JJ-enseigne-succursale.json` (format ci-dessous).
3. Lancer `python3 scripts/verifier_recus.py` depuis la racine du projet : chaque reçu doit afficher ✓.
4. Ajouter les nouvelles abréviations dans `abreviations.csv`.
5. Noter les nouveaux constats dans [`docs/analyse-recus.md`](../docs/analyse-recus.md).

**Encore recherchés** : Super C Sainte-Claire, dépanneur, Dollarama, pharmacie, reçu électronique.

## Format des transcriptions

La structure suit la table `receipt_lines` du [modèle de données](../docs/architecture.md#modèle-de-données). Champs principaux :

| Champ | Contenu |
| --- | --- |
| `store` | Enseigne, succursale, numéro de magasin, adresse, numéros TPS/TVQ |
| `date`, `time` | Date ISO (`AAAA-MM-JJ`) et heure |
| `lines[]` | Lignes du reçu, dans l'ordre d'impression |
| `subtotal`, `taxes[]`, `total` | Pied du reçu ; chaque taxe avec son taux, sa base et son montant |
| `item_count` | « Nombre d'articles » imprimé |
| `savings` | Économies annoncées par le reçu |

Chaque ligne a un `type` :

- **`item`** : `raw_text`, `code` + `code_type` (`upc`, `ean`, `plu`, `internal` ou `null`), `quantity`, `unit` (`each` ou `kg`), `unit_price`, `line_total`, `flags` (marqueurs de taxe), `department`. Champs facultatifs : `gross_weight` et `tare` (pesée), `promo` + `regular_unit_price` + `promo_limit`, `discount` + `discount_included` (rabais déjà compris dans le prix, comme chez IGA).
- **`discount`** : rabais imprimé sur sa propre ligne et soustrait (comme chez Maxi). `line_total` négatif, `applies_to_line` = indice de l'article concerné.
- **`deposit`** : consigne. `applies_to_line` = indice de l'article concerné.

Règle de base : **la somme des `line_total` de toutes les lignes donne le sous-total**.

## Confidentialité

Les photos contiennent les 4 derniers chiffres d'une carte, des noms d'employés et des codes de concours. Les transcriptions n'en reprennent rien. Si le projet est un jour publié (dépôt Git public, par exemple), exclure le dossier `photos/`.
