# Bézier Lab 2.3 — Atelier vectoriel constructif

Bézier Lab est une application statique d’apprentissage de l’outil Plume, des courbes de Bézier et de la géométrie vectorielle. L’ensemble fonctionne en **HTML, CSS, JavaScript et SVG natifs**.

Aucune installation n’est requise :

- pas de Node.js ;
- pas de npm ;
- pas de compilation ;
- pas de backend ;
- pas de compte utilisateur ;
- aucune dépendance réseau à l’exécution.

La version 2.3 ajoute un noyau vectoriel dérivé, des diagnostics localisés, les booléens, les offsets signés et porte l’Académie à douze laboratoires. Le SVG/Bézier reste la source de vérité ; Cavalier Contours est local, différé et exécuté dans un Worker pour les opérations constructives.

## Démarrage

### Version autonome

Ouvrez directement :

```text
bezier-lab-standalone.html
```

Le fichier fonctionne depuis un disque local, une clé USB ou un hébergement statique. Les sources du cours, de l’Académie, du parcours et de l’Atelier sont incluses, mais leurs interfaces restent inertes jusqu’à leur première ouverture. La couverture d’accueil n’y figure pas : le lab s’ouvre directement.

### Version structurée — HTML local ou hébergement

Ouvrez directement `index.html` en conservant le dossier complet : aucun serveur n’est nécessaire, y compris pour les Workers des laboratoires et de l’Atelier. `tests.html` et `performance.html` s’ouvrent également par double-clic. Pour ne déplacer qu’un fichier, utilisez la version autonome.

Le même dossier peut être déposé sur tout hébergement statique. L’accueil affiche d’abord la couverture **Bezier Academy**, sur le fond de scène du thème enregistré. **Débuter avec Academy** ouvre le parcours progressif ; **Jouer aux défis** ouvre la première silhouette de Bézier Game. **Reprendre** conserve le parcours lorsqu’une session contient déjà un dessin ou des tentatives. Ajoutez `?skipIntro=1` pour arriver directement au lab.

Les courbes de l’accueil suivent le pointeur. Si le navigateur annonce « Réduire les animations » (notamment dans l’aperçu Codex testé), elles restent immobiles par défaut : **Courbes interactives** permet de les activer volontairement pour cette visite. Le bouton fonctionne aussi au clavier ; glisser sur les courbes n’ouvre pas l’atelier. Le dessin s’arrête au repos et à la sortie de l’accueil.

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
├── storage-loader.js
├── storage.js
├── perf.js
├── pen-catalog.js
├── workshop-loader.js
├── workshop.js
├── app.js
├── geometry-loader.js
├── feature-loader.js
├── package.json
├── scripts/
│   ├── build-cavalier.mjs
│   ├── cavalier-entry.js
│   ├── build-browser-resources.mjs
│   └── build-standalone.mjs
├── skills/
│   ├── bezier-vector-core/
│   └── bezier-vector-delivery/
├── vendor/
│   ├── geometry-worker-source.js
│   └── cavalier-contours/
├── qa/
│   ├── browser-resources.js
│   ├── browser-harness.js
│   ├── file-html.mjs
│   ├── geometry-fixtures.json
│   ├── vector-fuzz-seeds.json
│   ├── performance-budget.mjs
│   ├── full-qa.mjs
│   ├── qa-proof.mjs
│   ├── report-consistency.mjs
│   ├── qa-inventory.json
│   ├── qa-run.json
│   ├── visual-regression.mjs
│   └── smoke.mjs
├── css/
│   ├── academy.css
│   ├── course.css
│   ├── learning.css
│   └── stack.css
├── modules/
│   ├── academy.js
│   ├── course.js
│   ├── learning.js
│   └── stack.js
├── performance.html
├── tests.html
├── QA-REPORT.json
├── QA-PERFORMANCE.json
├── PERFORMANCE-RESULTS.json
└── bezier-lab-standalone.html
```

La distribution structurée permet le cache HTTP et le chargement différé des grands modules pédagogiques, de l’Atelier complet et du moteur IndexedDB.

### Moteur géométrique constructif

`cavalier-contours-js@0.1.1` est fourni localement sous forme d'un bundle navigateur ciblé. Il n'est pas chargé au démarrage : `BezierGeometry.load()` le matérialise uniquement lorsqu'un diagnostic ou une opération constructive le demande. La version autonome intègre la même source sous forme inerte et fonctionne depuis `file:` sans réseau.

Le modèle SVG/Bézier reste canonique. Cavalier opère uniquement sur des polylignes dérivées et ne modifie jamais silencieusement le tracé éditable. La décision complète, les fallbacks et la procédure de mise à niveau sont consignés dans `docs/adr/0001-cavalier-contours.md`.

`BezierGeometry.flattenPathData(d, { tolerance })` convertit désormais de façon adaptative les lignes, quadratiques, cubiques et arcs SVG, y compris les commandes relatives et les sous-chemins composés. Les budgets de récursion et de sortie échouent explicitement s'ils empêchent de tenir la tolérance. Le format produit et ses invariants sont détaillés dans `docs/geometry-flattening.md`.

Chaque arête aplatie conserve sa provenance `{path, segment, t0, t1}`. `BezierGeometry.closestPointOnFlattenedPath()` ramène ainsi une proximité vers le sous-chemin, le segment éditable et l’intervalle paramétrique concernés.

`BezierGeometry.normalizePathData()` classe désormais extérieurs, trous et îlots, corrige leur sens et isole les géométries ambiguës. `shapeFromPathData()` construit ensuite une `Shape` Cavalier uniquement si tous les anneaux sont valides et fermés.

Les résultats Cavalier redeviennent du SVG avec `polylineToPathData()` et `shapeToPathData()`. Les lignes restent `L`, les `bulge` restent des arcs circulaires `A`, et les trous conservent leur orientation ; aucune conversion automatique en Bézier n’est effectuée.

Le rendu éditeur utilise un cache borné par révision de chemin. Un drag invalide uniquement le contour concerné ; les changements structurels et restaurations d’historique reconstruisent l’ensemble de façon sûre.

Les opérations longues peuvent passer par `BezierGeometry.createWorkerClient()`. Les contours sont transférés en `Float64Array` avec `packContour()` ; `runLatest()` annule l’aperçu précédent, recrée le Worker et ignore toute réponse d’une génération obsolète. Le même contrat fonctionne en version structurée et dans le standalone HTTP ou `file:`, sans charger Cavalier sur le thread principal.

En `file:`, le navigateur refuse un Worker pointant directement vers un autre fichier local (origine opaque). Le chargeur lit donc à la première demande `vendor/geometry-worker-source.js`, un script classique qui enregistre seulement le texte du moteur et du Worker, puis crée un **Blob Worker**. Aucun `fetch`, contournement de sécurité, serveur ou calcul de remplacement sur le thread principal n’est utilisé. La source est partagée entre clients ; les annulations pendant le chargement, erreurs réessayables et libérations des URL Blob sont vérifiées. En HTTP, le Worker externe habituel est conservé ; le standalone utilise ses sources intégrées.

`npm run build:standalone` régénère aussi ce paquet local et `qa/browser-resources.js` à partir des sources canoniques. Ne pas les éditer à la main. Les deux tests DOM embarqués et le benchmark utilisent en `file:` une fenêtre `srcdoc` du HTML généré depuis `index.html`, avec sa base explicite ; les scripts de l’application restent les vrais fichiers locaux. En complément, `qa/file-html.mjs` ouvre le **vrai `index.html`**, exerce le Worker et un laboratoire, rejoue toute la suite et le benchmark deux fois avec les accès HTTP/HTTPS bloqués. Ce scénario fait partie de `qa:fast` et de `qa`.

`BezierGeometry.findSelfIntersections()` et `diagnoseContours()` alimentent maintenant la section activable **Santé du tracé** dans l'éditeur et l'Atelier SVG. Les problèmes sont localisés sur leurs segments, décrits avec une gravité et une recommandation, et accompagnés des mesures d'aire signée, périmètre, orientation, régions et trous. Le diagnostic est recalculé après interaction et jamais dans `pointermove`.

`BezierGeometry.closestPointOnPathData()` raffine la projection directement sur les lignes, quadratiques, cubiques et arcs SVG canoniques. Le plan de correction n'est donc plus limité aux 360 échantillons fixes ; le mécanisme échantillonné reste le fallback sûr.

Les deux réparations automatiques volontairement bornées — inverser un contour fermé et retirer les sommets strictement redondants — affichent d'abord un aperçu. **Appliquer** est la seule étape qui modifie le tracé et elle est toujours annulable par l'historique.

Le score IoU vectoriel fonctionne en mode **shadow** sur les formes simples fermées. `BezierGeometry.vectorIou()` mesure les aires de l'intersection et de l'union ; l'application exporte la comparaison raster/vectorielle par niveau et famille sans changer le score affiché. **Gate D est en NO-GO dans cette livraison : le raster reste l’unique décision utilisateur, même pour une forme éligible au rapport shadow.** Les formes ouvertes, composées, trouées ou ambiguës conservent également le raster. La décision et les conditions d’une éventuelle gate future sont détaillées dans `docs/vector-score-calibration.md`.

L'Atelier SVG permet aussi de sélectionner deux chemins A/B et de prévisualiser union, intersection, soustraction ordonnée ou XOR. Le calcul s'exécute dans le Worker ; appliquer crée des régions SVG explicites et importables, tandis qu'annuler l'aperçu ou l'application conserve un historique local. Les résultats vides et entrées ambiguës sont refusés sans mutation. Le contrat complet est dans `docs/constructive-operations.md`.

Le même Atelier propose désormais les marges signées : `+` agrandit un contour fermé, `−` le retire, et une forme composée conserve ses trous et îlots. La zone de sécurité superpose le résultat sans mutation ; la création ajoute une géométrie SVG distincte et annulable. Les chemins ouverts restent volontairement limités à un parallèle en aperçu, sans faux support des caps ou jointures. Le contrat est détaillé dans `docs/offsets.md`.

Commandes de maintenance :

```text
npm run lint
npm run update:inventory
npm run qa:fast
npm run build:geometry
npm run check:geometry
npm run build:standalone
npm run check:reports
npm run qa
```

`qa:fast` enchaîne lint, tests du modèle pédagogique, manifeste, budgets, exploration aléatoire de l’éditeur, smokes critiques et cohérence de l’inventaire. `qa` exécute ensuite la matrice complète, persiste dans `qa/qa-run.json` le hash SHA-256 exact des sources testées, dérive `QA-REPORT.json`, puis revérifie le standalone et le manifeste. Un rapport ancien ou régénéré sans run complet est refusé. Smokes et captures se répartissent sur quatre navigateurs (`--jobs=4`). L’explorateur affiche la graine d’un échec, à rejouer avec `node qa/editor-fuzz.mjs --seed=N`. Les deux commandes restent locales au Mac Mini.

### Guidage Academy par geste

Les démonstrations Academy construisent chaque segment au clic puis déforment sa courbe pendant le glisser. L’aperçu du prochain segment reste distinct du trait posé. Les huit premiers exercices, du Segment ouvert au Croissant de lune, alternent démonstration et pratique dans le véritable éditeur. L’interface reste simplifiée pendant le dessin ; **Outils** révèle l’atelier complet et **Niveaux** ouvre un choix direct d’exercice. Le cadrage réserve la place des poignées et de la plume pour toute la leçon. Pause, reprise, lecture statique avec mouvements réduits et sortie libre restent disponibles ; les exercices suivants proposent la lecture complète ou un geste choisi.

Dans le profil Bézier Game, les trois premiers tracés ouverts se terminent au clic sur l’arrivée pendant leur leçon. La préférence de fin automatique reste inchangée et les autres profils conservent leur fin manuelle. Après une réussite des huit premiers exercices, **Continuer** rejoint le suivant ; **Détails** conserve l’accès au score et à la comparaison. **Annuler** permet de reprendre le geste guidé, même après consultation des détails.

Une démonstration compte toujours comme aide. Le guidage ne modifie ni le score ni les critères de maîtrise. « Recommencer sans aide » efface la tentative et ne relance pas automatiquement la démonstration. La nouvelle Goutte asymétrique porte un nouvel identifiant ; les résultats de l’ancienne Goutte restent archivés. L’Anneau précède la Bottine, qui termine le socle principal.

`npm run test:tutorial-model` contrôle sans navigateur les solutions, la chronologie des gestes, les fermetures et la progression. `npm run test:tutorial-controller` teste les transitions avec une horloge et un état d’éditeur simulés : pause, arrière-plan, annulation, sortie et reprise sans aide. Ces contrôles ne remplacent pas les gestes réels, le score ou l’examen visuel de `qa:fast` et `qa`. État de validation de cette évolution : [suivi du guidage](docs/tutorial-refresh-status.md).

`?debug=1` active l’annonce de debug. **Ctrl+Alt+D** copie `BezierLab.dump()` (niveau, profil, tracés, historique, modules) dans la console. Une erreur JavaScript non gérée s’affiche en toast.

Les tickets Terra de la roadmap utilisent le skill projet `$bezier-vector-core`. Les tickets Luna utilisent `$bezier-vector-delivery` ; appliquer les deux lorsqu’une évolution numérique est également livrée dans l’interface. `AGENTS.md` conserve ce routage pour les prochaines sessions.

## Nouveautés 2.3

- ergonomie : cadrage lisible, repères indépendants du zoom, fin de tracé sans clavier, accès directs Niveaux / Apprendre / Aide, démonstrations persistantes et lecture par contour. La [roadmap IA / effort](ROADMAP-ERGONOMIE.md) détaille les corrections et leurs preuves ;
- passerelle adaptative SVG/Bézier → polylignes avec provenance segment/`t`, normalisation des extérieurs, trous et îlots, cache par révision et Worker annulable ;
- diagnostics de santé du tracé, auto-intersections localisées, mesures topologiques et réparations sûres prévisualisées puis historisées ;
- score IoU vectoriel en mode shadow, Gate D explicitement en NO-GO et raster seul décisionnaire ;
- Atelier SVG avec union, intersection, soustraction ordonnée, XOR, régions multiples, offsets signés, formes composées et parallèle ouvert en aperçu ;
- Académie portée à douze laboratoires avec auto-intersections, booléens, Shape Builder, comparateur d’assemblage, Join ≠ Unite ≠ Merge, trois lectures d’un même trou, offsets, fill par région Figma et recommandations adaptatives séparées du score du jeu ;
- corpus fuzz reproductible de l’import assaini au second réimport SVG, matrice QA précis/auto/économie, contrôle WCAG 2.2 AA et Atelier entièrement hydraté à la demande ;
- budgets de `< 150 Kio` Brotli pour le transfert initial structuré et suivi indicatif du poids du standalone ; la passe ergonomique ajoute environ 2 Kio au socle, sans nouveau module initial ;
- standalone HTTP/`file:`, manifeste SHA-256, rapports de performance et références visuelles synchronisés pour la livraison 2.3.

## Nouveautés 2.2

### Mode Focus par défaut

L’application s’ouvre directement sur le tracé, sans dialogue imposé ni panneaux concurrents. La barre supérieure conserve uniquement l’historique et l’accès aux outils complets ; la consigne courante, le budget de nœuds et les commandes de tracé restent visibles autour du canevas.

Sur mobile, **Annuler** reste accessible lorsque les outils sont fermés. Avant le premier geste, la consigne affiche la première étape ; **Détails** révèle la consigne complète. Le compteur distingue le nombre de nœuds conseillé du maximum autorisé, puis indique les nœuds restants pendant le dessin.

Les commandes de l’Atelier et ses libellés sont agrandis ; les actions constructives disposent de cibles de 44 px. Le pied de l’Atelier et les raccourcis multilignes restent lisibles dans un panneau étroit de 280 px.

Le bouton **Outils** — ou le raccourci `F` — restaure l’atelier complet. Le choix est mémorisé localement. Le tutoriel reste disponible à tout moment avec `T`, mais ne bloque plus le premier geste.

### Progression dans le plateau

Le menu **Parcours**, à gauche d’Annuler/Rétablir, bascule entre **Bézier Game** (ses quatorze formes d’origine) et **Bézier Academy** (seize niveaux progressifs et douze défis facultatifs).

**Campagne et Par.** Chaque réussite enregistre son record : le plus petit nombre de nœuds validé et le tracé correspondant (`bestNodes`, `bestPath`, `bestPathScore`, champs facultatifs de la sauvegarde v4). Le tiroir de niveaux et la liste latérale marquent `★` une forme validée au par ou sous le par, `✓` une forme validée au-dessus du par. **Bilan** (liste latérale, tiroir, ou fiche du dernier niveau) ouvre la planche du parcours : formes validées, nœuds totaux contre le par des mêmes formes, étoiles, précision moyenne, et chaque silhouette avec votre tracé superposé à la cible. « Exporter la planche SVG » télécharge cette planche en un fichier autonome. Les réussites antérieures restent validées, sans record, jusqu’à la prochaine réussite.

**Un point de moins.** Après une réussite sans aide, le bilan propose la même forme avec un nœud de moins. Au-dessus du par, le défi est toujours possible. Au par ou en dessous, il n’apparaît que si une solution plus courte tient dans la tolérance avec une vraie marge à la main : 29 niveaux sur 52, jusqu’à quatre nœuds de moins. Le compteur, les aides et « Voir le geste » suivent alors la solution courte. Une réussite enregistre un record sous le par ; un échec laisse la progression intacte. Les solutions viennent de `node scripts/build-one-less.mjs`, à relancer quand une silhouette change.

Academy suit quatre étapes : segments, courbes, formes hybrides et compositions. Les points idéaux restent un objectif de maîtrise ; le socle autorise deux points supplémentaires. Les défis imposent leur budget annoncé, sans chronomètre ni verrouillage. Le catalogue, les compteurs et « Continuer » partagent les métadonnées de `levels.js`.

Les sujets alternent objets, nature, signes et animal : **Vague déferlante** (6 points, tangentes obliques), **Champignon** (7, courbes d’amplitudes différentes), **Bottine** (10, raccords et poignées inégales), puis douze défis : Flamme (6), Hameçon (8), Fusée à hublot (13, deux contours), Hippocampe (13, contre-courbes), Fleur à cinq pétales (10, rotation des tangentes), Cadenas à double ajour (16, trois contours), Mouette en vol (3, deux ailes et une cassure), Poire (6, épaules et ventre), Fantôme (7, voûte et feston), Raie manta (9, envergure et symétrie), Cygne sur le lac (9, col en S) et Chat assis (13, profil et queue enroulée). Chaque sujet se lit au trait seul, sans filigrane. Les identifiants, rangs, blocs et compétences restent stables ; les titres historiques dans les identifiants assurent la continuité des sauvegardes.

La [planche de revue autonome](docs/academy-contours.html) compare les 28 contours Academy aux 14 originaux, en grand et à 64 px, avec une option pour masquer les titres. Elle s’ouvre par double-clic ou via Portly sur `http://localhost:6203/docs/academy-contours.html`. `npm run build:contours` la régénère ; `check:standalone` vérifie qu’elle reflète les catalogues.

Les gestes guidés accompagnent Segment ouvert, Angle droit, Pont et Cercle (rangs 1, 2, 5, 6) ; une démo seule accompagne Marque-page, Vague en S, Croissant de lune et Anneau double (rangs 4, 7, 8, 15). « Voir le geste » les rend disponibles ailleurs. Une démonstration ou des repères de solution comptent comme aide ; « Réessayer sans aide » efface le dessin sans relancer la démonstration. La maîtrise exige une réussite à 85/100, sans aide et dans le budget idéal.

La certification utilise uniquement le meilleur score d’une tentative **réussie sans aide**, enregistré séparément (`bestUnassistedPassedScore`, sauvegarde v4). Les anciens scores sont conservés, y compris ceux des silhouettes retirées dans les exports JSON/CSV, mais une sauvegarde sans cette preuve demande une nouvelle tentative. Les seuils pratiques restent Marque-page 85, Cercle 80, Croissant de lune 78 et Anneau double 75.

La QA vérifie les 28 géométries et les trace avec de vrais clics et glissements (`qa/academy-curriculum.mjs`) : fermeture, tracés ouverts, poignées indépendantes, second contour, budgets, aides et reprise des sauvegardes.

Les prises de nœuds et de poignées gardent une taille précise en pixels écran, indépendante du zoom, avec une tolérance adaptée au toucher. Les repères de départ et d’arrivée sont transparents et espacés de leurs libellés. Chaque profil possède un curseur plume dessiné pour lui ; le bilan apparaît au centre, au-dessus du dessin, sans masquer la barre d’outils.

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

Au démarrage, seuls l’éditeur, les niveaux, la façade de stockage, la télémétrie et les chargeurs sont actifs. Le moteur IndexedDB s’hydrate après le premier rendu ou à la première sauvegarde. Les interfaces suivantes sont matérialisées et chargées à leur première ouverture :

- espace plein écran « Apprendre », qui réunit parcours, cours et Académie — bouton livre ou `J` ;
- accès direct au cours généraliste — `C` ;
- accès direct à l’Académie vectorielle — `L` ;
- présentation « Stack » — bouton à couches et glossaire débutant interactif ;
- résumé Bézier et Plume — bouton **R** à côté du `?`, lecture 15 à 20 minutes, chargé à la demande ;
- Atelier SVG — `A`.

Un survol ou un focus sur le bouton correspondant peut précharger les ressources sans initialiser le module. La version autonome applique le même principe avec des sources intégrées dans des gabarits inertes.

### IndexedDB pour les niveaux personnalisés

Les préférences et la progression légère restent dans `localStorage`. Les niveaux SVG personnalisés, leurs repères et leurs solutions expertes passent dans IndexedDB, avec :

- migration automatique de l’ancienne clé locale ;
- journal de secours versionné en cas d’indisponibilité d’IndexedDB, rejoué atomiquement avant toute lecture d’une base redevenue disponible ;
- hydratation asynchrone après le premier rendu ;
- barrière partagée avant la première mutation, afin de fusionner les niveaux persistés avec une création ou un import déclenché avant le timer ;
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
- un corpus géométrique à plusieurs paliers (courbes, trous, contacts et densités de sommets), mesuré à froid puis par lots après échauffement ;
- l’estimation explicitement approximative des allocations d’entrée/sortie et le comptage des fallbacks par raison ;
- le comptage du DOM initial ;
- le chargement différé des trois modules pédagogiques, de l’Atelier et du moteur IndexedDB ;
- la vérification des budgets internes ;
- l’export du rapport JSON.

Les résultats varient selon le navigateur, le processeur, le mode d’alimentation et les autres onglets ouverts.

## Mesures de référence

`QA-PERFORMANCE.json` est la source de vérité des mesures de livraison et `QA-REPORT.json` celle des résultats navigateur, smokes et visuels. `qa/qa-inventory.json` conserve les identités exactes ; `qa/qa-run.json` prouve leur exécution réussie sur le hash courant. `npm run check:reports` refuse une preuve absente ou périmée, et `npm run update:reports` ne peut dériver le rapport qu’après une QA complète fraîche. Le README ne recopie pas ces compteurs.

Les gates documentaires à contrôler sont : transfert initial structuré Brotli `< 150 Kio`, taille Brotli du standalone mesurée, DOM initial `< 1 100`, aucun module pédagogique ni Atelier hydraté au démarrage, et budgets p95 verts. Ces nombres mesurent une non-régression dans l’environnement local décrit par le rapport ; ils ne constituent pas une garantie universelle.

## Fonctions principales

### Jeu et éditeur

- outil Plume et Sélection directe ;
- clic, cliquer-glisser, reprise, ouverture et fermeture ;
- poignées liées, dissociées ou asymétriques ;
- profils Figma, Illustrator, Affinity et Bézier Game ;
- profil Affinity fidèle au geste Plume (clic Sharp, clic-glissé Smooth), avec conversions Sharp / Smooth / Smart sur le nœud sélectionné ;
- quatre modes synchronisés — Figma, Illustrator, Affinity et Bézier Game — associant disposition et comportement de Plume ;
- zoom de 50 à 1 600 %, molette centrée sur le pointeur et, sur ordinateur, `Espace` + glisser pour déplacer le canevas ;
- validation après chaque segment ;
- message de réussite automatique ;
- score de contour, silhouette et économie de nœuds ;
- aide progressive et plan de reprise localisé ;
- seize niveaux intégrés ;
- import et édition de niveaux SVG ;
- packs JSON portables ;
- solution experte enregistrable.

### Contenus pédagogiques

- tutoriel comparatif Figma / Illustrator / Affinity / Bézier Game ;
- résumé Bézier et Plume (15 à 20 min) ;
- Live Coach et pratiques guidées ;
- cours généraliste en neuf chapitres ;
- Académie vectorielle en douze laboratoires, dont auto-intersections, booléens, Shape Builder, comparateur d’assemblage, Join ≠ Unite ≠ Merge, trois lectures d’un même trou, offsets et fill par région Figma ;
- parcours autonome en trente-huit unités (neuf chapitres, douze laboratoires, seize niveaux, une évaluation) ;
- évaluation théorique et pratique ;
- glossaire contextuel ;
- rapport local avec exports JSON et CSV.

## Raccourcis

| Action | Raccourci |
|---|---|
| Espace Apprendre | `J` |
| Cours généraliste | `C` |
| Académie vectorielle | `L` |
| Tutoriel Plume | `T` |
| Résumé Bézier et Plume | `R` |
| Pratique guidée | `G` |
| Atelier SVG | `A` |
| Plume | `P` |
| Sélection directe | `V` |
| Contraindre à 45° | `Maj` |
| Dissocier les poignées | `Alt/Option` |
| Annuler / rétablir | `Ctrl/Cmd + Z` / `Ctrl/Cmd + Maj + Z` |
| Vérifier | `Entrée` |
| Aide | `H` |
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
- `docs/pedagogy-roadmap-delivery-report.md` : matrice exhaustive PED, gates et preuves du cursus livré ;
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
- fuzz reproductible du pipeline assainissement/import → flatten → normalisation → Worker → SVG → double réimport, couvrant lignes, quadratiques, cubiques, arcs, trous, îlots, ouverts et rejets ;
- chargement différé ;
- invariance géométrique des trois modes de performance sur desktop et mobile ;
- navigation clavier, focus après Worker, annonces live, alternatives textuelles et contrastes des laboratoires.

Pour la maintenance du dépôt, Node.js est facultatif et sert uniquement à la QA et à la génération de la livraison autonome. Il n’est jamais requis pour exécuter l’application :

```text
npm install --ignore-scripts
npm test
npm run test:performance
npm run test:visual
npm run test:fuzz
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
