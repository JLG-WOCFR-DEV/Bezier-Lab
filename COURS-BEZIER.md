# Cours généraliste sur les courbes de Bézier

Ce document accompagne le module interactif **Cours généraliste** de Bézier Lab 2.3, intégré au parcours autonome. Il ne remplace pas les démonstrations manipulables de l’application : il fournit la trame théorique, les formules, le vocabulaire et les différences entre implémentations.

Les copies pédagogiques du module — chapitres, notes, quiz et fiches — sont composées à 13 px minimum, comme le tutoriel Aide et l’Académie.

## Objectifs

À la fin du parcours, l’apprenant doit pouvoir :

- expliquer ce qu’est une courbe paramétrique ;
- distinguer droite, Bézier quadratique et Bézier cubique ;
- calculer un point avec la formule de Bernstein ou l’algorithme de De Casteljau ;
- comprendre le rôle des points d’ancrage et des poignées ;
- expliquer pourquoi le paramètre `t` n’est pas une distance ;
- décrire le passage d’une courbe mathématique à des pixels ;
- expliquer correctement le « zoom infini » du vectoriel ;
- lire les principales commandes d’un chemin SVG ;
- distinguer chemin, contour et remplissage, et expliquer d’où vient un trou ;
- comparer Sharp, Smooth et Smart sur Figma, Illustrator et Affinity, et reconnaître Smart comme une assistance ;
- comparer le modèle d’édition d’Illustrator, Figma, Penpot, Paper Design et d’autres outils ;
- identifier les cas où une autre famille de courbes est plus adaptée.

---

# 1. Qu’est-ce qu’une courbe de Bézier ?

Une courbe de Bézier est une **courbe paramétrique**. Elle n’est pas enregistrée comme une longue liste de pixels. Elle est définie par quelques points et par une règle de calcul qui donne la position de la courbe pour chaque valeur du paramètre `t` comprise entre `0` et `1`.

## 1.1 Degré 1 : une droite

Deux points suffisent : `P₀` et `P₁`.

```text
B(t) = (1 − t)P₀ + tP₁
```

Lorsque `t = 0`, le résultat est `P₀`. Lorsque `t = 1`, le résultat est `P₁`. Entre les deux, le point se déplace en ligne droite.

## 1.2 Degré 2 : une Bézier quadratique

Trois points sont utilisés :

- `P₀` : départ ;
- `P₁` : point de contrôle ;
- `P₂` : arrivée.

```text
B(t) = (1 − t)²P₀ + 2(1 − t)tP₁ + t²P₂
```

La courbe passe par `P₀` et `P₂`, mais elle ne passe généralement pas par `P₁`. Ce point attire la courbe et contrôle les tangentes aux extrémités.

## 1.3 Degré 3 : une Bézier cubique

La cubique est la forme la plus courante dans les éditeurs vectoriels. Elle utilise quatre points :

- `P₀` : ancre de départ ;
- `P₁` : premier contrôle ;
- `P₂` : second contrôle ;
- `P₃` : ancre d’arrivée.

```text
B(t) = (1 − t)³P₀
     + 3(1 − t)²tP₁
     + 3(1 − t)t²P₂
     + t³P₃
```

Les coefficients sont les polynômes de Bernstein. Ils sont toujours positifs ou nuls pour `t ∈ [0,1]`, et leur somme vaut `1`. La courbe reste donc dans l’enveloppe convexe de ses points de contrôle.

## 1.4 Pourquoi les poignées ressemblent-elles à des tangentes ?

Pour une cubique :

```text
B′(0) = 3(P₁ − P₀)
B′(1) = 3(P₃ − P₂)
```

La direction `P₀ → P₁` définit la tangente au départ. La direction `P₂ → P₃` définit la tangente à l’arrivée. Dans les logiciels, les poignées sont une représentation directe de ces vecteurs.

Une poignée plus longue ne « pousse » pas seulement la courbe plus loin : elle augmente aussi la vitesse paramétrique à proximité du nœud. C’est pour cela que la longueur des poignées influence fortement la tension visuelle de la courbe.

---

# 2. L’algorithme de De Casteljau

La formule polynomiale calcule directement `B(t)`. L’algorithme de De Casteljau obtient le même résultat avec une suite d’interpolations linéaires.

Pour une cubique :

```text
A = Lerp(P₀, P₁, t)
B = Lerp(P₁, P₂, t)
C = Lerp(P₂, P₃, t)

D = Lerp(A, B, t)
E = Lerp(B, C, t)

Point final = Lerp(D, E, t)
```

avec :

```text
Lerp(X, Y, t) = (1 − t)X + tY
```

## 2.1 Pseudocode générique

```js
function deCasteljau(points, t) {
  let level = points.map((point) => ({ ...point }));

  while (level.length > 1) {
    const next = [];

    for (let index = 0; index < level.length - 1; index += 1) {
      next.push({
        x: (1 - t) * level[index].x + t * level[index + 1].x,
        y: (1 - t) * level[index].y + t * level[index + 1].y,
      });
    }

    level = next;
  }

  return level[0];
}
```

## 2.2 Pourquoi cet algorithme est important

De Casteljau permet de :

- calculer un point de façon géométrique et stable ;
- subdiviser exactement une courbe en deux courbes ;
- insérer un nœud sans modifier la forme ;
- rapprocher progressivement une courbe d’une suite de segments ;
- réaliser des tests de proximité ou de collision ;
- raffiner seulement les zones qui en ont besoin.

## 2.3 Subdivision exacte

À une valeur `t`, les points situés sur le côté gauche du triangle de De Casteljau forment une nouvelle cubique allant de `P₀` à `B(t)`. Les points situés sur le côté droit forment une seconde cubique allant de `B(t)` à `P₃`.

Les deux nouveaux segments reproduisent exactement la courbe d’origine. Il ne s’agit pas d’une approximation.

Dans Bézier Lab, le bouton « Insérer le nœud » du chapitre De Casteljau et un clic sur le trait dans l’éditeur font ce geste : `B(t)` devient une ancre, les poignées sont redistribuées, la silhouette reste la même à la tolérance d’aplatissement.

---

# 3. Le paramètre `t`, la vitesse et la longueur d’arc

Le paramètre `t` indique l’avancement dans la formule. Il n’indique pas directement la distance parcourue sur la courbe.

## 3.1 Pourquoi `t = 0,5` n’est pas forcément la moitié du trajet

Si les points de contrôle sont répartis de manière asymétrique, la courbe peut évoluer rapidement sur une partie et lentement sur une autre. Une animation qui augmente `t` à vitesse constante donne donc souvent une vitesse visuelle variable.

## 3.2 Longueur d’arc

La longueur est :

```text
L = ∫₀¹ ‖B′(t)‖ dt
```

Pour une cubique générale, cette intégrale n’a pas de primitive élémentaire pratique. Les moteurs utilisent donc :

- un échantillonnage régulier ;
- une subdivision adaptative ;
- une quadrature numérique ;
- une table cumulative reliant distance et paramètre.

## 3.3 Animation à vitesse constante

Un procédé courant :

1. échantillonner la courbe à de nombreuses valeurs de `t` ;
2. additionner les distances entre échantillons ;
3. construire une table `{ t, distance cumulée }` ;
4. chercher dans cette table la valeur de `t` correspondant à une distance souhaitée ;
5. interpoler entre les deux entrées voisines.

Le résultat est une vitesse approximativement uniforme. Plus la table est dense ou adaptative, plus l’approximation est précise.

---

# 4. Du calcul mathématique aux pixels

Une équation de Bézier décrit une infinité de positions possibles, mais un écran contient un nombre fini de pixels. Un moteur de rendu doit transformer la courbe en une représentation exploitable par le rasterizer.

## 4.1 Aplatissement ou tessellation

Une méthode classique consiste à remplacer la courbe par une polyligne :

1. mesurer à quel point les points de contrôle s’éloignent de la corde `P₀ → P₃` ;
2. si l’écart est inférieur à la tolérance, dessiner un segment droit ;
3. sinon, subdiviser la courbe à `t = 0,5` ;
4. répéter récursivement sur les deux moitiés.

```js
function flatten(curve, tolerance, output) {
  if (flatEnough(curve, tolerance)) {
    output.push(curve.end);
    return;
  }

  const { left, right } = split(curve, 0.5);
  flatten(left, tolerance, output);
  flatten(right, tolerance, output);
}
```

## 4.2 Tolérance en pixels et tolérance objet

Si le moteur vise une erreur maximale de `0,5 px` à l’écran :

```text
tolérance_objet = 0,5 / zoom
```

À `×1`, l’erreur géométrique tolérée est de `0,5` unité. À `×100`, elle tombe à `0,005` unité. Le moteur génère donc davantage de segments lorsque le zoom augmente.

## 4.3 Rasterisation et anticrénelage

Après tessellation, le rasterizer détermine :

- quels pixels sont couverts ;
- quelle fraction de chaque pixel est couverte ;
- l’épaisseur et la jointure du contour ;
- la couleur et l’opacité ;
- le traitement des intersections et du remplissage.

Deux moteurs peuvent afficher de légères différences tout en utilisant exactement les mêmes points de contrôle. Les tolérances, l’anticrénelage, le GPU et les règles d’arrondi peuvent varier.

---

# 5. Que signifie réellement « zoom infini » ?

L’expression est utile commercialement, mais elle n’est pas littérale.

## 5.1 Ce qui est indépendant de la résolution

La représentation vectorielle conserve :

- les points de contrôle ;
- les commandes du chemin ;
- les transformations ;
- les propriétés de contour et de remplissage.

Le moteur peut donc recalculer la forme à une nouvelle échelle sans agrandir une grille de pixels existante. La courbe ne devient pas pixellisée comme une petite image bitmap agrandie.

## 5.2 Les limites réelles

Le zoom reste limité par :

- la précision des nombres flottants ;
- la magnitude des coordonnées ;
- les matrices de transformation ;
- le nombre maximal de subdivisions ;
- la mémoire et le temps de calcul ;
- la précision du GPU ;
- la taille du viewport ;
- la résolution physique de l’écran.

En JavaScript, les nombres ordinaires sont des flottants IEEE 754 double précision. Les entiers sont représentés exactement seulement jusqu’à `2⁵³ − 1`, et la précision relative diminue lorsque les valeurs deviennent très grandes.

## 5.3 Épaisseur du contour

Un contour peut :

- évoluer avec l’échelle de la forme ;
- conserver une épaisseur visuelle constante.

En SVG, `vector-effect="non-scaling-stroke"` permet de conserver une épaisseur d’écran qui ne suit pas la transformation géométrique. Cela ne rend pas le zoom infini : cela change seulement la règle de mise à l’échelle du contour.

---

# 6. Stockage dans un chemin SVG

Un élément `<path>` utilise l’attribut `d`.

```svg
<path d="M 80 380 C 220 70 600 70 740 380 Z" />
```

## 6.1 Commandes principales

| Commande | Fonction |
|---|---|
| `M` / `m` | commencer un sous-chemin |
| `L` / `l` | segment droit |
| `H` / `h` | ligne horizontale |
| `V` / `v` | ligne verticale |
| `Q` / `q` | Bézier quadratique |
| `T` / `t` | quadratique lissée, contrôle implicite |
| `C` / `c` | Bézier cubique |
| `S` / `s` | cubique lissée, premier contrôle implicite |
| `A` / `a` | arc elliptique |
| `Z` / `z` | fermer le sous-chemin |

Une majuscule utilise des coordonnées absolues. Une minuscule utilise des coordonnées relatives au point courant.

## 6.2 Sous-chemins et trous

Un seul `<path>` peut contenir plusieurs commandes `M`, donc plusieurs sous-chemins. Leur remplissage dépend de la règle :

- `nonzero` tient compte du sens et du nombre de traversées ;
- `evenodd` alterne intérieur et extérieur à chaque traversée.

Cette distinction est essentielle pour les lettres, logos, anneaux et motifs de découpe.

## 6.3 Normalisation

Un importeur peut convertir :

- `H` et `V` en lignes `L` ;
- `S` et `T` en commandes explicites ;
- les coordonnées relatives en absolues ;
- les transformations de groupes en coordonnées finales ;
- les quadratiques ou arcs en cubiques si son moteur interne n’accepte que `C`.

La normalisation doit préserver la géométrie, le sens des sous-chemins et la règle de remplissage.

## 6.4 Chemin, contour et remplissage

Une silhouette vectorielle se lit en trois couches distinctes :

1. **chemin** — la géométrie (`d`) : où passe la plume ;
2. **contour** — la peinture du trait : épaisseur, jointures, extrémités, alignement ;
3. **remplissage** — le jugement d’intérieur : `nonzero` ou `evenodd`, plus le sens des sous-chemins.

Le trou d’un anneau ne vient pas de l’épaisseur du trait. Il vient de la règle de fill et, pour `nonzero`, du sens relatif des sous-chemins. En SVG le trait est toujours centré sur le chemin. Un alignement intérieur ou extérieur (Figma, Illustrator sur un contour fermé) est un clip de peinture : le chemin ne bouge pas. Un offset, lui, crée une nouvelle géométrie.

SVG ferme implicitement un sous-chemin ouvert au moment du fill. Un fichier peut donc *paraître* troué tout en restant mal construit pour l’édition. Figma n’expose pas `fill-rule` comme commande principale : on peint une **région** du réseau. Les deux modèles décrivent le même anneau ; leurs interfaces diffèrent. Le laboratoire Académie « Régions Figma » et le profil Figma de l’éditeur permettent de peindre ou vider une cellule. Le Shape Builder sélectionne des cellules d’un arrangement. Le comparateur d’assemblage relit Unite / Minus / Intersect / Exclude chez Pathfinder, Figma (calque résultat) et Affinity Geometry, sur la même paire A/B.

---

## 6.5 Join, Unite et Merge

Trois verbes d’assemblage portent sur trois couches différentes :

1. **Join** — concaténer des chemins ouverts. Un seul tracé ; aucune aire n’est calculée.
2. **Unite** — fusionner les aires de A et B (Pathfinder). Les objets sont consommés.
3. **Merge** — fusionner des régions Figma déjà peintes. Ce n’est ni Join ni Unite.

Le laboratoire Académie « Raccords » expose ce schéma à côté des opérations Joindre / Ouvrir.

Le laboratoire « Trois lectures » assemble ensuite le **même trou** par Shape Builder (garder la couronne, retirer le centre), puis le relit en `nonzero` et en régions Figma. La silhouette coïncide ; le geste et le document changent.

---

# 7. Miroirs : Sharp, Smooth, Smart

Le même déplacement de poignée change selon le type de nœud et le logiciel.

1. **Sharp** — poignées indépendantes. Figma : aucun miroir. Illustrator : point d’angle. Affinity : Sharp.
2. **Smooth** — poignées colinéaires, longueurs libres. Figma : miroir d’angle. Illustrator : point lisse. Affinity : Smooth. C’est une continuité G1, pas G2.
3. **Smart** — assistance Affinity seulement. Elle propose un lissage (souvent angle et longueur). Ce n’est pas une magie, et ce n’est pas un mode Figma ou Illustrator. On peut ensuite convertir le nœud en Smooth ou Sharp.

Le laboratoire Académie « Miroirs » entraîne le même geste en vocabulaire Figma (aucun / angle / angle + longueur) et affiche un peigne de courbure. Dans l’éditeur, le profil Affinity rend Sharp, Smooth et Smart pratiquables : Smart égalise seulement l’angle et la longueur d’une poignée déjà posée, sans inventer de courbe au clic.

Le peigne rend G1 et G2 visibles : les dents s’alignent dès que la tangente est continue, mais leurs hauteurs ne coïncident que si la courbure est la même. Une paire de poignées égales (C1 local) ne suffit pas. Une subdivision De Casteljau de la même cubique, elle, est G2.

---

# 8. Pourquoi les logiciels se comportent-ils différemment ?

La mathématique d’un segment cubique change peu. Les différences viennent surtout du **modèle de document** et des conventions de l’outil Plume.

## 8.1 Grille de comparaison

Pour comparer deux outils, examiner :

1. la topologie : chemin orienté, réseau, scène ou masque ;
2. les types de nœuds ;
3. la liaison des poignées ;
4. la manière de terminer ou fermer ;
5. le snapping et les contraintes ;
6. le format de stockage ;
7. le rôle du chemin dans le logiciel.

## 8.2 Comparaison synthétique

| Outil | Modèle principal | Particularité importante |
|---|---|---|
| **Adobe Illustrator** | chemins orientés et tracés composés | fermeture sur le premier point ; nombreux modificateurs ; référence PAO |
| **Figma** | réseau vectoriel | branches et régions dans une même couche ; trois modes de miroir |
| **Penpot** | chemins orientés, standards web/SVG | open source, auto-hébergeable, forte continuité avec SVG/CSS |
| **Paper Design** | édition de paths dans des éléments SVG d’un canvas web | SVG préservé ; édition vectorielle encore en développement en 2026 |
| **Paper.js** | bibliothèque JavaScript et scene graph | chaque segment possède `point`, `handleIn` et `handleOut` ; API géométrique programmable |
| **Sketch** | chemins orientés | quatre types de point très explicites, sélectionnables par raccourcis |
| **Affinity Designer** | objets Curve | modes Pen, Smart, Polygon et Line ; snapping géométrique avancé |
| **Linearity Curve** | chemins orientés sur Mac/iPad | Single, Mirrored, Asymmetric et Disconnected ; forte orientation tactile |
| **Inkscape** | chemins SVG | cusp, smooth, symmetric, auto-smooth ; accès transparent au document SVG |
| **Photoshop** | chemin auxiliaire dans un logiciel raster | chemin utilisé comme masque, sélection, forme ou work path |
| **CorelDRAW** | objets courbes | vocabulaire historique des types de nœuds et outils de façonnage |
| **The Bézier Game** | exercice guidé | départ, arrivée, budget de nœuds et validation pédagogique plutôt que document libre |

## 8.3 Illustrator

Illustrator suit essentiellement un chemin ordonné possédant un début et une fin. Le joueur ferme en revenant sur le premier point. `Alt/Option` sert notamment à casser ou convertir une poignée. `Ctrl/Cmd` intervient dans la terminaison ou la sélection directe selon le geste et la plateforme.

Le modèle est adapté à l’illustration, l’imprimerie, les tracés composés et les opérations de chemin.

## 8.4 Figma

Figma a popularisé les **vector networks**. Une couche peut contenir plusieurs branches et plusieurs régions. Elle n’est pas obligée de suivre une direction unique comme un chemin linéaire traditionnel.

Figma distingue :

- aucun miroir ;
- miroir de l’angle ;
- miroir de l’angle et de la longueur.

Une fermeture peut rejoindre un nœud existant du réseau, pas seulement le premier point de la branche.

## 8.5 Penpot

Penpot utilise un modèle plus proche du chemin SVG conventionnel : points, segments, chemins ouverts ou fermés. Son intérêt distinctif réside dans son caractère open source et son orientation standards web. Il est particulièrement pertinent dans un cours où l’on souhaite relier le design à SVG, CSS, HTML et à l’auto-hébergement.

## 8.6 Paper Design et Paper.js

Ces deux produits ne doivent pas être confondus.

**Paper Design** est un outil de design collaboratif orienté canvas web et SVG. En 2026, son édition vectorielle permet déjà de créer et modifier des paths, mais les réseaux et le mirroring avancé sont encore annoncés comme travaux en cours ou éléments de roadmap.

**Paper.js** est une bibliothèque JavaScript. Un `Path` contient des `Segment`; chaque segment possède une ancre, une poignée entrante et une poignée sortante. Il convient à la construction d’éditeurs, d’outils d’analyse et de traitements géométriques programmables.

## 8.7 Sketch, Affinity, Inkscape et Linearity

Ces outils utilisent des chemins plus classiques, mais leur vocabulaire varie :

- Sketch : Straight, Mirror, Independent, Mirror angle ;
- Affinity : Sharp, Smooth, Smart ;
- Inkscape : cusp, smooth, symmetric, auto-smooth ;
- Linearity : Single, Mirrored, Asymmetric, Disconnected.

Deux noms différents peuvent donc décrire un comportement géométrique proche. Il faut observer la règle réelle : les poignées sont-elles colinéaires ? ont-elles la même longueur ? une poignée peut-elle bouger seule ?

---

# 9. Au-delà des Bézier cubiques

## 9.1 Arcs elliptiques

Un arc elliptique est décrit par des rayons, une rotation et des drapeaux. SVG utilise la commande `A`. Un cercle ou une ellipse est représenté exactement comme primitive géométrique, puis éventuellement converti en cubiques pour certains moteurs.

Une cubique ordinaire ne représente pas exactement un quart de cercle ; elle l’approxime. Les poignées κ = 4/3 tan(π/8) ≈ 0,552 rapprochent le quart de cercle, mais l’écart radial reste visible sous loupe. Une quadratique rationnelle de poids `√2/2` trace le quart de cercle exact.

## 9.2 Bézier rationnelles et NURBS

Une Bézier rationnelle ajoute un poids `wᵢ` à chaque point :

```text
R(t) = Σ wᵢ Bᵢ(t)Pᵢ / Σ wᵢ Bᵢ(t)
```

Les NURBS étendent ce principe à des splines par morceaux. Elles sont courantes en CAO, modélisation industrielle et surfaces complexes.

## 9.3 B-splines

Une Bézier unique possède un contrôle global : déplacer un point peut influencer toute la courbe. Une B-spline offre un contrôle local : chaque point ne modifie qu’une portion du tracé.

## 9.4 Catmull–Rom

Une Catmull–Rom passe par les points **intérieurs** du voisinage. Le premier et le dernier point d’un morceau à quatre points sont des **fantômes** : ils règlent les tangentes aux extrémités sans être traversés. Dans le cours, le curseur τ vaut 0,5 pour la Catmull–Rom classique ; le diminuer aplatit les tangentes, l’augmenter les allonge.

Elle est pratique pour :

- trajectoires de caméra ;
- animation ;
- routes et rails ;
- interpolation de séries de points.

Elle peut ensuite être convertie en segments cubiques pour l’export SVG.

## 9.5 Polices OpenType

Les contours de glyphes montrent que toutes les courbes vectorielles ne sont pas stockées de la même manière :

- la table TrueType `glyf` utilise des Bézier quadratiques ;
- les tables CFF et CFF2 utilisent des Bézier cubiques.

Convertir une police d’un modèle à l’autre peut ajouter ou redistribuer des points tout en conservant visuellement le contour dans une tolérance donnée.

## 9.6 Élévation de degré

Toute quadratique `Q(P₀, P₁, P₂)` se réécrit en cubique exacte :

```text
C(P₀, (P₀+2P₁)/3, (2P₁+P₂)/3, P₂)
```

Les deux courbes coïncident pour tout `t`. Ce n’est pas une approximation, contrairement à la cubique d’un quart de cercle. Dans l’éditeur, un segment dont les deux poignées coïncident est traité comme une quadratique et peut être élevé sans changer la silhouette.

---

# 10. Glossaire minimal

| Terme | Définition |
|---|---|
| **Ancre** | point situé sur le chemin |
| **Poignée** | vecteur contrôlant la tangente et la tension locale |
| **Segment** | portion comprise entre deux ancres |
| **Sous-chemin** | séquence indépendante commencée par `M` |
| **Paramètre** | valeur `t` utilisée pour évaluer la courbe |
| **Tangente** | direction instantanée de la courbe |
| **Subdivision** | découpage exact d’une courbe en plusieurs courbes |
| **Aplatissement** | approximation par une polyligne |
| **Tessellation** | production de primitives géométriques pour le rendu |
| **Rasterisation** | conversion de la géométrie en couverture de pixels |
| **Continuité G1** | les deux morceaux partagent une direction de tangente |
| **Continuité C1** | les dérivées paramétriques coïncident au raccord |
| **Continuité G2** | la courbure géométrique est continue ; C1 local ne suffit pas |
| **Peigne de courbure** | dents normales proportionnelles à κ ; G1 ≠ G2 |
| **Tracé composé** | objet comprenant plusieurs sous-chemins et éventuellement des trous |
| **Contour** | peinture du trait autour du chemin ; distincte de la géométrie |
| **Remplissage / fill** | jugement d’intérieur selon une règle, pas une épaisseur de trait |
| **fill-rule** | `nonzero` (winding) ou `evenodd` (parité des traversées) |
| **Winding** | somme orientée des traversées utilisée par `nonzero` |
| **Alignement de trait** | clip de peinture centré, intérieur ou extérieur ; ce n’est pas un offset |
| **Fill par région** | modèle Figma : on peint une cellule du réseau, pas une règle globale |
| **Vector network** | graphe de segments pouvant comporter des branches et régions |
| **Sharp** | nœud à poignées indépendantes (Affinity Sharp, Illustrator point d’angle, Figma sans miroir) |
| **Smooth** | nœud à poignées colinéaires, longueurs éventuellement différentes ; G1, pas G2 |
| **Smart** | assistance Affinity qui propose un lissage ; ce n’est pas une magie |
| **Élévation de degré** | réécriture exacte d’une quadratique en cubique ; la courbe ne change pas |
| **Quart de cercle rationnel** | conique exacte de poids `√2/2` ; la cubique κ n’est qu’une approximation |

---

# 11. Limites pédagogiques assumées

- Bézier Lab illustre les principes documentés, mais ne cherche pas à reproduire chaque détail interne ou propriétaire des moteurs concurrents.
- Les algorithmes de simplification, snapping et lissage des logiciels commerciaux ne sont généralement pas publiés intégralement.
- « C1 » dans une interface de poignées symétriques est une lecture locale du paramétrage ; cela ne garantit pas automatiquement une continuité de courbure `G2`.
- Le rendu du navigateur dépend de son moteur SVG, de son rasterizer, du système d’exploitation et du GPU.
- Les logiciels évoluent. Le comparateur de Bézier Lab est daté **juillet 2026** et doit être révisé lorsque leurs documentations changent.

Les références officielles utilisées sont regroupées dans `SOURCES-COURS.md` et également proposées dans chaque chapitre de l’application.
