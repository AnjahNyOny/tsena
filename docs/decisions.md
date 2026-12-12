# Journal des décisions

Chaque décision avec sa date et sa raison. Les plus récentes en haut.

## 2026-12-12 — Rappel la veille des courses

| Décision | Raison |
| --- | --- |
| Date des prochaines courses choisie en haut de la liste, d'un toucher parmi les 7 jours suivants (ou une autre date), commune au foyer | Les courses changent de jour chaque semaine ; n'importe qui peut la saisir pour tout le monde |
| Rappel la veille à 18 h par défaut (heure du Québec), heure commune réglable dans Foyer | Assez tôt pour vérifier le frigo et le garde-manger le soir même |
| Une date choisie après le moment du rappel ne déclenche pas de notification | La personne est déjà dans l'app ; un rappel manqué n'est pas envoyé le jour même |
| Rappel activé téléphone par téléphone dans Foyer ; un téléphone reçoit le rappel d'un seul foyer | L'autorisation des notifications se donne sur chaque téléphone ; sur iPhone, seulement depuis l'app installée sur l'écran d'accueil |
| La notification compte les articles de la liste et les produits à consommer bientôt, et ouvre « Vérifier » | Le moment clé de l'architecture : vérifier la veille ; c'est aussi la notification de péremption promise |
| Envoi par une fonction Edge appelée chaque heure par `pg_cron`, sans clé ; la base marque chaque rappel envoyé | Gratuit ; un appel en trop n'envoie rien de plus, donc pas de secret à ranger dans la base |
| Clé privée des notifications (VAPID) seulement dans les secrets de la fonction Edge ; la clé publique est dans l'app | Comme les autres secrets, jamais dans le dépôt ; en cas de perte, une nouvelle paire oblige chaque téléphone à réactiver le rappel |

## 2026-12-12 — Images et avis des produits

| Décision | Raison |
| --- | --- |
| Images et avis attachés à l'article précis (code-barres), propres à chaque foyer | On aime ou on évite une marque, pas « Yogourt » en général ; le code-barres relie l'article commun et la fiche du foyer |
| Image d'Open Food Facts en priorité (cherchée au premier scan, seul le code-barres est envoyé), sinon photo prise par la famille | Pas de saisie quand le produit est connu d'Open Food Facts |
| Photos réduites à 480 px (≈ 50 Ko) dans un compartiment Supabase privé, lues par liens signés de 30 jours | Une photo prise à la maison peut montrer plus que le produit : seuls les membres du foyer y ont accès ; la limite gratuite (1 Go) suffit pour des milliers de photos |
| Images gardées dans le cache du téléphone | Visibles au magasin sans réseau |
| Un avis par personne et par article (« on aime » ou « à éviter » + commentaire), visible de tout le foyer ; dans la liste, le dernier avis de chaque marque compte | Simple à lire au magasin : « Prendre Marque B · éviter Marque A » |

## 2026-12-12 — Quantités précises

| Décision | Raison |
| --- | --- |
| Plein / bas / fini remplacés par une quantité avec unité pour chaque produit ; l'état se déduit de la quantité et d'un seuil « racheter quand il reste » | « Plein, bas, fini » prêtait à confusion ; la famille veut savoir ce qui reste (beurre ¼, lait 2 ½ sachets, œufs 11) |
| Deux façons de compter : à l'unité (avec format de paquet facultatif) ou en contenants par quarts ; les gros sacs (riz, farine, sucre) par dixièmes | Couvre tous les exemples donnés par la famille sans compliquer la saisie |
| Unités, seuils et achat habituel déduits pour les 72 produits du catalogue ; une unité choisie à la création pour les produits du foyer | Demande de l'utilisateur (« tu peux en déduire un pour chaque produit ») |
| Un produit coché « acheté » gagne son achat habituel (3 sachets de lait, 1 paquet de 12 rouleaux…) | L'inventaire reste juste sans saisie après les courses |
| Un produit sans quantité reste « pas encore mesuré » et garde son état ; la vérification demande sa quantité | Les 40 produits du vrai foyer n'ont pas de quantité connue |
| Les vérifications gardent les quantités avant et après | Servira à prévoir la consommation (étape 4) |

## 2026-12-12 — Rappel des courses et refonte visuelle

| Décision | Raison |
| --- | --- |
| La date des prochaines courses est saisie à chaque fois (pas de jour fixe) | Le jour des courses varie beaucoup dans la famille |
| Refonte visuelle faite avant la notification, et style figé dans un document de référence | L'app fait trop banale avec ses emojis ; le style doit être fixé dès maintenant pour éviter une seconde refonte, et l'écran du rappel sera dessiné directement dans le nouveau style |
| Style sobre et épuré, sans emojis (icônes au trait) | Demande de l'utilisateur |
| Piste « Sauge » retenue parmi trois (Papier, Graphite, Sauge) ; règles dans `docs/design.md` | Choix de l'utilisateur sur la planche des pistes |
| Police DM Sans embarquée dans l'app et mise en cache (sous-ensemble latin, 37 Ko) | L'app doit garder son style hors ligne au magasin ; pas de dépendance à Google Fonts |
| Logo redessiné au trait aux couleurs Sauge | Cohérence avec les icônes ; sur iPhone, la nouvelle icône n'apparaît qu'après avoir réinstallé l'app sur l'écran d'accueil |

## 2026-12-11 — Feuille de route et scanner

| Décision | Raison |
| --- | --- |
| Un seul fichier d'avancement, `docs/feuille-de-route.md` ; le README y renvoie | Les listes « prochaines étapes » dispersées devenaient fausses |
| Étape 3 avancée avant l'étape 2 (scan, formats, alertes de péremption) | Demande de la famille ; le scan ne dépend pas des reçus, et la table des articles servira aussi à l'étape 2 |
| Prix unitaires et estimation du panier attendent l'étape 2 | Ils demandent des prix, qui viennent des reçus |
| Codes-barres enregistrés sous forme normalisée à 14 chiffres (GTIN-14, UPC-E développé, chiffre de contrôle recalculé pour les codes Maxi) | Un même produit se lit en UPC-A, EAN-13 ou UPC-E selon le lecteur ; le reçu Maxi omet le chiffre de contrôle |
| Articles communs (ajoutés par migration, à partir des reçus) + articles propres au foyer, prioritaires | Même principe que les produits génériques ; une erreur du catalogue commun se corrige dans le foyer |
| Lecture des codes avec `barcode-detector` (ZXing-C++ en WebAssembly), fichier servi par l'app | Safari n'a pas l'API `BarcodeDetector` ; ne pas charger de code depuis un CDN |
| Code inconnu : recherche dans Open Food Facts (seul le code-barres est envoyé), puis choix du produit générique | Base ouverte et gratuite ; le choix fait une fois vaut pour toute la famille |
| Alertes de péremption d'abord dans l'app | Les notifications sur le téléphone arriveront avec le rappel de l'étape 1 |

## 2026-12-11 — Liste de courses

| Décision | Raison |
| --- | --- |
| Hors ligne : la liste, le catalogue et l'état du stock sont gardés dans le stockage simple du téléphone (`localStorage`) ; chaque changement est appliqué tout de suite à l'écran et mis dans une file envoyée au retour du réseau | Une liste fait quelques dizaines d'articles : pas besoin d'IndexedDB ni de Dexie (retiré). À revoir si le volume grandit |
| Les identifiants des nouveaux articles sont créés sur le téléphone | Un article ajouté hors ligne garde le même identifiant une fois envoyé : pas de doublon ni de confusion |
| En cas de conflit, le dernier changement reçu par le serveur gagne | Simple et suffisant pour une famille ; on sait qui a coché quoi (`checked_by`) |
| Temps réel : chaque changement signalé déclenche un rechargement de la liste | Plus robuste que de fusionner les événements un par un |
| « Terminer les courses » retire de la liste les articles du panier | L'historique des achats viendra des reçus à l'étape 2 |

## 2026-12-11 — Connexion

| Décision | Raison |
| --- | --- |
| Connexion par courriel + mot de passe, **sans confirmation par courriel** (désactivée dans Supabase) | L'envoi de courriels intégré à Supabase est très limité en gratuit (quelques messages par heure, seulement vers l'équipe du projet). Un compte créé sans invitation ne voit rien |
| Connexion Google ou lien magique (via Resend ou Brevo) : plus tard, si besoin | Demandent une configuration externe |
| Mot de passe d'au moins 8 caractères | Minimum raisonnable ; imposé par l'app à l'inscription |

## 2026-12-11 — Schéma de base de données de l'étape 1

Migrations : `supabase/migrations/`. Tests : `scripts/tester_schema.sh`.

| Décision | Raison |
| --- | --- |
| Catalogue commun = produits génériques avec `household_id` NULL, fournis avec l'app et en lecture seule ; un foyer peut créer ses propres produits, visibles de lui seul | Permet la première vérification guidée sans attendre le catalogue partagé entre foyers, reporté à plus tard |
| Un membre peut appartenir à plusieurs foyers (table `household_members`) | Ne coûte rien maintenant ; utile pour une famille séparée ou des colocataires |
| Rejoindre un foyer par code d'invitation à usage unique, valable 7 jours, créé par un administrateur | Simple à partager par texto ; pas besoin de connaître l'adresse courriel de l'autre |
| La boucle inventaire ↔ liste est gérée dans la base (déclencheurs), pas dans l'app | Reste juste quel que soit le téléphone qui fait la modification, y compris après une synchronisation hors ligne |
| Produit « bas » ou « fini » → ajouté automatiquement à la liste ; article coché « acheté » → produit remis à « plein » (quantité ajoutée si on la suit) | À l'étape 1, sans lecture des reçus, c'est le mode magasin qui met l'inventaire à jour |
| Un seul article « à acheter » par produit et par foyer (index unique) | Anti-doublon garanti par la base, même si deux personnes ajoutent le même produit en même temps |
| Liens entre tables d'un même foyer par clés étrangères composites `(household_id, id)` | Empêche d'utiliser l'emplacement ou la vérification d'un autre foyer, même en connaissant son identifiant |
| Seul le nom affiché d'un membre est modifiable directement ; le rôle ne l'est pas | Un membre ne peut pas se donner le rôle d'administrateur |

## 2026-12-11 — Stack technique

Contraintes : 3 iPhone et 1 Samsung S23 Ultra ; connaissances en JavaScript/TypeScript, React et Python ; code écrit surtout par Claude ; **aucun frais**.

| Décision | Raison |
| --- | --- |
| **PWA** (app web installée sur l'écran d'accueil), pas d'app native | Distribuer une app native sur iPhone hors App Store exige le programme Apple Developer, payant ; une PWA s'installe gratuitement sur iPhone (Safari) comme sur Android (Chrome) |
| **React + TypeScript + Vite**, avec `vite-plugin-pwa` | Connu de l'utilisateur ; pas besoin de rendu serveur pour une app familiale |
| **Supabase**, offre gratuite : Postgres, authentification, temps réel, stockage, Edge Functions, `pg_cron` | Couvre tous les besoins de l'étape 1 et 2 sans serveur à gérer ; isolation par foyer avec la sécurité par ligne de Postgres |
| Mode hors ligne : file d'actions synchronisée à l'ouverture de l'app ou au retour du réseau (stockage revu le jour même, voir « Liste de courses ») | iOS ne permet pas la synchronisation en arrière-plan pour les PWA |
| Scan des codes-barres avec ZXing (bibliothèque JS) | Safari n'a pas l'API `BarcodeDetector` |
| Photos compressées sur le téléphone (~300 Ko) avant envoi | 1 Go de stockage gratuit ≈ 3 000 photos, soit plusieurs années de reçus |
| Notifications par Web Push, envoyées depuis une Edge Function | Fonctionne sur iPhone (iOS 16.4+) seulement si l'app est installée sur l'écran d'accueil : à expliquer à l'installation |
| Hébergement du front sur Cloudflare, déployé depuis GitHub. Prévu sur Cloudflare Pages ; le tableau de bord ne propose plus que Workers (fichiers statiques), retenu le jour même | Gratuit, usage commercial permis, respecte le fichier `_headers` ; les requêtes de fichiers statiques ne sont pas facturées |
| Tâche GitHub Actions hebdomadaire qui interroge la base | Supabase met en pause un projet gratuit inactif pendant une semaine (vacances, par exemple) |
| Lecture des reçus : **API Gemini, quota gratuit** | Seule option d'IA de vision vraiment gratuite ; l'OCR local (Tesseract) lit mal les reçus thermiques froissés. Accepté par la famille, en sachant que Google peut réutiliser les photos envoyées sur ce quota |
| **Masquage automatique** des données de paiement sur le téléphone avant l'envoi, au mieux de ce qui est possible | Préférence de la famille, sans être bloquante. Piste : un OCR local léger repère les lignes du type `************8042`, `AUTOR`, `NO.REF` et les noircit. Si le masquage échoue, la photo part quand même. À prototyper à l'étape 2 |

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

- Confirmer la qualité de Gemini sur le jeu de test (critère : reçus qui passent le contrôle des totaux sans correction).
- Reçus Super C, dépanneur, Dollarama, pharmacie : à fournir lors des prochaines courses.
