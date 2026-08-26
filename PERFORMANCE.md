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
state-codecs.js
editor-history.js
levels.js
storage-loader.js
perf.js
pen-catalog.js
workshop-loader.js
app.js
geometry-loader.js
feature-loader.js
```

### Ressources chargées à la demande

```text
css/course.css       modules/course.js
css/academy.css      modules/academy.js
css/learning.css     modules/learning.js
css/stack.css        modules/stack.js
css/brief.css        modules/brief.js
                     workshop.js
```

Les grands dialogues sont stockés dans des éléments `<template>` ou créés par leur contrôleur différé. Leur contenu n’appartient pas au DOM actif tant que le module n’est pas demandé. L’Atelier entier — formulaire, aperçu, cartes booléennes et offsets — suit ce contrat : `workshop-loader.js` ne matérialise son gabarit et ne charge `workshop.js` qu’à la première ouverture. La présentation Stack et le résumé Bézier/Plume suivent le même principe sans gabarit initial. Le coût DOM initial et le poids de ces contrôleurs sont donc absents du chemin critique.

`feature-loader.js` et `workshop-loader.js` :

1. charge les dépendances ;
2. matérialise le gabarit ;
3. ajoute la feuille de style ;
4. ajoute le script ;
5. ouvre l’API du module.

Un survol ou un focus déclenche seulement un `preload`. La version autonome stocke CSS et JavaScript dans des gabarits inertes, puis les active avec le même chargeur.

## 4. Stockage asynchrone

`storage-loader.js` fournit la façade initiale. Le moteur `storage.js` est chargé après le premier rendu ou immédiatement à la première lecture/sauvegarde ; le standalone conserve sa source dans un gabarit inerte hors ligne. Une promesse d’hydratation unique sérialise la première lecture et toute mutation : un niveau créé avant le timer est fusionné avec le snapshot IndexedDB avant le remplacement du store.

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

Si IndexedDB est indisponible, l’application écrit un journal versionné dans `localStorage` avec un identifiant, un horodatage et le snapshot complet. Au prochain accès réussi, ce journal remplace atomiquement le store IndexedDB avant d’être supprimé ; une base ancienne non vide ne peut donc pas écraser une sauvegarde fallback plus récente. L’ancienne clé reste lisible pour la compatibilité de migration.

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
feature.stack.load
feature.workshop.load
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
- opérations booléennes et offsets sur un corpus à plusieurs paliers de complexité (courbes, trous, contacts et densités de sommets) ;
- temps froids et temps chauds mesurés par lots afin d’éviter la quantification d’un appel isolé ;
- score IoU vectoriel après échauffement, avec fallbacks comptés par raison stable ;
- allocations approximatives : octets d’entrée estimés depuis le nombre de sommets, puis octets de sortie comptés sur les trois `Float64Array` réels (`x`, `y`, `bulge`) matérialisés pour chaque résultat booléen et offset ;
- recherche spatiale contre recherche exhaustive ;
- DOM initial ;
- absence des modules pédagogiques, de la présentation Stack, de l’Atelier et du moteur IndexedDB au premier rendu de production ;
- coût de première initialisation du cours, de l’Académie, du parcours, de la présentation Stack et de l’Atelier ;
- coût différé du Worker géométrique et de Cavalier ;
- poids brut, gzip et Brotli du chemin initial, du Worker et du standalone ;
- respect des budgets.

Le rapport peut être exporté au format JSON.

La vérification automatisée s’exécute avec `npm run test:performance`. `npm run update:performance` régénère volontairement `PERFORMANCE-RESULTS.json` et `QA-PERFORMANCE.json` ; elle invalide donc la preuve QA précédente jusqu’au prochain `npm run qa`. Après une évolution volontaire de couverture, `npm run update:inventory` met à jour la liste versionnée ; la QA complète exige ensuite cette liste exacte, enregistre le hash des sources et les résultats dans `qa/qa-run.json`, puis dérive `QA-REPORT.json`. `npm run check:reports` refuse tout run absent, incomplet ou périmé.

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
| Moteur IndexedDB au premier rendu | 0 |
| Transfert initial structuré, Brotli | < 136 Kio |
| Worker + Cavalier différés, Brotli | < 24 Kio |
| Standalone complet, Brotli | < 256 Kio |
| Erreur JavaScript pendant le benchmark | 0 |
| Débordement horizontal aux breakpoints QA | 0 |

Ces budgets sont destinés aux régressions sur une machine donnée. Ils ne garantissent pas le même résultat sur tous les appareils.

## 9. Résultats de la livraison

`QA-PERFORMANCE.json` est le rapport consolidé et la source de vérité pour les résultats de livraison ; `PERFORMANCE-RESULTS.json` conserve les données brutes du banc. Les temps, tailles, compteurs de fallback, estimations d’allocations, environnement et horodatage ne sont pas recopiés dans cette documentation afin qu’une nouvelle mesure ne laisse pas une seconde valeur périmée.

La livraison est acceptable seulement si le rapport courant est vert, notamment pour le transfert initial `< 136 Kio` Brotli, le standalone `< 256 Kio` Brotli, le DOM initial `< 1 100`, l’absence d’hydratation de l’Atelier et du moteur IndexedDB au premier rendu, et tous les p95 géométriques. Le banc utilise le chemin de démarrage de production, fige cet état avant de programmer l’hydratation différée et dérive la liste du payload initial des balises de `index.html` ; réintroduire directement un module différé fait donc échouer la gate. Pour chaque fixture, le banc publie séparément les sorties booléennes et offset : nombre de contours, sommets, buffers et somme de leurs `byteLength`. L’agrégat `estimatedOutputBytes` additionne ces buffers réellement matérialisés une fois par opération et par fixture ; il exclut les objets JavaScript, index internes et allocations temporaires. Avec l’estimation d’entrée et le delta de heap Chromium optionnel, cette mesure reste une approximation structurelle destinée à la non-régression relative, pas une mesure absolue de mémoire.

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
