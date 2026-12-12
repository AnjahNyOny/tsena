# Architecture de l'app d'épicerie familiale

Dec 11, 2026 · @Anjah Rakotovao

## Contexte et problèmes

L'app sert à gérer l'épicerie de la maison : inventaire, liste de courses partagée et budget. Le but : ne plus acheter en double, ne plus rien oublier et tenir un budget.

- Les courses se font à intervalles irréguliers, les dépenses varient, et le budget est parfois dépassé.
- On achète des produits qu'on a déjà à la maison.
- On oublie des produits en pensant qu'il en reste.
- De petites courses dans d'autres magasins échappent au suivi.

Magasins principaux : Maxi Pintendre et Super C Sainte-Claire, plus de petits achats ailleurs.

## Besoins exprimés

Toute la maison utilise l'app en même temps, et toutes les fonctionnalités proposées sont retenues.

| Sujet | Choix |
| --- | --- |
| Utilisateurs | Toute la maison, synchronisée en temps réel |
| Mise à jour de l'inventaire | Les trois modes : photo du reçu, scan des codes-barres, saisie manuelle pour les achats imprévus |
| Budget | Pas encore défini : l'app le proposera à partir des dépenses réelles |
| Fonctionnalités en plus | Comparer les prix entre magasins, alertes de péremption, liste automatique selon la consommation, plan de repas |
| Scalabilité | Ouvrir l'app à d'autres familles plus tard, et pouvoir ajouter des fonctionnalités sans refonte |
| Stack technique | À choisir plus tard, selon ce qui convient le mieux au projet |

## Boucle principale

&#91;embedded content: boucle principale · 4 étapes et le suivi des dépenses\]

La liste mène aux courses ; la saisie après les courses remplit l'inventaire et enregistre les dépenses ; un stock bas renvoie le produit dans la liste.

## Inventaire et vérifications

L'inventaire est tenu à jour par des vérifications régulières plutôt qu'en notant chaque produit consommé.

- **Mode Vérification** : on passe zone par zone (frigo, congélateur, garde-manger) et on indique OK, bas ou fini pour chaque produit. Durée visée : 2 à 3 minutes.
- **Moment clé** : 1 jour avant de faire les courses. L'app envoie un rappel de vérification la veille de la sortie prévue (date choisie par la famille, ou prédite d'après vos habitudes) et affiche d'abord les produits qui risquent de manquer, pour que la liste soit juste au moment où ça compte.
- **Entre deux vérifications** : l'app estime le stock d'après la fréquence d'achat de chaque produit. Un bouton « fini » reste disponible pour les cas évidents.
- **Seuil minimum** : chaque produit a un seuil. Sous ce seuil, il passe automatiquement dans la liste de courses.
- **Anti-doublon** : quand on ajoute à la liste un produit déjà en stock, l'app l'affiche (« il en reste 2 au frigo »). En magasin, chaque article montre le stock de la maison.
- **Péremption** : une date facultative par produit déclenche une alerte avant l'expiration.

## Reçus, scan et catalogue de produits

Le reçu donne les prix et les dépenses ; le scan d'un produit relie une ligne abrégée du reçu à son code-barres, une seule fois par produit.

1. On photographie le reçu. Une IA de vision en tire le magasin, la date, les lignes et les prix (ex. « PC LAIT 2% 4L » à 6,49 $).
2. Pour chaque ligne inconnue, on scanne le produit. Le code-barres donne le nom complet et la photo, et l'app enregistre le lien entre l'abréviation et le produit.
3. Au reçu suivant, la ligne est reconnue automatiquement. Après quelques sorties de courses, il ne reste presque plus rien à scanner.
4. Les fruits et légumes au poids, sans code-barres, se choisissent dans une liste.
5. Les achats imprévus sans reçu s'entrent à la main.

Le catalogue a deux niveaux :

- **Produit générique** (ex. « Lait 2% 4L ») : c'est ce qui compte pour l'inventaire et la liste, quelle que soit la marque.
- **Article précis** (code-barres + marque) : c'est ce qui compte pour les prix.

Les abréviations des reçus sont reliées à l'article précis, par enseigne. Source possible pour les codes-barres : Open Food Facts, une base gratuite qui couvre les produits canadiens.

La lecture des reçus passe par une file d'attente traitée en arrière-plan, pour que l'app ne reste jamais bloquée.

## Magasins et petites courses

Les magasins ne sont pas codés en dur : l'app les détecte à partir des reçus, ce qui couvre aussi les petites courses ailleurs.

- **Détection** : l'IA lit l'en-tête du reçu (nom, adresse, numéros de taxes TPS/TVQ). L'app associe le reçu à un magasin connu ou en crée un nouveau, que l'on confirme une fois.
- **Deux niveaux** : l'enseigne (Maxi, Super C, Dollarama, Jean Coutu…) et la succursale (Maxi Pintendre). Les abréviations apprises valent pour toute l'enseigne.
- **Achat rapide sans reçu** : montant + magasin en 10 secondes, pour le dépanneur payé comptant.
- **Ce que ça donne** : dépenses par magasin, part des petites courses dans le total, ce qu'on achète habituellement à chaque endroit, et le prix d'un même produit d'un magasin à l'autre.

## Dépenses et budget

Le budget part des dépenses réelles : 1 à 2 mois de suivi, puis l'app propose un montant.

- **Phase de suivi** : les reçus et les achats rapides enregistrent toutes les dépenses, sans budget imposé.
- **Proposition** : l'app suggère un budget fondé sur la moyenne observée. Le budget se suit sur deux périodes (mois, semaine) à la fois : un montant par mois, découpé en objectifs par semaine.
- **Avant de partir** : l'app estime le coût du panier à partir des prix déjà payés (ex. « ≈ 92 $ au Super C »).
- **Comparaison des prix** : l'historique tiré des reçus permet de comparer un même produit d'un magasin à l'autre. Il n'existe pas d'API officielle pour les circulaires Maxi et Super C ; cette fonction viendra en dernier.

## Architecture modulaire et scalabilité

L'app est un monolithe modulaire : une seule application à déployer, découpée en modules qui communiquent par événements. Un module ne devient un service séparé que s'il en a vraiment besoin.

1. **Comptes et foyers** : inscription, invitations, rôles
2. **Catalogue partagé** : produits génériques, articles, enseignes, magasins, abréviations
3. **Inventaire** : stock, emplacements, vérifications, péremption
4. **Liste et courses** : liste, mode magasin, temps réel
5. **Reçus** : envoi des photos, file d'attente, lecture par IA, association aux produits
6. **Dépenses et budget** : achats, prix, budgets, statistiques
7. **Prédiction** : seuils, estimation de la consommation
8. **Repas** : recettes, plan de la semaine
9. **Notifications**

&#91;embedded content: événement « Reçu traité » · un émetteur, quatre modules qui réagissent\]

Les modules ne s'appellent pas directement : l'un annonce ce qui s'est passé, les autres réagissent. Une nouvelle fonctionnalité devient un module de plus qui écoute les événements existants.

### Scalabilité

- **Plusieurs foyers dès le départ** : chaque donnée privée est rattachée à un foyer ; ouvrir l'app à d'autres familles ne demande aucune refonte.
- **Catalogue partagé** : plus il y a de foyers, moins chacun doit scanner.
- **Reçus en arrière-plan** : une file d'attente traitée par des workers ; plus de volume = plus de workers.
- **Fichiers à part** : les photos vont dans un stockage dédié, pas dans la base.
- **Serveur sans état** : le temps réel passe par un système de messages (pub/sub), ce qui permet plusieurs serveurs en parallèle.

### Fiabilité du catalogue partagé

- Une association abréviation → article reste privée au foyer qui l'a faite, jusqu'à ce que 2 foyers l'aient confirmée.
- Les prix partagés sont anonymes, sans lien avec un foyer.

## Modèle de données

Chaque donnée est soit privée à un foyer, soit partagée par tous les foyers dans le catalogue commun.

| Table | Rôle | Portée |
| --- | --- | --- |
| `households` | Foyers | Privé |
| `users` | Membres d'un foyer, avec rôle (admin, membre) | Privé |
| `generic_products` | Produits génériques (« Lait 2% 4L ») | Partagé |
| `items` | Articles précis : code-barres, marque, lien vers le produit générique | Partagé |
| `chains` | Enseignes (Maxi, Super C…) | Partagé |
| `stores` | Succursales, rattachées à une enseigne | Partagé |
| `receipt_aliases` | Abréviation de reçu → article, par enseigne, avec nombre de confirmations | Partagé après confirmation |
| `inventory_items` | Stock : quantité, emplacement, date de péremption, seuil minimum | Privé |
| `inventory_checks` | Vérifications d'inventaire et leurs résultats | Privé |
| `shopping_list_items` | Liste : produit, quantité, statut, ajouté par, origine (manuel, auto, repas) | Privé |
| `trips` | Sorties de courses : magasin, date, total, photo du reçu | Privé |
| `receipt_lines` | Lignes de reçu : article, quantité, prix unitaire | Privé |
| `price_observations` | Prix observés, anonymisés | Partagé |
| `recipes`, `meal_plans` | Recettes et plan de repas | Privé |
| `budgets` | Budget par période | Privé |

Les photos de reçus sont rangées dans un stockage de fichiers dédié, pas dans la base de données.

## Rôle de Google Colab

Colab sert de laboratoire d'expérimentation, pas de serveur : ses sessions s'arrêtent après un temps, donc l'app ne peut pas en dépendre. Les crédits de l'abonnement Google AI Pro servent à :

- analyser les dépenses une fois quelques mois de reçus accumulés ;
- prototyper et améliorer la prédiction des produits qui vont manquer ;
- tester la lecture d'une série de reçus avant de l'intégrer à l'app.

En production, la prédiction reste un calcul simple qui tourne sur le serveur de l'app, sans carte graphique.

## Ordre de développement

On construit en quatre étapes, du plus utile au plus fragile ; les circulaires viennent en dernier.

1. **Base** : comptes et foyers, temps réel, catalogue, inventaire, mode Vérification, liste de courses, saisie manuelle, mode magasin.
2. **Argent** : lecture des reçus, détection des magasins, achat rapide sans reçu, dépenses, historique des prix, proposition de budget.
3. **Confort** : scan des codes-barres et association aux abréviations, alertes de péremption par notification.
4. **Intelligence** : liste automatique selon la consommation, plan de repas, circulaires.

## Décisions en suspens

- [ ] Choisir la stack technique (front, back, base de données, temps réel, hébergement) selon les besoins du projet.
- [ ] Choisir le service d'IA pour lire les reçus.
