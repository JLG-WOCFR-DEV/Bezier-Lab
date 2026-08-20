# Opérations constructives de l’Atelier SVG

- Contrat : `VEC-401` à `VEC-407`
- Gate : E
- Moteur : Cavalier Contours `0.1.1`, dans `geometry-worker.js`

## Parcours utilisateur

L’Atelier propose deux opérandes explicites, **A** et **B**. Elles peuvent être choisies au clavier dans les listes ou au pointeur dans l’aperçu. Leur ordre reste visible et le bouton d’inversion échange A/B avant le calcul.

| Interface | Opération Worker | Sens |
|---|---|---|
| Union | `or` | A ∪ B |
| Intersection | `and` | A ∩ B |
| A − B | `not` | A privé de B ; inverser A/B calcule B − A |
| Exclusion | `xor` | régions appartenant à A ou B, mais pas aux deux |

`Prévisualiser` lance un calcul `latest-wins` à partir d’un snapshot immuable `{révision, A, B, opération, jeton}`. Pendant le calcul, les sélecteurs, la sélection pointeur et les actions qui changeraient ces valeurs sont désactivés. Seule une réponse portant le jeton et la révision courants peut devenir un overlay ; le focus revient ensuite au contrôle déclencheur. `Appliquer` remplace seulement les deux opérandes du snapshot par des chemins SVG `M/L/A/Z` importables ; `Annuler l’aperçu` ne touche pas au document et `Annuler l’application` restaure le snapshot précédent de l’Atelier.

## Régions et trous

Le Worker groupe chaque polyline positive avec ses polylines négatives contenues. Lorsqu’un trou se trouve dans plusieurs extérieurs emboîtés, son propriétaire est l’extérieur contenant de plus petite aire ; un rattachement absent ou ambigu est rejeté. Une région devient un objet `<path>` explicite ; ses trous restent des sous-chemins orientés et sont rendus avec `fill-rule="evenodd"`. XOR et les autres résultats multiples créent un objet par région, au lieu de fusionner silencieusement des composantes indépendantes.

Les sorties utilisent la conversion déterministe de Cavalier vers SVG. Les arcs `bulge` restent des commandes `A` et ne sont pas transformés automatiquement en Bézier cubiques.

## Atomicité et refus

Chaque opérande doit être un chemin SVG contenant exactement un contour fermé extérieur, sans trou ni auto-intersection. Cette restriction porte sur les **entrées sélectionnées** ; les résultats peuvent contenir plusieurs régions et des trous.

Un résultat vide est annoncé et ne peut pas être appliqué. Une entrée ouverte, composée, non finie, auto-intersectée, devenue obsolète ou un trou sans extérieur provoque un refus actionnable. L’analyse SVG suivante est construite et validée avant toute affectation ; une erreur conserve donc les opérandes, les repères et l’historique intacts.

Fermer ou remplacer l’Atelier termine son client Worker. Une nouvelle prévisualisation annule réellement la précédente et les résultats d’une ancienne génération, d’un autre jeton ou d’une autre révision sont ignorés. Les entrées et sorties Worker sont bornées globalement ; un dépassement ne publie aucune région partielle.

## Contrat de test

La gate couvre sélection pointeur/clavier, ordre A/B, union, intersection, soustraction, XOR, résultat vide, deux régions indépendantes, trou, aperçu sans mutation, application/undo et auto-intersection refusée sans résultat partiel. La référence visuelle `desktop-workshop-boolean.png` fixe l’état XOR à deux régions.
