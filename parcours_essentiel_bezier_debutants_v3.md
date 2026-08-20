---
title: "Parcours Essentiel — Premiers pas avec les courbes de Bézier"
language: fr
status: "contenu et spécification consolidés — ajout, suppression et simplification des nœuds"
audience: "débutants"
learning_depth: "essential"
advanced_reference: "handoff_codex_cours_bezier_vectoriel_v3.md"
software:
  - illustrator
  - affinity
  - figma
excluded:
  - penpot
---

# Parcours Essentiel — Premiers pas avec les courbes de Bézier

## 0. Rôle de cette version

Cette version courte doit permettre à un débutant de commencer à tracer rapidement, sans l’obliger à parcourir d’abord les mathématiques, la topologie avancée, le SVG, les règles de remplissage complexes ou l’analyse ergonomique complète des logiciels.

Elle n’est pas un second cours indépendant. Elle constitue la couche **Essentiel** du même cursus que le mode **Avancé**.

Principes à respecter :

- les mêmes concepts et identifiants sont réutilisés dans les deux modes ;
- une leçon Essentiel terminée compte aussi dans la progression Avancé ;
- le passage en mode Avancé ne recommence pas le parcours ;
- les approfondissements sont accessibles à tout moment, sans verrou artificiel ;
- l’interface affiche peu de théorie à la fois ;
- le débutant peut choisir un logiciel de référence ou **Je ne sais pas encore** ;
- les différences entre logiciels sont introduites seulement lorsqu’elles ont une conséquence pratique ;
- chaque mission se termine par une manipulation vérifiable ;
- aucune mission ne se termine par un quiz, une carte à associer ou une question bloquante ;
- une réussite guidée ne vaut pas encore réussite autonome ;
- le transfert vers un second logiciel est proposé en bonus et ne bloque pas la fin du parcours.

Le vocabulaire visible dans l’application doit privilégier :

```text
Essentiel
Avancé
Approfondir
Comparer les logiciels
```

Éviter les libellés infantilisants comme « niveau facile » ou « mode novice ».

---

# 1. Résultats attendus

À l’issue du parcours Essentiel, l’apprenant doit pouvoir :

- reconnaître un nœud, un segment et une poignée ;
- produire une ligne droite et une courbe ;
- comprendre l’effet de l’orientation et de la longueur d’une poignée ;
- construire une courbe en C et une courbe en S ;
- distinguer un angle, une cuspide et un raccord tangent ;
- rendre deux poignées indépendantes lorsque la forme l’exige ;
- corriger une courbe sans ajouter systématiquement des nœuds ;
- ajouter un nœud sur un segment sans modifier immédiatement sa silhouette ;
- supprimer un nœud en distinguant retrait avec raccord, coupure et simplification ;
- comprendre que supprimer un point n’est pas automatiquement l’inverse exact de son ajout ;
- distinguer terminer, laisser ouvert et fermer ;
- distinguer le chemin, le contour et le remplissage ;
- comprendre qu’un remplissage visible ne prouve pas toujours la fermeture ;
- construire un cœur simple avec quatre nœuds ;
- retrouver l’intention équivalente dans Illustrator, Affinity et Figma.

Le parcours Essentiel ne cherche pas encore à faire maîtriser :

- les formules de Bernstein ;
- l’algorithme de De Casteljau ;
- le paramètre `t` et la longueur d’arc ;
- les continuités `G¹`, `G²`, `C¹` et `C²` ;
- les Bézier rationnelles, B-splines et NURBS ;
- la tessellation et la rasterisation détaillées ;
- la grammaire SVG complète ;
- les chemins composés complexes ;
- les règles `nonzero` et `evenodd` ;
- les auto-intersections, offsets et opérations constructives avancées ;
- l’analyse exhaustive de la micro- et macro-ergonomie.

Ces notions restent disponibles dans le mode Avancé et sont reliées aux missions correspondantes par des blocs **Approfondir**.

---

# 2. Structure du parcours rapide

Le mode Essentiel se compose de six missions. La mission 04 possède deux pratiques courtes et le transfert logiciel est un bonus facultatif.

| Nº | Mission | Résultat concret |
|---:|---|---|
| 01 | Lire et tracer | Créer une ligne et une première courbe |
| 02 | Piloter les poignées | Produire volontairement une courbe en C et une courbe en S |
| 03 | Créer des angles et des raccords | Choisir entre cuspide et continuité tangentielle |
| 04A | Corriger avec les nœuds existants | Régler position, poignées et type de raccord |
| 04B | Ajouter ou retirer un nœud | Subdiviser puis retirer en conservant la connexion |
| 05 | Ouvrir, fermer, remplir | Distinguer géométrie, contour et surface |
| 06 | Construire un cœur | Réaliser le benchmark à quatre nœuds |
| Bonus | Transférer | Refaire ou réparer la forme dans un autre logiciel ou dans le simulateur |

Chaque mission suit la même séquence :

```text
Observer
→ comprendre une idée
→ essayer
→ corriger une erreur fréquente
→ valider
→ refaire sans guide ou avec une nouvelle forme
→ approfondir en option
```

## Cadence et mémorisation

- une mission vise **8 à 12 minutes** et peut être interrompue puis reprise ;
- la session suivante commence par une réparation de 30 à 60 secondes, jamais par une question de mémoire ;
- une compétence réapparaît sur une nouvelle forme deux missions plus tard ;
- les états visibles sont **Découvert**, **Essayé**, **Réussi avec aide**, **Réussi seul**, **Transféré** et **À revoir** ;
- l’apprenant peut revoir la démonstration, recommencer seulement l’exercice ou passer une mission connue sans effacer sa progression.

## Accessibilité des manipulations

- aucune information ne repose uniquement sur la couleur ;
- les démonstrations animées respectent `prefers-reduced-motion` et proposent une lecture étape par étape ;
- les états géométriques importants sont aussi décrits en texte : nombre de nœuds, nombre d’extrémités, chemin ouvert ou fermé ;
- chaque geste utilisant un modificateur clavier possède une commande visible et une solution tactile ;
- le zoom et le déplacement de la vue ne doivent jamais empêcher d’atteindre un contrôle ou une poignée.

---

# 3. Mission 01 — Lire et tracer

## Objectif

Comprendre les trois éléments fondamentaux d’un chemin vectoriel et produire un premier segment droit puis un premier segment courbe.

## Texte court à afficher

Une courbe vectorielle est construite à partir de **nœuds** reliés par des **segments**. Les **poignées** contrôlent la direction et la forme des segments courbes.

- un clic crée généralement un nœud sans poignée ;
- un clic-glissé crée un nœud muni de poignées ;
- la courbe passe par les nœuds ;
- elle ne passe généralement pas par l’extrémité des poignées.

## Démonstration interactive

Afficher successivement :

1. deux nœuds seuls ;
2. le segment qui les relie ;
3. les poignées ;
4. le même segment sans les aides visuelles.

La démonstration ne demande pas de nommer des éléments isolés. L’apprenant les manipule : il déplace un nœud, tire une poignée et observe quel segment change.

## Exercice

1. Créer deux points par clic pour obtenir une ligne droite.
2. Recommencer avec au moins un clic-glissé pour obtenir une courbe.
3. Masquer puis réafficher les poignées.
4. Déplacer un nœud, puis une poignée, afin de constater leurs effets différents.

## Validation

- la première construction contient deux nœuds et un segment droit ;
- la seconde contient deux nœuds et au moins une poignée active ;
- le déplacement du nœud et celui de la poignée produisent les deux transformations attendues.

## Erreurs fréquentes

- croire que le premier clic produit déjà un segment ;
- confondre une poignée avec un nœud ;
- croire que la courbe doit passer par le bout de la poignée ;
- déplacer tout l’objet au lieu d’éditer un point.

## Traduction logicielle minimale

| Intention | Illustrator | Affinity | Figma |
|---|---|---|---|
| Activer la Plume | `P` | `P`, vérifier **Pen Mode** | `P` |
| Créer un point sans poignée | clic | clic | clic |
| Créer des poignées | clic-glissé | clic-glissé | clic-glissé |
| Éditer les nœuds | Sélection directe `A` | Node Tool `A` | `Entrée`, puis édition vectorielle |

## Approfondir

Liens vers le mode Avancé :

- anatomie mathématique ;
- Bézier linéaire, quadratique et cubique ;
- différence entre points géométriques et points de contrôle.

---

# 4. Mission 02 — Piloter les poignées

## Objectif

Comprendre séparément l’orientation et la longueur d’une poignée, puis produire volontairement des courbes en C et en S.

## Texte court à afficher

Une poignée agit comme une indication de départ ou d’arrivée :

- son **orientation** donne la direction de la tangente ;
- sa **longueur** indique jusqu’où la courbe suit cette direction avant de se réorienter.

Une poignée plus longue ne signifie pas « une courbe plus grande » dans tous les cas. Elle renforce son influence sur le segment voisin.

## Démonstration interactive

Proposer deux contrôles indépendants :

- rotation de la poignée sans modifier sa longueur ;
- modification de sa longueur sans modifier son angle.

Afficher une trace fantôme avant/après pour rendre la déformation lisible.

## Courbes en C et en S

```text
Courbe en C
Les directions d’arrivée et de départ orientent le segment vers un même côté général.

Courbe en S
Les directions produisent une inflexion et font changer la courbure de côté.
```

Ne pas imposer une règle mnémotechnique trop simplifiée fondée uniquement sur le sens visuel du glissement : l’application doit montrer les tangentes et le résultat réel.

## Exercice

1. Reproduire une courbe en C avec deux nœuds.
2. Reproduire une courbe en S avec deux nœuds.
3. Corriger uniquement les poignées, sans ajouter de nœud.

## Validation

- deux nœuds maximum par courbe ;
- présence d’une inflexion dans la courbe en S ;
- distance maximale configurable par rapport à la cible ;
- aucune validation fondée sur un ordre de gestes unique.

## Erreurs fréquentes

- ajouter un nœud dès que la courbe ne correspond pas à la cible ;
- déplacer le nœud alors que seule la poignée doit être corrigée ;
- allonger excessivement les deux poignées ;
- confondre direction de poignée et position future de la courbe.

## Approfondir

- tangentes et dérivées ;
- paramètre `t` ;
- point d’inflexion ;
- subdivision de De Casteljau.

---

# 5. Mission 03 — Créer des angles et des raccords

## Objectif

Choisir consciemment entre une cassure et une continuité tangentielle.

## Texte court à afficher

Deux segments peuvent se rencontrer de plusieurs manières.

### Cuspide ou point anguleux

Les deux côtés peuvent être dirigés indépendamment.

```text
↙   ●   ↗
```

Ce comportement convient notamment :

- à l’encoche d’un cœur ;
- à une pointe ;
- à un changement brutal de direction.

### Raccord tangent

Les poignées restent alignées. La courbe traverse le nœud sans cassure visible de direction.

```text
←────●────────→
```

Les poignées n’ont pas besoin d’avoir la même longueur pour que leur direction reste alignée.

### Raccord symétrique

Les poignées sont alignées et de même longueur.

```text
←────●────→
```

Ce réglage est plus contraignant qu’un simple raccord tangent.

## Exercice

Construire une petite feuille composée de :

- une pointe en cuspide ;
- deux côtés courbes ;
- un raccord tangent sur une zone arrondie.

Puis transformer volontairement le raccord tangent en cuspide et observer la cassure.

## Validation

- la pointe possède deux directions indépendantes ou aucune poignée ;
- le raccord arrondi conserve des tangentes collinéaires ;
- l’apprenant peut basculer de l’un à l’autre.

## Traduction logicielle minimale

| Intention | Illustrator | Affinity | Figma |
|---|---|---|---|
| Poignées indépendantes | point d’angle, `Alt/Option` ou Point d’ancrage | **Sharp**, éventuellement `Alt/Option` | **No mirroring** |
| Tangentes alignées | point lisse | **Smooth** | **Mirror angle** |
| Angle et longueur liés | pas de type principal aussi explicite | pas de type principal séparé | **Mirror angle and length** |
| Lissage assisté | autre outil ou correction, pas un nœud équivalent | **Smart** | pas d’équivalent exact |

## Message de transfert

Les trois logiciels manipulent une géométrie comparable, mais ils ne nomment pas le même niveau :

- Illustrator parle surtout du **type de point** ;
- Affinity expose des types **Sharp, Smooth et Smart** ;
- Figma décrit la **relation entre les poignées**.

## Approfondir

- continuités `G⁰`, `G¹`, `G²` ;
- continuités `C⁰`, `C¹`, `C²` ;
- différence entre lissage visuel et continuité mathématique.

---

# 6. Mission 04 — Corriger, puis ajouter ou retirer des nœuds

## Objectif

Cette mission est divisée en deux pratiques validables séparément afin de ne pas imposer quatre modèles mentaux à la fois.

### Pratique 04A — Corriger avec les nœuds existants

Corriger d’abord par la position, l’orientation et la longueur des poignées ou le type de raccord.

### Pratique 04B — Ajouter ou retirer

Apprendre à modifier volontairement le nombre de nœuds :

1. ajouter un nœud sans déformer la courbe ;
2. retirer un nœud tout en raccordant ses voisins ;
3. observer, sans exigence de maîtrise débutante, qu’une coupure ou une simplification répond à une autre intention.

## Texte court à afficher

### Ajouter un nœud

Ajouter un nœud sur un segment **partage ce segment en deux**.

Au moment précis de l’insertion, la silhouette ne devrait pas changer : le logiciel recalcule les poignées des deux nouveaux segments pour reproduire la courbe existante.

```text
Avant
A ╭────────────────╮ B

Après insertion
A ╭────────●───────╮ B
             nouveau nœud

Silhouette attendue : identique
Topologie : un segment devient deux segments
```

Le nouveau nœud est donc initialement redondant. Il devient utile seulement lorsqu’on le déplace, qu’on modifie ses poignées ou qu’on l’utilise comme point de coupe ou de branchement.

### Supprimer un nœud

Supprimer un nœud est plus ambigu. Il faut annoncer l’intention recherchée.

#### Retirer et raccorder

Le nœud disparaît, mais ses voisins restent connectés. Deux segments sont remplacés par un seul.

```text
A ─── B ─── C
      supprimer B

A ───────── C
```

La silhouette peut changer, car un seul segment doit désormais remplacer les deux segments précédents.

#### Couper ou ouvrir

La connexion est rompue. De nouvelles extrémités apparaissent ; une boucle peut devenir ouverte et perdre sa région remplissable.

```text
A ─── B ─── C
      couper en B

A ─── B    B ─── C
       fin  début
```

#### Supprimer et lisser

Le logiciel retire un ou plusieurs points puis calcule une courbe de remplacement plus simple. Cette opération est utile pour nettoyer un tracé au crayon, mais elle constitue une approximation à vérifier.

## Règle de travail

Avant d’ajouter un point, essayer dans cet ordre :

1. modifier l’orientation d’une poignée ;
2. modifier sa longueur ;
3. déplacer légèrement un nœud existant ;
4. changer le type de raccord ;
5. ajouter un nœud seulement si la forme demande une nouvelle décision locale.

Avant de supprimer un point, demander :

```text
Veux-tu conserver la connexion ?
Veux-tu ouvrir le chemin ?
Veux-tu simplifier la silhouette ?
```

## Différences pratiques entre les logiciels

| Intention | Illustrator | Affinity | Figma |
|---|---|---|---|
| Ajouter un nœud sur un segment | outil **Add Anchor Point** `+`, ou Plume automatiquement marquée d’un `+` sur un chemin sélectionné | **Node Tool** `A`, puis clic sur la courbe sélectionnée | `Entrée` pour éditer le réseau, `P`, puis clic sur une arête |
| Retirer le nœud en gardant le chemin raccordé | outil **Delete Anchor Point** `-` ou **Remove selected anchor points** | sélectionner le nœud puis `Delete/Retour arrière`, ou **Delete Node** | utiliser **Delete and heal** avec `Shift + Delete` lorsque l’objectif est de simplifier et de recalculer la continuité |
| Couper ou ouvrir au point | **Cut path at selected anchor points** ou outil Ciseaux | **Break Curve** | outil **Cut** `X`, ou suppression topologique d’un point selon le résultat recherché |
| Simplifier plusieurs points | **Object > Path > Simplify** | **Smooth Curve** ou reconstruction manuelle contrôlée | **Simplify vector** ou `Shift + Delete` sur les points sélectionnés |

### Risque principal par logiciel

**Illustrator**

La Plume peut basculer automatiquement en ajout ou suppression lorsqu’elle survole un chemin sélectionné ou un point. C’est rapide, mais une petite variation de position transforme l’action. `Shift` peut neutraliser temporairement ce basculement ; une préférence permet aussi de désactiver l’ajout/suppression automatique.

**Affinity**

L’ajout est explicite avec l’Outil Nœud, mais la suppression est souvent déclenchée par le clavier ou le menu contextuel. Il faut distinguer **Delete Node**, qui retire un nœud, de **Break Curve**, qui modifie la topologie.

**Figma**

L’action se déroule dans le mode d’édition vectorielle. Un clic avec la Plume peut insérer un point puis permettre de continuer à dessiner depuis celui-ci, notamment pour créer une branche. La suppression ordinaire et **Delete and heal** ne doivent pas être présentées comme synonymes.

## Démonstration interactive A — insertion sans déformation

1. Afficher une Bézier cubique à deux nœuds.
2. Superposer une copie fantôme de la silhouette.
3. Ajouter un nœud au milieu du segment.
4. Vérifier que la courbe active et la courbe fantôme restent superposées.
5. Déplacer le nouveau nœud pour montrer qu’il devient alors une nouvelle décision locale.

Le feedback doit séparer :

```text
Nombre de nœuds : +1
Nombre de segments : +1
Silhouette au moment de l’insertion : conservée
```

## Démonstration interactive B — trois suppressions

À partir de la même forme, proposer trois boutons neutres :

```text
Retirer et raccorder
Couper ici
Supprimer et lisser
```

Afficher après chaque action :

- le nombre de nœuds ;
- le nombre de segments ;
- le nombre d’extrémités ;
- l’état ouvert ou fermé ;
- les régions encore remplissables ;
- l’écart entre l’ancienne et la nouvelle silhouette.

## Exercice 04A — Corriger sans ajouter

1. Réparer une bosse par l’orientation d’une poignée.
2. Réparer une courbe trop plate par la longueur d’une poignée.
3. Transformer un raccord lisse en cuspide.
4. Refaire la correction sur une feuille puis sur une goutte.

## Exercice 04B — Ajouter ou retirer

1. Ajouter un nœud à l’emplacement indiqué sans modifier la silhouette.
2. Déplacer ce nœud pour créer une petite variation locale.
3. Annuler, puis retirer un nœud inutile en conservant le chemin raccordé.
4. Observer sur une copie la différence avec une coupure, sans en faire une condition de réussite.

## Validation

- l’insertion augmente le nombre de nœuds et de segments sans déplacement visible avant modification ;
- la commande de retrait conserve la connexion attendue ;
- la pratique 04A est réussie sans ajout de nœud inutile ;
- la coupure et la simplification restent disponibles dans **Approfondir**, sans bloquer Essentiel ;
- aucun nœud supplémentaire n’est ajouté pour corriger un défaut déjà réglable par une poignée.

## Erreurs fréquentes

- ajouter un nœud pour corriger un défaut qui dépend seulement d’une poignée ;
- croire qu’un ajout doit immédiatement créer une bosse ;
- utiliser une suppression topologique alors que l’on voulait simplement simplifier ;
- croire que retirer un point rend toujours exactement la courbe précédente ;
- supprimer trop de points à la fois avec un algorithme de lissage ;
- confondre dans Figma un nœud géométrique et un point de largeur variable ;
- supprimer accidentellement un point dans Illustrator à cause du basculement automatique de la Plume ;
- juger la qualité uniquement à un zoom extrême.

## Message essentiel

> **Ajouter subdivise généralement une courbe sans la déformer. Supprimer oblige le logiciel à choisir comment reconnecter, couper ou approximer.**

Pour revenir exactement à l’état précédant un ajout, la commande la plus sûre reste **Annuler** : les logiciels ne conservent pas nécessairement l’historique mathématique permettant de reconstruire exactement le segment d’origine après d’autres modifications.

## Approfondir

- subdivision exacte par l’algorithme de De Casteljau ;
- paramètre `t` du point inséré ;
- raison mathématique pour laquelle deux cubiques ne se réduisent pas toujours à une seule cubique ;
- approximation et tolérance de simplification ;
- suppression d’un nœud de branche dans un réseau Figma ;
- différence entre réduction du nombre de nœuds et réduction du degré d’une courbe.

---

# 7. Mission 05 — Ouvrir, fermer, contourner et remplir

## Objectif

Ne plus confondre la fin du geste, la fermeture géométrique et l’apparence visuelle.

## Les quatre notions

### Terminer

Arrêter d’ajouter des segments.

### Laisser ouvert

Conserver deux extrémités distinctes.

```text
●────────────────●
```

### Fermer

Ajouter une vraie connexion entre la fin et le point de fermeture.

```text
●────────────────●
└────────────────┘
```

### Remplir

Peindre une surface considérée comme intérieure.

Un remplissage visible ne prouve pas toujours que la géométrie est fermée.

## Chemin, contour et remplissage

```text
Chemin
La géométrie centrale.

Contour
Une bande peinte autour du chemin.

Remplissage
La peinture appliquée à la surface intérieure.
```

Un chemin ouvert possède deux extrémités et peut afficher des **caps**. Un chemin fermé n’a plus ces deux terminaisons.

## Différence pratique entre logiciels

| Situation | Illustrator | Affinity | Figma |
|---|---|---|---|
| Simple chaîne ouverte | peut sembler remplie | peut sembler remplie selon le fill et **Use fill** | ne forme pas à elle seule une région remplissable |
| Fermeture pendant le tracé | retour vers le premier point | retour vers le nœud initial ou **Close Curve** | connexion vers un point existant du réseau |
| Principal risque débutant | croire que le fill prouve la fermeture | oublier le mode ou confondre fill et fermeture | quitter l’édition sans avoir créé de cycle |

## Premier point et couture finale

Le premier point joue aussi un rôle lors du dernier segment.

- un premier point créé par clic ne prépare pas de poignée d’arrivée ;
- un premier point créé par clic-glissé peut conserver une poignée qui ne devient utile qu’au moment de la fermeture.

Pour un premier exercice, placer la couture sur une pointe volontaire est plus robuste que la placer au milieu d’un lobe lisse.

## Exercice A — Ouverture visible

1. Créer une forme presque fermée.
2. Activer un contour avec des caps arrondis.
3. Identifier les deux extrémités.
4. Fermer réellement la forme.
5. Vérifier la disparition des caps.

## Exercice B — Remplissage trompeur

1. Laisser volontairement une petite ouverture.
2. Activer le remplissage.
3. Comparer le comportement simulé d’Illustrator, d’Affinity et de Figma.
4. Afficher la géométrie réelle et la fermeture implicite du fill.

## Validation

- fermeture réelle détectée par la topologie ;
- absence d’extrémités dans l’état fermé ;
- capacité à identifier le chemin, le contour et le remplissage ;
- après activation d’un remplissage trompeur, l’apprenant rend la fermeture géométriquement réelle et fait disparaître les deux extrémités.

## Approfondir

- sous-chemins ;
- régions Figma ;
- chemins composés ;
- `nonzero` et `evenodd` ;
- caps, jointures et limite d’onglet ;
- Live Paint et Vector Flood Fill.

---

# 8. Mission 06 — Construire un cœur

## Objectif

Mobiliser les notions précédentes dans une forme simple qui révèle les différences entre les outils Plume.

## Forme de référence

```text
                 C
              encoche

        D                   B
    lobe gauche         lobe droit


                 A
           pointe inférieure
```

Ordre conseillé :

```text
A → B → C → D → fermeture sur A
```

## Pourquoi commencer à la pointe A ?

La pointe inférieure est volontairement anguleuse. Elle accepte mieux une couture de débutant qu’un point placé au milieu d’un lobe lisse.

Cette stratégie réduit les difficultés liées à la poignée d’arrivée du premier point. Elle ne remplace pas l’apprentissage avancé d’une fermeture lisse placée sur une courbe.

## Consigne commune

- quatre nœuds ;
- aucun remplissage pendant le tracé initial ;
- pointe inférieure en cuspide ;
- encoche supérieure en cuspide ;
- lobes continus ;
- fermeture géométrique réelle ;
- correction par les poignées avant tout ajout de nœud.

## Parcours neutre

1. Cliquer en A pour créer la pointe basse.
2. Créer B par clic-glissé pour former le lobe droit.
3. Créer C et rendre ses deux côtés indépendants pour former l’encoche.
4. Créer D par clic-glissé pour former le lobe gauche.
5. Revenir sur A et fermer réellement la forme.
6. Activer le remplissage seulement après validation de la fermeture.
7. Corriger les poignées et vérifier la symétrie visuelle.

## Adaptation Illustrator

- rester avec la Plume `P` ;
- utiliser `Alt/Option` pour dissocier une poignée lorsque nécessaire ;
- surveiller les symboles près du curseur ;
- fermer sur le premier point lorsque le petit cercle apparaît ;
- corriger avec la Sélection directe `A` ou l’outil Point d’ancrage.

Risque principal : le même outil peut ajouter, supprimer, convertir ou fermer selon la cible et les modificateurs.

## Adaptation Affinity

- vérifier que la Plume est en **Pen Mode** ;
- utiliser **Sharp** pour l’encoche et la pointe ;
- utiliser **Smooth** pour les zones tangentes ;
- fermer sur le nœud initial ou avec **Close Curve** ;
- corriger avec le Node Tool `A`.

Risque principal : un mode **Smart**, **Polygon** ou **Line** resté actif modifie le comportement du même outil.

## Adaptation Figma

- tracer avec `P` ;
- fermer en connectant le dernier segment au sommet A ;
- entrer dans l’édition vectorielle avec `Entrée` ;
- utiliser **No mirroring** pour l’encoche et la pointe ;
- utiliser **Mirror angle** lorsque les tangentes doivent rester alignées ;
- vérifier la région fermée avec Paint.

Risque principal : confondre la sélection du calque avec l’édition des sommets, des arêtes ou des régions.

## Validation

- exactement quatre nœuds ;
- une boucle fermée ;
- une seule région principale ;
- encoche et pointe détectées comme cuspides ;
- continuité visuelle sur les deux lobes ;
- tolérance de symétrie configurable ;
- aucune auto-intersection.

## Variante facultative

Construire un demi-cœur, le dupliquer, le réfléchir puis joindre les deux moitiés. Cette méthode introduit la différence entre :

- miroir local des poignées ;
- symétrie globale de la forme.

## Approfondir

- mauvaise couture sur un lobe ;
- premier point créé par clic ou clic-glissé ;
- raccords `G¹` et `C¹` ;
- construction symétrique exacte ;
- comparaison micro-ergonomique des trois logiciels.

---

# 9. Bonus — Atelier de transfert

## Objectif

Mettre en pratique la même intention dans un second dialecte logiciel, sans bloquer la fin du parcours Essentiel.

## Principe

L’apprenant choisit son logiciel principal lorsqu’il le connaît. Le bonus lui présente ensuite un second dialecte, réel ou simulé.

Exemples :

- Illustrator → Affinity ;
- Affinity → Figma ;
- Figma → Illustrator.

## Atelier A — Refaire une intention

Le système fournit une forme simple et demande une action observable : dissocier les poignées, rétablir une tangente commune, fermer réellement ou corriger un nœud. Le logiciel ou le simulateur change, mais aucun choix de carte n’est demandé.

## Atelier B — Réparer une forme

Le système fournit un cœur comportant deux erreurs parmi les suivantes :

- forme ouverte mais visuellement remplie ;
- encoche trop lisse ;
- poignée couplée alors qu’elle doit être indépendante ;
- nœud inutile ;
- fermeture sur le mauvais sommet dans le réseau Figma ;
- mode Smart resté actif dans Affinity ;
- mauvaise profondeur d’édition dans Figma ;
- mauvais quasi-mode dans Illustrator.

L’apprenant doit :

1. nommer le défaut ;
2. expliquer son effet géométrique ;
3. choisir une correction ;
4. vérifier le résultat.

## Validation finale Essentiel

Le parcours est considéré comme acquis si l’apprenant peut :

- construire ou réparer une courbe en C ;
- construire ou réparer une courbe en S ;
- créer une cuspide ;
- ajouter un nœud sans déformer immédiatement le segment ;
- choisir entre retirer/raccorder, couper et supprimer/lisser ;
- fermer réellement une forme ;
- reconnaître un remplissage trompeur ;
- produire le cœur à quatre nœuds ;
- réussir les six missions dans le logiciel principal, avec ou sans réalisation du bonus de transfert.

---

# 10. Mini-cours accessibles sans quitter le parcours

Le débutant ne doit pas être envoyé vers onze chapitres longs pour comprendre une notion ponctuelle. Cinq fiches courtes sont intégrées aux missions.

## Fiche A — Qu’est-ce qu’une courbe de Bézier ?

Une courbe de Bézier est une courbe paramétrique contrôlée par quelques points. Ses extrémités appartiennent à la courbe. Les autres points ou poignées orientent sa trajectoire sans être nécessairement traversés.

Dans la majorité des outils Plume, les segments courbes courants sont des Bézier cubiques : deux extrémités et deux contrôles de tangente.

**À retenir :** l’éditeur conserve une description géométrique, pas une suite fixe de pixels.

## Fiche B — Pourquoi les poignées fonctionnent-elles ainsi ?

Chaque extrémité d’un segment possède une direction de départ ou d’arrivée. Les poignées rendent cette direction manipulable. Leur orientation agit sur la tangente ; leur longueur agit sur l’influence locale.

**À retenir :** on corrige souvent mieux une courbe en réglant ses tangentes qu’en ajoutant un point.

## Fiche C — Chemin, contour et remplissage

Le chemin est la géométrie. Le contour est une bande peinte autour du chemin. Le remplissage colore une surface considérée comme intérieure.

**À retenir :** l’apparence peut masquer l’état réel du chemin.

## Fiche D — Pourquoi les trois logiciels semblent-ils différents ?

Ils partagent les mêmes principes de Bézier, mais pas la même ergonomie principale :

- **Illustrator** concentre beaucoup d’actions dans l’outil actif et les touches modificatrices ;
- **Affinity** rend les types et modes plus visibles dans sa barre contextuelle ;
- **Figma** utilise un réseau vectoriel et une profondeur d’édition contextuelle.

**À retenir :** chercher d’abord l’intention géométrique, puis son équivalent dans le logiciel.


## Fiche E — Pourquoi ajouter et supprimer ne sont-ils pas symétriques ?

Ajouter un point sur un segment peut être réalisé par une subdivision exacte : le logiciel remplace un segment par deux segments qui décrivent la même silhouette.

Supprimer le point demande l’opération inverse en apparence, mais deux segments courbes quelconques ne peuvent généralement pas être remplacés exactement par un seul segment cubique. Le logiciel doit donc reconnecter, couper ou approximer.

**À retenir :** avant de supprimer, choisir l’intention topologique ; avant d’ajouter, vérifier qu’une nouvelle décision locale est réellement nécessaire.

---

# 11. Ce que le mode Essentiel doit masquer par défaut

Le contenu suivant n’est pas supprimé. Il reste accessible avec **Approfondir** ou en passant au mode Avancé :

- formules ;
- démonstrations longues ;
- historique détaillé ;
- matrices exhaustives ;
- raccourcis secondaires ;
- paramètres rares ;
- analyse complète des modèles d’apparence ;
- détails SVG ;
- continuités mathématiques ;
- réseaux avec branches complexes ;
- chemins composés et règles de remplissage ;
- offsets et auto-intersections ;
- instrumentation avancée ;
- certification tri-logicielle complète.

En mode Essentiel, une fiche logicielle doit afficher au maximum :

```text
Commande principale
Geste principal
Risque principal
Méthode de récupération
```

Le tableau exhaustif reste réservé au mode Avancé ou au bouton **Comparer**.

---

# 12. Passage du mode Essentiel au mode Avancé

## Progression partagée

La progression ne doit jamais être dupliquée.

Exemple :

```text
Mission Essentiel 05 terminée
→ compétences « topologie » et « peinture » créditées
→ chapitre Avancé correspondant marqué comme amorcé
→ laboratoires avancés associés recommandés
```

## Déclencheurs de recommandation

L’application peut proposer un approfondissement lorsque :

- l’apprenant termine une mission ;
- il commet plusieurs fois la même erreur ;
- il ouvre volontairement le bloc **Pourquoi ?** ;
- il réussit avec une marge importante ;
- il passe au comparateur multi-logiciel.

Exemples :

```text
Tu sais fermer une forme.
Approfondir : pourquoi Illustrator peut-il remplir un chemin ouvert ?
```

```text
Tu sais aligner des poignées.
Approfondir : différence entre continuité G¹ et C¹.
```

## Aucun verrou dur

Le mode Avancé doit rester accessible immédiatement. Le système peut recommander un ordre, mais ne doit pas empêcher un apprenant expérimenté d’ouvrir :

- De Casteljau ;
- les règles de remplissage ;
- le SVG ;
- les matrices de transfert ;
- les laboratoires avancés.

---

# 13. Cartographie Essentiel → Avancé

| Mission Essentiel | Leçons et chapitres Avancé associés |
|---|---|
| 01 — Lire et tracer | Apprentissage 01–02 ; Cours 01–03 |
| 02 — Piloter les poignées | Apprentissage 03–04 ; Cours 04–06 |
| 03 — Angles et raccords | Apprentissage 05–06 ; Cours 06 ; Académie 01 |
| 04 — Ajouter, supprimer et corriger | Apprentissage 07–08 et 12 ; Cours 04 ; Académie 07 |
| 05 — Ouvrir, fermer, remplir | Apprentissage 09–11 ; Cours 08–10 ; Académie 05, 08 et 09 |
| 06 — Construire un cœur | Apprentissage 13 ; Académie 04 ; benchmark complet du cœur |
| Bonus — Transfert | Cours 11 ; matrices de transfert ; certification tri-logicielle |

---

# 14. Règles UX/UI du mode Essentiel

## 14.1 Démarrage

Au premier lancement, une seule page plein écran **Apprendre** présente les deux parcours :

```text
Apprendre

Essentiel
Apprendre à tracer, corriger et fermer des formes sans théorie longue.

Avancé
Accéder aux mathématiques, à la topologie, aux diagnostics et au comparatif complet.

Logiciel de référence
Illustrator | Affinity | Figma | Je ne sais pas encore
```

Le choix recommandé par défaut est **Essentiel**, mais les deux options restent disponibles.

## 14.2 Sélecteur de parcours

Afficher un contrôle stable :

```text
Essentiel | Avancé
```

Le passage de l’un à l’autre doit conserver :

- la leçon courante ;
- le logiciel sélectionné ;
- la plateforme ;
- le clavier ;
- la progression ;
- la géométrie de l’exercice lorsque cela est techniquement possible.

## 14.3 Une seule action principale

Chaque écran Essentiel possède une action principale identifiable :

- commencer ;
- essayer ;
- corriger ;
- vérifier ;
- continuer.

Éviter d’afficher simultanément :

- toutes les variantes logicielles ;
- les matrices complètes ;
- plusieurs panneaux théoriques ;
- tous les paramètres du moteur.

## 14.4 Révélation progressive

Ordre recommandé :

```text
Concept neutre
→ manipulation
→ retour immédiat
→ note du logiciel sélectionné
→ bouton Comparer
→ bouton Approfondir
```

## 14.5 Erreurs utiles

Le feedback ne doit pas seulement dire « incorrect ».

Exemples :

```text
La forme paraît fermée, mais deux extrémités existent encore.
Affiche les caps ou la géométrie pour les repérer.
```

```text
Tu as ajouté deux nœuds, mais la courbe pouvait être corrigée avec la poignée de droite.
```

```text
Le point a été supprimé, mais le chemin a aussi été ouvert.
Utilise « Retirer et raccorder » si tu veux conserver la connexion.
```

```text
L’insertion est correcte : la silhouette n’a pas bougé.
Déplace maintenant le nouveau nœud seulement si une nouvelle décision locale est nécessaire.
```

```text
L’encoche est lisse : ses deux poignées sont encore alignées.
Rends-les indépendantes.
```

## 14.6 Progression

Afficher deux informations séparées :

```text
Essentiel : 4 / 7 missions
Avancé : 4 / 35 unités acquises ou amorcées
```

Ne pas recalculer la progression avancée comme si les missions essentielles n’avaient jamais été suivies.

---

# 15. Modèle de données minimal

```ts
type LearningDepth = "essential" | "advanced";

type LearningEvidence =
  | "seen"
  | "tried"
  | "assisted"
  | "independent"
  | "transferred"
  | "review";

type NodeEditIntent =
  | "insert-preserve"
  | "remove-reconnect"
  | "cut-open"
  | "delete-heal"
  | "simplify";

type ContentVisibility =
  | "core"
  | "deep-dive"
  | "software-comparison"
  | "teacher-note";

interface LearningUnitLink {
  unitId: string;
  relation: "extends" | "prerequisite" | "practice" | "assessment";
}

interface LearningUnit {
  id: string;
  title: string;
  area: "learning" | "course" | "academy" | "assessment";
  availableIn: LearningDepth[];
  order: number;
  intent: string;
  skillAxes: Array<
    | "gesture"
    | "continuity"
    | "topology"
    | "painting"
    | "construction"
    | "transfer"
  >;
  links: LearningUnitLink[];
  nodeEditIntents?: NodeEditIntent[];
  softwareTranslations?: Array<{
    software: "illustrator" | "affinity" | "figma";
    command: string;
    gesture: string;
    risk: string;
    recovery: string;
  }>;
}

interface ContentBlock {
  id: string;
  unitId: string;
  visibility: ContentVisibility;
  title?: string;
  markdown: string;
}

interface ProgressState {
  selectedDepth: LearningDepth;
  unitEvidence: Record<string, {
    status: LearningEvidence;
    software: "illustrator" | "affinity" | "figma" | "simulator";
    hintLevel: number;
    attempts: number;
    updatedAt: string;
  }>;
  completedBlockIds: string[];
  skillScores: Record<string, number>;
  preferredSoftware: "illustrator" | "affinity" | "figma" | "undecided";
  platform: "windows" | "macos";
  keyboardLayout: "azerty" | "qwerty";
}
```

## Règle structurante

Le mode Essentiel et le mode Avancé doivent référencer le même graphe de connaissances. Ne pas créer deux copies textuelles d’une même définition.

Exemple :

```text
concept.handles.direction
├── bloc core : explication débutant
├── bloc software : traduction tri-logicielle
└── bloc deep-dive : tangente et dérivée
```

---

# 16. Critères d’acceptation du parcours Essentiel

## Produit

- [ ] Le mode Essentiel est le parcours recommandé au premier lancement.
- [ ] Le mode Avancé reste accessible immédiatement.
- [ ] La progression est partagée entre les deux modes.
- [ ] Aucun contenu essentiel n’est dupliqué dans une seconde base indépendante.
- [ ] Un bouton **Approfondir** relie chaque mission aux contenus avancés pertinents.

## Contenu

- [ ] Six missions fondamentales et un bonus de transfert facultatif sont présents.
- [ ] Les explications essentielles sont compréhensibles sans formule.
- [ ] Le vocabulaire géométrique neutre précède les noms logiciels.
- [ ] Illustrator, Affinity et Figma sont comparés seulement lorsque la différence est utile.
- [ ] Penpot est absent.

## Interaction

- [ ] Chaque mission contient une manipulation.
- [ ] Les validations portent sur la géométrie et non sur un ordre unique de clics.
- [ ] Plusieurs solutions correctes sont acceptées lorsque la forme le permet.
- [ ] Les erreurs expliquent la cause et proposent une méthode de diagnostic.
- [ ] Le cœur à quatre nœuds constitue le premier parcours complet.
- [ ] Une insertion de nœud peut être validée sans déplacement de la silhouette.
- [ ] Retrait/raccord, coupure et suppression/lissage sont trois actions distinctes.
- [ ] Le feedback signale toute modification involontaire de la topologie.
- [ ] Aucun QCM, aucune carte à associer et aucune question bloquante ne valide une mission.
- [ ] Une validation est toujours produite par un tracé, une modification, un diagnostic ou une réparation observable.
- [ ] Une réussite guidée et une réussite autonome restent distinctes.
- [ ] Revoir la démonstration, recommencer localement, reprendre et passer sont disponibles sans effacer la progression globale.
- [ ] Chaque compétence fondamentale possède au moins deux formes de pratique.

## Fermeture et remplissage

- [ ] Terminer, laisser ouvert, fermer et remplir sont distingués.
- [ ] Le remplissage trompeur est démontré.
- [ ] Le rôle du premier point est introduit sans surcharge théorique.
- [ ] Figma est présenté comme un réseau à régions, sans développer encore toute sa topologie.

## Transfert

- [ ] L’utilisateur choisit un logiciel principal ou **Je ne sais pas encore**.
- [ ] Le bonus introduit un second logiciel réel ou simulé.
- [ ] Le bonus de transfert ne bloque pas la fin du parcours Essentiel.
- [ ] Les intentions Corner/Sharp/No mirroring sont traduites correctement.
- [ ] Les risques principaux de chaque logiciel sont visibles.

---

# 17. Instruction de démarrage pour Codex

Pour implémenter cette version courte :

1. conserver le handoff avancé comme source complète ;
2. ajouter `LearningDepth = essential | advanced` au modèle de contenu ;
3. construire le parcours Essentiel avec les six missions décrites ici, la mission 04 en deux pratiques courtes et le transfert en bonus ;
4. relier chaque mission aux unités avancées existantes ;
5. utiliser une seule progression ;
6. ne pas dupliquer les définitions communes ;
7. afficher un seul logiciel par défaut, avec comparaison à la demande ;
8. implémenter en premier le parcours vertical suivant :

```text
Mission 01
→ Mission 02
→ Mission 04 — ajouter/supprimer
→ Mission 05
→ Mission 06 — cœur
→ Bonus de transfert proposé
```

9. intégrer ensuite la mission 03 et les approfondissements de coupure/simplification de la mission 04 ;
10. vérifier que le passage Essentiel ↔ Avancé conserve l’état et la progression.
