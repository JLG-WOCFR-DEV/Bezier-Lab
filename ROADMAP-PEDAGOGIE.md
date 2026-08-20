# Roadmap pédagogique — fill, contour, assemblage

## Objectif

Compléter Bézier Lab par des leçons et laboratoires sur le **remplissage**, le **contour**, les **régions Figma** et l’**assemblage** (join, Pathfinder, Shape Builder), sans refaire le noyau Cavalier déjà livré dans `ROADMAP-VECTORIEL.md`.

Le modèle SVG/Bézier reste canonique. Un fill Figma est un **modèle d’édition** posé dessus, pas un remplacement de `fill-rule`. Chaque laboratoire montre la même géométrie sous au moins deux conventions (SVG/Illustrator vs Figma, parfois Affinity).

## Lecture des affectations

- **Terra** : géométrie de régions, arrangement Shape Builder, peinture de fill dans l’éditeur ; appliquer `$bezier-vector-core` depuis `skills/bezier-vector-core/SKILL.md`.
- **Luna** : chapitres de cours, laboratoires, overlays, documentation, accessibilité, QA ; appliquer `$bezier-vector-delivery` depuis `skills/bezier-vector-delivery/SKILL.md`.
- **Effort IA** : niveau de raisonnement conseillé (`medium`, `high`, `xhigh`).
- **Charge** : effort relatif (`S`, `M`, `L`, `XL`). Toute tâche `XL` doit être découpée avant exécution.

Utiliser les deux skills lorsqu’un ticket change le calcul de régions et livre aussi une UI, une leçon ou une preuve QA.

## Déjà livré — ne pas reconstruire

L’Académie couvre déjà une partie de la demande. Les tickets PED **étendent** ces modules ou ajoutent ce qui manque.

| Module | Fichier | Ce qui est déjà jouable |
|---|---|---|
| `mirrors` | `modules/academy.js`, `ACADEMIE.md` § 1 | Trois miroirs, lecture G0 / G1 / C1 locale |
| `topology` | `ACADEMIE.md` § 2 | Reprendre, joindre, fermer, ouvrir/couper, inverser, brancher ; Join ≠ Unite ≠ Merge |
| `strokes` | `ACADEMIE.md` § 3 | Jointures, extrémités, limite d’onglet SVG/Ai vs seuil Figma, chemin central |
| `compound` | `ACADEMIE.md` § 5 | `nonzero` / `evenodd`, sens, trou fermé exigé |
| `regions` | `ACADEMIE.md` § 6 | Seau Figma, quatre cellules, comparaison SVG en lecture seule |
| `booleans` | `ACADEMIE.md` § 8 | Union, intersection, soustraction, XOR via Worker |
| `builder` | `ACADEMIE.md` § 9 | Shape Builder : garder, retirer, fusionner, aperçu puis appliquer |
| `compare` | `ACADEMIE.md` § 10 | Pathfinder, calque Figma, cellules et mention Affinity |
| `readings` | `ACADEMIE.md` § 11 | Même trou : Shape Builder, nonzero, régions Figma |
| `offsets` | `ACADEMIE.md` § 12 | Marge / retrait, trou, disparition |

Le cours généraliste (`modules/course.js`, neuf chapitres) inclut « Chemin, contour et remplissage » et « Miroirs » (Sharp / Smooth / Smart). L’Académie `strokes` compare l’alignement SVG/Ai (toujours centré) et Figma (intérieur / extérieur sur contour fermé). `compound` montre winding, îlot et sous-chemin ouvert. `regions` et le profil Figma de l’éditeur peignent une cellule. `builder` sélectionne les cellules d’un arrangement A/B ; ce n’est pas Pathfinder. Un Shape Builder d’éditeur multi-objets reste hors périmètre.

`PARCOURS-AUTONOME.md` suit le produit : neuf chapitres, douze laboratoires, seize niveaux, une évaluation (38 unités, onze étapes).

## Principes non négociables

1. SVG/Bézier reste la source de vérité ; un fill Figma n’efface pas `fill-rule`.
2. Distinguer toujours trois couches : **chemin** (géométrie), **contour** (peinture du trait), **remplissage** (intérieur).
3. Chaque labo compare au moins deux conventions logicielles sur la **même** géométrie.
4. Shape Builder et join ne mutent le tracé que via aperçu → appliquer → historique, comme l’Atelier.
5. Les laboratoires n’altèrent jamais le score, la maîtrise ou la tentative des niveaux de dessin.
6. Hors ligne, déterministe, clavier, alternative textuelle, contraste AA.
7. Les calculs d’arrangement et de régions passent par le Worker déjà livré ; rien de lourd dans `pointermove`.

## Ordre d’exécution

**0 → 1 → 2 → 3 → 4.** Ne pas ouvrir `PED-305` ni un Shape Builder d’éditeur complet avant que `PED-104` et `PED-201` soient jouables en Académie.

```text
chemin (géométrie)
        ├── contour (peinture du trait, alignement)
        ├── fill SVG (fill-rule, winding)
        └── fill Figma (régions cliquées)
```

## Hors périmètre

- clone de Figma (Bend, Cut, Paint multi-calques, réseaux illimités) ;
- Pathfinder Illustrator pixel-perfect ;
- Smart Mode Affinity comme boîte noire ;
- mutation silencieuse du tracé pendant un drag de Shape Builder.

---

## Roadmap priorisée

### État d’avancement

- [x] `PED-001` — Zoom et pan des démos du cours.
- [x] `PED-002` — Zoom éditeur jusqu’à 16×.
- [x] `PED-003` — Nudge clavier des points.
- [x] `PED-004` — Mode « manipuler seulement » du cours.
- [x] `PED-101` — Chapitre chemin / contour / remplissage.
- [x] `PED-102` — Labo d’alignement du contour.
- [x] `PED-103` — Étendre `compound` (winding, îlot, sous-chemin ouvert).
- [x] `PED-104` — Labo de régions Figma.
- [x] `PED-105` — Peindre une région dans le profil Figma de l’éditeur.
- [x] `PED-106` — Glossaire et documentation fill / contour / région.
- [x] `PED-201` — Labo Shape Builder.
- [x] `PED-202` — Comparateur Pathfinder / booléens Figma / Shape Builder.
- [x] `PED-203` — Join ≠ Unite ≠ Merge.
- [x] `PED-204` — Défi parcours : trou lu en `nonzero` et en régions.
- [x] `PED-301` — Chapitre cours Miroirs, trois profils.
- [x] `PED-302` — Insérer un nœud à `t` sans changer la courbe.
- [x] `PED-303` — Élévation de degré et cercle exact.
- [x] `PED-304` — Peigne de courbure / G2.
- [x] `PED-305` — Profil Affinity jouable.
- [x] `PED-401` — Recaler le parcours autonome.
- [x] `PED-402` — QA fonctionnelle et visuelle des nouveaux labos.
- [x] `PED-403` — Standalone, manifeste, README, changelog.

### Phase 0 — Confort

Les démos du cours sont cadrées dans une viewBox 820×520. L’éditeur borne désormais le zoom à 0,5–16× (`CAMERA_LIMITS` dans `app.js`) ; molette, pincement, boutons et recadrage doivent conserver ce contrat à toutes les largeurs QA.

| ID | Livrable | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| PED-001 | Zoom et pan des démos du cours : molette, pincement, boutons, recadrer | Luna | high | M | — | Chaque chapitre manipulable peut être inspecté ; le recadrage restaure le viewBox d’origine ; clavier et reduced-motion respectés. |
| PED-002 | Zoom éditeur jusqu’à 16×, ancré sous le pointeur | Luna | medium | S | — | La molette conserve l’ancre ; pincement, boutons +/− et readout suivent ; le chapitre 04 et l’éditeur partagent le plafond 16×. |
| PED-003 | Nudge clavier des points (flèches, Maj = pas large) dans le cours et l’éditeur | Luna | high | M | — | Un point sélectionné se déplace au clavier ; le SVG se redessine ; les raccourcis ne volent pas les champs. |
| PED-004 | Mode « manipuler seulement » dans le dialogue du cours | Luna | medium | S | PED-001 | Théorie et quiz se masquent sans démonter la démo ; l’état est annoncé et restaurable. |

**Gate P0 — inspection possible :** une démo De Casteljau et le chapitre « Au-delà » restent lisibles à 390 px et à 1440 px après zoom.

### Phase 1 — Fill, contour, intérieur / extérieur

Ne pas refaire `compound` ni `strokes` : les étendre et ajouter le modèle Figma. C’est le cœur de la roadmap.

| ID | Livrable | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| PED-101 | Chapitre de cours « Chemin, contour, remplissage » : trois couches, même silhouette, trois lectures | Luna | high | M | PED-004 | Quiz : le trou vient-il du trait ou de la règle de fill ? La démo superpose chemin, stroke et fill de façon distincte. |
| PED-102 | Labo d’alignement du contour : centré (SVG toujours) vs intérieur / extérieur (Figma, Illustrator, Affinity sur chemin fermé) | Luna | high | M | PED-101 | Un chemin ouvert n’offre pas d’alignement intérieur ; le texte distingue alignement et offset du chemin ; SVG/Ai et Figma sont commutables sur la même géométrie. |
| PED-103 | Étendre `compound` : rayons de winding visibles, îlot dans un trou, sous-chemin ouvert | Luna | high | M | PED-101 | SVG ferme implicitement au fill ; le labo continue d’exiger une fermeture pour un trou éditable ; l’îlot et le winding sont lisibles au clavier. |
| PED-104 | Labo « régions Figma » : fill appliqué à une région cliquée, pas à un `fill-rule` global | Terra | xhigh | L | PED-103 | UI dédiée (seau / liste de régions) distincte des boutons nonzero/evenodd ; un réseau à plusieurs boucles ; explication de pourquoi Figma exige une autre interface. |
| PED-105 | Profil Figma de l’éditeur : peindre ou vider une région fermée | Terra | high | L | PED-104 | Une seule branche reste éditable ; la limite « pas un Shape Builder » est annoncée ; aperçu puis historique. |
| PED-106 | Glossaire, `COURS-BEZIER.md` et `ACADEMIE.md` : région, winding, alignement, fill-rule vs fill par région | Luna | medium | S | PED-102, PED-104 | Les trois documents emploient les mêmes termes ; les limites Figma / SVG sont datées. |

**Gate P1 — deux modèles de fill :** un étudiant peut produire le même trou en `nonzero` et en région Figma, et expliquer pourquoi les interfaces diffèrent.

### Phase 2 — Assemblage, join, Shape Builder

S’appuie sur Cavalier déjà livré. Le geste change, pas le moteur.

| ID | Livrable | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| PED-201 | Labo Shape Builder : clic pour garder, Alt-clic pour retirer, glisser pour fusionner des cellules | Terra | xhigh | L | PED-104 | Aperçu puis appliquer ; ce n’est pas Pathfinder (une opération sur A et B) mais une sélection de cellules de l’arrangement ; aucun apply pendant le drag. |
| PED-202 | Comparateur : même géométrie, Pathfinder/Illustrator, booléens Figma, Shape Builder ; mention Affinity Geometry | Luna | high | M | PED-201 | Unite / Minus / Intersect / Exclude, calque résultat Figma et peinture de cellules sont relus côte à côte. |
| PED-203 | Pont topologie : Join ≠ Unite ≠ Merge de régions Figma | Luna | medium | S | PED-201 | Le module `topology` et un schéma de cours distinguent concaténer des chemins, fusionner des aires et fusionner des régions. |
| PED-204 | Défi parcours : assembler une forme en trou par Shape Builder, puis la relire en `nonzero` et en régions Figma | Luna | high | M | PED-202, PED-203 | Les trois lectures du même trou valident la phase « Maîtriser » sans toucher au score des niveaux. |

**Gate P2 — assemblage expliqué :** Join, Unite et Shape Builder ne sont plus interchangeables dans le vocabulaire du parcours.

### Phase 3 — Miroir, nœuds, conversions

Le chapitre cours « Miroirs » existe (Sharp / Smooth / Smart). L’insertion de nœud, l’élévation de degré, le peigne G2 et le profil Affinity sont jouables.

| ID | Livrable | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| PED-301 | Chapitre cours « Miroirs » : le même geste rejoué sur Figma, Illustrator et Affinity | Luna | high | M | PED-001 | Sharp / Smooth / Smart est montré ; Smart est annoncé comme assistance, jamais comme magie. |
| PED-302 | Insérer un nœud sur un segment à `t` sans changer la courbe (subdivision De Casteljau) | Terra | high | M | PED-003 | Cours + geste éditeur ; la courbe avant/après coïncide à la tolérance du flatten. |
| PED-303 | Élévation quadratique → cubique exacte, et cercle : cubique approchée vs rationnelle | Terra | high | M | PED-101 | La cubique élevée superpose la quadratique ; le quart de cercle rationnel est distingué de l’approximation cubique. |
| PED-304 | Peigne de courbure / G2, labo court après miroirs | Luna | high | M | PED-301 | G1 et G2 sont distingués visuellement et en texte ; C1 local ne prétend pas G2. |
| PED-305 | Profil Affinity jouable : Sharp, Smooth, Smart visible | Luna | high | L | PED-104, PED-201, PED-301 | Le mode Plume reste distinct des trois conversions du nœud sélectionné ; Smart n’invente pas de lissage propriétaire non documenté. |

**Gate P3 — conversions :** un nœud peut être inséré, une quadratique élevée, un raccord G2 lu, sans casser les profils Plume existants.

### Phase 4 — Parcours, QA, livraison

| ID | Livrable | Modèle | Effort IA | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|
| PED-401 | Recaler `PARCOURS-AUTONOME.md` : 12 laboratoires, 9 chapitres et 16 niveaux | Luna | medium | S | PED-204, PED-301 | Les 38 unités, les étapes 01–11 et l’évaluation finale correspondent au produit. |
| PED-402 | Tests navigateur, smokes et références visuelles : fill Figma, alignement, Shape Builder | Luna | high | M | PED-105, PED-201 | `npm run qa` vert ; une référence overlay activé et les références par défaut inchangées. |
| PED-403 | Standalone, `MANIFEST.sha256`, README, changelog | Luna | medium | S | PED-402 | `npm run check:standalone` passe et les compteurs publiés proviennent d’un run complet lié au hash des sources. |

**Gate P4 — livrable enseignant :** le parcours, l’Académie et le cours racontent la même histoire fill / contour / assemblage, hors ligne.

## Matrice ticket → preuve

Chaque ticket est rattaché à une preuve observable ; le détail de livraison est regroupé dans `docs/pedagogy-roadmap-delivery-report.md`.

| Groupe | Tickets couverts | Preuves principales |
|---|---|---|
| Inspection et gestes | `PED-001`, `PED-002`, `PED-003`, `PED-004` | Démos zoomables par molette, pincement et boutons, plafond éditeur 16×, nudge clavier protégé des widgets, mode manipulation seule ; smokes aux viewports 390 px et 1440 px. |
| Fill et contour | `PED-101`, `PED-102`, `PED-103`, `PED-104`, `PED-105`, `PED-106` | Chapitre fill/contour, laboratoires `strokes`, `compound` et `regions`, profil Figma, glossaire et alternatives textuelles ; tests de winding, îlot, chemin ouvert et historique. |
| Assemblage | `PED-201`, `PED-202`, `PED-203`, `PED-204` | Laboratoires `builder`, `compare`, `topology` et `readings` ; gestes clic, Alt-clic et glisser, interdiction d’appliquer pendant le glisser, distinction Join/Unite/Merge. |
| Miroirs et conversions | `PED-301`, `PED-302`, `PED-303`, `PED-304`, `PED-305` | Chapitre Miroirs, subdivision De Casteljau, élévation quadratique exacte, lecture G1/G2 et profil Affinity ; coïncidence avant/après vérifiée. |
| Parcours et distribution | `PED-401`, `PED-402`, `PED-403` | Parcours 38 unités/12 laboratoires, QA fonctionnelle et visuelle, standalone `file:`/HTTP, manifeste et documentation contrôlés ensemble. |

## Références à tenir à jour

- Figma Learn — [Vector networks](https://help.figma.com/hc/en-us/articles/360040450213-Vector-networks), [Edit vector layers](https://help.figma.com/hc/en-us/articles/360039957634-Edit-vector-layers), [Apply and adjust stroke properties](https://help.figma.com/hc/en-us/articles/360049283914-Apply-and-adjust-stroke-properties).
- Adobe Illustrator — [Adjust and join path segments](https://helpx.adobe.com/illustrator/using/adjust-path-segments.html) et [Create compound paths](https://helpx.adobe.com/illustrator/desktop/manage-objects/reshape-transform-objects/create-compound-paths.html), pages exactes déjà conservées dans `SOURCES-COURS.md`.
- Affinity Designer — [Pen Tool](https://affinity.help/designer2/English.lproj/pages/Tools/tools_pen.html), page exacte déjà conservée localement. Aucun lien « Stroke alignment » ou « Geometry » n’est ajouté sans source précise validée dans `SOURCES-COURS.md`.
- W3C SVG 2 — [Painting: Filling, Stroking and Marker Symbols](https://www.w3.org/TR/SVG/painting.html) (`fill-rule`, stroke centré sur le chemin dans ce produit).
- `SOURCES-COURS.md`, `ACADEMIE.md`, `COURS-BEZIER.md`, `docs/vector-glossary.md`, `PARCOURS-AUTONOME.md`.
