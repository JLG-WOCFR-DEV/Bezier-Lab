# Bézier Lab 2.3 — Atelier vectoriel constructif

Bézier Lab est une application statique d’apprentissage de l’outil Plume, des courbes de Bézier et de la géométrie vectorielle. L’ensemble fonctionne en **HTML, CSS, JavaScript et SVG natifs**.

Aucune installation n’est requise :

- pas de Node.js ;
- pas de npm ;
- pas de compilation ;
- pas de backend ;
- pas de compte utilisateur ;
- aucune dépendance réseau à l’exécution.

La version 2.3 ajoute un noyau vectoriel dérivé, des diagnostics localisés, les booléens, les offsets signés et trois nouveaux laboratoires. Le SVG/Bézier reste la source de vérité ; Cavalier Contours est local, différé et exécuté dans un Worker pour les opérations constructives.

## Démarrage

### Version autonome

Ouvrez directement :

```text
bezier-lab-standalone.html
```

Le fichier fonctionne depuis un disque local, une clé USB ou un hébergement statique. Les sources du cours, de l’Académie et du parcours sont incluses, mais leurs interfaces restent inertes jusqu’à leur première ouverture.

### Version structurée — recommandée pour l’hébergement

Déposez le dossier complet sur Apache, Nginx, GitHub Pages, Cloudflare Pages ou tout autre hébergement statique, puis ouvrez `index.html`.

```text
bezier-lab-v2.3-vectoriel/
├── index.html
├── styles.css
├── core.js
├── geometry-core.js
├── geometry-worker.js
├── state-codecs.js
├── editor-history.js
├── levels.js
├── storage.js
├── perf.js
├── app.js
├── geometry-loader.js
├── feature-loader.js
├── package.json
├── scripts/
│   ├── build-cavalier.mjs
│   ├── cavalier-entry.js
│   └── build-standalone.mjs
├── skills/
│   ├── bezier-vector-core/
│   └── bezier-vector-delivery/
├── vendor/
│   └── cavalier-contours/
├── qa/
│   ├── geometry-fixtures.json
│   ├── vector-fuzz-seeds.json
│   ├── performance-budget.mjs
│   ├── visual-regression.mjs
│   └── smoke.mjs
├── css/
│   ├── academy.css
│   ├── course.css
│   └── learning.css
├── modules/
│   ├── academy.js
│   ├── course.js
│   └── learning.js
├── performance.html
├── tests.html
├── QA-REPORT.json
├── QA-PERFORMANCE.json
├── PERFORMANCE-RESULTS.json
└── bezier-lab-standalone.html
```

La distribution structurée permet le cache HTTP et le chargement différé des grands modules pédagogiques.

### Moteur géométrique constructif

`cavalier-contours-js@0.1.1` est fourni localement sous forme d'un bundle navigateur ciblé. Il n'est pas chargé au démarrage : `BezierGeometry.load()` le matérialise uniquement lorsqu'un diagnostic ou une opération constructive le demande. La version autonome intègre la même source sous forme inerte et fonctionne depuis `file:` sans réseau.

Le modèle SVG/Bézier reste canonique. Cavalier opère uniquement sur des polylignes dérivées et ne modifie jamais silencieusement le tracé éditable. La décision complète, les fallbacks et la procédure de mise à niveau sont consignés dans `docs/adr/0001-cavalier-contours.md`.

`BezierGeometry.flattenPathData(d, { tolerance })` convertit désormais de façon adaptative les lignes, quadratiques, cubiques et arcs SVG, y compris les commandes relatives et les sous-chemins composés. Les budgets de récursion et de sortie échouent explicitement s'ils empêchent de tenir la tolérance. Le format produit et ses invariants sont détaillés dans `docs/geometry-flattening.md`.

Chaque arête aplatie conserve sa provenance `{path, segment, t0, t1}`. `BezierGeometry.closestPointOnFlattenedPath()` ramène ainsi une proximité vers le sous-chemin, le segment éditable et l’intervalle paramétrique concernés.

`BezierGeometry.normalizePathData()` classe désormais extérieurs, trous et îlots, corrige leur sens et isole les géométries ambiguës. `shapeFromPathData()` construit ensuite une `Shape` Cavalier uniquement si tous les anneaux sont valides et fermés.

Les résultats Cavalier redeviennent du SVG avec `polylineToPathData()` et `shapeToPathData()`. Les lignes restent `L`, les `bulge` restent des arcs circulaires `A`, et les trous conservent leur orientation ; aucune conversion automatique en Bézier n’est effectuée.

Le rendu éditeur utilise un cache borné par révision de chemin. Un drag invalide uniquement le contour concerné ; les changements structurels et restaurations d’historique reconstruisent l’ensemble de façon sûre.

Les opérations longues peuvent passer par `BezierGeometry.createWorkerClient()`. Les contours sont transférés en `Float64Array` avec `packContour()` ; `runLatest()` annule l’aperçu précédent, recrée le Worker et ignore toute réponse d’une génération obsolète. Le même contrat fonctionne en version structurée et dans le standalone HTTP ou `file:`, sans charger Cavalier sur le thread principal.

`BezierGeometry.findSelfIntersections()` et `diagnoseContours()` alimentent maintenant la section activable **Santé du tracé** dans l'éditeur et l'Atelier SVG. Les problèmes sont localisés sur leurs segments, décrits avec une gravité et une recommandation, et accompagnés des mesures d'aire signée, périmètre, orientation, régions et trous. Le diagnostic est recalculé après interaction et jamais dans `pointermove`.

`BezierGeometry.closestPointOnPathData()` raffine la projection directement sur les lignes, quadratiques, cubiques et arcs SVG canoniques. Le plan de correction n'est donc plus limité aux 360 échantillons fixes ; le mécanisme échantillonné reste le fallback sûr.

Les deux réparations automatiques volontairement bornées — inverser un contour fermé et retirer les sommets strictement redondants — affichent d'abord un aperçu. **Appliquer** est la seule étape qui modifie le tracé et elle est toujours annulable par l'historique.

Le score IoU vectoriel fonctionne désormais en mode **shadow** sur les formes simples fermées. `BezierGeometry.vectorIou()` mesure les aires de l'intersection et de l'union ; l'application exporte la comparaison raster/vectorielle par niveau et famille sans changer le score affiché. Les formes ouvertes, composées, trouées ou ambiguës conservent le raster. La calibration et les conditions d'une future bascule sont détaillées dans `docs/vector-score-calibration.md`.

L'Atelier SVG permet aussi de sélectionner deux chemins A/B et de prévisualiser union, intersection, soustraction ordonnée ou XOR. Le calcul s'exécute dans le Worker ; appliquer crée des régions SVG explicites et importables, tandis qu'annuler l'aperçu ou l'application conserve un historique local. Les résultats vides et entrées ambiguës sont refusés sans mutation. Le contrat complet est dans `docs/constructive-operations.md`.

Le même Atelier propose désormais les marges signées : `+` agrandit un contour fermé, `−` le retire, et une forme composée conserve ses trous et îlots. La zone de sécurité superpose le résultat sans mutation ; la création ajoute une géométrie SVG distincte et annulable. Les chemins ouverts restent volontairement limités à un parallèle en aperçu, sans faux support des caps ou jointures. Le contrat est détaillé dans `docs/offsets.md`.

Commandes de maintenance :

```text
npm run lint
npm run qa:fast
npm run build:geometry
npm run check:geometry
npm run build:standalone
npm run qa
```

`qa:fast` enchaîne lint, manifeste, budgets et les smokes critiques (tests navigateur, éditeur, Affinity, Académie, dump/raccourcis, standalone). `qa` ajoute le reste des smokes et les 34 références visuelles, à lancer localement sous macOS. En CI, les visuels sont ignorés : les baselines sont capturées sous Chrome macOS.

`?debug=1` active l’annonce de debug. **Ctrl+Alt+D** copie `BezierLab.dump()` (niveau, profil, tracés, historique, modules) dans la console. Une erreur JavaScript non gérée s’affiche en toast.

Les tickets Terra de la roadmap utilisent le skill projet `$bezier-vector-core`. Les tickets Luna utilisent `$bezier-vector-delivery` ; appliquer les deux lorsqu’une évolution numérique est également livrée dans l’interface. `AGENTS.md` conserve ce routage pour les prochaines sessions.

## Nouveautés 2.3

- passerelle adaptative SVG/Bézier → polylignes avec provenance segment/`t`, normalisation des extérieurs, trous et îlots, cache par révision et Worker annulable ;
- diagnostics de santé du tracé, auto-intersections localisées, mesures topologiques et réparations sûres prévisualisées puis historisées ;
- score IoU vectoriel en mode shadow, sans effet sur le score utilisateur tant que la calibration ne justifie pas une bascule ;
- Atelier SVG avec union, intersection, soustraction ordonnée, XOR, régions multiples, offsets signés, formes composées et parallèle ouvert en aperçu ;
- Académie portée à douze laboratoires avec auto-intersections, booléens, Shape Builder, comparateur d’assemblage, Join ≠ Unite ≠ Merge, trois lectures d’un même trou, offsets, fill par région Figma et recommandations adaptatives séparées du score du jeu ;
- corpus fuzz reproductible, matrice QA précis/auto/économie, contrôle WCAG 2.2 AA et budget DOM initial maintenu sous 1 100 éléments grâce à l’hydratation différée des contrôles constructifs ;
- standalone HTTP/`file:`, manifeste SHA-256, rapports de performance et références visuelles synchronisés pour la livraison 2.3.

## Nouveautés 2.2

### Mode Focus par défaut

L’application s’ouvre directement sur le tracé, sans dialogue imposé ni panneaux concurrents. La barre supérieure conserve uniquement l’historique et l’accès aux outils complets ; la consigne courante, le budget de nœuds et les commandes de tracé restent visibles autour du canevas.

Le bouton **Outils** — ou le raccourci `F` — restaure l’atelier complet. Le choix est mémorisé localement. Le tutoriel reste disponible à tout moment avec `T`, mais ne bloque plus le premier geste.

### Progression dans le plateau

Le statut central sert aussi de sélecteur compact : il affiche le niveau courant (`1/8 · Angles nets`) et ouvre le parcours sans réafficher les panneaux avancés.

Après validation, le score apparaît directement dans le plateau au lieu d’ouvrir une fenêtre modale. Deux décisions restent disponibles : corriger ou continuer. La correction indique le nœud ou les poignées à reprendre, la direction et l’amplitude approximative du déplacement.

La fiche permet aussi de rejouer le tracé utilisateur face à la solution experte. Lorsqu’une famille d’erreurs revient, l’application mémorise la compétence concernée et propose un niveau ciblé. Une réussite sans aide, au score requis et dans le budget idéal, est distinguée d’une simple validation assistée par l’état **Maîtrisé**.

### Rendu SVG conservé

Le déplacement d’un nœud ou d’une poignée ne détruit plus toutes les ancres et poignées du tracé. L’application conserve les éléments SVG et met à jour uniquement :

- le chemin concerné ;
- l’ancre modifiée ;
- ses poignées entrante et sortante ;
- les lignes de contrôle correspondantes ;
- l’aperçu utile.

Les événements `pointermove` sont regroupés dans une seule `requestAnimationFrame`. Plusieurs mouvements reçus avant la prochaine image produisent donc une seule mise à jour visuelle.

### Comparaison géométrique unifiée

Le score, le diagnostic local et le plan de reprise partagent désormais une seule comparaison bidirectionnelle entre le tracé utilisateur et la cible.

Les échantillons sont indexés dans une **grille spatiale uniforme**. La recherche du voisin le plus proche examine les cellules pertinentes au lieu de parcourir systématiquement tous les points cibles.

La comparaison retourne notamment :

- distances utilisateur → cible ;
- distances cible → utilisateur ;
- indices des voisins les plus proches ;
- erreur moyenne ;
- percentile 95 ;
- erreur maximale et localisation du pire défaut.

La silhouette fermée utilise `Path2D` et un canevas hors écran lorsque le navigateur le permet. Le test SVG natif reste disponible comme repli.

### Chargement progressif

Au démarrage, seuls l’éditeur, les niveaux, le stockage, la télémétrie et le chargeur sont actifs. Les interfaces suivantes sont matérialisées et chargées à leur première ouverture :

- cours généraliste — `C` ;
- Académie vectorielle — `L` ;
- parcours autonome — `J`.

Un survol ou un focus sur le bouton correspondant peut précharger les ressources sans initialiser le module. La version autonome applique le même principe avec des sources intégrées dans des gabarits inertes.

### IndexedDB pour les niveaux personnalisés

Les préférences et la progression légère restent dans `localStorage`. Les niveaux SVG personnalisés, leurs repères et leurs solutions expertes passent dans IndexedDB, avec :

- migration automatique de l’ancienne clé locale ;
- sauvegarde de secours en cas d’indisponibilité d’IndexedDB ;
- hydratation asynchrone après le premier rendu ;
- API d’estimation du stockage local.

### Modes de performance

Trois modes sont disponibles dans **Propriétés → Performance** :

- **Précis** : densité maximale pour les validations intermédiaires ;
- **Automatique** : adapte la qualité selon les mesures récentes ;
- **Économie** : réduit le travail visuel pendant l’interaction, sans diminuer la précision du score final.

Le raccourci `Ctrl + Alt + P` affiche le HUD de diagnostic. L’URL `index.html?perf=1` l’ouvre directement.

### Banc de performance

`performance.html` exécute localement :

- un stress test à 10, 50, 100 et 200 nœuds ;
- la mesure du rendu conservé ;
- la comparaison grille spatiale / recherche exhaustive ;
- le comptage du DOM initial ;
- le chargement différé des trois modules ;
- la vérification des budgets internes ;
- l’export du rapport JSON.

Les résultats varient selon le navigateur, le processeur, le mode d’alimentation et les autres onglets ouverts.

## Mesures de référence

Mesures obtenues sous Chromium headless 151, viewport 1440 × 1000, dans l’environnement de contrôle de cette livraison :

| Mesure | Résultat observé |
|---|---:|
| Tests navigateur | 181 / 181 |
| Smokes Playwright automatisés | 25 / 25 |
| Références visuelles | 34 / 34 |
| DOM initial structuré | 1 085 éléments |
| Réduction du DOM initial face à la 2.1 contrôlée | 25,9 % |
| Modules pédagogiques chargés au démarrage | 0 |
| Transfert initial structuré estimé, Brotli | 138,0 Kio |
| Worker géométrique différé, Brotli | 20,1 Kio |
| Fichier autonome estimé, Brotli | 226,1 Kio |
| Rendu conservé à 200 nœuds, p95 | 0,10 ms |
| Comparaison 560 × 1 200, p95 | 0,81 ms |
| Accélération face à la recherche exhaustive | 5,38× |
| Score du niveau de référence | 99 / 100 |
| Score IoU vectoriel, p95 | 0,11 ms |
| Débordement horizontal aux six breakpoints QA | 0 |

Ces nombres sont des mesures de non-régression dans un environnement donné, pas une garantie universelle.

## Fonctions principales

### Jeu et éditeur

- outil Plume et Sélection directe ;
- clic, cliquer-glisser, reprise, ouverture et fermeture ;
- poignées liées, dissociées ou asymétriques ;
- profils Figma, Illustrator, Affinity et Bézier Game ;
- disposition visuelle Figma ou Photoshop ;
- zoom de 50 à 1 600 %, molette centrée sur le pointeur et déplacement du canevas ;
- validation après chaque segment ;
- message de réussite automatique ;
- score de contour, silhouette et économie de nœuds ;
- aide progressive et plan de reprise localisé ;
- huit niveaux intégrés ;
- import et édition de niveaux SVG ;
- packs JSON portables ;
- solution experte enregistrable.

### Contenus pédagogiques

- tutoriel comparatif Figma / Illustrator / Affinity / Bézier Game ;
- Live Coach et pratiques guidées ;
- cours généraliste en neuf chapitres ;
- Académie vectorielle en douze laboratoires, dont auto-intersections, booléens, Shape Builder, comparateur d’assemblage, Join ≠ Unite ≠ Merge, trois lectures d’un même trou, offsets et fill par région Figma ;
- parcours autonome en trente unités (neuf chapitres, douze laboratoires, huit niveaux, une évaluation) ;
- évaluation théorique et pratique ;
- glossaire contextuel ;
- rapport local avec exports JSON et CSV.

## Raccourcis

| Action | Raccourci |
|---|---|
| Parcours autonome | `J` |
| Cours généraliste | `C` |
| Académie vectorielle | `L` |
| Tutoriel Plume | `T` |
| Pratique guidée | `G` |
| Atelier SVG | `A` |
| Plume | `P` |
| Sélection directe | `V` |
| Contraindre à 45° | `Maj` |
| Dissocier les poignées | `Alt/Option` |
| Annuler / rétablir | `Ctrl/Cmd + Z` / `Ctrl/Cmd + Maj + Z` |
| Vérifier | `Entrée` |
| Aide progressive | `H` |
| Zoom | `+` / `−` |
| Ajuster la cible | `1` |
| Zoom 100 % | `0` |
| Plein canevas | `F` |
| Déplacer | `Espace` + glisser |
| HUD performance | `Ctrl + Alt + P` |

Les raccourcis du canevas sont neutralisés lorsqu’un dialogue pédagogique ou l’atelier est ouvert.

## Documentation

- `PERFORMANCE.md` : architecture, budgets et méthode de mesure ;
- `PARCOURS-AUTONOME.md` : cursus, évaluation et rapport ;
- `COURS-BEZIER.md` : cours théorique complet ;
- `SOURCES-COURS.md` : références documentaires ;
- `ACADEMIE.md` : douze laboratoires vectoriels ;
- `docs/vector-glossary.md` : vocabulaire commun des diagnostics et opérations constructives ;
- `docs/vector-roadmap-delivery-report.md` : matrice des tickets, contrats, preuves et budgets de la livraison 2.3 ;
- `TUTORIEL.md` : profils de Plume ;
- `ATELIER-NIVEAUX.md` : création de niveaux SVG ;
- `GUIDE-CORRECTION.md` : aide progressive et plan de reprise ;
- `CHANGELOG.md` : historique des versions ;
- `QA-REPORT.json` : contrôle fonctionnel, responsive, stockage et version autonome ;
- `QA-PERFORMANCE.json` : budgets, DOM, transfert estimé et mesures consolidées ;
- `PERFORMANCE-RESULTS.json` : rapport brut du banc de performance ;
- `MANIFEST.sha256` : empreintes des fichiers distribués.

## Tests

Ouvrez `tests.html`. La suite couvre notamment :

- modèles de chemins et courbes cubiques ;
- grille spatiale et équivalence avec la recherche exhaustive ;
- scoring et diagnostics ;
- import SVG, chemins composés et sécurité ;
- packs de niveaux ;
- profils Figma, Illustrator, Affinity et Bézier Game ;
- cours, Académie et parcours ;
- stockage IndexedDB et migration ;
- schémas versionnés des préférences, de la progression et des niveaux ;
- historique d’édition extrait et borné ;
- propriétés géométriques déterministes sur 840 cas ;
- fuzz reproductible du pipeline import → opération → SVG à partir de huit graines et de régressions minimisées ;
- chargement différé ;
- invariance géométrique des trois modes de performance sur desktop et mobile ;
- navigation clavier, focus après Worker, annonces live, alternatives textuelles et contrastes des laboratoires.

Pour la maintenance du dépôt, Node.js est facultatif et sert uniquement à la QA et à la génération de la livraison autonome. Il n’est jamais requis pour exécuter l’application :

```text
npm install --ignore-scripts
npm test
npm run test:performance
npm run test:visual
npm run update:visual
npm run build:standalone
npm run check:standalone
```

`npm test` lance les scénarios Playwright dans un vrai navigateur, puis compare les captures de référence des modes Focus, mobile, sidecar, résultat, maîtrise, relecture, recommandation, correction directionnelle, Santé du tracé, Académie constructive et modes de performance. `npm run update:visual` régénère volontairement ces références après une évolution validée. `npm run qa` ajoute le manifeste déterministe et tous les budgets de performance.

La QA finale vérifie également :

- la version structurée et la version autonome ;
- l’ouverture autonome depuis `file://` ;
- la persistance IndexedDB après rechargement ;
- l’absence d’identifiants dupliqués ;
- les noms accessibles des contrôles ;
- la distinction entre validation assistée et maîtrise sans aide ;
- la stabilité pixel à pixel des états visuels de référence ;
- les résolutions 390 × 844, 800 × 650, 1280 × 720, 1440 × 900, 3440 × 1440 et 5120 × 1440 ;
- l’intégrité du ZIP et du manifeste SHA-256.

## Confidentialité

Toutes les données restent dans le navigateur : progression, résultats, niveaux personnalisés et nom facultatif de l’apprenant. Aucun service distant n’est contacté par l’application.
