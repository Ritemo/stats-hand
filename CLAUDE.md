# Stats Hand (seniors garçons, Pays Riolais HB)

Appli PWA (GitHub Pages) des stats du championnat Honneur masculine, poule A, saison 2026-2027, et robot qui remplit les Google Sheets des **deux** équipes (garçons ici, filles dans `stats-n3f`). Détails complets dans le README.

## Qui je suis et comment je travaille

- Mathieu Cognard. Je ne suis pas développeur : je décris ce que je veux, Claude code, teste et pousse.
- Je travaille surtout depuis mon téléphone (sessions cloud Claude Code), avec un abonnement Claude Pro : économise le quota (pas de relectures inutiles de gros fichiers, pas d'outils qui consomment des tokens en arrière-plan).
- Réponds en français, simplement, sans jargon. Jamais de tiret cadratin (caractère U+2014), ni dans les réponses ni dans les fichiers.
- Uniquement des outils et services gratuits (GitHub Actions, GitHub Pages, Google Sheets, ntfy...). Si quelque chose de payant semble nécessaire, demande d'abord.
- Pousse directement sur `main` une fois les tests passés. Pas de branche ni de pull request sauf si je le demande.
- Tu peux prendre les décisions de design et proposer des améliorations : je valide ou corrige ensuite.
- Le README est écrit pour quelqu'un qui reprendrait le projet sans savoir coder : mets-le à jour quand le fonctionnement change.

## Vérifier avant de pousser

- Lance les tests du dépôt (voir ci-dessous).
- Pour toute modification d'interface, ouvre l'appli avec Playwright (MCP déclaré dans `.mcp.json`) au format téléphone (390 x 844) et vérifie l'affichage, puis au format ordinateur si l'appli s'utilise aussi sur PC.
- Pense au cache du service worker (`sw.js`) : change sa version quand les fichiers de l'appli changent, sinon les téléphones gardent l'ancienne.

## Règles propres à ce projet

- Tests : `node tests/verif.js .` (appli). Robot : `robot-fdm/` (Python), lancé par `.github/workflows/robot-fdm.yml`.
- Le code de l'appli est découpé : `index.html` (la page), `app.css` (styles), `js/*.js` (8 fichiers par thème, chargés dans l'ordre par `index.html` ; tout nouveau fichier doit aussi être ajouté à `SHELL` dans `sw.js`).
- `index.html`, `app.css`, `js/`, `sw.js` et `tests/` sont communs avec `stats-n3f` : modifie-les **ici seulement**. Le code doit marcher pour les deux équipes (les différences passent par `config.js`).
- **Les deux applis doivent être mises à jour en même temps** : après avoir poussé une modification du code commun dans `stats-hand`, recopie aussitôt `index.html`, `app.css`, `js/`, `sw.js` et `tests/` dans `stats-n3f` et pousse-les. Le robot `sync-hand.yml` de `stats-n3f` vérifie toutes les 15 minutes que les deux versions sont identiques et recopie sinon (filet de sécurité). Ne reste pas à attendre la fin des mises en ligne : si l'une échoue, une alerte part sur ntfy.
- Deux applis distinctes (garçons, filles) même si le code est commun : ne pas les fusionner.
- Données : feuilles de match FFHandball (FDME). Disponibles par joueur : buts, tirs tentés, exclusions 2 min. Gardiens : seulement les arrêts, pas les tirs subis individuels, donc le % d'arrêt se calcule au niveau équipe.
- Personne ne saisit de stats en direct pendant les matchs : tout vient du robot ou d'une saisie après coup dans Google Sheets.
- Je suis gardien dans cette équipe.
