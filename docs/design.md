# Style de Tsena : « Sauge »

Le style est figé : il a été choisi le 2026-12-12 parmi trois pistes, sur la planche [Tsena — pistes de style](https://claude.ai/artifact/Cx1ZGkJzUzT8YcGeCRSHP2) (piste C).

Tout écran nouveau suit ce document. Une couleur, une taille ou un composant qui n'y figure pas doit y être ajouté avant d'être utilisé, et le changement va dans [decisions.md](decisions.md). Les valeurs vivent dans les variables CSS de `app/src/index.css`, sous les mêmes noms qu'ici.

## Principes

- **Sobre et épuré** : un fond vert-gris très pâle, des cartes blanches, un seul accent vert. Pas de dégradés, de bordures décoratives ni d'emojis.
- **Le contenu groupé dans des cartes** : chaque groupe (une catégorie de la liste, un emplacement de l'inventaire) est une carte blanche arrondie. À l'intérieur, les lignes sont séparées par un trait fin.
- **La couleur porte un sens** : le vert pour l'action principale et ce qui est fait, l'ambre pour « bas », le rouge pour « fini » et les erreurs. Rien d'autre n'est coloré.
- **Pensé pour le pouce** : toute zone touchable fait au moins 44 px de haut, les actions courantes font 48 à 52 px.

## Couleurs

| Variable | Valeur | Usage |
| --- | --- | --- |
| `--fond` | `#eef0ea` | Fond de l'app ; fond des champs dans une carte |
| `--surface` | `#ffffff` | Cartes, barre d'onglets, suggestions |
| `--accent-pale` | `#e3eadf` | Onglet actif, bouton secondaire, messages de confirmation, pastilles |
| `--texte` | `#1f2420` | Texte principal |
| `--texte-doux` | `#5f665f` | Texte secondaire, titres de groupe, icônes inactives (contraste 5,2:1 sur le fond) |
| `--trait` | `#eceee9` | Séparateurs dans une carte |
| `--bordure` | `#d6dbd2` | Séparateurs sur le fond, barre de progression |
| `--controle` | `#878f86` | Contour des cases à cocher, croix pour retirer |
| `--accent` | `#3d5a40` | Bouton principal, case cochée, onglet actif, liens |
| `--accent-fonce` | `#2b422e` | Bouton principal enfoncé, texte sur `--accent-pale` |
| `--bas` / `--bas-fond` | `#7d4a00` / `#f6ebd5` | Étiquette « bas », bandeau hors ligne |
| `--bas-plein` | `#9a5b00` | Bouton « Bas » sélectionné (texte blanc) |
| `--fini` / `--fini-fond` | `#9f2a1f` / `#f8e3df` | Étiquette « fini », péremption, erreurs ; `--fini` seul pour le bouton « Fini » sélectionné |

Le thème est clair seulement (`color-scheme: light`). Un thème sombre se dériverait des mêmes rôles.

La barre du navigateur et l'écran de démarrage utilisent `#eef0ea` (`theme-color`, manifeste).

## Typographie

Police : **DM Sans** (licence OFL), embarquée dans l'app et mise en cache pour fonctionner hors ligne (paquet `@fontsource-variable/dm-sans`, sous-ensemble latin, qui couvre les accents et « œ »).

| Rôle | Taille | Graisse | Autre |
| --- | --- | --- | --- |
| Titre de page (`h1`) | 30 px | 600 | interlettrage −0,02 em |
| Titre de carte (`h2`) | 17 px | 600 | |
| Titre de groupe | 13 px | 600 | `--texte-doux`, au-dessus de la carte |
| Texte courant, champs | 16 px | 400 | 16 px minimum dans les champs (sinon Safari zoome) |
| Libellé de champ | 15 px | 500 | |
| Texte secondaire | 13 px | 400 | `--texte-doux` |
| Étiquette (bas, fini, auto) | 12 px | 600 | |
| Barre d'onglets | 11 px | 500, 600 si actif | |

Les nombres qui changent (compteurs) utilisent les chiffres à chasse fixe (`tabular-nums`).

## Formes et espacements

- Rayons : 18 px pour les cartes et le champ d'ajout (`--rayon`), 14 px pour les boutons et les bandeaux (`--rayon-moyen`), 10 px pour les champs et les petits blocs (`--rayon-petit`), et des pilules (999 px) pour les étiquettes et les puces.
- Espacements : multiples de 4 px. Marges de page de 16 px, 20 px de marge interne dans les cartes de texte, 16 px dans les listes.
- Une seule ombre (`--ombre`), réservée à ce qui flotte : la barre d'onglets et les suggestions.

## Icônes

Icônes au trait, dessinées pour Tsena dans `app/src/composants/Icone.tsx` : grille de 24 × 24, trait de 1,75, extrémités et angles arrondis, couleur du texte (`currentColor`). Elles sont utilisées en 22 px dans la barre d'onglets, en 20 px dans le texte, en 18 px dans les champs et les petits boutons.

Une icône seule dans un bouton exige un `aria-label`. Une nouvelle icône s'ajoute dans `Icone.tsx`, avec le même trait. Pas d'emoji dans l'interface, y compris dans les messages.

Logo : un panier au trait, couleur `#eef0ea` sur un carré `--accent` aux coins arrondis (`app/public/logo.svg`). Après une modification, lancer `npm run icons` pour régénérer les icônes.

## Composants

| Composant | Classe | Règle |
| --- | --- | --- |
| Carte | `.carte` | Fond blanc, rayon 18, marge interne 20 px, sans bordure |
| Liste groupée | `.groupe` + `.articles` | Titre de groupe au-dessus, lignes de 52 px dans une carte, séparées par `--trait` |
| Case à cocher | `.case` / `.coche` | Rond de 22 px, contour `--controle` ; une fois cochée, rond plein `--accent` avec une coche blanche, et le nom barré en `--texte-doux` |
| Champ d'ajout | `.ajout` | Champ blanc de 52 px, icône « plus » à gauche ; suggestions dans une carte flottante |
| Bouton principal | `.bouton-principal` | Plein `--accent`, texte blanc, 50 px, rayon 14 ; un seul par écran |
| Bouton secondaire | `.bouton-secondaire` | Fond `--accent-pale`, texte `--accent-fonce` |
| Lien | `.bouton-lien` | Texte `--accent` en 600, sans soulignement |
| Quantité | `.compteur` (composant `Quantite`) | − nombre + : boutons de 40 px sur fond `--fond`, nombre en 600 à chiffres fixes (« 2 ½ », « 3/10 ») ; toucher le nombre ouvre l'éditeur |
| Mesurer | `.mesurer` | Produit pas encore mesuré : bouton `--accent-pale` à la place du compteur |
| Ligne de produit | `.ligne-nom` | Nom (16 px) et étiquette d'état, puis sous-titre 13 px `--texte-doux` : unité, paquets ou « pas encore mesuré » |
| Éditeur de quantité | `.editeur-quantite` | Dans la ligne ouverte : nombre tapé et boutons de paquet (à l'unité) ou contenants pleins et entamé (contenant), puis « Racheter quand il reste » |
| Fractions | `.fractions` | Segments sur fond `--fond`, 4 par ligne (quarts) ou 5 (dixièmes) ; le choix est plein `--accent` ; 5/10 s'écrit ½ |
| Étiquette | `.etat`, `.etiquette` | Pilule de 12 px : « bas » ambre, « fini » rouge, « auto » gris |
| Barre d'onglets | `.barre-onglets` | Pilule blanche flottante de 64 px, à 12 px des bords et au-dessus de la zone sûre de l'iPhone ; onglet actif sur fond `--accent-pale` |
| Aperçu de produit | `.vignette` (composant `Vignette`) | Image en 44 px (liste) ou 96 px (scanner), rayon 10 ou 14, fond blanc et trait fin ; sans image, icône « image » sur fond `--fond` ; estompée dans le panier |
| Bouton photo | `.bouton-photo` | Pilule `--accent-pale` sous l'aperçu, icône appareil photo, « Photo » ou « Changer » |
| Avis de la famille | `.avis-encadre` | Encadré rayon 14 : « À éviter » sur `--fini-fond` en `--fini`, « On aime » sur `--accent-pale` en `--accent-fonce` ; commentaire entre guillemets en `--texte`, auteur et date en 13 px |
| Choix d'avis | `.choix-avis` | Deux segments sur fond `--fond`, icônes cœur et cercle barré ; choisi : plein `--accent` (on aime) ou `--fini` (à éviter) |
| Avis dans la liste | `.ligne-avis` | Sous le nom, 13 px : « Prendre … » en `--accent-fonce`, « éviter … » en `--fini` |
| Choix du jour des courses | `.carte-courses` + `.jour` | Carte « Prochaines courses ? » : les 7 jours suivants en tuiles de 56 × 64 sur fond `--fond` (jour abrégé 12 px `--texte-doux`, numéro 20 px en 600), qui défilent jusqu'au bord de la carte ; choisi : plein `--accent`, texte blanc ; « Autre date » en lien |
| Bandeau des courses | `.bandeau-courses` | Fond `--accent-pale`, rayon 14, icône calendrier : « Courses mercredi 16 déc. » en 600, « Rappel mardi à 18 h » en 13 px, lien « Changer » |
| Titre avec icône | `.titre-icone` | Icône 20 px `--accent` devant le titre de carte (calendrier, cloche) |
| Message | `.message` | Fond `--accent-pale`, texte `--accent-fonce` |
| Bandeau hors ligne | `.bandeau-hors-ligne` | Fond `--bas-fond`, texte `--bas` |

## Accessibilité

- Texte : contraste d'au moins 4,5:1. Contrôles et icônes seules : au moins 3:1.
- L'état ne repose jamais sur la couleur seule : « bas » et « fini » sont toujours écrits.
- Les quantités s'écrivent avec les fractions ¼ ½ ¾ et en dixièmes (3/10) ; l'unité s'accorde au pluriel à partir de 2 (« 1 ½ sachet », « 2 sachets »).
- Vrais `<button>`, `<input>` et `<label>`, avec un contour de focus visible (`--accent`).
