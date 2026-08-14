# Performance et architecture — Bézier Lab 2.3

## Objectif

La version 2.3 conserve le travail de rendu de la 2.2 et ajoute un noyau vectoriel dérivé, un Worker constructif et des interfaces booléennes/offsets sans dépasser les budgets initiaux. Le rendu reste en SVG natif, pertinent pour les chemins, ancres, poignées, zones de sélection, repères pédagogiques et interactions accessibles.

L’application n’utilise ni framework JavaScript, ni Canvas intégral, ni WebGL, ni WebGPU.

Le moteur constructif Cavalier est distribué localement mais reste inerte au démarrage. Son chargeur ajoute la mesure `geometry.engine.load`. Le banc de performance mesure ensuite `geometry.flatten`, `geometry.boolean`, `geometry.offset` et `geometry.score` sur le corpus de référence ; ces opérations ne sont pas appelées dans la boucle directe de déplacement des nœuds et poignées.

## 1. Rendu SVG conservé

### Ancien comportement

Un déplacement pouvait reconstruire le tracé, supprimer toutes les ancres et poignées, puis les recréer avant d’actualiser plusieurs éléments du HUD.

### Comportement actuel

Les objets SVG interactifs sont conservés dans des registres indexés par chemin et par nœud. Une modification locale met à jour uniquement :

- l’attribut `d` du chemin concerné ;
- l’ancre active ;
- ses poignées ;
- ses lignes de contrôle ;
- l’aperçu nécessaire.

Les mouvements sont regroupés par `requestAnimationFrame`. Un lot de `pointermove` reçu dans la même image ne déclenche qu’un rendu du dernier état.

Le rendu complet reste utilisé lors d’un changement structurel : ajout ou suppression de nœud, changement de niveau, fermeture d’un contour ou restauration d’historique.

## 2. Comparaison géométrique unifiée

`compareSampleSets()` réalise une comparaison bidirectionnelle unique :

```js
{
  forwardDistances,
  reverseDistances,
  forwardNearest,
  reverseNearest,
  meanError,
  p95Error,
  maxError,
  worstDirection,
  worstIndex
}
```

Les distances utilisent des `Float64Array` et les indices des voisins des `Int32Array`. Le score, la validation finale et le plan de correction réutilisent ce résultat.

### Grille spatiale uniforme

Les points sont répartis dans des cellules 2D. Pour une requête, le moteur explore la cellule de départ puis élargit la recherche jusqu’à ce que les cellules restantes ne puissent plus contenir un voisin plus proche.

Cette structure a été retenue plutôt qu’un arbre complexe parce qu’elle est :

- simple à construire ;
- adaptée aux contours 2D répartis dans une boîte englobante ;
- déterministe ;
- peu coûteuse à recréer pour le tracé utilisateur ;
- exacte, y compris pour les requêtes situées hors de la boîte initiale.

La suite de tests compare ses résultats à une recherche exhaustive.

Les index et tableaux intermédiaires sont partagés pendant une validation, puis libérés : ils ne sont pas sérialisés dans le score, le diagnostic ou la progression.

### Silhouette

Pour les formes fermées, l’intersection de surfaces est évaluée sur un canevas hors écran avec `Path2D` lorsque cette API est disponible. Les transformations SVG sont appliquées avant le raster de contrôle. En cas d’indisponibilité ou d’échec, le moteur revient à `isPointInFill()`.

La cible étant immuable pendant une tentative, sa représentation de remplissage est préparée au chargement du niveau.

## 3. Chargement différé

### Chemin critique

```text
index.html
styles.css
core.js
levels.js
storage.js
perf.js
app.js
feature-loader.js
```

### Ressources chargées à la demande

```text
css/course.css       modules/course.js
css/academy.css      modules/academy.js
css/learning.css     modules/learning.js
```

Les grands dialogues sont stockés dans des éléments `<template>`. Leur contenu n’appartient pas au DOM actif tant que le module n’est pas demandé.

Les cartes booléennes et offsets de l’Atelier utilisent également un gabarit inerte. Elles sont hydratées et leurs événements sont liés une seule fois lors de la première ouverture de l’Atelier : leur coût DOM initial est donc nul.

`feature-loader.js` :

1. charge les dépendances ;
2. matérialise le gabarit ;
3. ajoute la feuille de style ;
4. ajoute le script ;
5. ouvre l’API du module.

Un survol ou un focus déclenche seulement un `preload`. La version autonome stocke CSS et JavaScript dans des gabarits inertes, puis les active avec le même chargeur.

## 4. Stockage asynchrone

### `localStorage`

- thème ;
- disposition ;
- profil de Plume ;
- progression et résultats légers ;
- préférences de densité et de performance.

### IndexedDB

Base : `bezier-lab-v2`

Stores :

```text
custom-levels
meta
```

IndexedDB contient les niveaux personnalisés, leurs SVG nettoyés, repères, règles et solutions. Une migration copie l’ancienne clé `bezier-lab-custom-levels-v1`, conserve une sauvegarde et retire l’entrée active historique lorsque la transaction a réussi.

Si IndexedDB est indisponible, l’application utilise `localStorage` comme solution de secours.

## 5. Modes de performance

### Précis

- densité complète des validations intermédiaires ;
- retours visuels complets ;
- effets de surface normaux.

### Économie

- densité intermédiaire réduite ;
- décimation des marqueurs de diagnostic ;
- flous de panneaux neutralisés ;
- score final toujours calculé à précision maximale.

### Automatique

Le moniteur observe périodiquement le p95 des intervalles entre frames, le p95 de `render.drag` lorsqu’il existe et le nombre de longues frames détectées. Il attend un minimum d’échantillons, puis utilise plusieurs votes consécutifs avant de changer de qualité afin d’éviter une alternance permanente entre les deux modes. Le retour vers Précis exige une série plus longue de mesures rapides que le passage vers Économie.

Les trois modes ne changent jamais la tolérance finale, la topologie, les opérations Cavalier ni le score de validation. Seuls le rythme des retours intermédiaires, la densité de certains marqueurs et les effets de surface peuvent varier. La QA compare une signature exacte des booléens, offsets, intersections et scores en modes Précis, Automatique et Économie, sur desktop et mobile.

## 6. Instrumentation

`perf.js` conserve un historique borné de mesures :

```text
render.full
render.drag
render.hover
geometry.compare
geometry.flatten
geometry.boolean
geometry.offset
geometry.score
silhouette.iou
score.final
validation.local
feature.course.load
feature.academy.load
feature.learning.load
benchmark.render.p95
benchmark.compare.p95
```

APIs :

```js
BezierLab.getPerformance()
BezierLab.setPerformanceMode("auto" | "precise" | "economy")
BezierLab.runPerformanceBenchmark({ nodes, iterations, comparisons })
BezierPerf.getSnapshot()
BezierPerf.showHud()
BezierPerf.exportReport()
```

Le HUD s’ouvre avec `Ctrl + Alt + P` ou `?perf=1`.

Le moniteur utilise `PerformanceObserver` lorsqu’il est disponible, notamment pour les longues animations ou longues tâches. L’absence d’une API de performance n’empêche jamais le fonctionnement du jeu.

## 7. Banc de performance

Ouvrir `performance.html` puis attendre l’état **Mesure terminée**.

Le banc contrôle :

- rendu conservé de 10 à 200 nœuds ;
- comparaison géométrique ;
- score IoU vectoriel après échauffement ;
- recherche spatiale contre recherche exhaustive ;
- DOM initial ;
- modules chargés au démarrage ;
- coût de première initialisation du cours, de l’Académie et du parcours ;
- coût différé du Worker géométrique et de Cavalier ;
- poids brut, gzip et Brotli du chemin initial, du Worker et du standalone ;
- respect des budgets.

Le rapport peut être exporté au format JSON.

La vérification automatisée s’exécute avec `npm run test:performance`. `npm run update:performance` régénère volontairement `PERFORMANCE-RESULTS.json` et `QA-PERFORMANCE.json` après une mesure de livraison validée. `npm run qa` vérifie les budgets sans réécrire ces artefacts.

## 8. Budgets internes

| Mesure | Budget 2.3 |
|---|---:|
| Rendu conservé à 200 nœuds, p95 | ≤ 8 ms |
| Comparaison 560 × 1 200, p95 | ≤ 60 ms |
| Booléen Cavalier sur le corpus, p95 | ≤ 60 ms |
| Offset Cavalier sur le corpus, p95 | ≤ 60 ms |
| Score IoU vectoriel sur le corpus, p95 | ≤ 60 ms |
| DOM initial structuré | < 1 100 éléments |
| Modules pédagogiques au démarrage | 0 |
| Transfert initial structuré, Brotli | < 150 Kio |
| Worker + Cavalier différés, Brotli | < 24 Kio |
| Standalone complet, Brotli | < 230 Kio |
| Erreur JavaScript pendant le benchmark | 0 |
| Débordement horizontal aux breakpoints QA | 0 |

Ces budgets sont destinés aux régressions sur une machine donnée. Ils ne garantissent pas le même résultat sur tous les appareils.

## 9. Résultats de la livraison

Environnement : Chromium headless 151, macOS, 1440 × 1000, DPR 1.

| Mesure | Résultat |
|---|---:|
| DOM initial | 1 085 |
| Réduction face à la 2.1 de référence | 25,9 % |
| Transfert initial structuré estimé, Brotli | 138,0 Kio |
| Worker + Cavalier différés, Brotli | 20,1 Kio |
| Fichier autonome estimé, Brotli | 226,1 Kio |
| Rendu 200 nœuds, p95 | 0,10 ms |
| Comparaison spatiale 560 × 1 200, p95 | 0,81 ms |
| Recherche exhaustive, p95 | 4,35 ms |
| Accélération observée | 5,38× |
| Chargement initial du cours | 4,6 ms |
| Chargement initial de l’Académie | 3,6 ms |
| Chargement initial du parcours | 7,4 ms |
| Booléen / offset / score vectoriel, p95 | 0,10 / 0,10 / 0,11 ms |
| Score IoU vectoriel simple, p95 (2026-08-09) | 2,46 ms |
| Aplatissement du score vectoriel, p95 (2026-08-09) | 0,57 ms |
| Double booléen intersection/union, p95 (2026-08-09) | 0,80 ms |

Les données brutes sont dans `PERFORMANCE-RESULTS.json`.

## 10. Distribution

### Structurée

Recommandée pour le web : transfert initial réduit, cache séparé et chargement différé réel des ressources.

### Autonome

Recommandée pour les cours hors ligne : un fichier unique, aucun chargement externe, activation différée des interfaces. Le transfert initial est nécessairement plus lourd, mais le DOM et le CSS actifs restent réduits au démarrage.

## 11. Méthode de mesure

Pour comparer deux versions :

1. utiliser le même navigateur et le même ordinateur ;
2. fermer les onglets lourds ;
3. désactiver les outils de développement pendant la mesure ;
4. exécuter le banc plusieurs fois ;
5. comparer les p95 plutôt qu’un meilleur cas isolé ;
6. conserver le rapport JSON avec la version testée.

Les mesures automatisées du dépôt sont un contrôle de non-régression, pas un benchmark matériel généraliste.
