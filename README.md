# Stats Hand : mode d'emploi

Ce dépôt contient l'appli de statistiques de l'équipe **seniors garçons du Pays Riolais HB** (Honneur masculine, poule A) et le **robot** qui remplit automatiquement les statistiques des deux équipes, garçons et filles, à partir des feuilles de match de la fédération.

L'appli des filles (Nationale 3 féminine) est dans le dépôt voisin **stats-n3f**. Elle utilise le même code et le même robot : tout ce qui suit la concerne aussi.

Ce document s'adresse à quelqu'un qui reprendrait l'appli sans connaître son fonctionnement. Aucune compétence en programmation n'est nécessaire pour les gestes courants.

---

## 1. Comment ça marche

```
Site de la FFHandball (résultats, feuilles de match PDF)
        │  lu par le robot (GitHub Actions, plusieurs fois par jour)
        ▼
Google Sheets (un fichier par équipe : onglets clubs, journal du robot...)
        │  publié sur le web en CSV
        ▼
Appli (GitHub Pages)  ──►  téléphones des joueurs, parents, supporters
        │
        └─ notifications sur téléphone (service gratuit ntfy)
```

1. Après chaque match, la table de marque publie la **feuille de match** sur le site de la fédération.
2. Le **robot** la lit : score, buteurs, tirs, arrêts, exclusions, déroulé minute par minute. Il écrit tout dans le Google Sheets de l'équipe concernée, puis envoie les notifications.
3. L'**appli** relit le Google Sheets à chaque ouverture. Les débriefs, articles, pronostics (chances de gagner en %) et projections sont calculés directement dans l'appli, à partir de ces données.
   Les **articles « À la une »** et les **résumés de match** analysent aussi ce que change chaque journée : écart en tête avant et après, chances de titre ou de podium selon la projection (recalculée telle qu'on la voyait juste avant et juste après la journée), records de la saison, affiche de la journée suivante et prochain match de Rioz. Pour éviter les redites, chaque tournure a plusieurs variantes, utilisées à tour de rôle d'une journée à l'autre. L'accueil montre notre saison en trois chiffres (rang, écart, chances de titre) et le dernier article ; sur la page d'un match joué, la courbe du score, l'avant-match et le comparatif des deux équipes sont repliés.
   Pour le plaisir : « Le saviez-vous ? » (stats étonnantes recalculées à chaque ouverture), « Bats l'appli » (pronostic du match de Rioz contre celui de l'appli, gardé sur le téléphone) et quelques surprises (confettis après une victoire, logo qui tourne quand on le touche).
   Parmi ces calculs : le **bilan discipline** (buts gagnés ou perdus quand les effectifs sont inégaux, réel et théorique d'après le nombre d'exclusions provoquées et subies) et les **notes sur 10** des joueurs (d'après les feuilles de match seulement, sans la défense ni les passes ; buts légèrement pondérés par la défense adverse, gardiens comparés au % attendu légèrement ajusté à cet adversaire, bonus de victoire et malus de défaite modérés de 0,2 ; buts et arrêts des 15 dernières minutes d'un match serré valorisés). Repères pour un gardien : 30 % d'arrêts (la moyenne) ≈ 5,5 ; 40 % ≈ 7,5 ; 50 % ≈ 8,5 à 9 ; 60 % et plus ≈ 9,5 à 10. En coupe, les adversaires d'une division au-dessus sont listés dans `config.js` (`coupePlusForts`) : % d'arrêts attendu 3 points plus bas, buts comptés à 110 %.

## 2. Où sont les choses

| Élément | Où | Remarque |
|---|---|---|
| Appli garçons | https://ritemo.github.io/stats-hand/ | dépôt GitHub `Ritemo/stats-hand` |
| Appli filles | https://ritemo.github.io/stats-n3f/ | dépôt GitHub `Ritemo/stats-n3f` |
| Sheets garçons | Google Drive, ID `1J52Ra-9AspvEoIDa4R31qqO0adcvNuylc_y7Hjbj-vo` | propriétaire : Mathieu Cognard |
| Sheets filles | Google Drive, ID `1bFnSlIoJ8UMcl6yyvGi6OhxzJTprp04G0fQuj0fx8i0` | propriétaire : Mathieu Cognard |
| Compte du robot | `robot-fdm@stats-honneur-robot.iam.gserviceaccount.com` | doit être **éditeur** des deux Sheets |
| Clé du robot | GitHub > stats-hand > Settings > Secrets and variables > Actions > secret `GOOGLE_CREDENTIALS` | voir la règle de sécurité ci-dessous |
| Mode du robot | même endroit, onglet Variables : `ROBOT_MODE` (garçons) et `ROBOT_MODE_N3F` (filles) | valeur normale : `reel` |

> **Règle de sécurité.** La clé du robot (un fichier JSON) ne doit jamais être envoyée à quelqu'un, ni copiée dans le dépôt, ni collée dans un message. Elle ne se trouve que dans le secret GitHub. Si elle a fuité : Google Cloud Console > projet `stats-honneur-robot` > IAM > Comptes de service > `robot-fdm` > Clés : supprimer l'ancienne clé, en créer une nouvelle et la coller dans le secret `GOOGLE_CREDENTIALS`.

### Fichiers des dépôts

| Fichier | Rôle | Identique dans les deux dépôts ? |
|---|---|---|
| `index.html` | la page de l'appli (charge les fichiers ci-dessous) | oui |
| `app.css` | l'apparence (couleurs, mise en page) | oui |
| `js/` | le code de l'appli, en 8 fichiers : `base.js` (outils, données), `pages.js` (accueil, classements, calendrier), `articles.js` (À la une), `matchs.js` (fiches, débriefs), `modele.js` (cotes, notes), `fun.js` (surprises, arbitres), `concours.js` (pronos), `demarrage.js` (lancement) | oui |
| `sw.js` | fonctionnement hors connexion et mises à jour | oui |
| `config.js` | réglages propres à l'appli : nom, Sheets, garçons ou filles, notifications | **non**, un par dépôt |
| `manifest.json`, `icon-*.png`, `logos/` | nom et icône sur le téléphone, logos des clubs | non |
| `tests/verif.js` | contrôle automatique avant chaque mise en ligne | oui |
| `.github/workflows/sync-hand.yml` | robot qui vérifie toutes les 15 minutes que le code commun est identique chez les filles, et le recopie sinon | stats-n3f seulement |
| `.github/workflows/verif-deploy.yml` | lance le contrôle, puis la mise en ligne | oui |
| `robot-fdm/robot/` | le robot (Python) et ses réglages `config_honneur.json`, `config_n3f.json` | stats-hand seulement |
| `.github/workflows/robot-fdm.yml` | horaires du robot | stats-hand seulement |

### Horaires du robot (heure de Paris en hiver)

| Quand | Fréquence |
|---|---|
| Tous les jours | un passage, vers 6 h 07 |
| Samedi | veille de 17 h 33 à minuit : un passage toutes les 10 minutes |
| Dimanche | veille de 13 h 03 à 21 h : un passage toutes les 10 minutes |

En été, tout est une heure plus tard.

GitHub ne garantit pas les tâches programmées : il en saute beaucoup le samedi soir et peut retarder le passage du matin de plusieurs heures. C'est pourquoi, le samedi et le dimanche, le premier lancement de la journée (celui du matin, même en retard, ou un lancement de secours) met le robot en « veille » : il fait alors un passage toutes les 10 minutes jusqu'à la fin de soirée. Un passage GitHub dure 6 heures au plus : avant la limite, le robot relance lui-même la suite. Des lancements de secours (17 h 33, 19 h 33 et 21 h 33 le samedi ; 13 h 03, 15 h 03 et 17 h 03 le dimanche) démarrent la veille si GitHub a sauté les précédents. Pour un match un autre soir (vendredi, match reporté), lancer le robot à la main en mode `veille`.

### Notifications (appli gratuite ntfy)

Pour recevoir les notifications : installer l'appli **ntfy**, toucher **+** et saisir le nom de l'abonnement.

| Abonnement | Contenu |
|---|---|
| `prhb-honneur-r7k2q` | garçons : match du Pays Riolais et journées complètes |
| `prhb-honneur-tous-r7k2q` | garçons : tous les résultats du championnat |
| `prhb-n3f-r7k2q` | filles : match du Pays Riolais et journées complètes |
| `prhb-n3f-tous-r7k2q` | filles : tous les résultats du championnat |
| `prhb-alerte-r7k2q` | **pour la personne qui gère l'appli** : problèmes du robot, mise en ligne bloquée, et chaque lundi l'audit des cotes |

---

## 3. Gestes courants

### Mettre à jour l'appli
1. Dans **stats-hand** uniquement : **Add file > Upload files**, déposer les fichiers modifiés (`index.html`, `app.css`, fichiers de `js/`, `sw.js`). Ne pas toucher à `config.js`. L'appli des filles suit toute seule : le robot de synchronisation de **stats-n3f** recopie le code commun dans les 15 minutes (ou tout de suite avec **Actions > Synchronisation depuis stats-hand > Run workflow**). Quand c'est Claude qui fait la modification, il recopie lui-même aussitôt.
2. Valider. Le contrôle automatique se lance tout seul (onglet **Actions**, ligne « Vérification et mise en ligne »). Après 2 à 3 minutes : coche verte, l'appli est en ligne.
3. Sur le téléphone, fermer puis rouvrir l'appli pour voir la nouvelle version.

Si le contrôle trouve un problème, la mise en ligne est bloquée, l'ancienne version reste en place et une alerte part sur `prhb-alerte-r7k2q`.

### Relancer le robot à la main
Dépôt **stats-hand** > **Actions** > « Robot feuilles de match » > **Run workflow**, puis choisir le mode :

| Mode | Effet |
|---|---|
| `reel` | passage normal : importe les feuilles de match pas encore lues |
| `veille` | un passage `reel` toutes les 10 minutes pendant 3 heures (pour un match en semaine) |
| `veille-suite` | utilisé par le robot lui-même pour prolonger une veille au-delà de 6 heures |
| `controle` | n'écrit rien dans les onglets clubs, remplit seulement `_Import_Controle` (pour vérifier) |
| `rattrapage` | comme `reel`, et en plus corrige les noms et ajoute les joueurs manquants dans les journées déjà saisies, sans toucher aux chiffres |
| `test-notif` | envoie un message de test sur chaque abonnement ntfy |
| `agrandir-test`, `agrandir` | réservé : a servi à agrandir les tableaux des onglets clubs |

### Corriger une donnée
Corriger directement dans le Google Sheets, dans l'onglet du club. Le robot n'écrit jamais dans une journée déjà remplie pour un club : une correction manuelle n'est pas écrasée. L'appli la prend en compte à la prochaine ouverture (Google met environ 5 minutes à republier).

### Matchs de coupe (écran « Coupe »)
Les matchs de coupe de Rioz (Coupe de France régionale, etc.) sont rangés à part, dans l'onglet `_Coupes` de chaque Sheets, rempli par le robot. Ils ne comptent dans **aucune** stat du championnat (classements, buteurs, notes, records). Dans l'appli, on les trouve au bout des pastilles du Calendrier (J1, J2... puis « Coupe ») : liste des tours, puis pour chaque match le score, la courbe du score, les notes du match (calculées comme en championnat, mais sans entrer dans les notes de saison, le top 20 ni « Les 7 »), nos buteurs, nos gardiens et les meilleurs buteurs adverses.
- Le robot trouve seul les coupes où le club est engagé (réglages `coupe_club`, numéro du club sur le site de la fédération, et `coupe_genre` dans les fichiers `config_*.json`). Il fait une recherche complète au plus toutes les 12 heures et, entre deux, ne relit que les matchs de Rioz en cours. Une notification part au résultat.
- L'appli lit l'onglet grâce à son numéro `gid.coupes` dans `config.js` (le robot l'écrit dans son journal GitHub : « onglet _Coupes : ... gid ... »). Sans ce numéro, l'écran Coupe n'apparaît pas.

### Erreurs sur une feuille de match (corrections.json)
Quand la table de marque se trompe (par exemple des arrêts notés au nom d'un joueur de champ au lieu du gardien), on l'inscrit dans `robot-fdm/robot/corrections.json` avec le code de la feuille. Le robot applique alors la correction à chaque lecture de cette feuille (statistiques et déroulé du match), et répare tout seul une journée déjà importée : il rend les arrêts au bon gardien et libère la ligne ajoutée à tort. Exemple en place : J10 Rioz-Maiche (feuille WAGRRMS), arrêts notés au nom de Leonis Monnot rendus à Mathieu Cognard.

### Barre du bas
Six onglets : Accueil, À la une, Calendrier, Classement (avec les sous-onglets Stats, Équipes et Arbitres), Joueurs, Pronos (le concours).

### Arbitres (Classement > Arbitres)
Le robot relève sur chaque feuille de match le nom des juges arbitres (colonne « Arbitres » de l'onglet `_Matchs`). L'appli en tire un classement des arbitres qui sanctionnent le plus : exclusions de 2 minutes par match (les deux équipes), comparées à la moyenne de la poule, et cartons rouges. Classés à partir de 2 matchs ; quand deux arbitres officient ensemble, le match compte pour chacun. Avant un match, le robot relève aussi les arbitres désignés sur le site de la fédération (dès qu'ils sont connus, et ils peuvent encore changer) : la page du match à venir et la carte « Prochain match » de l'accueil les affichent avec leur nombre moyen d'exclusions de 2 min par match. Chaque arbitre a sa page de détail (2 min à l'équipe qui reçoit ou aux visiteurs, 7 m marqués par match, bilan avec Rioz, liste de ses matchs), et son nom est cliquable sur la page d'un match.

### Concours de pronostics (écran « Concours »)
Un concours entre amis, accessible par l'onglet **Pronos** de la barre du bas (et par une carte sur l'accueil), qui simule des paris sportifs avec de faux jetons.
- Chaque joueur a **10 jetons par journée**. Il fait autant de **tickets** qu'il veut (au moins 1 jeton par ticket), tant que le total ne dépasse pas 10 jetons sur la journée.
- Un ticket peut être **simple** (un seul pari) ou **combiné** (plusieurs matchs, un pari par match) : toutes les sélections doivent passer, et les cotes se multiplient. On peut aussi tout miser sur une surprise.
- Paris possibles sur chaque match, chacun expliqué en clair dans l'appli : résultat (1, N, 2), double chance (1 ou nul, pas de nul, nul ou 2), total de buts (« plus de 59,5 » = 60 buts ou plus) et handicap (« Rioz −4,5 » = Rioz gagne de 5 buts ou plus).
- Un ticket gagné rapporte **mise × cote** en points ; le **classement** de tous les joueurs se met à jour tout seul avec les résultats. Les cotes viennent du modèle de l'appli, sans marge, et restent cohérentes entre elles (la double chance correspond bien aux deux résultats). Elles sont adoucies pour rester entre 1,05 et 12 : pas de favori à 1,01 ni de surprise à 25.
- Un **tutoriel interactif** se lance tout seul à la première visite, directement sur l'écran des paris : chaque étape éclaire un endroit de l'écran (« touche ici »), du premier pari au combiné, à la mise et au classement. Rien n'est parié sans validation. On peut le passer, et le relancer depuis l'onglet **Aide** (qui garde aussi les règles et des exemples chiffrés).
- Les paris se ferment au premier coup d'envoi des matchs du ticket ; un ticket peut être annulé jusque-là. Les tickets des autres deviennent visibles une fois leurs matchs commencés.
- Chaque joueur choisit un nom et un code à 4 chiffres (le code protège son nom et sert à se reconnecter sur un autre téléphone).
- Les paris sont sauvegardés par un petit script Google gratuit (`concours/Code.gs`), commun aux deux applis, qui les range dans un classeur « Concours pronos Stats Hand » de ton Drive (onglets Joueurs et Tickets ; l'ancien onglet Paris ne sert plus). En cas de litige, on peut corriger ou annuler un pari à la main dans ce classeur (colonne « Annulé le »).
- **Mise en place** (déjà faite le 22/12/2026, à refaire seulement pour repartir de zéro) :
  1. Aller sur script.google.com, « Nouveau projet », le nommer « Concours pronos ».
  2. Remplacer tout le contenu de `Code.gs` par celui du fichier `concours/Code.gs` du dépôt, enregistrer.
  3. Choisir la fonction `installer` en haut, cliquer « Exécuter » et accepter les autorisations (le classeur est créé dans ton Drive).
  4. « Déployer » > « Nouveau déploiement » > type « Application Web » ; « Exécuter en tant que : moi » ; « Qui peut accéder : tout le monde ». Copier l'adresse qui finit par `/exec`.
  5. Coller cette adresse dans `concoursUrl` du `config.js` des deux dépôts (ou la donner à Claude). L'écran Concours apparaît alors sur l'accueil.
- Si on modifie `Code.gs` plus tard : « Déployer » > « Gérer les déploiements » > crayon > « Nouvelle version », pour garder la même adresse.

### Audit des cotes (chaque lundi)
La **projection de fin de saison** rejoue 5 000 fois les matchs restants. Dans chaque saison simulée, la force de chaque équipe est légèrement décalée au hasard (elle n'est connue qu'à peu près après quelques matchs), pour ne pas être trop sûre d'elle.

Le lundi matin, le workflow « Audit des cotes » compare les prévisions des deux applis aux résultats (vainqueur trouvé, écart prévu et écart réel) et envoie un résumé sur `prhb-alerte-r7k2q`. Il ne modifie rien. Si le résumé dit « À revoir », demander à Claude d'ajuster le réglage du modèle (`ODDS` dans `index.html`). Le même bilan est visible dans l'appli, onglet Projection, section « Fiabilité des prévisions ».

### Où regarder ce qu'a fait le robot
Onglets techniques créés par le robot dans chaque Sheets :
- `_Robot_Journal` : une ligne par match traité (IMPORTÉ, EN ATTENTE, ERREUR, À CONFIRMER...).
- `_Import_Controle` : ce que le robot écrirait en mode `controle`, avec les écarts par rapport aux saisies.
- `_Licences` : licence vers ligne de chaque joueur. Ne pas modifier, sauf erreur de rattachement.
- `_Matchs` : détails des rencontres (horaire, salle, mi-temps, déroulé minute par minute).

Dans le dépôt :
- Fichiers `robot-fdm/robot/derniere_execution_*.txt` du dépôt : le dernier passage.
- Fichiers `robot-fdm/robot/alertes_*.txt` : les problèmes en cours (vides ou absents si tout va bien).

---

## 4. Si ça ne marche plus

| Message ou symptôme | Cause probable | Que faire |
|---|---|---|
| Alerte « Robot : problème », ligne « pas de feuille de match importée plus de 24 h après le match » | match reporté, ou feuille pas encore publiée par la table de marque | vérifier le match sur le site de la fédération. S'il est reporté, rien à faire. Si la feuille existe, relancer le robot en mode `reel` |
| Alerte « Robot : problème », « Le robot s'est arrêté : ... données introuvables sur la page » | le site de la fédération a changé de présentation | le robot doit être adapté (voir plus bas, « Faire évoluer ») |
| Alerte « Robot : problème », « ... invalid_grant », « PERMISSION_DENIED », « 403 » | clé du robot expirée ou supprimée, ou Sheets plus partagé avec le compte du robot | vérifier que le compte du robot est éditeur du Sheets, sinon recréer une clé (voir règle de sécurité) |
| Alerte « Robot : problème », statut « À CONFIRMER » ou « FEUILLE SUSPECTE » | nom de joueur ambigu, ou feuille de match manifestement mal remplie | lire le détail dans `_Robot_Journal`, corriger à la main dans le Sheets si besoin |
| Alerte « Robot : installation impossible » | panne passagère de GitHub ou de Python | relancer le robot ; si ça recommence, attendre quelques heures |
| Alerte « Robot : tout est rentré dans l'ordre » | le problème signalé a disparu | rien |
| Alerte « Mise en ligne bloquée » | le contrôle a trouvé une erreur dans la nouvelle version de l'appli | redéposer la version précédente de `index.html`, ou faire corriger la nouvelle |
| L'appli affiche une ancienne version | le téléphone garde l'ancienne en mémoire | fermer complètement l'appli et la rouvrir, ou toucher le bouton d'actualisation en haut à droite |
| L'appli affiche « Impossible de charger les stats » | pas de réseau, ou Google ne répond pas | réessayer plus tard ; l'appli garde une copie hors connexion |
| Un résultat n'apparaît pas | feuille pas encore publiée, ou robot pas encore passé | attendre le prochain passage, ou relancer le robot en mode `reel` |

Une même panne n'est signalée qu'une fois, pas à chaque passage du robot. Quand elle disparaît, un message « tout est rentré dans l'ordre » le confirme.

### Créer l'application Android (APK)
Coller l'adresse de l'appli sur pwabuilder.com, puis *Package for stores > Android*. L'APK affiche l'appli en ligne : il n'a pas besoin d'être refait à chaque mise à jour.

---

## 5. Passer à la saison suivante (été)

1. **Ne pas vider ni réutiliser** les Sheets de la saison qui se termine : ils servent d'archive et permettront de comparer les saisons.
2. Pour chaque équipe, créer le nouveau Sheets : Fichier > Créer une copie du Sheets de la saison précédente, puis effacer les chiffres des onglets clubs, `_Matchs`, `_Robot_Journal`, `_Licences` et `_Import_Controle`. Renommer les onglets clubs selon les nouvelles équipes de la poule.
3. Partager chaque nouveau Sheets avec le compte du robot (`robot-fdm@...`) en **éditeur**.
4. Publier chaque Sheets sur le web : Fichier > Partager > Publier sur le web > format CSV. Noter l'adresse publiée et le numéro (`gid`) de chaque onglet lu par l'appli (il apparaît dans l'adresse quand on ouvre l'onglet).
5. Dans chaque dépôt, mettre à jour `config.js` : `sheet`, `gid`, `marque`, `championnat`. Vider aussi l'onglet `_Coupes`, et mettre à jour l'adresse de la saison dans `robot-fdm/robot/coupes.py` (ligne `B = ...`).
6. Dans `robot-fdm/robot/`, mettre à jour `config_honneur.json` et `config_n3f.json` : `sheet_id`, `poule_url` (adresse de la nouvelle poule sur le site de la fédération), `journees`, et la liste `equipes` (nom sur le site de la fédération > nom de l'onglet).
7. Ajouter les logos des nouveaux clubs dans `logos/` (voir `logos/LISTE-LOGOS.txt` pour le nom des fichiers).
8. Lancer le robot en mode `controle`, vérifier `_Import_Controle`, puis repasser en `reel`.

---

## 6. Limites des services gratuits

- **GitHub Actions** : illimité pour un dépôt public.
- **GitHub** désactive les tâches programmées d'un dépôt sans activité pendant 60 jours. Le passage quotidien du robot enregistre une trace, ce qui garde le dépôt actif ; si le robot a été arrêté à l'intersaison, le réactiver dans l'onglet *Actions*.
- **ntfy.sh** : gratuit, sans compte.
- **Google Sheets** : la publication sur le web peut mettre environ 5 minutes à refléter une modification.

---

## 7. Faire évoluer l'appli

L'appli et le robot ont été écrits avec l'aide de Claude (Anthropic). Pour une évolution ou une réparation, le plus simple est de fournir à Claude ce mode d'emploi, le fichier concerné (un fichier de `js/`, `robot.py`...) et, si besoin, une capture d'écran du problème.

- Le code de l'appli est découpé par thème dans `js/` (voir le tableau des fichiers), avec l'apparence dans `app.css` ; il est commun aux deux dépôts. Les différences entre garçons et filles sont dans `config.js`.
- Le robot est en Python : `robot.py` (programme principal) et `fdm.py` (lecture des feuilles de match PDF).
- Le contrôle automatique (`tests/verif.js`) empêche la mise en ligne d'une version qui casserait l'appli.
