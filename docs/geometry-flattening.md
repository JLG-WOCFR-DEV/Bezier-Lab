# Aplatissement adaptatif SVG

`geometry-core.js` fournit la première étape de la passerelle entre le modèle SVG/Bézier canonique de Bézier Lab et les polylignes consommées par Cavalier Contours.

## Contrat public

```js
const contours = BezierGeometry.flattenPathData(pathData, {
  tolerance: 0.25,
});
```

Le résultat est un tableau de sous-chemins indépendants :

```js
[
  {
    points: [
      {
        x: 0,
        y: 0,
        source: { path: 0, segment: 0, t0: 0, t1: 1 },
      },
      { x: 10, y: 5 },
    ],
    closed: false,
  },
]
```

Les commandes absolues et relatives `M`, `L`, `H`, `V`, `Q`, `T`, `C`, `S`, `A` et `Z` sont prises en charge. Les points de fermeture dupliqués sont retirés ; `closed` conserve l'information topologique.

### Subdivision et coïncidence

`splitCubic` et `splitQuadratic` reproduisent De Casteljau. `pathsCoincide(a, b, { tolerance })` compare deux `d` SVG à la tolérance d’aplatissement : chaque échantillon de l’un reste à moins de `tolerance` de l’autre, et réciproquement. L’insertion de nœud (`BezierCore.insertNodeAtT`) s’appuie sur cette coïncidence. `elevateQuadraticToCubic` réécrit `Q(P0,P1,P2)` en `C(P0,(P0+2P1)/3,(2P1+P2)/3,P2)` ; `BezierCore.elevateQuadraticSegments` ne l’applique qu’aux segments explicitement marqués `segmentKinds[index] === "quadratic"`, puis les marque `cubic`. Deux poignées cubiques coïncidentes ne prouvent pas une primitive quadratique et ne sont jamais élevées par heuristique. Un quart de cercle rationnel (`w = √2/2`) est exact ; la cubique `κ = 4/3 tan(π/8)` reste une approximation mesurée par `maxRadialDeviation`. `signedCurvature` et `junctionContinuity` lisent G0/G1/C1/G2 au raccord de deux cubiques ; C1 local n’implique pas G2.

### Provenance des arêtes

La propriété `source` d’un sommet décrit l’arête sortante, du sommet courant vers le suivant :

```js
{ path, segment, t0, t1 }
```

- `path` est l’index du sous-chemin `M` dans le `d` source ;
- `segment` est l’index de la commande dessinante dans ce sous-chemin ;
- `t0` et `t1` bornent la portion de ligne, courbe ou arc représentée par l’arête.

Pour un sous-chemin fermé, le dernier sommet décrit l’arête de fermeture vers le premier. Le dernier sommet d’un sous-chemin ouvert n’a pas de propriété `source`, puisqu’il ne possède pas d’arête sortante. Les segments nuls ne produisent aucune arête et ne détournent pas la provenance du segment suivant.

`BezierGeometry.closestPointOnFlattenedPath(contours, point)` projette un point sur les arêtes dérivées et renvoie `{ point, distance, path, segment, t0, t1, t }`. Ce résultat permet de sélectionner immédiatement la zone éditable correspondante.

L'aplatissement conserve aussi, dans une propriété `segments` non énumérable de chaque sous-chemin, la table des primitives SVG canoniques. Elle ne modifie donc pas le format sérialisé historique, mais permet à `BezierGeometry.closestPointOnPathData(pathData, point, options)` de raffiner la proximité directement sur une ligne, une quadratique, une cubique ou un arc. Le résultat exact expose `{ point, distance, correction, direction, path, segment, t }`. La recherche utilise un échantillonnage adaptatif comme graine, puis un raffinement borné ; elle n'est pas limitée aux 360 échantillons du scoring historique.

## Diagnostics topologiques

```js
const intersections = BezierGeometry.findSelfIntersections(contours);
const report = BezierGeometry.diagnoseContours(contours);
```

`findSelfIntersections()` balaye les boîtes des arêtes par abscisse et ne compare que les candidates qui se recouvrent. Chaque résultat distingue `crossing`, `touch` ou `overlap` et conserve les deux provenances `{ path, segment, edge, t0, t1, t }`. Les paires candidates et le nombre de résultats sont bornés par options ; une limite atteinte échoue explicitement.

`diagnoseContours()` produit des problèmes structurés `{ code, severity, path, segments, message, recommendation, action }`. Le rapport couvre chemins ouverts, sommets répétés, segments strictement redondants, auto-intersections, anneaux rejetés, orientation, trous et îlots. Son résumé fournit erreurs, avertissements, informations, aire signée, aire, périmètre, orientation, régions et trous.

Les mesures et diagnostics sont recalculés sur un rendu complet après interaction, jamais dans la boucle directe `pointermove`. L'overlay « Santé du tracé » reste désactivable. Ses actions destructives autorisées sont limitées à l'inversion d'un contour fermé standard et à la suppression de sommets dont la colinéarité et la position entre leurs voisins sont strictement vérifiées. Elles passent toujours par un aperçu sans mutation, une confirmation explicite et l'historique.

## Normalisation des contours

`BezierGeometry.normalizePathData(d, options)` enchaîne l’aplatissement et `BezierGeometryCore.normalizeContours()`. Le résultat sépare :

- `contours`, les anneaux fermés valides ;
- `openContours`, les chemins ouverts conservés mais exclus d’une `Shape` ;
- `rejected`, les chemins trop courts, d’aire dégénérée, auto-intersectés ou en contact ambigu.

Chaque contour fermé expose `path`, `area`, `signedArea`, `orientation`, `role`, `depth` et `parent`. Une profondeur paire produit un extérieur anti-horaire ; une profondeur impaire produit un trou horaire. Plusieurs extérieurs disjoints et les îlots à profondeur paire sont conservés.

L’aire signée est triangulée depuis une origine locale avec somme compensée ; elle reste stable lorsqu’une petite forme est fortement translatée et rejette toute valeur dérivée non finie. Les intersections de frontières utilisent un balayage par abscisse et des budgets explicites de contours, sommets, paires candidates et tests de contenance.

L’inversion d’un anneau inverse aussi la direction de ses intervalles paramétriques : `t0` peut donc être supérieur à `t1` après normalisation, tout en continuant à identifier exactement le segment source.

```js
const { shape, normalized } = await BezierGeometry.shapeFromPathData(d);
```

La construction `Shape` charge Cavalier à la demande et refuse tout chemin ouvert ou rejeté. Aucun résultat partiel n’est construit silencieusement.

## Conversion Cavalier vers SVG

```js
const d = BezierGeometry.polylineToPathData(polyline);
const compoundD = BezierGeometry.shapeToPathData(shape);
```

Une polyline est sérialisée uniquement avec `M`, `L`, `A` et éventuellement `Z`. Un `bulge` non nul devient un arc circulaire `A` dont le rayon est calculé par `corde × (1 + bulge²) / (4 × |bulge|)` ; son signe détermine le drapeau `sweep`. Aucun arc n’est converti implicitement en Bézier.

Pour une `Shape`, les extérieurs anti-horaires sont émis avant les trous horaires, sans inversion supplémentaire. La précision numérique est déterministe et configurable de 0 à 15 décimales avec `precision` ; elle vaut 12 par défaut.

## Cache par révision

`BezierGeometryCore.createGeometryRevisionCache()` fournit un cache borné par clé de chemin. `get(key, compute)` réutilise la valeur tant que la révision est stable ; `invalidate(key)` incrémente uniquement cette révision. `clear()` est réservé aux changements structurels qui peuvent réordonner les chemins.

L’éditeur met en cache le `d` de chaque chemin séparément. Un déplacement de nœud ou de poignée invalide seulement son `pathIndex`, tandis qu’une restauration d’historique, un changement de niveau ou une création/suppression de contour provoque une reconstruction complète sûre. `BezierLab.getGeometryCache()` expose des compteurs sans exposer les valeurs mises en cache.

## Worker géométrique

Les booléens et offsets longs disposent d’un transport hors du thread principal :

```js
const client = BezierGeometry.createWorkerClient();
const a = BezierGeometry.packContour(pointsA);
const b = BezierGeometry.packContour(pointsB);
const result = await client.runLatest("preview", "boolean", {
  a,
  b,
  booleanOperation: "and",
});
client.close();
```

`packContour()` produit trois `Float64Array` (`x`, `y`, `bulge`) et l’état `closed`. `request()`, `boolean()`, `offset()`, `openOffset()` et `runLatest()` transfèrent leurs buffers au Worker au lieu de les cloner : les buffers d’entrée sont donc détachés dès l’envoi et ne doivent plus être réutilisés. Un résultat fermé est regroupé en régions `{ positive, negative[] }`; un résultat ouvert conserve `closed: false` et sa conversion SVG n’ajoute jamais `Z`.

Chaque message porte un identifiant et une génération de Worker. `runLatest(channel, …)` annule la requête précédente du même canal en terminant réellement le Worker, même si d’autres canaux ont une requête en vol. Ces requêtes restantes sont rejouées sur une instance saine depuis leur snapshot non transféré ; la promesse annulée reçoit `AbortError`. Les événements d’erreur et réponses d’un Worker retiré sont identifiés par instance et génération, comptés puis ignorés au lieu d’arrêter son successeur. `status()` expose les compteurs `requests`, `completed`, `cancelled`, `staleResponses`, `restarts` et `pending`.

Le Worker refuse les coordonnées non finies et les tableaux dépareillés. Il borne à la fois chaque contour, l’ensemble d’une requête et l’ensemble de sa sortie : au plus 4 096 contours et 250 000 sommets agrégés, avec un budget séparé de deux millions de tests de rattachement trou/extérieur. Un résultat hors borne est rejeté avant publication ; les régions ne recopient pas de nouveaux buffers par rapport aux listes `positive`/`negative`. La version structurée charge `geometry-worker.js` et le bundle Cavalier local dans le Worker ; le standalone compose un Blob depuis les deux sources inertes déjà intégrées. Aucun accès réseau n’est nécessaire et Cavalier reste non matérialisé sur le thread principal.

Les primitives spécialisées restent disponibles pour les tests et futurs adaptateurs :

- `BezierGeometryCore.flattenQuadratic(start, control, end, options)` ;
- `BezierGeometryCore.flattenCubic(start, control1, control2, end, options)` ;
- `BezierGeometryCore.flattenArc(start, rx, ry, rotation, largeArc, sweep, end, options)`.

## IoU vectoriel simple

```js
const result = await BezierGeometry.vectorIou(userPathData, targetPathData, {
  tolerance: 0.35,
});
```

Pour deux formes simples fermées, le chargeur normalise les contours, calcule les booléens `and` et `or`, puis renvoie `{ supported, value, intersectionArea, unionArea, firstArea, secondArea, tolerance, engine }`. Chemins ouverts, trous, formes composées, contours rejetés et unions vides renvoient `supported: false` avec une raison stable ; ils restent au score raster.

Le calcul enregistre `geometry.flatten`, `geometry.boolean` et `geometry.score`. L'application l'exécute en mode shadow après le score historique et exporte les écarts sans modifier le résultat utilisateur. Gate D est en **NO-GO** dans cette livraison : le raster reste décisionnaire pour chaque forme. Les conditions d’une éventuelle réouverture sont consignées dans `docs/vector-score-calibration.md`.

## Fuzz reproductible

Le corpus versionné `qa/vector-fuzz-seeds.json` fixe l’algorithme pseudo-aléatoire `mulberry32`, ses graines, le nombre de cas par graine et les régressions minimisées. Ces compteurs restent dans le fichier source afin que la documentation ne puisse pas diverger de la suite réellement exécutée.

La suite navigateur génère des chemins assainis comportant réellement `L`, `Q`, `C`, `A` et `Z`, ainsi que trous, îlots, chemins ouverts et entrées rejetées. Pour chaque cas accepté, elle rejoue le pipeline complet `assainissement/import SVG → flatten → normalisation → booléen/offset Worker → SVG → réimport → flatten`, puis réimporte une seconde fois le SVG obtenu. Elle vérifie que :

- le pipeline termine dans une borne globale de 15 secondes ;
- aucune coordonnée, aire ou valeur de `bulge` non finie ne traverse une étape ;
- deux exécutions identiques produisent exactement le même SVG et la même topologie ;
- les résultats fermés restent sérialisables et les deux réimports conservent la même topologie ;
- une erreur refuse atomiquement le calcul, sans résultat partiel.

Une régression découverte doit être réduite, ajoutée à `reducedRegressions` avec un identifiant stable, puis conservée même si la graine d’origine reste présente. Le corpus est versionné : modifier le générateur, le nombre de cas ou la sémantique attendue exige d’incrémenter son champ `version`.

## Tolérance et bornes

La tolérance est exprimée dans le repère courant du chemin SVG. Les quadratiques et cubiques sont subdivisées par De Casteljau jusqu'à ce que les contrôles soient à la distance demandée de la corde. Les arcs utilisent une borne de flèche conservatrice fondée sur leur plus grand rayon.

Valeurs par défaut :

| Option | Valeur | Rôle |
|---|---:|---|
| `tolerance` | `0.25` | Écart géométrique maximal demandé |
| `maxDepth` | `18` | Profondeur maximale de subdivision Bézier |
| `maxArcSegments` | `4096` | Segments maximaux pour un arc |
| `maxInputSegments` | `10000` | Segments SVG acceptés par chemin |
| `maxPoints` | `100000` | Points produits au total |
| `maxContours` | `4096` | Contours normalisés ou Worker par requête |
| `maxVertices` | `250000` | Sommets normalisés ou Worker agrégés |
| `maxCandidatePairs` | `2000000` | Paires de frontières examinées pendant la normalisation |
| `maxContainmentTests` | `2000000` | Tests de contenance entre anneaux |

Les cinq premières valeurs configurent l’aplatissement. Les bornes topologiques suivantes configurent `normalizeContours()` ; le Worker applique les mêmes plafonds agrégés de contours/sommets comme limites fixes de transport et de sortie.

Une limite n'autorise jamais une approximation moins précise en silence. Si la tolérance ne peut pas être tenue dans le budget, l'opération échoue sans résultat partiel. Les coordonnées non finies et les drapeaux d'arc autres que `0` ou `1` sont également refusés.

## Invariants

- Le chemin SVG d'origine n'est jamais modifié.
- Le premier et le dernier point de chaque primitive sont conservés exactement.
- Deux appels identiques produisent les mêmes points dans le même ordre.
- Les intervalles `t` d’un segment sont contigus, ordonnés et couvrent exactement `0` à `1` lorsqu’il produit une géométrie.
- La récursion, le nombre de segments d'entrée et le nombre de points de sortie sont bornés.
- Aucune dépendance à Cavalier n'est nécessaire pour aplatir un chemin ; le moteur constructif reste chargé à la demande.
- Un diagnostic ou un aperçu ne modifie jamais le chemin source ; seule une action confirmée crée une entrée d'historique.
- Le corpus fuzz est rejoué à partir de graines versionnées ; un échec est donc reproductible sans dépendre de l’heure ou de la machine.
