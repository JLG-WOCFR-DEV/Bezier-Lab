# ADR 0001 — Cavalier Contours comme moteur géométrique dérivé

- Statut : accepté
- Date : 2026-08-09
- Roadmap : `VEC-001`, `VEC-002`, `VEC-101`

## Contexte

Bézier Lab conserve des chemins SVG composés principalement de Bézier cubiques. Son scoring compare actuellement des ensembles d'échantillons et estime la silhouette sur une grille raster. L'Académie expose des concepts de contours, trous et jointures, mais l'application ne possède pas encore de noyau commun pour les opérations booléennes, les offsets ou les diagnostics topologiques.

`cavalier-contours-js` fournit ces opérations sur des polylignes constituées de segments droits et d'arcs circulaires encodés par `bulge`. Il ne manipule pas directement les Bézier cubiques et ne couvre pas toutes les variantes SVG de stroke.

## Décision

### Rôle

Cavalier est un moteur **dérivé et optionnel**. Le modèle Bézier/SVG existant reste la source de vérité. Une future passerelle transforme temporairement les courbes en polylignes avec une tolérance documentée, puis transmet ces polylignes au moteur pour :

- diagnostics d'intersection, orientation, proximité et redondance ;
- opérations booléennes ;
- offsets ;
- aires, longueurs et relations de trous/îlots.

Un résultat Cavalier est soit un overlay, soit une nouvelle géométrie créée après confirmation. Il ne remplace ni ne simplifie silencieusement le chemin source.

### Version et provenance

- paquet : `cavalier-contours-js`
- version figée : `0.1.1`
- source : <https://github.com/msurguy/cavalier-contours-js>
- licences : MIT ou Apache-2.0
- intégrité npm : `sha512-+8h+GfM80EznNDHrSpau9nX3/XTaRPb3ndQVMWQwO930mHdcTS2EoDY6uY99AZ4YWTUYVVoExs89f+bwrAZKJw==`

La mise à niveau exige une reconstruction du bundle, l'exécution du corpus complet, le test du standalone `http:` et `file:`, le benchmark et la lecture des changements amont.

### Distribution hors ligne

Le paquet ESM n'est pas chargé depuis npm ou un CDN à l'exécution. `scripts/build-cavalier.mjs` génère un IIFE navigateur ciblé qui expose uniquement `Polyline`, `Shape`, `plineClosed`, `plineOpen` et `VERSION`.

Le bundle et les deux licences sont stockés sous `vendor/cavalier-contours/`. `geometry-loader.js` ne charge le bundle qu'à la première demande :

- version structurée : ajout dynamique d'un `<script>` local ;
- version autonome : matérialisation d'une source intégrée et inerte.

Les poids générés sont mesurés par la QA et consignés dans `QA-PERFORMANCE.json`, unique source de vérité. Le moteur et l’Atelier restent hors du chemin critique ; les gates Brotli sont `< 140 Kio` pour le transfert structuré initial (ajustement ergonomique documenté dans `ROADMAP-ERGONOMIE.md`) et `< 256 Kio` pour le standalone.

### Contrat de chargement

```js
const engine = await BezierGeometry.load();
const square = engine.plineClosed([
  [0, 0, 0],
  [10, 0, 0],
  [10, 10, 0],
  [0, 10, 0],
]);
```

`BezierGeometry.load()` est idempotent, réessayable après erreur et valide la version ainsi que les symboles publics attendus. Le chargement produit la mesure `geometry.engine.load`.

### Passerelle SVG vers polyligne

`geometry-core.js` aplatit les lignes, quadratiques, cubiques et arcs SVG avec une tolérance explicite. Cette étape est indépendante du chargement de Cavalier et expose son résultat par `BezierGeometry.flattenPathData()`. La subdivision des Bézier, le nombre de segments d'arc, les segments d'entrée et les points produits sont bornés. Une borne atteinte provoque une erreur au lieu d'accepter silencieusement une approximation hors tolérance.

Chaque arête dérivée conserve `{path, segment, t0, t1}` sur son sommet de départ. La fermeture `Z` possède sa propre provenance et `BezierGeometry.closestPointOnFlattenedPath()` restitue le segment et l’intervalle paramétrique d’une proximité. Le raffinement continu sur la courbe canonique reste séparé de cette indexation aplatie.

La normalisation supprime les répétitions consécutives, calcule l’aire dans un repère local avec somme compensée, rejette les anneaux dégénérés ou ambigus, établit la profondeur d’emboîtement et impose le sens attendu par Cavalier : extérieur anti-horaire, trou horaire. Un balayage spatial et des budgets agrégés bornent contours, sommets, paires candidates et tests de contenance. `shapeFromPathData()` refuse les chemins ouverts, rejetés ou hors budget afin de ne jamais construire une `Shape` partielle.

La sortie Cavalier est sérialisée en commandes SVG `M/L/A/Z`. Le `bulge` reste un arc circulaire natif `A` et les contours d’une `Shape` gardent leur sens extérieur/trou ; aucune conversion automatique vers une courbe Bézier éditable n’a lieu.

Le rendu retenu met en cache le `d` de chaque chemin avec une révision indépendante. Un drag n’invalide que son `pathIndex`; les mutations structurelles vident le cache. Cette étape ne déclenche aucun calcul Cavalier dans `pointermove`.

Les calculs longs sont envoyés à `geometry-worker.js` sous forme de tableaux `Float64Array` transférés. Le client associe chaque requête à un identifiant et une génération. Un canal `latest-wins` termine le Worker pour annuler réellement le calcul précédent, rejette sa promesse avec `AbortError`, recrée une instance saine et rejoue les autres canaux en vol depuis leurs snapshots. Les erreurs et réponses de l’ancienne instance sont ignorées par identité/génération. Dans le standalone, le Blob Worker est composé depuis les sources inertes intégrées ; Cavalier n’est pas matérialisé sur le thread principal.

**Compatibilité des fichiers locaux (septembre 2026).** La distribution structurée doit elle aussi fonctionner sans serveur. En `file:`, `geometry-loader.js` charge à la demande un script classique généré, `vendor/geometry-worker-source.js`. Celui-ci contient seulement une chaîne issue du bundle Cavalier et de `geometry-worker.js` ; cette chaîne est exécutée dans un Blob Worker, jamais sur le thread principal. Les requêtes en attente détachent leurs buffers immédiatement et conservent leurs snapshots. Fermer ou annuler avant la fin du chargement ne doit pas créer un Worker orphelin ; un échec de source autorise une nouvelle tentative. `close()` révoque l’URL Blob. La voie HTTP et les sources inertes du standalone restent inchangées. Le paquet local est lui aussi borné à 24 Kio Brotli, sans coût de chargement initial. `qa/file-html.mjs` vérifie ces contrats avec le réseau HTTP/HTTPS bloqué, ainsi que les pages de tests et de performance locales ; aucune option désactivant la sécurité du navigateur n’est admise.

### Diagnostics et correction continue

Le noyau détecte les auto-intersections par un balayage borné des boîtes d'arêtes et restitue, pour chaque branche, le segment SVG et son paramètre `t`. Le diagnostic commun classe fermeture, répétitions, redondances strictes, orientation, trous, rejets et intersections dans un format structuré avec gravité, recommandation et action.

La correction de proximité raffine désormais le point le plus proche sur la primitive SVG canonique — ligne, quadratique, cubique ou arc — à partir d'une graine adaptative. L'ancien plan échantillonné reste disponible en fallback si le chemin n'est pas pris en charge ou si le raffinement échoue.

L'overlay « Santé du tracé » consomme ce rapport dans l'éditeur et l'Atelier SVG. Il est optionnel, navigable au clavier et accompagné d'une alternative textuelle. Ses mesures sont mises à jour après interaction, hors de `pointermove`. Inverser un contour ou retirer un sommet strictement redondant exige un aperçu, puis une confirmation qui seule modifie le document et crée une entrée d'historique.

### Score vectoriel contrôlé

`vectorIou()` calcule l'aire de l'intersection et de l'union Cavalier pour deux formes simples fermées. Les trous, formes composées, chemins ouverts et rejets restent au raster. L'intégration est exclusivement `shadow` : elle calcule après le score historique, persiste et exporte l'écart par niveau et famille, mais ne change aucune décision utilisateur. Gate D est en **NO-GO** et aucune activation progressive n’appartient à cette livraison. Les conditions d’une éventuelle décision future sont documentées dans `docs/vector-score-calibration.md`.

### Édition constructive

L'Atelier sélectionne deux chemins simples A/B et envoie les aperçus union, intersection, soustraction ou XOR au Worker `latest-wins`. Le Worker regroupe extérieurs et trous ; l'application reconvertit chaque région en SVG déterministe. Le modèle source n'est remplacé qu'après confirmation et un snapshot local rend l'application annulable. Résultat vide, topologie d'entrée composée ou ambiguë et échec numérique restent sans mutation. Les détails sont dans `docs/constructive-operations.md`.

Les détails du contrat et les valeurs par défaut sont documentés dans `docs/geometry-flattening.md`.

### Fallback

Tant qu'une catégorie de forme n'est pas explicitement validée, l'application conserve les mécanismes existants : scoring par échantillons, IoU raster par `Path2D` ou SVG natif, rendu SVG des strokes, import et sanitation existants.

Les futurs calculs constructifs doivent rejeter sans mutation les contours non finis, non numériques ou incompatibles. Une erreur du moteur ne doit jamais produire une modification partielle du document.

### Performance

- Aucun calcul Cavalier dans la boucle directe `pointermove`.
- Les options interactives utilisent un aperçu borné, une invalidation par révision et, si nécessaire, un Worker.
- Le rendu conservé reste sous son budget p95 de 8 ms.
- Les comparaisons et opérations géométriques conservent un budget p95 de 60 ms sur le corpus local.
- Les métriques sont `geometry.engine.load`, `geometry.flatten`, `geometry.boolean`, `geometry.offset` et `geometry.score`.

## Conséquences

### Positives

- opérations constructives déterministes sans backend ni WASM ;
- moteur commun pour les diagnostics, le scoring et les laboratoires ;
- arcs circulaires conservés comme primitives ;
- bundle réduit, local, versionné et contrôlé par les tests.

### Négatives

- le raffinement continu reste borné et conserve le plan échantillonné comme fallback pour les primitives non prises en charge ;
- les booléens opèrent sur l'approximation aplatie, pas directement sur les cubiques ;
- le bundle augmente la taille du standalone ;
- les offsets ne remplacent pas l'ensemble de la sémantique SVG des jointures et extrémités.

La convention visible est volontairement stable : un offset fermé positif agrandit la zone et un négatif la retire, même si l’appel Cavalier sous-jacent emploie le signe inverse sur les contours anti-horaires. Les formes composées sont traitées comme un opérande unique et restituées par régions avec leurs trous. Les chemins ouverts restent des parallèles d’aperçu non convertibles ; leur signe indique le côté du parcours et aucun cap ou type de jointure n’est inventé. Voir `docs/offsets.md`.

## Alternatives écartées

- **Remplacer le modèle par des polylignes** : perte du geste d'édition Bézier et de la fidélité pédagogique.
- **CDN ESM** : incompatible avec le fonctionnement hors ligne et le fichier autonome.
- **Charger tout le paquet au démarrage** : coût inutile avant l'usage d'une option constructive.
- **Réimplémenter immédiatement les booléens** : risque numérique et périmètre disproportionnés.
- **Adopter directement le WASM Rust** : chaîne de build et distribution autonome plus complexes pour ce lot.

## Réversibilité

La suppression de `geometry-loader.js`, du bundle vendored et des scripts de build restaure le moteur historique. Les préférences versionnées acceptent l'absence de `healthVisible` et la valeur par défaut reste désactivée ; aucun chemin utilisateur n'est converti vers Cavalier dans les diagnostics.
