# STYLE.md — Interface graphique de référence

Ce fichier documente l'interface graphique existante du projet legacy à reproduire à l'identique dans le nouveau projet. Toutes les dimensions, couleurs, positions et comportements visuels sont issus du code source legacy (`style.css`, `playerStyle.css`, `subscriptions.html`).

---

## Palette de couleurs

| Variable | Valeur | Usage |
|----------|--------|-------|
| `--background-primary-color` | `#0f0f0f` | Fond global, contenu principal |
| `--background-second-color` | `#202020` | Header du player, pop-ups, sidebar player |
| `--background-third-color` | `#222222` | Fonds secondaires, bordures légères |
| `--background-fourth-color` | `#0f0f0f` | Colonne droite de la playlist |
| `--text-primary-color` | `#ececec` | Texte principal, icônes actives |
| `--text-second-color` | `#aaa` | Texte secondaire (auteur, date, labels) |
| `--text-primary-colored-color` | `#338cff` | Accent bleu (liens actifs, checkbox cochée, bouton de confirmation) |
| `--text-secondary-colored-color` | `#ff0000` | Barre de progression (rouge YouTube) |
| `--hover-color` | `#383838` | Fond au survol des éléments de liste |
| `--scroll-bar-color` | `#717171` | Barre de défilement visible au hover |
| Description block | `#272727` | Fond du bloc description dans le player plein écran |
| Overlay vidéo en cours | `rgba(0, 0, 0, 0.8)` | Overlay sur la miniature de la vidéo en lecture |
| Boutons hover sur miniature | `rgba(0, 0, 0, 0.85)` | Fond des boutons d'action au hover |

**Police** : Roboto (100, 300, 400, 500, 600, 700, 900) chargée depuis Google Fonts.
**Antialiasing** : `-webkit-font-smoothing: antialiased`.

---

## Dimensions globales

| Variable | Valeur | Usage |
|----------|--------|-------|
| `--horizontal-bar-menu-height` | `56px` | Hauteur du header fixe |
| `--vertical-bar-menu-width` | `210px` | Largeur du menu latéral gauche |
| `--menu-list-item-height` | `40px` | Hauteur d'un item dans le menu latéral |
| `--icons-size` | `24px` | Taille standard des icônes SVG |
| `--pop-up-width` | `350px` | Largeur des pop-ups (formulaires) |
| Icônes "big" | `38px × 38px` | Icône du bouton branding dans le player |
| Icônes "no-video" | `100px × 100px` | Icône état vide du feed |

---

## Structure générale de la page

```
┌─────────────────────────────────────────────────────────┐
│  HEADER (56px, fixe, pleine largeur, z-index 3)         │
├──────────┬──────────────────────────────────────────────┤
│          │  Rangée de chips catégories (scroll horiz.)  │
│  MENU    │─────────────────────────────────────────────-│
│ LATÉRAL  │                                              │
│ (210px,  │  CONTENU PRINCIPAL                          │
│  fixe,   │  (feed grille / playlist / paramètres)       │
│  scroll  │                                              │
│  intern) │                                              │
│          │  PAGINATION                                  │
└──────────┴──────────────────────────────────────────────┘
                                        ┌─────────────────┐
                                        │  PLAYER         │
                                        │  (fixe, bas     │
                                        │   droite)       │
                                        └─────────────────┘
```

- Le `<main>` a `padding-top: 56px` pour compenser le header fixe.
- La zone de contenu a `margin-left: calc(8% + 210px)` et `margin-right: 8%`.
- La vue playlist et la page paramètres ont `margin-left: calc(210px + 24px)` (marge fixe, pas en %).

---

## 1. Header

**Position** : fixe, haut de page, pleine largeur, hauteur 56px, z-index 3.
**Fond** : `#0f0f0f`.
**Disposition** : flexbox, `align-items: center`.

Éléments de gauche à droite :

| Élément | Position | Détail |
|---------|----------|--------|
| Logo YouTube | Fixe, `left: 72px`, `top: 18px` | Image 89×20px, lien vers youtube.com (nouvel onglet) |
| Bouton menu hamburger | Après le logo | Icône SVG 24×24px, ouvre/ferme le menu latéral |
| Bouton Rafraîchir | À droite du menu | Icône SVG "refresh", déclenche le refresh RSS |
| Barre de recherche | Centrée, 45.75% max 635px | Input + bouton icône loupe, fond `#121212`, bordure `1px solid #2e2e2e`, border-radius 25px |
| Bouton Paramètres | À l'extrême droite | Icône SVG engrenage |

**Barre de recherche** :
- Input : `padding: 9px 9px 9px 16px`, `font-size: 16px`, fond transparent
- Bouton loupe : `padding: 6px 20px`, fond `#222222`, border-radius `0 25px 25px 0`

---

## 2. Menu latéral gauche

**Position** : fixe, sous le header, gauche, `width: 210px`, hauteur `calc(100% - 56px)`, z-index 2.
**Fond** : `#0f0f0f`.
**Padding** : `12px 13px`.
**Scroll** : vertical interne, scrollbar apparaît au hover (fin, couleur `#717171`).

### Contenu du menu (de haut en bas)

**Item "Abonnements"** (lien principal)
- Hauteur : 40px
- Icône SVG à gauche + texte "Abonnements"
- Cliquable : recharge le feed global

**Séparateur** : `border-top: 1px solid #353535`, `margin: 12px 0`

**Section "Bibliothèque"** (label non cliquable)
- Hauteur : 22px, `font-size: 14px`, `font-weight: 400` → `16px` dans la classe weight-text
- Padding : `0 24px 0 26px`

**Liste des playlists** (section rétractable)
- Hauteur max par défaut : `2 items × 40px = 80px` (overflow hidden)
- Chaque item : hauteur 40px, icône + nom de la playlist
- La playlist active est mise en valeur (fond `#272727`, border-radius 10px, font-weight 500)
- Bouton "Plus / Moins" : icône chevron bas/haut + texte, pour dérouler toute la liste

**Bouton "Ajouter une playlist"**
- Hauteur : 40px
- Icône "+" en couleur secondaire (`#aaa`) + texte "Ajouter une playlist" en `#aaa`

**Séparateur**

**Section "Abonnements"** (label non cliquable)

**Liste des chaînes** (section rétractable)
- Hauteur max par défaut : `6 items × 40px = 240px` (overflow hidden)
- Chaque item : hauteur 40px, avatar rond (si disponible) + nom de la chaîne
- Bouton "Plus / Moins" pour dérouler

**Bouton "Ajouter une chaîne"**
- Même style que "Ajouter une playlist"

**Séparateur**

---

## 3. Rangée de chips (catégories)

**Position** : sous le header, dans la zone de contenu, `margin-top: 12px`.
**Scroll** : horizontal, déclenché par la molette de la souris (`wheel` event).
**Overflow** : `overflow-x: auto`, pas de scrollbar visible.

### Style des chips

- `background-color: #272727`
- `height: 30px`, `line-height: 32px`
- `border-radius: 8px`
- `font-size: 14px`
- `padding: 0 12px`
- `margin: 4px 6px`
- Transition background au hover : `0.5s cubic-bezier(0.05, 0, 0, 1)` → `#333333`

### Chip actif (catégorie sélectionnée)

- `background: #ececec !important` (blanc cassé)
- `color: #030303 !important` (texte noir)

### Chip muté

- Affiché en grisé (style `inactif` ou opacité réduite)

### Ordre des chips

1. Chip "Tout" (toujours en premier)
2. Catégories ayant des vidéos visibles, dans l'ordre de `sort_order`

---

## 4. Grille du feed (vidéos)

**Disposition** : CSS Grid, `repeat(auto-fill, minmax(210px, 1fr))`, `gap: 8px`.
**Marge inférieure** : `margin-bottom: 24px`.
Sur les écrans ≥ 2500px : `minmax(270px, 1fr)`.

### Carte vidéo (`.grid-item`)

Chaque carte est composée de (de haut en bas) :

**Miniature**
- Ratio 16:9 (géré avec `padding-top: 56.25%` sur le conteneur)
- `border-radius: 8px`
- Fond de remplacement : `#202020`
- Curseur pointer
- Sur la miniature de la vidéo en cours de lecture : overlay `rgba(0,0,0,0.8)` + icône égaliseur animée (3 barres en bas à droite, 16×16px)

**Boutons d'action au hover (sur la miniature)**

Apparaissent avec `opacity: 1` au survol de `.grid-item` (depuis `opacity: 0`).
Tous : `30px × 30px`, `border-radius: 4px`, fond `rgba(0, 0, 0, 0.85)`, icône SVG centrée.

| Bouton | Position | Action |
|--------|----------|--------|
| Masquer | `top: 4px, left: 4px` | Cache la vidéo du feed |
| À regarder plus tard | `top: 4px, right: 4px` | Ajoute à la playlist "À regarder plus tard" |
| File d'attente | `top: 38px, right: 4px` | Ajoute à la file d'attente |

**Bouton "trois points" (`.dot-option`)**
- `position: absolute, bottom: 6px, right: -8px`
- `visibility: hidden`, devient visible au hover de `.grid-item`
- Ouvre le menu contextuel complet

**Titre**
- `font-size: 14px`, `font-weight: 600`, `line-height: 20px`
- Max 2 lignes (`-webkit-line-clamp: 2`), ellipsis
- Hauteur fixe : `40px`
- `margin-right: 26px` (pour ne pas chevaucher le bouton trois points)
- Couleur : `#ececec`
- Clic → ouvre la vidéo dans le player

**Informations secondaires** (`margin: 4px 20px 6px 0`)
- Nom de la chaîne : `font-size: 12px`, couleur `#aaa`, 1 ligne max, ellipsis
  - Cliquable → ouvre la chaîne YouTube dans un nouvel onglet
  - Hover → couleur `#ececec`
- Date de publication : format relatif (ex : "il y a 2h"), `font-size: 12px`, couleur `#aaa`
- Nombre de vues : même style

---

## 5. Pagination

**Position** : sous la grille, centrée.
**Disposition** : flexbox, `justify-content: center`, `align-items: center`, `flex-wrap: wrap`.
**Marges** : `margin-top: 12px`, `margin-bottom: 24px`.

Éléments :
- Bouton "Précédent" : même style que les chips (fond `#272727`, border-radius 8px, hauteur 30px, padding `0 12px`, font-size 14px). Désactivé si page 1 (opacity 0.3, cursor not-allowed).
- Indicateur `[page courante] / [total]` : `margin: 0 10px`
- Bouton "Suivant" : même style. Désactivé si dernière page.

---

## 6. État "aucune vidéo"

Affiché quand le feed est vide.
**Alignement** : centré, `padding-top: 120px`.

- Icône SVG 100×100px, couleur `#5A5A5A`
- Texte principal : `font-size: 1.1em`, `margin-bottom: 1em` — "Pas de nouvelle notification !"
- Texte secondaire : `font-size` hérité, couleur `#aaa` — description explicative sur 3 lignes

---

## 7. Player vidéo

Le player est un bloc fixe positionné en bas de l'écran, z-index 3. Il apparaît avec une animation d'entrée (`pop-in`, 366ms : translateY de -60% à 0 avec opacity 0 → 1).

---

### 7a. État miniature (réduit)

**Dimensions** : `width: 400px`, `height: 290px`
**Position** : `position: fixed, bottom: 0, right: 12px`
**Border-radius** : `12px 12px 0 0`
**Fond** : `#202020`
**Disposition** : flexbox horizontal

**Contenu (colonne unique, pleine largeur)** :

*Iframe player*
- Ratio 16:9 (`padding-top: 56.25%` sur le conteneur)
- `border-radius: 12px 12px 0 0`
- Fond : `#202020`
- Bouton "Plein écran" (expand) : absolu, `top: 0, left: 0`, icône SVG
- Bouton "Fermer" : absolu, `top: 0, right: 0`, icône ×

*Infos sous le player*
- Grille 2 colonnes : `auto` (titre + position) / `24px` (bouton flèche)
- Padding : `16px 16px 0 16px`
- Titre vidéo : `font-size: 14px`, `font-weight: 600`, `line-height: 20px`, 1 ligne max, lien cliquable
- Position dans la file : `font-size: 12px`, couleur `#aaa` (ex : "2 / 5")
- Bouton flèche (haut) : ouvre la file d'attente (passe en mode étendu)

---

### 7b. État étendu (réduit + file visible)

**Dimensions** : `width: 400px`, `height: 574px`
**Position** : identique (fixe, bas droite, right: 12px)
**Disposition** : block

Contenu :
1. En haut : même iframe + infos que le mode miniature
2. En bas : panneau "File d'attente" (`.list-wrapper`)
   - Largeur : 398px, border `1px solid #222`, border-radius 12px
   - Header fond `#202020` : titre "File d'attente" (18px, bold) + compteur (13px, #aaa) + bouton collapse + bouton "Supprimer"
   - Liste scrollable, hauteur 265px (`overflow-y: auto`)
   - Chaque item de la liste : grille `24px + 100px + auto + 45px`
     - Col 1 (24px) : icône play (invisible par défaut)
     - Col 2 (100px) : miniature
     - Col 3 (auto) : titre + info
     - Col 4 (45px) : bouton trois points (visible au hover)
   - Item actif (en cours de lecture) : fond `#303030`

---

### 7c. État plein écran

**Dimensions** : `width: 100%`, `height: calc(100% - 56px)`
**Position** : `position: fixed, right: 0, bottom: 0`
**Fond** : `#0f0f0f`
**Disposition** : flexbox horizontal
**Scroll** : `overflow-y: auto`

**Colonne gauche** (`.column-1-full`)
- `width: calc(100% - 148px)`, `max-width: 125vh`, centré (`margin: auto`)
- `padding: 24px 23px 0 23px`

Contenu de haut en bas :

*Iframe player*
- Ratio 16:9, bords arrondis supprimés en plein écran
- Fond `#202020`

*Titre de la vidéo* (`margin-top: 12px`)
- `font-size: 18px`, `line-height: 25px`, `font-weight: 500`
- Max 2 lignes, ellipsis
- Lien cliquable (ouvre YouTube, nouvel onglet), couleur `#ececec`

*Infos chaîne + actions* (grille 2 colonnes, `padding: 8px 0`, `border-bottom: 1px solid #222`)
- Colonne gauche : avatar rond (40px × 40px, `border-radius: 50%`, fond `#222`) + nom chaîne (15px, 500, lien) + icône de vérification (#aaa, 15px)
- Colonne droite (justify-content end) :
  - Bouton "Marqueur" (icône signet + label, `margin-right: 10px`)
  - Bouton icône branding (38×38px, `margin-right: 8px`)
  - Bouton "Enregistrer" (icône playlist-add + label)

*Vues et date*
- Flexbox, `font-weight: 600`, `font-size: 14px`, `line-height: 20px`
- Format : `[vues] · [date]` (séparateur `·` entre les deux)

*Description* (`.description-container`)
- Fond `#272727`, `border-radius: 12px`, `padding: 12px`
- `margin-top: 12px`, `margin-bottom: 30px`
- Texte : `white-space: pre-line`, `font-size: 15px`, `line-height: 20px`
- URLs → `<a>` cliquables, couleur `#338cff`
- Timecodes chapitres → cliquables, `cursor: pointer`

**Colonne droite** (`.column-2-full`)
- `width: 424px`
- `padding: 24px 24px 24px 0`
- Alignée à droite via `margin-right: auto`

Panneaux (`.list-wrapper`) dans la colonne droite, de haut en bas :

*Panneau "Marqueurs"*
- Largeur : 398px, `border: 1px solid #222`, `border-radius: 12px`
- Header : grille `auto + 24px`, padding `13px 16px`, fond `#202020`
  - Titre "Marqueurs" : `font-size: 18px`, `font-weight: 700`
  - Bouton collapse (chevron)
- Liste : `max-height: 460px`, scroll vertical fin (scrollbar cachée, visible au hover)
  - Chaque item : flexbox, `padding: 6px 12px`, `font-size: 14px`, `line-height: 18px`

*Panneau "Chapitres"* (même style que Marqueurs)
- `margin-bottom: 24px`

*Panneau "File d'attente"*
- Même structure que mode étendu, mais liste hauteur max `407px` (`.list-full`)
- Header : padding `18px 14px 0 16px`
- Zone bouton "Supprimer" : hauteur 37px, aligné à droite

**Sur écrans ≤ 1015px** : le player plein écran passe en `display: block` (colonnes empilées verticalement, largeur des panneaux = 100%).

---

## 8. Barre de progression (RSS refresh)

**Position** : fixe, `top: 0, left: 0`, pleine largeur, z-index 1001
**Hauteur** : 2px
**Couleur** : `#ff0000` (rouge)
**Transition** : `0.2s`
**Comportement** : part de `width: 0`, progresse jusqu'à `width: 100%` au fur et à mesure du refresh (proportion chaînes traitées / total), puis disparaît.
**Visibility** : `hidden` par défaut, `visible` pendant le refresh.

---

## 9. Snackbar (notifications toast)

**Position** : fixe, `bottom: 0`, z-index 100, `margin: 12px`
**Fond** : `#222222`, `border-radius: 3px`
**Hauteur** : 37px
**Grille** : `auto` (texte) + `74px` (bouton "Fermer")
**Padding** : `8px 8px 8px 24px`
**Font-size** : 14px
**Comportement** : apparaît brièvement pour confirmer une action (ex : "Vidéo ajoutée à la playlist")
**Animation** : identique au player (`pop-in`, 366ms).

---

## 10. Pop-up (formulaires et confirmations)

**Position** : fixe, `left: calc(50% - 175px)`, z-index 4
**Largeur** : 350px
**Fond** : `#202020`
**Border-radius** : 16px
**Box-shadow** : `0 16px 24px 2px rgba(0,0,0,0.14), 0 6px 30px 5px rgba(0,0,0,0.12), 0 8px 10px -5px rgba(0,0,0,0.4)`

**Structure interne** :
- Titre : `font-size: 17px`, `margin-bottom: 24px`
- Bouton fermeture (×) : absolu, `top: 3px, right: 3px`, padding 16px
- Corps : texte secondaire `font-size: 14px`, couleur `#aaa`, `line-height: 20px`
- Séparateur horizontal
- Zone d'actions : flexbox, 2 boutons à 50%/50%
  - Bouton gauche (Annuler) : couleur `#aaa`
  - Bouton droit (Confirmer) : couleur `#338cff`, fond hover `rgba(62,166,255,0.1)`

**Formulaires** dans les pop-ups :
- Grille 2 colonnes : `30%` label / `70%` input
- Input : fond `#121212`, bordure `1px solid #222`, couleur `#ececec`, `font-size: 15px`, `padding: 9px`
- Bouton Valider : fond `#272727`, border-radius 25px, `padding: 10px 25px`, font-size 16px, hover → `#383838`

**Pop-up de sélection de playlist** (lors de "Enregistrer dans une playlist") :
- Centrée horizontalement : `left: calc(50% - 117px)` (largeur 235px)
- `margin-top: 10%` depuis le haut de la page
- `max-height: 50vh`, scroll interne
- Header : titre + bouton ×
- Liste des playlists scrollable (`max-height: 221px`)
- Bouton "Créer une playlist" en bas

---

## 11. Menu contextuel (trois points)

**Style** : `.submenu-option`
- `position: absolute`, fond `#202020`, `border-radius: 12px`
- `padding: 8px 0`
- `width: 315px`
- Box-shadow légère
- z-index 4

**Chaque item** : `.submenu-option-item`
- `height: 36px`, `line-height: 36px`, `font-size: 14px`
- `padding: 0 16px`
- 1 ligne max, ellipsis
- Hover : fond `#383838`
- Icône SVG à gauche (`vertical-align: middle`)

**Séparateur** dans le menu : `margin: 8px 0`

---

## 12. Vue Playlist

**Disposition** : flexbox horizontal, `margin-left: calc(210px + 24px)`.

### Panneau latéral gauche (fixe)

- `position: fixed`, `width: 318px`, `height: calc(100vh - 104px)`, `padding: 24px`

Contenu de haut en bas :

**Miniature de la playlist**
- Image pleine largeur, `min-height: 178px`, `border-radius: 16px`
- Fond de remplacement : `#222222`
- Hover : `opacity: 80%`, transition 0.3s
- `margin-bottom: 16px`

**Titre** : `font-size: 24px`

**Informations** : `margin-top: 18px`, `font-size: 14px`, couleur `#aaa` (ex : "X vidéos")

**Boutons d'option** (`margin-top: 8px`)
- Bouton Shuffle (icône mélange)
- Bouton trois points (menu contextuel)
- Bouton Édition (icône crayon)
- Le premier bouton a `margin-left: -12px` pour l'alignement visuel

**Menu contextuel de la playlist** (sous les boutons)
- Options : "Ajouter une vidéo", "Supprimer la playlist"
- Largeur : définie par `--submenu-playlist-options-width`

### Colonne principale (liste de vidéos)

- `width: calc(100% - 360px)`, `margin-left: calc(318px + 48px)`
- `min-height: calc(100vh - 56px)`
- Fond : `#0f0f0f`
- `padding-right: 24px`

**Barre de tri** : `padding: 18px 0 8px 30px`
- Bouton "TRIER" (icône filtre + texte majuscule)
- Menu déroulant : 5 options de tri

**Liste des vidéos** : grille CSS `36px + 120px + auto + 50px`

Chaque ligne :
- Hauteur totale : environ 83.5px avec padding (`padding: 8px 0`)
- Col 1 (36px) : numéro d'ordre (centré)
- Col 2 (120px) : miniature, `max-height: 67.5px`, `border-radius: 8px`, fond `#202020`
- Col 3 (auto) : `padding-left: 8px`, `padding-top: 5px`
  - Titre : 14px, 600 weight, 2 lignes max, ellipsis, `margin-bottom: 14px`
  - Auteur + date en secondaire
- Col 4 (50px) : bouton trois points (invisible, visible au hover de la ligne)
- Hover sur la ligne : fond `#272727`, border-radius 12px, cursor pointer

**Menu contextuel d'une vidéo de playlist** :
- "Ajouter à la file d'attente"
- "Enregistrer dans une playlist"
- Séparateur
- "Supprimer de [nom playlist]"
- "Définir comme miniature de la playlist"

---

## 13. Page Paramètres

**Disposition** : `margin-left: calc(210px + 24px)`.
**Titre** : "Paramètres", affiché en haut.
**Navigation** : 3 onglets radio-button style.

### Onglet "Chaînes et filtres"

Tableau avec en-tête à 3 colonnes : **Chaînes** / **Notifications** / **Filtres**.
Chaque ligne : avatar + nom de la chaîne, toggle notifications, bouton filtre.

### Onglet "Catégories"

Liste drag & drop avec en-tête à 4 colonnes : **Ordre** / **Chaînes** / **Notifications** / **Chaînes**.

### Onglet "Configurations"

Sections séparées par des bannières `.config-separator-banner` :
- Fond `#212121`, border top/bottom `1px solid #222`, border-radius 16px, padding `12px`
- Titres de section : "Paramètre Youtube", "Paramètre Serveur", "Paramètre du lecteur", etc.

Chaque paramètre : grille `30%` label / `70%` input.

Paramètres affichés :
- URL de base pour les chaînes (text)
- URL de base pour les playlists (text)
- Port (number, 4 chiffres)
- Intervalle de rafraîchissement en minutes (number, min 1)
- Ajustement heure été/hiver (number, min 0)
- Période de recherche des vidéos en jours (number, min 1, max 30)
- Nombre de vidéos par page (number, min 8)
- Vitesse de lecture (range, min 1, max 2, step 0.1) avec affichage de la valeur courante

Bouton "Valider" : centré, fond `#272727`, border-radius 25px.

---

## 14. Éléments communs

### Boutons icône (`.btn`)

- Fond transparent
- `border: none`
- `cursor: pointer`
- `border-radius: 50%`
- Effet ripple/hover au clic (pseudo-element `::after`, background rgba)

### Checkbox personnalisée

- Bordure `2px solid #ececec`, border-radius 3px, 18×18px
- Cochée : fond `#338cff`, bordure `#338cff`
- Coche : trait blanc `border-width: 0 3px 3px 0`, rotaté 45°

### Séparateurs de liste

- `border-top: 1px solid #353535`
- `margin: 12px 0`

### Images d'avatar (chaînes)

- `border-radius: 50%`
- Fond de remplacement : `#222222`
- Chaîne mutée : `filter: grayscale(80%)`

### Liens

- `text-decoration: none`
- Couleur par défaut : `#aaa`
- Hover : `#ececec`
- Liens "en ligne" (dans les textes) : `color: #338cff` (`.blue-link`)

---

## 15. Responsive

Sur les écrans **≤ 800px** : le menu latéral se réduit automatiquement lors de l'ouverture d'une pop-up.

Sur les écrans **≤ 1015px** (player plein écran) :
- Les colonnes gauche et droite s'empilent verticalement
- La colonne gauche prend `100%` de la largeur
- Les panneaux `.list-wrapper` prennent `100%` de la largeur (pas la largeur fixe 398px)
- Le dernier `.list-wrapper` a `margin-bottom: 30px`
