# Analyse des reçus réels

Dernière mise à jour : 11 décembre 2026

Ce que les vrais reçus de la famille nous apprennent pour l'architecture. Les transcriptions se trouvent dans [`recus/transcriptions/`](../recus/transcriptions/) ; les abréviations observées dans [`recus/abreviations.csv`](../recus/abreviations.csv).

## Reçus analysés

| Date | Magasin | Total | Articles | Photos | Contrôle des totaux |
| --- | --- | --- | --- | --- | --- |
| 2026-10-25 | IGA Coop St-Anselme (#8299) | 81,27 $ | 11 | 1 | ✓ |
| 2026-12-11 | Maxi Pintendre (#7976) | 337,97 $ | 71 | 2 (chevauchement) | ✓ |

**Il manque encore** : Super C Sainte-Claire (magasin principal), un dépanneur, Dollarama ou une pharmacie, et un reçu électronique si possible.

## Constats

### 1. Maxi imprime le code-barres de chaque article

`05150041042  FIVE ROSES` : le code UPC figure sur la ligne, **sans son chiffre de contrôle** (11 ou 12 chiffres). Il faut le recalculer avant de chercher dans Open Food Facts.

- Les articles pesés ou tranchés en magasin ont un **code interne** de 7 chiffres (`2279190 MSTRO CAPICOLLE`) qu'aucune base publique ne connaît.
- **Conséquence** : chez Maxi, le scan des produits devient presque inutile. Le reçu seul suffit à identifier les produits emballés.

### 2. Les fruits et légumes ont des codes PLU standards

`4048 LIME`, `4087 TOMATES ROMA`, `4819 MANIOC` : les codes PLU sont les mêmes partout. Une table PLU → produit générique, remplie une fois, sert à toutes les enseignes qui les impriment.

### 3. IGA n'imprime aucun code

Seulement des abréviations (`COMP HUILE DE CANOLA`, `QUEB LAIT 3.25% SAC`). Pour IGA, le scan du produit (ou le choix dans une liste) reste nécessaire la première fois. Les abréviations ne sont même pas constantes : Hellmann's s'écrit `HELM` et `HELL` sur le même reçu.

### 4. Les rabais ne fonctionnent pas pareil selon l'enseigne

| | IGA | Maxi |
| --- | --- | --- |
| Forme | `RABAIS SUR LE PRIX COURANT: $1.80` sous l'article | Ligne négative à part : `ARCP: ($5.00)  -2.01` |
| Prix de l'article | **Déjà réduit** : la ligne de rabais est informative | Prix normal, **le rabais se soustrait** |
| Prix normal | Prix affiché + rabais | Parfois imprimé : `$4.97 lmt 8, $7.00 ch` (promo limitée à 8, prix normal 7,00 $) |

Soustraire un rabais IGA le compterait deux fois. Il faut des **règles de lecture par enseigne**, et distinguer **prix normal, prix payé et rabais** pour ne pas comparer un prix en promotion à un prix normal.

### 5. Une ligne peut tenir sur plusieurs lignes imprimées

- **Quantité** : `(2)05590005509 PRIMO ROTINI` puis `2 @ $2.19` → `4.38`.
- **Au poids avec tare** : `0.685 kg Brut / -0.005 kg Tare = 0.680 kg Net @ $8.80/kg` → `5.98`.
- **Articles répétés** : IGA imprime deux fois `SDF PAIN PARISIEN PR` au lieu d'une quantité de 2.
- **Consigne** : `+DEP PET $0.60`, rattachée à l'article précédent et non taxée.

### 6. Les taxes se lisent, elles ne se calculent pas

Marqueurs par ligne : `FP` chez IGA (F = TPS, P = TVQ), `F` chez Maxi. Sur le reçu Maxi, seule la TPS a été facturée sur le papier hygiénique (0,70 $ sur 14,00 $), sans TVQ. L'app doit **reprendre les montants du reçu** sans les recalculer.

### 7. Un long reçu demande plusieurs photos

Le reçu Maxi tient sur deux photos qui se chevauchent (des oranges au gingembre). Il faut **plusieurs photos par reçu**, dans l'ordre, et supprimer les lignes en double au raccord.

### 8. Le reçu permet de vérifier sa propre lecture

Sur les deux reçus :
- somme des lignes (rabais et consignes compris) = sous-total ;
- sous-total + taxes = total ;
- somme des quantités = « Nombre d'articles » (un article au poids compte pour 1) ;
- rabais imprimés = économies annoncées.

C'est un **contrôle automatique gratuit**. Si tout concorde, le reçu est accepté sans intervention ; sinon, l'app demande de revoir les lignes en cause. Le script [`scripts/verifier_recus.py`](../scripts/verifier_recus.py) applique déjà ces contrôles aux transcriptions. C'est aussi le critère pour choisir le service d'IA : le pourcentage de reçus qui passent le contrôle sans correction.

### 9. Le rayon imprimé aide, mais ne suffit pas pour le budget

Maxi : `21-EPICERIE`, `22-PRODUITS LAITIERS`, `35-CHARCUTERIE`… IGA : `EPICERIE`, `VIANDE`, `BOULANGERIE`. Mais le papier hygiénique est au rayon épicerie, et La Vache qui rit au rayon viande. La catégorie de budget doit être attachée au **produit générique**.

### 10. Le format est rarement imprimé

On voit parfois `POMME TERRE 10LB` ou `ST-PAULIN - 170`, mais la plupart des lignes n'ont pas de format. Le prix unitaire ($/L, $/kg) dépend du catalogue : code-barres chez Maxi, format demandé une fois par abréviation chez IGA.

### 11. Même produit, abréviations différentes selon l'enseigne

| Produit | Maxi | IGA |
| --- | --- | --- |
| La Vache qui rit | `VACHE RIT ORG` (11,50 $) | `VACH FROM ORIGINAL` (8,49 $, rabais inclus) |
| Mayonnaise Hellmann's | `H REAL MAYO` (9,49 $) | `HELM VRAIE MAYO` (6,99 $, rabais inclus) |
| Lait Québon 3,25 % | `QUEBON LAIT HOMO` (8,53 $) | `QUEB LAIT 3.25% SAC` (8,53 $) |

Les formats ne sont pas connus : ces prix ne sont pas encore comparables. Le lait coûte le même prix partout, parce que son prix est **réglementé au Québec** : la comparaison de prix doit pouvoir ignorer ces produits.

### 12. Les dates changent de format

`10/25/2026` (mois/jour/année) chez IGA ; `26/12/11` (année/mois/jour) dans le bloc de paiement Maxi, mais `2026/12/11` en pied de reçu. Demander à l'IA une date ISO et la contrôler : jamais dans le futur, et proche de la date de la photo.

### 13. Identifier le magasin

- L'en-tête suffit : `MAXI PINTENDRE(#7976)` + adresse ; `IGA COOP ST-ANSELME` + adresse + téléphone.
- Le numéro de magasin est imprimé : Maxi `#7976`, IGA `Magasin 8299`.
- Le numéro de TPS aide, mais ce n'est pas une clé fiable : un IGA Coop est une franchise qui a son propre numéro.

### 14. Données personnelles sur les reçus

4 derniers chiffres de la carte, prénom de la caissière, nom du gérant, code de concours. L'app ne garde que les champs utiles et rien du bloc de paiement. Les photos restent accessibles au seul foyer.

## Préfixes de marque observés

| Préfixe | Marque | Enseigne |
| --- | --- | --- |
| `PC` | Le Choix du Président | Maxi (Loblaw) |
| `SN` | Sans nom | Maxi |
| `NN` | No Name | Maxi |
| `COMP` | Compliments | IGA (Sobeys) |
| `GRGI` | Green Giant | Maxi |
| `LACT` | Lactantia | Maxi |
| `QUEB` / `QUEBON` | Québon | IGA / Maxi |
| `HELM` / `HELL` / `H` | Hellmann's | IGA / IGA / Maxi |

## Règles de lecture par enseigne

| Règle | Maxi | IGA | Super C |
| --- | --- | --- | --- |
| Code UPC sur la ligne | Oui, sans chiffre de contrôle | Non | ? |
| PLU des fruits et légumes | Oui | Non | ? |
| Rabais | Ligne négative à soustraire | Inclus dans le prix, ligne informative | ? |
| Prix normal en promo | Parfois (`$x lmt n, $y ch`) | Prix + rabais | ? |
| Quantité | `(n)code` + `n @ $prix` | Ligne répétée | ? |
| Consigne | Non observée | `+DEP PET` | ? |
| Marqueurs de taxe | `F` (TPS) | `F` (TPS), `P` (TVQ) | ? |
| Rayons | Numérotés (`21-EPICERIE`) | Nommés (`EPICERIE`) | ? |
| Format de date | `AA/MM/JJ` et `AAAA/MM/JJ` | `MM/JJ/AAAA` | ? |
