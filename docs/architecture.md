# Architecture de l'app d'épicerie familiale

Version 2 · 11 décembre 2026 · Anjah Rakotovao

Révision de la [version 1](archive/architecture-v1-2026-12-11.md) après la revue de conception et l'analyse des premiers reçus ([analyse-recus.md](analyse-recus.md)). Les décisions et leurs raisons sont dans [decisions.md](decisions.md).

## Contexte et problèmes

L'app sert à gérer l'épicerie de la maison : inventaire, liste de courses partagée et budget. Le but : ne plus acheter en double, ne plus rien oublier et tenir un budget.

- Les courses se font à intervalles irréguliers, les dépenses varient, et le budget est parfois dépassé.
- On achète des produits qu'on a déjà à la maison.
- On oublie des produits en pensant qu'il en reste.
- De petites courses dans d'autres magasins échappent au suivi.

Magasins connus :

| Magasin | Enseigne | Rôle | Reçus analysés |
| --- | --- | --- | --- |
| Maxi Pintendre (#7976) | Maxi (Loblaw) | Principal | 1 |
| Super C Sainte-Claire | Super C (Metro) | Principal | 0 |
| IGA Coop St-Anselme (#8299) | IGA (Sobeys) | Occasionnel | 1 |

D'autres petits achats ont lieu ailleurs (dépanneur, Dollarama, pharmacie).

## Besoins exprimés

| Sujet | Choix |
| --- | --- |
| Utilisateurs | Toute la maison, synchronisée en temps réel |
| Mise à jour de l'inventaire | Photo du reçu, scan des codes-barres, saisie manuelle pour les achats imprévus |
| Budget | Pas encore défini : l'app le proposera à partir des dépenses réelles |
| Fonctionnalités en plus | Comparer les prix entre magasins, alertes de péremption, liste automatique selon la consommation |
| Hors périmètre | Plan de repas (retiré, voir [decisions.md](decisions.md)) |
| Scalabilité | Ouvrir l'app à d'autres familles plus tard, sans refonte |
| Stack technique | À trancher ; piste privilégiée plus bas |

## Boucle principale

```mermaid
flowchart LR
    V[Vérification<br/>la veille des courses] --> L[Liste de courses]
    L --> C[Courses<br/>mode magasin]
    C --> S[Saisie<br/>reçu, achat rapide, manuel]
    S --> I[Inventaire]
    S --> D[Dépenses et prix]
    I -- stock bas --> L
```

La liste mène aux courses ; la saisie après les courses remplit l'inventaire et enregistre les dépenses ; un stock bas renvoie le produit dans la liste.

## Inventaire et vérifications

L'inventaire est tenu à jour par des vérifications régulières plutôt qu'en notant chaque produit consommé.

- **États de stock** : chaque produit est **plein**, **bas** ou **fini**. Une quantité est facultative, réservée aux produits où elle compte vraiment (œufs, conserves). Sinon la vérification redevient un comptage et ne tient plus en 3 minutes.
- **Emplacements** : frigo, congélateur, garde-manger… Chaque produit a un emplacement par défaut dans le foyer, utilisé pour ranger ce qui arrive d'un reçu.
- **Mode Vérification** : on passe emplacement par emplacement et on indique plein, bas ou fini pour chaque produit. Durée visée : 2 à 3 minutes.
- **Moment clé** : 1 jour avant les courses. L'app envoie un rappel la veille de la sortie prévue et affiche d'abord les produits qui risquent de manquer.
- **Première vérification guidée** : au démarrage, une liste de produits courants à cocher remplit l'inventaire initial. Les premiers reçus complètent ensuite le catalogue du foyer. Sans ça, il faudrait tout saisir avant que l'app serve.
- **Entre deux vérifications** : l'app estime le stock d'après la fréquence d'achat. Un bouton « fini » reste disponible pour les cas évidents.
- **Seuil** : sous le seuil (état « bas » ou quantité minimale), le produit passe automatiquement dans la liste.
- **Anti-doublon** : quand on ajoute un produit déjà en stock, l'app l'affiche (« il en reste au frigo »). En magasin, chaque article montre l'état du stock à la maison.
- **Péremption** : une date facultative par produit déclenche une alerte avant l'expiration.

## Liste et mode magasin

- Liste partagée en temps réel entre les membres du foyer.
- **Hors ligne** : le réseau est souvent mauvais dans les épiceries. Cocher la liste fonctionne sans connexion et se synchronise ensuite. Si deux personnes cochent le même article, le dernier état gagne et l'historique garde qui a fait quoi.
- Chaque article indique son origine : manuel, automatique (stock bas) ou vérification.

## Reçus et catalogue de produits

### Lecture d'un reçu

1. On photographie le reçu, en **une ou plusieurs photos** pour un long reçu. L'app assemble les photos dans l'ordre et supprime les lignes en double au raccord.
2. Une IA de vision extrait l'en-tête (magasin, date), chaque ligne (texte, code, quantité, unité, prix unitaire, rabais, consigne, marqueurs de taxe, rayon) et le pied (sous-total, taxes, total, nombre d'articles).
3. **Règles par enseigne** : la lecture applique les règles propres à l'enseigne, par exemple « rabais déjà inclus dans le prix » chez IGA, ou « rabais à soustraire » chez Maxi. Voir le tableau dans [analyse-recus.md](analyse-recus.md#règles-de-lecture-par-enseigne).
4. **Contrôle des totaux** : somme des lignes = sous-total, sous-total + taxes = total, quantités = nombre d'articles. Si tout concorde, le reçu est accepté ; sinon, l'app demande de revoir les lignes en cause.
5. **Association de chaque ligne à un produit**, du plus automatique au plus manuel :
   1. **code UPC imprimé** (Maxi) → article précis, via Open Food Facts la première fois ;
   2. **code PLU** (fruits et légumes) → produit générique, par une table partagée ;
   3. **correspondance déjà apprise** pour ce texte dans cette enseigne ;
   4. sinon, **choix d'un produit générique dans une liste**, avec des suggestions. Le scan du code-barres est proposé en complément pour obtenir la marque et le format.
6. Les taxes sont **lues sur le reçu, jamais recalculées**.
7. Les achats imprévus sans reçu s'entrent à la main.

La lecture se fait en arrière-plan : l'app ne reste jamais bloquée et prévient quand le reçu est prêt. La photo d'origine est conservée pour pouvoir relire un reçu si l'outil d'IA change. Rien du bloc de paiement (numéro de carte, autorisation) n'est extrait.

### Catalogue à deux niveaux

- **Produit générique** (ex. « Lait 3,25 % ») : c'est ce qui compte pour l'inventaire, la liste et la catégorie de budget, quelle que soit la marque.
- **Article précis** (code-barres, marque, **format** : 4 L, 170 g, 10 lb) : c'est ce qui compte pour les prix.

Le **prix unitaire** ($/L, $/kg, $/unité) se calcule à partir du format de l'article. La comparaison de prix se fait **au niveau générique, en prix unitaire** : les marques maison diffèrent d'une enseigne à l'autre (PC et Sans nom chez Maxi, Compliments chez IGA), donc le même code-barres n'existe pas partout.

Open Food Facts sert de source pour les codes-barres. Sa couverture des marques maison québécoises est inégale : la saisie manuelle est une solution de repli normale, pas une exception.

## Magasins et petites courses

Les magasins ne sont pas codés en dur : l'app les détecte à partir des reçus.

- **Détection** : l'IA lit l'en-tête (nom, numéro de magasin, adresse, numéros TPS/TVQ). L'app associe le reçu à un magasin connu ou en crée un nouveau, que l'on confirme une fois. Le numéro de TPS aide mais n'est pas une clé fiable (les franchises ont le leur).
- **Deux niveaux** : l'enseigne (Maxi, Super C, IGA, Dollarama…) et la succursale (Maxi Pintendre). Les correspondances apprises et les règles de lecture valent pour toute l'enseigne.
- **Achat rapide sans reçu** : montant + magasin + catégorie en 10 secondes, pour le dépanneur payé comptant.
- **Ce que ça donne** : dépenses par magasin, part des petites courses dans le total, ce qu'on achète habituellement à chaque endroit.

## Dépenses et budget

Le budget part des dépenses réelles : 1 à 2 mois de suivi, puis l'app propose un montant.

- **Catégories** : alimentation, maison, hygiène… attachées au produit générique (le rayon imprimé ne suffit pas : le papier hygiénique est au rayon épicerie chez Maxi). Un achat chez Jean Coutu ou Dollarama ne fausse donc pas le budget alimentaire.
- **Phase de suivi** : les reçus et les achats rapides enregistrent toutes les dépenses, sans budget imposé.
- **Proposition** : l'app suggère un budget fondé sur la moyenne observée, suivi par mois et découpé en objectifs par semaine.
- **Prix normal et prix payé** : chaque ligne garde le prix normal, le rabais et le prix payé. Les économies sont suivies, et les prix en promotion ne faussent pas l'historique.
- **Avant de partir** : l'app estime le coût du panier à partir des prix déjà payés (ex. « ≈ 92 $ au Super C »).
- **Comparaison des prix** : au niveau générique, en prix unitaire, hors promotions. Les produits à prix réglementé (lait) sont exclus. Il n'existe pas d'API officielle pour les circulaires ; elles viennent en dernier.

## Architecture modulaire

L'app est un monolithe modulaire : une seule application à déployer, découpée en modules qui communiquent par **événements internes**, sans système de messages externe. Un module ne devient un service séparé que s'il en a vraiment besoin.

1. **Comptes et foyers** : inscription, invitations, rôles
2. **Catalogue** : produits génériques, articles, formats, PLU, catégories, enseignes, magasins, correspondances
3. **Inventaire** : états de stock, emplacements, vérifications, péremption
4. **Liste et courses** : liste, mode magasin hors ligne, temps réel
5. **Reçus** : photos, lecture par IA, règles par enseigne, contrôle des totaux, association aux produits
6. **Dépenses et budget** : achats, prix, catégories, budgets, statistiques
7. **Prédiction** : seuils, estimation de la consommation
8. **Notifications**

```mermaid
flowchart LR
    R[Reçus] -- « Reçu traité » --> I[Inventaire<br/>met le stock à plein]
    R -- « Reçu traité » --> D[Dépenses<br/>enregistre l'achat et les prix]
    R -- « Reçu traité » --> L[Liste<br/>coche ce qui a été acheté]
    R -- « Reçu traité » --> P[Prédiction<br/>met à jour la fréquence d'achat]
```

Les modules ne s'appellent pas directement : l'un annonce ce qui s'est passé, les autres réagissent. Une nouvelle fonctionnalité devient un module de plus qui écoute les événements existants.

### Scalabilité : ce qu'on fait maintenant, ce qui attend

**Dès maintenant**, parce que c'est presque gratuit au départ et très coûteux à ajouter plus tard :
- chaque donnée privée porte un `household_id`, et l'accès est filtré par foyer ;
- les photos vont dans un stockage de fichiers dédié, pas dans la base ;
- les modules restent séparés dans le code.

**Plus tard**, à l'ouverture à d'autres familles :
- catalogue partagé entre foyers, avec une correspondance texte → article qui ne devient publique qu'après confirmation par 2 foyers ;
- prix partagés anonymisés ;
- workers séparés pour la lecture des reçus ;
- système de messages (pub/sub) pour faire tourner plusieurs serveurs.

## Modèle de données

Chaque donnée est privée à un foyer, ou partagée dans le catalogue commun.

| Table | Rôle | Portée |
| --- | --- | --- |
| `households` | Foyers | Privé |
| `users` | Membres d'un foyer, avec rôle (admin, membre) | Privé |
| `locations` | Emplacements : frigo, congélateur, garde-manger… | Privé |
| `categories` | Catégories de budget : alimentation, maison, hygiène… | Partagé |
| `generic_products` | Produits génériques (« Lait 3,25 % »), catégorie, unité de référence (L, kg, unité), prix réglementé oui/non | Partagé |
| `items` | Articles précis : code-barres (normalisé à 14 chiffres), nom, marque, format (quantité + unité), lien vers le produit générique, origine (reçu, Open Food Facts, saisie) | Commun (ajouté par migration) ou propre au foyer, prioritaire |
| `plu_codes` | Code PLU → produit générique | Partagé |
| `chains` | Enseignes, avec leurs règles de lecture (rabais inclus ou non, codes imprimés…) | Partagé |
| `stores` | Succursales : enseigne, numéro de magasin, adresse, numéros TPS/TVQ | Partagé |
| `receipt_aliases` | Enseigne + code ou texte abrégé → article ou produit générique, avec nombre de confirmations | Privé, puis partagé après confirmation |
| `inventory_items` | Produit dans le foyer : état (plein, bas, fini), quantité facultative, emplacement, seuil, date de péremption | Privé |
| `inventory_checks` | Vérifications d'inventaire et leurs résultats | Privé |
| `shopping_list_items` | Liste : produit, quantité, statut, ajouté par, origine (manuel, auto, vérification) | Privé |
| `trips` | Sorties de courses : magasin, date, sous-total, taxes, total, source (reçu, achat rapide, manuel), statut du contrôle (concorde, à revoir) | Privé |
| `receipt_images` | Photos d'un reçu, dans l'ordre, avec leur emplacement de stockage | Privé |
| `receipt_lines` | Type (article, rabais, consigne), texte brut, code et type de code (UPC, PLU, interne), quantité, unité, prix unitaire, prix normal, rabais, total de la ligne, marqueurs de taxe, rayon, produit associé | Privé |
| `price_observations` | Prix observés : article ou produit générique, magasin, date, prix unitaire normalisé, promotion oui/non | Partagé, anonymisé |
| `budgets` | Budget par période, éventuellement par catégorie | Privé |

Le format JSON des transcriptions de référence ([`recus/README.md`](../recus/README.md)) suit la structure de `receipt_lines`.

## Rôle de Google Colab

Colab sert de laboratoire, pas de serveur : ses sessions s'arrêtent après un temps, donc l'app ne peut pas en dépendre. Les crédits de l'abonnement Google AI Pro servent à :

- **comparer les services d'IA de lecture de reçus** sur le jeu de test (`recus/`), avec le contrôle des totaux comme critère ;
- analyser les dépenses une fois quelques mois de reçus accumulés ;
- prototyper la prédiction des produits qui vont manquer.

En production, la prédiction reste un calcul simple qui tourne sur le serveur de l'app, sans carte graphique.

## Ordre de développement

Quatre étapes, du plus utile au plus fragile. L'avancement est suivi dans [feuille-de-route.md](feuille-de-route.md).

1. **Base** : comptes et foyers (`household_id` partout), catalogue (produits génériques, emplacements, catégories), inventaire par états, mode Vérification avec première vérification guidée, liste de courses en temps réel, mode magasin hors ligne, saisie manuelle.
2. **Argent** : lecture des reçus (plusieurs photos, règles par enseigne, contrôle des totaux), association automatique par UPC et PLU, sinon choix d'un produit générique dans une liste ; détection des magasins, achat rapide sans reçu, dépenses par catégorie, historique des prix, proposition de budget.
3. **Confort** : scan des codes-barres (surtout pour les enseignes sans code sur le reçu, comme IGA), formats et prix unitaires, estimation du coût du panier, alertes de péremption.
4. **Intelligence** : liste automatique selon la consommation, prédiction de la date des courses, comparaison des prix entre magasins, circulaires.

## Stack technique

Tout est gratuit. Les raisons sont dans [decisions.md](decisions.md#2026-12-11--stack-technique).

| Couche | Choix |
| --- | --- |
| App | PWA en React + TypeScript + Vite (`vite-plugin-pwa`), installée sur l'écran d'accueil des iPhone (Safari) et du Samsung (Chrome) |
| Hors ligne | Cache et file de changements dans le stockage du téléphone, envoyés au retour du réseau ou à l'ouverture |
| Scan | ZXing (bibliothèque JS) |
| Backend | Supabase gratuit : Postgres avec sécurité par ligne (`household_id`), authentification, temps réel, stockage des photos, Edge Functions, `pg_cron` |
| Lecture des reçus | Masquage des données de paiement sur le téléphone (au mieux), puis Edge Function → API Gemini (quota gratuit) |
| Notifications | Web Push depuis une Edge Function, rappels planifiés par `pg_cron` |
| Hébergement | Cloudflare Workers (fichiers statiques), déployé depuis GitHub ; tâche GitHub Actions deux fois par semaine pour éviter la mise en pause de Supabase |
| Expérimentation | Python dans Google Colab |

Limites gratuites à surveiller : 0,5 Go de base, 1 Go de stockage, mise en pause après une semaine sans activité.

## Décisions en suspens

- [ ] Prototyper le masquage automatique des données de paiement (étape 2).
- [ ] Confirmer Gemini sur le jeu de test ; critère = pourcentage de reçus qui passent le contrôle des totaux sans correction.
- [ ] Compléter les règles de lecture avec des reçus Super C, dépanneur, Dollarama et pharmacie.
- [x] Définir la liste de départ des catégories de budget et des produits courants pour la première vérification.
