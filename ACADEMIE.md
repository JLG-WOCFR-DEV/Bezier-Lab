# Académie vectorielle — Bézier Lab 2.3

*Module introduit en version 1.9 et intégré au parcours autonome depuis la version 2.1.*

L’Académie vectorielle complète les niveaux de reproduction de formes par douze laboratoires interactifs. Les modules historiques couvrent le geste et les fondamentaux SVG ; s’y ajoutent le diagnostic d’auto-intersection, les opérations booléennes, le Shape Builder, le comparateur d’assemblage, Join ≠ Unite ≠ Merge, les trois lectures d’un même trou, les offsets signés et le fill par région Figma.

L’Académie s’ouvre avec le bouton en forme de livre ou la touche `L`. Chaque module comporte trois étapes :

1. **Comprendre** : modifier librement les paramètres et observer le diagnostic en direct.
2. **Pratiquer** : résoudre un exercice guidé.
3. **Maîtriser** : atteindre un résultat plus exigeant sans indication procédurale complète.

Les touches `1` à `9` et `0` changent de module (les 11ᵉ et 12ᵉ se choisissent dans la liste), `R` réinitialise le laboratoire actif, `Entrée` valide et `Échap` ferme l’Académie. Les raccourcis du canevas principal sont neutralisés pendant l’ouverture de l’Académie.

Les copies pédagogiques — résumé, concepts, défi, lecture live et contrôles — sont composées à 13 px minimum, comme le tutoriel Aide, le cours généraliste et l’espace Apprendre.

## 1. Miroirs et continuité

Le chapitre de cours « Miroirs » rejoue le même geste sur Figma, Illustrator et Affinity (Sharp / Smooth / Smart). Smart y est annoncé comme une assistance, jamais comme une magie. Le profil Plume Affinity de l’éditeur rend les trois types pratiquables ; Smart Mode de la Plume Affinity, qui ajusterait une courbe au clic, n’est pas reproduit.

### Les trois comportements représentés

- **Aucun miroir** : déplacer une poignée ne modifie pas l’autre.
- **Miroir de l’angle** : la poignée opposée reste sur le même axe, mais conserve sa propre longueur.
- **Miroir angle et longueur** : la poignée opposée réfléchit à la fois l’axe et la longueur.

Le canevas affiche simultanément la courbe, les deux poignées, la tangente commune, les longueurs mesurées et, sur option, un peigne de courbure.

### Lecture proposée

- **G0 — cassure** : les deux segments se rencontrent, mais leur direction change au nœud.
- **G1 — tangente continue** : les directions sont alignées ; les longueurs peuvent différer.
- **C1 — symétrie paramétrique locale** dans ce laboratoire : les directions et les longueurs des dérivées de part et d’autre sont équilibrées.

La mention `C1` décrit ici la configuration locale des deux segments cubiques adjacents. Elle ne signifie pas automatiquement que la courbure est continue. Une continuité de courbure `G2` dépend aussi de la disposition des autres points de contrôle. Le peigne le montre : les dents restent de hauteurs différentes. C1 local ne prétend pas G2.

### Défis

- **Pratiquer** : conserver une tangente commune avec des longueurs différentes.
- **Maîtriser** : produire des poignées exactement opposées et de même longueur.

## 2. Raccorder, reprendre, ouvrir et fermer

Ce module traite la **topologie du chemin**, et non l’apparence de son contour.

### Opérations disponibles

- **Reprendre** : prolonger une extrémité ouverte dans sa direction actuelle.
- **Joindre (Join)** : orienter et concaténer deux chemins ouverts ; un segment relie les extrémités si elles ne coïncident pas. Ce n’est pas Unite (aires) ni Merge (régions Figma).
- **Fermer** : relier les deux extrémités d’un même chemin.
- **Ouvrir / couper** : transformer un contour fermé en chemin ouvert ou séparer un chemin ouvert à un nœud intérieur.
- **Inverser** : échanger le début et la fin du chemin.
- **Brancher** : ajouter une branche à un nœud, afin d’illustrer le modèle de réseau vectoriel.

Les extrémités ouvertes, nœuds intérieurs, branches et sens de parcours possèdent des symboles différents. Les opérations ne sont disponibles qu’après une sélection compatible, ce qui permet d’expliquer pourquoi certaines commandes échouent dans les logiciels réels.

### Join ≠ Unite ≠ Merge

| Verbe | Couche | Effet |
|---|---|---|
| **Join** | chemin | concaténer deux extrémités ouvertes |
| **Unite** | aire | fusionner A et B (Pathfinder) ; objets consommés |
| **Merge** | région | fusionner des régions Figma déjà peintes |

### Défis

- **Pratiquer** : relier les deux extrémités centrales sans fermer le résultat.
- **Maîtriser** : ouvrir un losange exactement au sommet demandé.

## 3. Jointures, extrémités, limite d’onglet et alignement

Ce module traite l’**apparence du trait** autour d’un chemin central inchangé.

### Jointures

- **Onglet** : produit une pointe à l’intersection des bords du trait.
- **Arrondie** : remplace la pointe par un arc.
- **Biseau** : coupe la pointe par un segment.

### Extrémités

- **Franche** : le trait s’arrête au nœud.
- **Ronde** : le trait dépasse d’un demi-trait avec un demi-cercle.
- **Carrée projetée** : le trait dépasse d’un demi-trait avec une terminaison carrée.

### Deux modèles de seuil

- **SVG / Illustrator** : le laboratoire compare le rapport d’onglet à une limite numérique. Pour un angle intérieur `θ`, le rapport utilisé est `1 / sin(θ / 2)`.
- **Figma** : le laboratoire utilise un seuil d’angle. Un angle inférieur ou égal au seuil est représenté par un biseau.

Le bouton **Afficher le chemin central** permet de distinguer la géométrie mathématique du chemin et la silhouette peinte par le contour.

### Alignement du trait

- **Chemin ouvert** : l’alignement intérieur ou extérieur n’a pas de sens. Le laboratoire le verrouille sur **centré** et l’annonce.
- **SVG / Illustrator** : le trait reste centré sur le chemin, même si le contour est fermé.
- **Figma, contour fermé** : centré, intérieur ou extérieur. L’intérieur et l’extérieur sont un **clip de peinture** (trait double masqué par le fill), pas un offset du chemin.

Le commutateur **Fermer le contour** passe du V ouvert (jointures et extrémités) au rectangle fermé (alignement).

### Défis

- **Pratiquer** : supprimer une pointe excessive en réduisant la limite sans changer le type de jointure.
- **Maîtriser** : reproduire le seuil angulaire de Figma et choisir une extrémité ronde.

## 4. Placement et économie de nœuds

Le laboratoire part d’une ligne volontairement surchargée et applique une simplification de type **Ramer–Douglas–Peucker**. Cette méthode est utilisée ici comme modèle pédagogique indépendant ; elle ne prétend pas reproduire l’algorithme interne de Figma ou d’Illustrator.

### Mesures affichées

- nombre de nœuds conservés ;
- tolérance de simplification ;
- erreur moyenne ;
- erreur maximale ;
- meilleure suppression manuelle suivante.

Un nœud peut être sélectionné, testé sans engagement, puis supprimé. L’original reste visible sous le résultat simplifié, ce qui évite de confondre une courbe visuellement lisse et une courbe réellement fidèle.

### Défis

- **Pratiquer** : neuf nœuds ou moins avec au plus huit pixels d’erreur.
- **Maîtriser** : six nœuds ou moins avec au plus dix-huit pixels d’erreur.

## 5. Tracés composés et règles de remplissage

Le laboratoire compare les deux règles SVG de détermination de l’intérieur d’une forme.

### `nonzero`

Les traversées orientées s’additionnent ou se soustraient. Avec un contour intérieur de sens opposé au contour extérieur, la somme peut revenir à zéro et produire un trou.

### `evenodd`

Le nombre de traversées détermine le résultat : impair signifie intérieur, pair signifie extérieur. Le sens des sous-chemins n’influence donc pas le trou dans l’exemple proposé.

### Fermeture du sous-chemin

Le laboratoire exige explicitement que le contour intérieur soit fermé pour considérer le trou comme structurel. Cette règle pédagogique est volontairement plus stricte que le rendu SVG, qui ferme implicitement les sous-chemins ouverts au moment du remplissage. Elle évite qu’un fichier semble correct à l’écran tout en restant mal construit pour l’édition, l’export ou la fabrication.

### Îlot et rayon de winding

Un troisième sous-chemin, l’**îlot**, peut être placé dans le trou. Il redevient une surface remplie (winding non nul, ou nombre impair de traversées en `evenodd`). Un rayon horizontal part du point de sondage (trou, îlot ou extérieur) ; les croisements et le winding sont lus dans l’alternative textuelle, donc au clavier.

### Défis

- **Pratiquer** : créer un trou en `nonzero` en inversant le sens intérieur.
- **Maîtriser** : obtenir un trou indépendant du sens avec `evenodd`.

## 6. Régions Figma

Le neuvième laboratoire oppose le **fill par région** à `fill-rule`. Le réseau pédagogique a trois boucles et quatre cellules : couronne, trou, lobe et chevauchement.

- le **seau** peint ou vide une cellule cliquée, ou choisie dans la liste clavier ;
- le fantôme SVG applique `evenodd` ou `nonzero` à tout le chemin, en lecture seule ;
- evenodd vide le chevauchement (deux traversées) ; le seau peut le remplir sans changer de règle ;
- le même trou qu’en `nonzero` s’obtient en peignant la couronne et en laissant le trou vide.

Ce n’est pas un Shape Builder : les arêtes ne sont pas fusionnées ni coupées.

### Défis

- **Pratiquer** : produire l’anneau nonzero (couronne peinte, trou vide) sans boutons `fill-rule`.
- **Maîtriser** : peindre le chevauchement qu’evenodd laisse vide.

## 7. Auto-intersections et provenance

Une branche du même chemin peut être déplacée au pointeur, au clavier ou par le curseur. Lorsque les segments non adjacents se croisent, le laboratoire affiche le point et ses deux provenances : index du segment SVG et paramètre `t` borné entre 0 et 1. Le défi de pratique fait apparaître et localise le croisement ; la maîtrise demande de réparer le tracé jusqu’à un diagnostic vide.

## 8. Opérations booléennes

Deux rectangles gardent les rôles visibles **A** et **B** tandis que le Worker produit **R**, le résultat. Union, intersection, soustraction A−B et exclusion XOR utilisent le même noyau que l’Atelier. Le nombre de régions est annoncé textuellement ; la maîtrise exige un XOR en deux régions indépendantes.

## 9. Shape Builder

Le dixième laboratoire reprend la **même** géométrie A/B, mais le geste change. L’arrangement produit trois cellules : A seul, chevauchement, B seul.

- un **clic** garde une cellule ; **Alt-clic** la retire ;
- un **glisser** d’une cellule à sa voisine les fusionne ; le clavier dispose du bouton « Fusionner avec la voisine » ;
- **Aperçu** puis **Appliquer** passent par le Worker ; rien n’est appliqué pendant le drag.

Ce n’est pas Pathfinder : aucune opération globale Unite / Intersect / Exclude n’est proposée. Garder seulement le chevauchement peut produire la même silhouette qu’une intersection, par un autre geste.

### Défis

- **Pratiquer** : garder uniquement le chevauchement, puis appliquer.
- **Maîtriser** : fusionner A seul et le chevauchement, retirer B, puis appliquer. A est recomposée à partir des cellules.

## 10. Comparateur d’assemblage

La même paire A/B est relue dans trois contrats, plus une mention Affinity.

| Lecture | Commandes | Document |
|---|---|---|
| Pathfinder / Illustrator | Unite, Minus Front, Intersect, Exclude | A et B sont remplacés |
| Booléens Figma | Union, Subtract, Intersect, Exclude | calque résultat ; A et B restent enfants |
| Shape Builder | cellules gardées ou fusionnées | pas une opération globale |
| Affinity Geometry | Add, Subtract, Intersect, Xor | proche du Pathfinder (objets consommés) |

Intersect produit une région partout. Exclude en produit deux. Seul Figma conserve un calque résultat.

### Défis

- **Pratiquer** : choisir Intersect et vérifier une région dans les trois lectures.
- **Maîtriser** : choisir Exclude, puis désigner la carte Figma comme l’UI au calque résultat.

## 11. Trois lectures du même trou

Le douzième laboratoire reprend l’anneau pédagogique (couronne + trou), sans le lobe.

1. **Shape Builder** — garder la couronne, retirer le trou, puis Aperçu / Appliquer. Une région, un trou. Ce n’est pas Unite.
2. **nonzero** — les sous-chemins opposés annulent le winding au centre.
3. **Régions Figma** — peindre la couronne, laisser le trou vide.

Join concatène des chemins. Unite fusionne des aires. Ici on sélectionne des cellules, puis on relit le même trou.

### Défis

- **Pratiquer** : assembler l’anneau par cellules, puis appliquer.
- **Maîtriser** : garder l’anneau appliqué et désigner les lectures nonzero et régions Figma.

## 12. Offsets, marges et disparition

Le squelette source pointillé reste fixe pendant que la distance signée transforme une forme composée. Une valeur positive agrandit la région, une valeur négative la retire et élargit son trou. Le retrait peut conduire à zéro région : cet état est annoncé comme une disparition, pas comme une erreur. Le calcul est déclenché après le réglage et s’exécute dans le Worker, hors de la boucle directe du pointeur.

## Accessibilité et modes de performance

Les trois phases et les opérations booléennes sont des groupes de boutons dont l’état actif est exposé avec `aria-pressed`. Les curseurs HTML et le curseur SVG d’auto-intersection possèdent un nom, des bornes, une valeur courante et une lecture textuelle reliée. Les mêmes réglages sont donc disponibles au clavier sans exiger le glisser-déposer.

Pendant un calcul Worker, le canevas et les contrôles annoncent `aria-busy="true"`. Le rendu remplace certains contrôles dynamiques ; le focus est alors restauré sur l’opération ou le curseur qui a déclenché le calcul. Les changements de région, les résultats vides et les diagnostics sont annoncés dans des zones live. Les overlays décoratifs restent masqués aux technologies d’assistance et ne capturent pas le pointeur.

Les modes **Précis**, **Automatique** et **Économie** peuvent alléger les effets et la densité des marqueurs, mais ils ne modifient ni les opérations géométriques, ni le score final, ni les alternatives textuelles. La matrice QA rejoue booléens, offsets, intersections et score vectoriel sur desktop et mobile afin de vérifier cette invariance.

## Progression et stockage

La progression de chaque étape, le nombre de validations et le dernier résultat sont enregistrés dans `localStorage` sous une clé dédiée. Un échec produit une recommandation vers le laboratoire et la phase concernés ; une réussite la clôt. Le parcours autonome agrège les douze maîtrises sans modifier les scores des niveaux de dessin. Le bouton **Réinitialiser** de l’Académie efface uniquement cette progression, après confirmation.

## Limites assumées

- le laboratoire des régions Figma peint des cellules d’un réseau pédagogique fixe ; ce n’est pas un éditeur multi-branches ;
- le Shape Builder pédagogique fusionne trois cellules d’un arrangement A/B fixe ; ce n’est pas un Pathfinder ni un éditeur multi-objets ;
- le laboratoire Trois lectures assemble un anneau fixe (couronne / trou) ; ce n’est ni Join ni Unite ;
- le diagnostic `G0/G1/C1` est local et tolère un faible écart numérique ;
- la simplification emploie un algorithme pédagogique connu, pas les algorithmes propriétaires des applications citées ;
- le module de remplissage impose une fermeture explicite pour favoriser des SVG éditables ;
- les booléens et offsets pédagogiques emploient des fixtures bornées et le Worker local ; ils n’éditent pas le niveau courant ;
- les laboratoires n’altèrent jamais le niveau ou la tentative en cours dans le canevas principal.

## Références fonctionnelles

- Figma Learn — *Edit vector layers* et options de mirroring.
- Figma Learn — *Vector networks*.
- Figma Learn — *Apply and adjust stroke properties*.
- Figma Learn — *Simplify a vector path*.
- Adobe Illustrator — *Adjust path segments*.
- Adobe Illustrator — *Change the caps or joins of a line*.
- Adobe Illustrator — *Manually simplify paths*.
- W3C SVG 2 — *Painting: Filling, Stroking and Marker Symbols*.
