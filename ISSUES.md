# Issues — rss-tube

Fonctionnalités à implémenter, par ordre de priorité. Chaque issue décrit ce que la fonctionnalité doit faire du point de vue de l'utilisateur, avec le comportement attendu précis et les critères d'acceptance.

---

## 1. Récupération automatique des vidéos (RSS)

L'application surveille automatiquement les nouvelles vidéos publiées par les chaînes auxquelles l'utilisateur est abonné, sans qu'il ait à faire quoi que ce soit.

**Comportement**
- Au démarrage, l'application récupère immédiatement les nouvelles vidéos de toutes les chaînes actives
- Ensuite, la récupération se relance automatiquement à intervalle régulier (ex : toutes les 15 minutes), configurable dans les paramètres
- Seules les chaînes non mutées sont récupérées
- Seules les vidéos publiées dans la période configurée (ex : les 7 derniers jours) sont retenues
- Si une vidéo est déjà connue, ses métadonnées (titre, vues) sont mises à jour plutôt qu'une nouvelle entrée n'est créée
- Pendant la récupération, une barre de progression indique l'avancement (chaîne X sur Y)
- Quand de nouvelles vidéos sont disponibles, le feed se met à jour automatiquement sans rechargement de page
- Si la récupération est déjà en cours, un deuxième déclenchement est ignoré

**Critères d'acceptance**
- L'intervalle de récupération est configurable
- La période de recherche (en jours) est configurable
- Une chaîne en erreur (indisponible, supprimée) n'interrompt pas la récupération des autres chaînes, si elle est en erreur l'afficher dans les logs
- Le nombre de nouvelles vidéos trouvées est indiqué dans les logs

---

## 2. Refresh manuel

L'utilisateur peut déclencher manuellement une récupération immédiate des nouvelles vidéos.

**Comportement**
- Un bouton "Rafraîchir" est disponible dans l'en-tête de l'application
- Cliquer déclenche immédiatement une récupération de toutes les chaînes actives
- La barre de progression s'affiche pendant l'opération
- Le feed se met à jour dès la fin de la récupération

**Critères d'acceptance**
- Le bouton est désactivé visuellement pendant qu'une récupération est en cours
- Cliquer plusieurs fois rapidement ne déclenche qu'une seule récupération

---

## 3. Feed principal — affichage des vidéos

Le feed est la vue principale de l'application. Il affiche toutes les nouvelles vidéos des chaînes auxquelles l'utilisateur est abonné, dans l'ordre chronologique inverse.

**Comportement**
- Les vidéos s'affichent en grille avec : miniature, titre, nom de la chaîne, nombre de vues, date de publication relative (ex : "il y a 2 heures")
- Les vidéos sont triées par date de publication, les plus récentes en premier
- Le feed est paginé : un nombre configurable de vidéos est affiché par page, avec des boutons Précédent/Suivant et un indicateur de page courante / total
- Si aucune vidéo n'est disponible, un message l'indique ("Pas de nouvelle notification !")
- Sur chaque vidéo, un menu contextuel (trois points ou clic droit) propose :
  - Ajouter à la file d'attente
  - Enregistrer dans "À regarder plus tard"
  - Enregistrer dans une playlist
  - Masquer la vidéo
- Au hover de l'image de la vignette afficher 3 boutons:
  - En haut à gauche l'icon pour master la vidéo (avec que l'icon)
  - en haut à droite un bouton avec seulement un icon,  Enregistrer dans "À regarder plus tard"  (avec que l'icon)
  - en haut à droite mais en dessous du bouton à regarder plus tard, un bouton Ajouter à la file d'attente (avec que l'icon)
- Un clique sur le nom de la chaine ervoie vers la chaine youtube dans un nouvelle onglet
- un clique sur l'image lis la vidéo dans le lecteur

**Critères d'acceptance**
- Le nombre de vidéos par page est configurable dans les paramètres
- Les vidéos masquées n'apparaissent plus dans le feed
- Le feed ne contient que les vidéos des chaînes et catégories actives (non mutées)

---

## 4. Filtrage du feed par catégorie

L'utilisateur peut afficher uniquement les vidéos d'une catégorie spécifique.

**Comportement**
- Une rangée de "chips" (onglets horizontaux) affiche toutes les catégories ayant des vidéos disponibles
- Cliquer sur une catégorie filtre le feed pour n'afficher que les vidéos des chaînes de cette catégorie
- Un chip "Tout" affiche le feed global (toutes les catégories actives)
- La rangée de chips défile horizontalement si elle dépasse la largeur de l'écran (scroll horizontal)
- Les catégories sans vidéos visibles n'apparaissent pas dans la rangée de chips
- Les catégories mutés apparaissant mais en grisé

**Critères d'acceptance**
- Le chip actif est mis en valeur visuellement
- Changer de catégorie recharge le feed filtré et remet la pagination à la page 1

---

## 5. Masquage de vidéos

L'utilisateur peut retirer une vidéo du feed sans la supprimer définitivement.

**Comportement**
- L'option "Masquer" est accessible depuis le menu contextuel de chaque vidéo du feed
- Une vidéo masquée disparaît immédiatement du feed sans rechargement de page
- Les vidéos masquées sont conservées en base de données et automatiquement supprimées lors du nettoyage périodique si elles ne sont pas sauvegardées dans une playlist ou un marqueur

**Critères d'acceptance**
- La vidéo disparaît du feed immédiatement après masquage
- La vidéo masquée reste accessible via son URL YouTube directe (elle n'est pas supprimée de YouTube)

---

## 6. Gestion des abonnements (chaînes)

L'utilisateur gère la liste des chaînes YouTube qu'il suit dans l'application.

**Comportement**

*Ajouter une chaîne*
- Depuis le menu latéral, un bouton "Ajouter une chaîne" ouvre un formulaire
- L'utilisateur saisit : nom de la chaîne, identifiant YouTube de la chaîne (`channel_id`), URL de l'avatar, et choisit une catégorie
- Si la chaîne existe déjà, un message l'indique et l'ajout est annulé

*Modifier une chaîne*
- Depuis la page des paramètres, chaque chaîne peut être modifiée : nom et URL de l'avatar

*Supprimer une chaîne*
- La suppression d'une chaîne retire ses vidéos du feed

*Muter/démuter une chaîne*
- Muter une chaîne suspend la récupération de ses vidéos sans la supprimer
- Les vidéos existantes de la chaîne restent visibles dans le feed jusqu'à leur expiration naturelle
- Démuter relance la récupération lors du prochain refresh

**Critères d'acceptance**
- Une chaîne mutée n'apparaît plus dans la récupération RSS
- La liste des abonnements est accessible dans les paramètres, triée par ordre alphabétique
- Une chaîne ne peut pas être ajoutée deux fois

---

## 7. Gestion des catégories

Les chaînes sont organisées en catégories pour permettre de filtrer le feed et de gérer les abonnements en groupes.

**Comportement**

*Créer une catégorie*
- Un formulaire permet de créer une nouvelle catégorie en lui donnant un nom et en y associant des chaînes existantes

*Modifier une catégorie*
- Le nom d'une catégorie peut être modifié

*Supprimer une catégorie*
- La suppression d'une catégorie ne supprime pas les chaînes qu'elle contient (elles restent dans les abonnements)

*Réordonner les catégories*
- Dans la page paramètres, les catégories peuvent être réordonnées par glisser-déposer (drag & drop)
- L'ordre est sauvegardé et reflété dans la rangée de chips du feed

*Ajouter / retirer des chaînes d'une catégorie*
- Depuis les paramètres, des chaînes peuvent être ajoutées ou retirées d'une catégorie
- Une chaîne peut appartenir à plusieurs catégories

*Muter/démuter une catégorie*
- Muter une catégorie mute toutes les chaînes qu'elle contient en une seule action
- Démuter une catégorie réactive toutes ses chaînes
- L'état muté est visible visuellement sur le chip et dans la liste des paramètres

**Critères d'acceptance**
- Le drag & drop de réordonnancement fonctionne y compris après navigation entre les vues
- Muter/démuter une catégorie reflète immédiatement l'état de toutes ses chaînes

---

## 8. Filtres globaux

Des mots-clés ou expressions peuvent être configurés pour exclure automatiquement des vidéos du feed, quelle que soit la chaîne.

**Comportement**
- L'utilisateur peut définir une liste de mots-clés à filtrer sur les **titres** et une liste séparée pour les **descriptions**
- Si le titre d'une vidéo contient l'un des mots-clés de la liste titre, la vidéo est exclue du feed
- Si la description contient l'un des mots-clés de la liste description, la vidéo est exclue
- Les filtres s'appliquent au moment de l'insertion des vidéos lors du refresh RSS, pas à l'affichage
- L'utilisateur peut ajouter et supprimer des entrées depuis une interface dédiée dans les paramètres
- Le filtrage est insensible à la casse
- Une vidéo sans description n'est pas exclue par les filtres sur la description

**Critères d'acceptance**
- Les filtres sont persistés et s'appliquent à chaque refresh suivant
- Supprimer un filtre ne retire pas rétroactivement les vidéos déjà filtrées

---

## 9. Filtres par chaîne

En plus des filtres globaux, chaque chaîne peut avoir sa propre configuration de filtrage pour affiner quelles vidéos sont gardées ou exclues.

**Comportement**
- Pour chaque chaîne, l'utilisateur peut configurer un ou plusieurs filtres avec :
  - Le **champ** sur lequel s'applique le filtre : titre ou description
  - Le **mode** : liste blanche (garder uniquement les vidéos qui matchent) ou liste noire (exclure les vidéos qui matchent)
  - Les **expressions** : une liste de mots-clés ou expressions à tester
- En mode liste blanche : si aucune expression ne matche, la vidéo est exclue
- En mode liste noire : si au moins une expression matche, la vidéo est exclue
- Les filtres par chaîne s'appliquent après les filtres globaux
- L'interface de configuration des filtres par chaîne est accessible depuis la page paramètres, sur la ligne de chaque chaîne

**Critères d'acceptance**
- Un filtre peut être créé, modifié et supprimé par chaîne
- Les expressions peuvent être ajoutées et retirées individuellement d'un filtre
- Les filtres s'appliquent immédiatement au prochain refresh

---

## 10. Player vidéo intégré — États d'affichage

L'utilisateur regarde les vidéos directement dans l'application via un lecteur YouTube embarqué, sans quitter la page.

**Comportement**

Le player a trois états :

*Miniature réduit (par défaut à l'ouverture)*
- Le player apparaît en bas à droite de l'écran, superposé au contenu
- Il affiche la vidéo en cours + son titre + l'index dans la file d'attente
- Un bouton ferme le player (avec confirmation si la file d'attente n'est pas vide)
- Un bouton bascule en mode "étendu"
- Un bouton bascule en mode "plein écran"

*Étendu (réduit + file d'attente visible)*
- La file d'attente s'affiche en colonne à côté du player miniature
- L'utilisateur peut voir toutes les vidéos en attente et naviguer dans la liste

*Plein écran*
- Le player occupe la majeure partie de l'écran
- La description de la vidéo s'affiche en dessous
- Les chapitres (extraits de la description) et les marqueurs personnels sont affichés dans un panel latéral
- Le nom et l'avatar de la chaîne sont affichés
- Des boutons d'action sont disponibles : "Marqueur" et "Enregistrer dans une playlist"

**Critères d'acceptance**
- Le player reste visible lors de la navigation entre les sections de l'application
- Fermer le player vide la file d'attente (avec confirmation préalable)
- Le passage entre les trois états ne coupe pas la lecture en cours

---

## 11. Player vidéo — Contrôle de la lecture

**Comportement**
- La vitesse de lecture est configurable de 0.25x à 2x
- La vitesse configurée dans les paramètres est appliquée par défaut à chaque nouvelle vidéo
- L'utilisateur peut modifier la vitesse pendant la lecture
- En cas d'erreur de chargement de la vidéo, le player effectue plusieurs tentatives automatiques
- Si la vidéo reste inaccessible après les tentatives, un lien permet de l'ouvrir directement sur YouTube
- La lecture passe automatiquement à la vidéo suivante dans la file d'attente en fin de vidéo

**Critères d'acceptance**
- La vitesse par défaut est persistée dans les paramètres
- La reprise automatique fonctionne même si la vidéo change entre deux sessions

---

## 12. Player vidéo — Sauvegarde et reprise de position

L'application mémorise où l'utilisateur s'était arrêté dans une vidéo pour reprendre au même endroit.

**Comportement**
- La position de lecture est sauvegardée automatiquement et régulièrement pendant la lecture
- Lors d'un rechargement de page, si une vidéo était en cours, la lecture reprend à la position sauvegardée
- La position et la file d'attente sont sauvegardées lors de la fermeture de l'onglet
- Si la position sauvegardée correspond à une vidéo terminée (position = fin), la prochaine vidéo de la file est lancée

**Critères d'acceptance**
- La position est mémorisée par vidéo (pas globalement)
- La reprise de position ne se déclenche qu'au chargement initial, pas à chaque mise en lecture/pause

---

## 13. File d'attente

L'utilisateur peut constituer une liste de vidéos à regarder à la suite.

**Comportement**
- Des vidéos peuvent être ajoutées à la file depuis :
  - Le feed (menu contextuel → "Ajouter à la file d'attente")
  - Une playlist (menu contextuel → "Ajouter à la file d'attente")
  - La liste des marqueurs dans le player
- La file est visible dans le player en mode étendu ou plein écran
- La vidéo en cours est mise en valeur dans la liste
- L'utilisateur peut sélectionner directement une vidéo dans la file pour la lire
- L'utilisateur peut supprimer une vidéo de la file
- Un bouton "Supprimer" efface complètement la file d'attente
- Le nombre de vidéos restantes dans la file est affiché
- Depuis la file, chaque vidéo dispose d'un menu contextuel permettant de l'enregistrer dans "À regarder plus tard" ou dans une playlist

**Critères d'acceptance**
- La file d'attente est persistée entre les rechargements de page
- Fermer le player vide la file (avec confirmation)
- La navigation précédent/suivant dans la file est disponible

---

## 14. Description, chapitres et liens dans le player

En mode plein écran, les informations détaillées de la vidéo sont affichées.

**Comportement**
- La description complète de la vidéo est affichée sous le player
- Les URLs dans la description sont rendues cliquables (s'ouvrent dans un nouvel onglet)
- Les hashtags dans la description sont rendus cliquables vers YouTube
- Si la description contient des chapitres (lignes au format `00:00 Nom du chapitre`), ils sont extraits et affichés dans une section "Chapitres" séparée dans le panel latéral
- Cliquer sur un chapitre fait sauter le player à ce moment dans la vidéo
- Les chapitres extraits de la description et les marqueurs personnels (sauvegardés par l'utilisateur) sont affichés dans deux sections distinctes du panel latéral

**Critères d'acceptance**
- Les sections Chapitres et Marqueurs sont chacune repliables
- Les chapitres ne s'affichent que si la description en contient
- Les liens dans la description ouvrent un nouvel onglet et ne quittent pas l'application

---

## 15. Playlists — Gestion

L'utilisateur peut organiser des vidéos dans des playlists personnelles.

**Comportement**

*Créer une playlist*
- Un bouton "Ajouter une playlist" dans le menu latéral ouvre un formulaire de création (nom)
- Une playlist spéciale "À regarder plus tard" existe par défaut et ne peut pas être supprimée

*Renommer une playlist*
- Le nom peut être modifié depuis la vue de la playlist (bouton édition)

*Supprimer une playlist*
- La suppression retire la playlist et toutes ses associations avec des vidéos
- Les vidéos elles-mêmes ne sont pas supprimées (sauf si elles n'ont aucune autre référence et sont expirées)

*Navigation*
- Toutes les playlists sont listées dans le menu latéral
- Cliquer sur une playlist affiche son contenu dans la vue principale

**Critères d'acceptance**
- La playlist "À regarder plus tard" n'a pas de bouton de suppression
- Une playlist peut avoir le même nom qu'une autre (pas de contrainte d'unicité nécessaire)

---

## 16. Playlists — Ajout et suppression de vidéos

**Comportement**

*Ajouter une vidéo depuis le feed ou une autre playlist*
- Depuis le menu contextuel d'une vidéo (feed ou playlist), l'option "Enregistrer dans une playlist" ouvre un sélecteur listant toutes les playlists
- L'option "Enregistrer dans À regarder plus tard" est un raccourci direct
- Si la vidéo est déjà dans la playlist sélectionnée, un message l'indique et elle n'est pas ajoutée deux fois
- Un lien "Créer une playlist" est disponible dans le sélecteur pour créer à la volée

*Ajouter une vidéo externe (par URL ou ID YouTube)*
- Depuis la vue d'une playlist, l'option "Ajouter une vidéo" permet de saisir un identifiant ou une URL YouTube
- L'application récupère les métadonnées de la vidéo (titre, miniature, chaîne, date de publication) et l'ajoute à la playlist
- Si la vidéo n'est pas connue de l'application (pas dans le feed), elle est sauvegardée localement

*Retirer une vidéo d'une playlist*
- Depuis le menu contextuel d'une vidéo dans la playlist, l'option "Supprimer de [nom playlist]" retire la vidéo de la playlist

**Critères d'acceptance**
- Une vidéo peut appartenir à plusieurs playlists simultanément
- Retirer une vidéo d'une playlist ne la supprime pas du feed ni des autres playlists

---

## 17. Playlists — Tri et lecture

**Comportement**

*Tri*
- La vue d'une playlist propose un bouton "Trier" avec les options :
  - Date d'ajout (plus récentes en premier)
  - Date d'ajout (plus anciennes en premier)
  - Les plus populaires (nombre de vues décroissant)
  - Date de publication (plus récentes en premier)
  - Date de publication (plus anciennes en premier)

*Lecture*
- Cliquer sur une vidéo de la playlist l'ouvre dans le player
- Un bouton "Lire tout" charge toutes les vidéos de la playlist dans la file d'attente et lance la première

*Shuffle*
- Un bouton "Mélanger" charge les vidéos de la playlist dans la file d'attente dans un ordre aléatoire et lance la lecture

*Miniature de la playlist*
- La miniature affichée pour la playlist dans le panel latéral correspond à la première vidéo de la playlist dans l'ordre de tri actuel
- Depuis le menu contextuel d'une vidéo dans la playlist, l'option "Définir comme miniature de la playlist" fixe la miniature indépendamment du tri

**Critères d'acceptance**
- Le tri ne modifie pas l'ordre persisté en base de données, seulement l'affichage courant (sauf si un tri permanent est explicitement souhaité)
- Le shuffle produit un ordre véritablement aléatoire (pas toujours le même)

---

## 18. Timecodes — Sauvegarder un marqueur

Pendant la lecture d'une vidéo, l'utilisateur peut sauvegarder un marqueur temporel avec une note pour y revenir plus tard.

**Comportement**
- En mode plein écran, un bouton "Marqueur" est disponible dans la barre d'actions
- Cliquer met la vidéo en pause et ouvre une popup demandant une note (texte libre)
- Valider sauvegarde le marqueur à la position courante de la vidéo avec la note
- Le marqueur apparaît immédiatement dans la liste "Marqueurs" du panel latéral
- Les marqueurs sont persistés — ils réapparaissent à chaque ouverture de cette vidéo, quel que soit l'endroit où elle est accessible (feed, playlist, file d'attente)

**Critères d'acceptance**
- La note est facultative (un marqueur peut n'avoir qu'un timecode sans note)
- Le marqueur est affiché avec son temps formaté (ex : 1:23:45) et la note
- Les marqueurs d'une vidéo sont affichés triés par position chronologique

---

## 19. Timecodes — Navigation et suppression

**Comportement**

*Navigation*
- Cliquer sur un marqueur dans la liste fait sauter la vidéo à ce moment précis
- Si le player est en mode réduit, cliquer sur un marqueur bascule en plein écran et saute au bon moment

*Suppression*
- Chaque marqueur dans la liste a un bouton de suppression
- Un marqueur supprimé disparaît immédiatement de la liste

**Critères d'acceptance**
- La suppression est définitive (pas de corbeille)
- Supprimer un marqueur ne modifie pas la position de lecture en cours

---

## 20. Page de paramètres — Configuration générale

L'utilisateur peut ajuster les réglages globaux de l'application.

**Comportement**
- La page de paramètres est accessible depuis un bouton dans l'en-tête
- Elle est organisée en trois onglets : "Chaînes et filtres", "Catégories", "Configurations"
- L'onglet "Configurations" permet de modifier :
  - L'intervalle de rafraîchissement automatique (en minutes)
  - La période de recherche des vidéos (en jours)
  - Le nombre de vidéos affichées par page
  - La vitesse de lecture par défaut (curseur de 0.25x à 2x)
- Les modifications sont sauvegardées et prises en compte immédiatement (sans redémarrage du serveur)

**Critères d'acceptance**
- Toutes les valeurs ont des contraintes de validation (ex : intervalle minimum de 5 minutes, période entre 1 et 30 jours)
- Un retour visuel confirme la sauvegarde

---

## 21. Page de paramètres — Chaînes et filtres

**Comportement**
- L'onglet "Chaînes et filtres" liste toutes les chaînes abonnées
- Pour chaque chaîne sont affichés : avatar, nom, statut (actif/muté)
- Sur chaque ligne, un bouton d'accès aux filtres de la chaîne permet de configurer les filtres par chaîne (voir issue 9)
- Un bouton permet d'activer/désactiver les notifications pour chaque chaîne (réservé pour l'implémentation future des badges)
- Les chaînes peuvent être éditées (nom, avatar) ou supprimées depuis cette vue

**Critères d'acceptance**
- La liste est triée par ordre alphabétique
- Les modifications sont reflétées immédiatement dans l'application

---

## 22. Page de paramètres — Catégories

**Comportement**
- L'onglet "Catégories" liste toutes les catégories
- L'ordre d'affichage peut être modifié par glisser-déposer
- Pour chaque catégorie : un bouton mute/démute, un bouton pour gérer les chaînes associées, un indicateur du nombre de chaînes
- Un bouton permet de créer une nouvelle catégorie

**Critères d'acceptance**
- Le drag & drop fonctionne correctement même après avoir navigué dans d'autres sections de l'application
- L'ordre sauvegardé est reflété dans la rangée de chips du feed

---

## 23. Recherche YouTube

**Comportement**
- Une barre de recherche est disponible en permanence dans l'en-tête
- Saisir un terme et valider (bouton ou touche Entrée) ouvre les résultats YouTube dans un nouvel onglet
- Le champ est vidé après la recherche

**Critères d'acceptance**
- La recherche peut être soumise via Entrée ou clic sur le bouton
- L'application reste ouverte et fonctionnelle dans l'onglet d'origine

---

## 24. Nettoyage automatique des vidéos expirées

L'application supprime automatiquement les vidéos obsolètes pour ne pas encombrer la base de données.

**Comportement**
- Les vidéos sont supprimées lorsqu'elles remplissent toutes ces conditions :
  - Masquées du feed (`visible = 0`)
  - Plus vieilles que la période de recherche configurée
  - Non sauvegardées dans une playlist
  - Sans marqueur temporel sauvegardé
- Les vidéos en playlist et expirées sont retirées du feed mais conservées dans la playlist
- Le nettoyage s'effectue automatiquement et périodiquement (ex : une fois par jour)
- Le nombre de vidéos supprimées est indiqué dans les logs

**Critères d'acceptance**
- Une vidéo avec un marqueur ou dans une playlist n'est jamais supprimée automatiquement
- Le nettoyage n'interrompt pas la récupération RSS si les deux se déclenchent en même temps

---

## 25. Notifications temps réel (WebSocket)

L'application maintient une connexion persistante avec le serveur pour recevoir des mises à jour sans rechargement de page.

**Comportement**
- Quand de nouvelles vidéos sont disponibles après un refresh, le feed se met à jour automatiquement
- La barre de progression du refresh disparaît automatiquement à la fin de la récupération
- La vitesse de lecture par défaut et le nombre de vidéos par page sont communiqués au client lors de la connexion initiale
- En cas de déconnexion (perte réseau, redémarrage serveur), la connexion est rétablie automatiquement

**Critères d'acceptance**
- La reconnexion est transparente pour l'utilisateur
- La mise à jour du feed ne perturbe pas une lecture en cours

---

## Récapitulatif par priorité

| # | Fonctionnalité | Priorité |
|---|----------------|----------|
| 1 | Récupération automatique des vidéos (RSS) | Essentiel |
| 2 | Refresh manuel | Essentiel |
| 3 | Feed principal — affichage et pagination | Essentiel |
| 4 | Filtrage du feed par catégorie | Essentiel |
| 5 | Masquage de vidéos | Essentiel |
| 6 | Gestion des abonnements (chaînes) | Essentiel |
| 7 | Gestion des catégories | Essentiel |
| 24 | Nettoyage automatique des vidéos expirées | Essentiel |
| 25 | Notifications temps réel (WebSocket) | Essentiel |
| 8 | Filtres globaux | Important |
| 9 | Filtres par chaîne | Important |
| 10 | Player — États d'affichage | Important |
| 11 | Player — Contrôle de la lecture | Important |
| 12 | Player — Sauvegarde et reprise de position | Important |
| 13 | File d'attente | Important |
| 14 | Description, chapitres et liens | Important |
| 15 | Playlists — Gestion (CRUD) | Secondaire |
| 16 | Playlists — Ajout et suppression de vidéos | Secondaire |
| 17 | Playlists — Tri, lecture, shuffle | Secondaire |
| 18 | Timecodes — Sauvegarder un marqueur | Secondaire |
| 19 | Timecodes — Navigation et suppression | Secondaire |
| 20 | Paramètres — Configuration générale | Secondaire |
| 21 | Paramètres — Chaînes et filtres | Secondaire |
| 22 | Paramètres — Catégories | Secondaire |
| 23 | Recherche YouTube | Secondaire |
