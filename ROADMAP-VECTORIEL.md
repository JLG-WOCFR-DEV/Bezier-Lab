# Roadmap vectorielle — Cavalier Contours

## Objectif

Faire évoluer Bézier Lab d'un éditeur et évaluateur SVG/Bézier vers un atelier de géométrie vectorielle constructive, sans remplacer les courbes cubiques qui restent la source de vérité.

Cavalier Contours intervient comme moteur dérivé pour les diagnostics, les opérations booléennes, les décalages et certaines mesures. Toute courbe cubique est d'abord convertie en polyligne avec une tolérance explicite. Les résultats peuvent être affichés comme overlays ou convertis volontairement en nouvelles formes, mais ils ne modifient jamais silencieusement les Bézier éditables.

## Lecture des affectations

- **Terra** : architecture, géométrie numérique, intégration à fort risque, scoring et performance ; appliquer `$bezier-vector-core`.
- **Luna** : tâches bornées, UI, documentation, fixtures et QA mécanique une fois les contrats stabilisés ; appliquer `$bezier-vector-delivery`.
- **Effort IA** : niveau de raisonnement conseillé au modèle (`medium`, `high`, `xhigh`).
- **Charge** : effort d'implémentation relatif (`S`, `M`, `L`, `XL`). Toute tâche `XL` doit être découpée avant exécution.

## Principes non négociables

1. Le modèle Bézier/SVG existant reste canonique.
2. Cavalier est épinglé à une version exacte, fourni localement et utilisable hors ligne ; aucun CDN n'est requis.
3. L'aplatissement est adaptatif, testé et dépend d'une tolérance géométrique, jamais d'un nombre fixe d'échantillons.
4. Les résultats conservent une correspondance vers le segment Bézier et son paramètre `t` lorsque le diagnostic doit guider une correction.
5. Les formes non prises en charge reviennent au moteur actuel avec une explication ou un fallback silencieux selon le contexte.
6. Les calculs lourds ne s'exécutent pas dans la boucle `pointermove`.
7. La version autonome, le manifeste, les imports SVG, l'historique et les modes de performance restent déterministes.

## Roadmap priorisée

### État d'avancement

- [x] `VEC-001` — ADR, rôle, limites et fallbacks.
- [x] `VEC-002` — bundle local ciblé, licences et standalone hors ligne.
- [x] `VEC-003` — premier corpus géométrique de référence.
- [x] `VEC-004` — métriques `geometry.*`, corpus par complexité, octets d’entrée estimés, buffers de sortie réels comptés et fallbacks ventilés.
- [x] `VEC-101` — aplatissement adaptatif Bézier/SVG → polyligne, précision mesurée et budgets bornés.
- [x] `VEC-102` — provenance `{path, segment, t0, t1}` et projection vers la zone source.
- [x] `VEC-103` — normalisation déterministe, sens, extérieurs, trous, îlots et construction `Shape` stricte.
- [x] `VEC-104` — conversion Cavalier → SVG `M/L/A/Z`, arcs `bulge` et sens des trous conservés.
- [x] `VEC-105` — cache borné par révision et invalidation locale du chemin déplacé.
- [x] `VEC-106` — Worker géométrique, transferts `Float64Array`, annulation réelle et réponses obsolètes ignorées.
- [x] `VEC-201` — auto-intersections localisées sur les deux segments et centrage de la zone concernée.
- [x] `VEC-202` — diagnostic structuré de fermeture, sens, trous, répétitions, redondances et rejets.
- [x] `VEC-203` — point le plus proche continu sur lignes, quadratiques, cubiques et arcs SVG canoniques.
- [x] `VEC-204` — overlay activable « Santé du tracé » dans l'éditeur et l'Atelier SVG.
- [x] `VEC-205` — aire signée, périmètre, orientation et régions recalculés hors du chemin chaud du drag.
- [x] `VEC-206` — inversion et simplification strictement sûre avec aperçu, annulation et historique.
- [x] `VEC-301` — IoU vectoriel déterministe par aires `and`/`or` sur formes simples, raster en fallback.
- [x] `VEC-302` — comparaison shadow exportable par niveau et famille, sans effet sur le score utilisateur.
- [x] `VEC-303` — tolérance, pondérations inchangées, corpus et condition de bascule documentés.
- [x] `VEC-304` — corrections localisées sur la primitive Bézier avec segment, direction, amplitude et `t` borné.
- [x] `VEC-305` — instrumentation `geometry.flatten`, `geometry.boolean`, `geometry.score` et budgets p95 vérifiés.
- [x] `VEC-401` — sélection A/B au clavier ou au pointeur, ordre visible et inversable.
- [x] `VEC-402` — union prévisualisable, importable, annulable et couverte par l’historique Atelier.
- [x] `VEC-403` — intersection avec état vide explicite et application désactivée.
- [x] `VEC-404` — soustraction A−B/B−A contrôlée par l’ordre des opérandes.
- [x] `VEC-405` — XOR avec régions multiples et trous rattachés à leur extérieur.
- [x] `VEC-406` — chaque région résultante devient un objet SVG explicite.
- [x] `VEC-407` — échecs et topologies ambiguës refusés atomiquement avec message actionnable.
- [x] `VEC-501` — marge extérieure, retrait signé, aperçu Worker et disparition explicite.
- [x] `VEC-502` — formes composées regroupées avec trous et îlots rattachés à leur région.
- [x] `VEC-503` — zone de sécurité non destructive, valeur signée et exemple composé documenté.
- [x] `VEC-504` — parallèle ouvert en aperçu, sans fermeture, caps ou jointures inventés.
- [x] `VEC-505` — offset fermé créé comme géométrie SVG distincte, nommée et annulable.
- [x] `VEC-601` — laboratoire d’auto-intersection en trois phases avec provenance segment/`t`.
- [x] `VEC-602` — laboratoire des quatre opérations booléennes avec lecture des régions.
- [x] `VEC-603` — laboratoire d’offset signé avec squelette, trous et disparition.
- [x] `VEC-604` — exercices déterministes de sens et de règles `nonzero`/`evenodd`.
- [x] `VEC-605` — recommandations adaptatives isolées de la progression et du score du jeu.
- [x] `VEC-606` — Académie, parcours, glossaire, limites et sources synchronisés.
- [x] `VEC-701` — fuzz reproductible du pipeline assainissement/import → flatten → normalisation → Worker → SVG → réimport, sans résultat partiel, valeur non finie ni blocage.
- [x] `VEC-702` — matrice fonctionnelle et visuelle desktop/mobile sur les trois modes de performance.
- [x] `VEC-703` — contrôles constructifs et laboratoires vérifiés clavier, focus, annonces, alternatives et contraste AA.
- [x] `VEC-704` — budgets de taille, DOM et chargement différé automatisés et respectés.
- [x] `VEC-705` — standalone, manifeste, run QA hashé, preuves par ticket, changelog et documentation de livraison synchronisés.

### Phase 0 — Décision technique et contrats

| ID | Livrable | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| VEC-001 | ADR : rôle de Cavalier, limites, fallback et politique de version | Terra | high | S | — | Le modèle canonique, les formats dérivés et les cas non pris en charge sont documentés. |
| VEC-002 | Stratégie hors ligne : code vendored ou bundle interne ciblé, licences incluses | Terra | high | M | VEC-001 | La version structurée et le standalone fonctionnent sans réseau ; la taille est mesurée. |
| VEC-003 | Corpus géométrique de référence : niveaux existants, trous, intersections, formes dégénérées | Luna | high | M | VEC-001 | Les fixtures couvrent formes ouvertes/fermées, orientations, trous et auto-intersections. |
| VEC-004 | Benchmark Cavalier et budgets `geometry.*` dans le HUD/perf | Luna | high | M | VEC-002 | Le rapport exporte les temps froids/chauds par palier de complexité, les octets d’entrée estimés, les `byteLength` des buffers de sortie réels par opération/fixture et leur agrégat, ainsi que le nombre de fallbacks ventilé par raison stable. |

**Gate A — intégration autorisée :** dépendance locale, licences, fixtures et mesures disponibles avant toute option visible.

### Phase 1 — Passerelle Bézier ↔ polyligne

| ID | Livrable | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| VEC-101 | Aplatissement adaptatif des lignes, quadratiques, cubiques et arcs SVG | Terra | xhigh | L | VEC-003 | Écart maximal mesuré ≤ tolérance demandée ; aucune récursion non bornée. |
| VEC-102 | Métadonnées de provenance `{path, segment, t0, t1}` sur les sommets dérivés | Terra | xhigh | M | VEC-101 | Un résultat de proximité peut être ramené à une zone éditable du chemin source. |
| VEC-103 | Normalisation des contours : fermeture, doublons, sens, extérieur/trous | Terra | high | L | VEC-101 | Anneaux et chemins composés produisent des `Shape` cohérentes et déterministes. |
| VEC-104 | Conversion Cavalier → SVG `M/L/A/Z`, sans convertir automatiquement en Bézier | Luna | high | M | VEC-103 | Les arcs `bulge` sont rendus par des commandes `A` et les trous conservent leur sens. |
| VEC-105 | Cache par révision géométrique et invalidation locale | Terra | high | M | VEC-101 | Déplacer une poignée n'invalide que le chemin concerné. |
| VEC-106 | Worker géométrique et transfert par `Float64Array` | Terra | high | L | VEC-101, VEC-102 | Les opérations longues sont annulables et les réponses obsolètes sont ignorées. |

**Gate B — noyau fiable :** round-trip stable, tests de propriété verts, aucune modification du modèle source et fallback actuel intact.

### Phase 2 — Diagnostics et correction

| ID | Option/amélioration | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| VEC-201 | Détection d'auto-intersections et localisation sur le tracé | Terra | high | M | VEC-102, VEC-103 | Chaque intersection sélectionne ou centre les segments concernés. |
| VEC-202 | Diagnostic de fermeture, sens, trous, sommets répétés et segments redondants | Luna | high | M | VEC-103 | Chaque problème a un message, une gravité et une action recommandée. |
| VEC-203 | Point le plus proche continu et vecteur de correction | Terra | xhigh | L | VEC-102, VEC-105 | Le plan de correction n'est plus limité aux 360 échantillons fixes. |
| VEC-204 | Overlay “Santé du tracé” dans l'éditeur et l'Atelier SVG | Luna | high | M | VEC-201, VEC-202 | L'overlay est lisible au clavier, non bloquant et désactivable. |
| VEC-205 | Mesures : aire signée, périmètre, orientation et nombre de régions | Luna | medium | S | VEC-103 | Les valeurs se mettent à jour après interaction sans ralentir le drag. |
| VEC-206 | Actions sûres : inverser le sens et supprimer les sommets strictement redondants | Terra | high | M | VEC-202 | Chaque action est prévisualisée, annulable et couverte par l'historique. |

**Gate C — première livraison utilisateur :** diagnostics activables, aucun faux blocage sur les niveaux existants, clavier et lecteur d'écran vérifiés.

### Phase 3 — Score vectoriel et corrections de précision

| ID | Option/amélioration | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| VEC-301 | IoU vectoriel par aire de l'intersection et de l'union | Terra | xhigh | L | VEC-103, VEC-106 | Résultat déterministe sur les formes simples ; raster conservé en fallback. |
| VEC-302 | Mode “shadow” : comparer score actuel et score vectoriel sans changer le résultat utilisateur | Luna | high | M | VEC-301 | Rapport des écarts par niveau et par famille de forme exportable. |
| VEC-303 | Calibration des tolérances et pondérations du score | Terra | xhigh | L | VEC-302 | Pas de déplacement des seuils de validation sans corpus et justification documentée. |
| VEC-304 | Correction localisée ramenée au segment Bézier et à `t` | Terra | xhigh | L | VEC-203, VEC-303 | Le marqueur indique le bon segment, la direction et une amplitude bornée. |
| VEC-305 | Instrumentation `geometry.flatten`, `geometry.boolean`, `geometry.score` | Luna | medium | S | VEC-301 | Le benchmark vérifie rendu p95 ≤ 8 ms et comparaison p95 ≤ 60 ms. |

**Gate D — NO-GO, bascule différée :** aucune catégorie n’utilise le score vectoriel pour décider d’une réussite. Le calcul reste exclusivement `shadow` et le raster reste décisionnaire, y compris pour les formes simples. Une future ouverture exige un corpus représentatif, une calibration versionnée et une décision de gate distincte ; elle n’est pas incluse dans cette livraison.

### Phase 4 — Opérations constructives dans l'Atelier SVG

| ID | Option | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| VEC-401 | Sélection de deux formes ou régions pour une opération | Terra | high | L | VEC-204 | Sélection clavier/pointeur claire, ordre des opérandes visible. |
| VEC-402 | Union | Luna | high | M | VEC-401, VEC-104 | Prévisualisation, appliquer/annuler, résultat importable et historique complet. |
| VEC-403 | Intersection | Luna | high | M | VEC-401, VEC-104 | Même contrat que l'union, avec état vide explicite. |
| VEC-404 | Soustraction avant/arrière | Terra | high | M | VEC-401, VEC-104 | L'ordre A−B/B−A est visible et inversable avant validation. |
| VEC-405 | Exclusion XOR | Luna | high | M | VEC-401, VEC-104 | Régions et trous sont restitués avec la bonne orientation. |
| VEC-406 | Décomposer le résultat en régions indépendantes | Terra | high | M | VEC-402 à VEC-405 | Chaque région devient un objet explicite sans perte silencieuse. |
| VEC-407 | Gestion des échecs numériques et géométries ambiguës | Terra | xhigh | L | VEC-402 à VEC-405 | Aucun résultat partiel n'est appliqué ; message et fallback actionnables. |

**Gate E — édition constructive :** toutes les opérations sont prévisualisées, annulables et testées avec trous, contacts tangents et résultats multiples.

### Phase 5 — Décalages, contours et marges

| ID | Option | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| VEC-501 | Décalage intérieur/extérieur d'un contour fermé | Terra | xhigh | L | VEC-104, VEC-106 | Curseur signé, prévisualisation et disparition de région gérées proprement. |
| VEC-502 | Décalage de formes composées avec trous et îlots | Terra | xhigh | L | VEC-501 | Les relations extérieur/trou restent cohérentes après offset. |
| VEC-503 | Zone de sécurité et marge pédagogique | Luna | medium | M | VEC-501 | Overlay non destructif, valeur numérique et exemples intégrés. |
| VEC-504 | Décalage d'un chemin ouvert en mode aperçu | Terra | xhigh | L | VEC-501 | Extrémités explicitement documentées ; aucun faux support onglet/biseau. |
| VEC-505 | Conversion volontaire d'un offset en nouvelle géométrie SVG | Luna | high | M | VEC-502 | Le résultat est nommé, annulable et distinct du chemin source. |

**Limite assumée :** Cavalier ne remplace pas le moteur SVG pour toutes les jointures de trait. L'onglet, le biseau et toutes les variantes d'extrémité restent rendus ou calculés par le mécanisme actuel tant qu'un moteur de stroke expansion complet n'est pas disponible.

### Phase 6 — Académie vectorielle et apprentissage

| ID | Option/amélioration | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| VEC-601 | Laboratoire “Réparer une auto-intersection” | Luna | high | M | VEC-201, VEC-204 | Comprendre/pratiquer/maîtriser, explication textuelle et feedback localisé. |
| VEC-602 | Laboratoire booléen : union, intersection, soustraction, XOR | Luna | high | L | VEC-402 à VEC-405 | Les quatre opérations sont manipulables avec lecture des régions produites. |
| VEC-603 | Laboratoire offset : squelette, marge et disparition d'une région | Luna | high | L | VEC-501, VEC-502 | Le lien entre signe, orientation et trous est visible et expliqué. |
| VEC-604 | Exercices de sens des contours et trous | Luna | medium | M | VEC-202 | Validation déterministe pour `nonzero` et `evenodd`. |
| VEC-605 | Intégration au parcours adaptatif et aux compétences | Terra | high | M | VEC-601 à VEC-604 | Les erreurs récurrentes recommandent le laboratoire approprié sans bruit. |
| VEC-606 | Documentation, glossaire et limites connues | Luna | medium | M | VEC-601 à VEC-604 | README, Académie, cours et sources restent cohérents. |

### Phase 7 — Durcissement et livraison

| ID | Amélioration | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| VEC-701 | Tests de propriété et fuzz sur assainissement/import → flatten → normalisation → opération Worker → SVG → réimport | Terra | xhigh | L | Gates B à E | Le corpus seedé couvre `L/Q/C/A/Z`, trous, îlots, chemins ouverts et rejets ; chaque opération est répétée, bornée et réimportée deux fois pour vérifier déterminisme, topologie, finitude et refus atomique. |
| VEC-702 | QA fonctionnelle desktop/mobile et modes précis/auto/économie | Luna | high | M | VEC-701 | Smoke, visual regression et standalone passent dans les trois modes. |
| VEC-703 | Accessibilité des nouveaux contrôles et overlays | Luna | high | M | VEC-204, VEC-401, VEC-501 | WCAG 2.2 AA, ordre de focus, annonces et alternatives textuelles vérifiés. |
| VEC-704 | Budgets de taille et chargement différé | Terra | high | M | VEC-002, VEC-106 | Pas de dépendance réseau ; Atelier et moteur IndexedDB absents du premier rendu ; transfert initial Brotli `< 136 Kio` et standalone Brotli `< 256 Kio`. Le plafond standalone laisse de la place au catalogue pédagogique ; il ne doit pas masquer une régression du transfert initial. |
| VEC-705 | Mise à jour standalone, manifeste, rapports QA et changelog | Luna | medium | S | VEC-702 à VEC-704 | Build déterministe ; rapport vert dérivé uniquement d’un run complet hashé ; chaque ticket pointe vers un critère et une preuve QA nommée. |

## Ordre de livraison recommandé

### Lot 1 — Fondation invisible

`VEC-001 → VEC-106`

Produit : aucun nouveau bouton. On obtient un noyau testable, instrumenté et réversible.

### Lot 2 — Valeur immédiate

`VEC-201 → VEC-206`

Produit : santé du tracé, intersections, orientation, trous, mesures et corrections plus précises.

### Lot 3 — Score fiable

`VEC-301 → VEC-305`

Produit : comparaison vectorielle silencieuse et calibration exportable. **NO-GO de Gate D dans cette livraison** : le score raster reste l’unique décision utilisateur.

### Lot 4 — Création constructive

`VEC-401 → VEC-505`

Produit : booléens, décomposition, inset/outset et conversion explicite en SVG.

### Lot 5 — Différenciation pédagogique

`VEC-601 → VEC-705`

Produit : nouveaux laboratoires, parcours adaptatif, durcissement, documentation et livraison.

## Ce qui n'entre pas dans cette roadmap

- Remplacer les Bézier par des polylignes comme modèle d'édition.
- Recréer un réseau vectoriel multi-régions de niveau Figma.
- Promettre une expansion complète des strokes onglet/biseau/caps avec Cavalier seul.
- Convertir automatiquement les polylignes calculées en courbes cubiques optimisées.
- Appliquer une réparation destructive sans prévisualisation ni entrée dans l'historique.

## Définition globale de terminé

- Le résultat est local, hors ligne et déterministe.
- L'option est prévisualisable et annulable lorsqu'elle modifie une forme.
- Les erreurs numériques ne modifient jamais partiellement le document.
- Les calculs respectent les modes de performance et les budgets existants.
- Les nouvelles commandes sont accessibles au clavier et disposent d'une explication textuelle.
- Les tests fonctionnels, visuels, de propriété, de performance et du standalone sont verts.
