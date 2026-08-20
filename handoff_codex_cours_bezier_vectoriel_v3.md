---
title: "Handoff Codex — Refonte du cours et de l’application sur les courbes de Bézier"
language: fr
status: "spécification consolidée v3 — architecture Essentiel / Avancé, ajout et suppression des nœuds"
learning_depths:
  - essential
  - advanced
default_learning_depth: essential
companion_documents:
  - parcours_essentiel_bezier_debutants_v3.md
scope:
  - apprentissage interactif de l’outil Plume
  - cours généraliste sur les courbes et chemins vectoriels
  - académie vectorielle fondée sur des laboratoires
  - comparaison Illustrator / Affinity / Figma
excluded:
  - Penpot
---

# Handoff Codex — Refonte du cours et de l’application sur les courbes de Bézier

## 0. Objet de ce document

Ce document consolide et réorganise l’intégralité des décisions, analyses et propositions formulées dans la conversation consacrée au cours et à l’application d’apprentissage des courbes de Bézier.

Il ne s’agit pas d’une transcription brute. Les répétitions ont été fusionnées, les contradictions ont été résolues et les contenus ont été redistribués dans une architecture exploitable par Codex.

Le résultat attendu est une refonte cohérente de l’application existante autour d’une seule surface plein écran **Apprendre**, accessible par une icône unique depuis le jeu.

Cette surface propose deux parcours lisibles :

1. **Essentiel — Parcours débutant** : apprendre le geste, corriger, fermer et construire des formes courantes ;
2. **Avancé — Géométrie, topologie et diagnostic** : comprendre les modèles, résoudre des problèmes complets et transférer les compétences entre logiciels.

Les anciens espaces **Apprentissage**, **Cours généraliste** et **Académie vectorielle** deviennent des types de contenu réutilisables à l’intérieur de ces parcours : démonstration, explication et laboratoire. Ils ne constituent plus trois destinations principales concurrentes.

La comparaison logicielle est désormais limitée à :

- **Adobe Illustrator** ;
- **Affinity**, dans son environnement vectoriel ;
- **Figma Design / Figma Draw**.

**Penpot doit être retiré de l’interface, du contenu, des tableaux et des exercices comparatifs.**

## 0.1 Décision complémentaire — deux parcours d’apprentissage

L’application doit désormais proposer deux parcours reposant sur un même graphe de connaissances :

1. **Essentiel** — parcours court recommandé aux débutants, centré sur le geste, la fermeture, le remplissage, la correction et le cœur à quatre nœuds ;
2. **Avancé** — version complète décrite dans le présent handoff, avec mathématiques, topologie, rendu, SVG, diagnostics, opérations constructives et comparaison ergonomique approfondie.

Le parcours Essentiel ne doit pas devenir un second cours copié et maintenu séparément. Il réutilise les mêmes concepts, validations, traductions logicielles et axes de compétence que le parcours Avancé.

Règles structurantes :

- **Essentiel est le parcours recommandé par défaut** au premier lancement ;
- Avancé reste accessible immédiatement, sans verrou ;
- la progression est partagée ;
- terminer une unité Essentiel crédite aussi les compétences correspondantes dans Avancé ;
- les détails supplémentaires apparaissent sous forme de blocs **Approfondir** ou d’unités liées ;
- le changement de parcours conserve le logiciel, la plateforme, le clavier, l’exercice courant et la progression ;
- les définitions communes ne doivent exister qu’une seule fois dans les données ;
- la comparaison exhaustive des trois logiciels est masquée par défaut en Essentiel, mais reste accessible avec **Comparer**.
- aucun QCM, aucune carte à associer et aucune question bloquante ne valide une compétence ;
- toute validation résulte d’un tracé, d’une modification, d’un diagnostic ou d’une réparation observable ;
- le transfert vers un second logiciel est recommandé, mais reste facultatif pour terminer Essentiel.

Le contenu détaillé du parcours court est fourni dans :

```text
parcours_essentiel_bezier_debutants_v3.md
```

---

# 1. Vision pédagogique et produit

## 1.1 Problème à résoudre

Les outils Plume d’Illustrator, d’Affinity et de Figma reposent tous sur des principes communs — points, segments, poignées de contrôle, tangentes et courbes de Bézier — mais ils donnent une impression sensiblement différente à l’usage.

Cette impression n’est pas superficielle. Les différences proviennent de plusieurs couches :

- le **modèle géométrique** utilisé par le logiciel ;
- la **topologie** de l’objet édité ;
- la typologie des nœuds et le couplage des poignées ;
- la façon de terminer ou fermer un tracé ;
- le calcul du remplissage sur un chemin ouvert ;
- le modèle de contour et d’apparence ;
- la machine à états de l’interface ;
- les raccourcis et quasi-modes clavier ;
- la profondeur d’édition ;
- le rôle historique du logiciel : illustration, PAO, design graphique ou interface produit.

Une pédagogie limitée à « cliquer ici dans Illustrator, puis cliquer là dans Figma » produit des automatismes fragiles. L’application doit au contraire enseigner une **intention géométrique universelle**, puis montrer comment cette intention se traduit dans le dialecte de chaque logiciel.

## 1.2 Principe directeur

> **Comprendre d’abord ce que l’on veut produire géométriquement, puis traduire cette intention dans Illustrator, Affinity ou Figma.**

Le contenu doit toujours distinguer :

1. l’intention ;
2. le geste ;
3. le résultat géométrique ;
4. le résultat visuel ;
5. la commande propre au logiciel ;
6. le risque ergonomique ;
7. la méthode de diagnostic et de récupération.

Exemple :

```text
Intention
Créer une cuspide dont les deux tangentes sont indépendantes.

Résultat géométrique
La poignée d’entrée et la poignée de sortie peuvent être orientées séparément.

Illustrator
Corner point avec poignées indépendantes ; modification avec Alt/Option ou l’outil Point d’ancrage.

Affinity
Sharp node ; conversion visible dans la barre contextuelle ou geste Alt/Option.

Figma
No mirroring dans l’édition vectorielle.
```

## 1.3 Public cible

Le cours doit pouvoir servir :

- aux étudiants découvrant le dessin vectoriel ;
- aux étudiants connaissant déjà un logiciel mais devant en utiliser un autre ;
- aux utilisateurs d’Illustrator qui trouvent Figma ou Affinity « étranges » ;
- aux utilisateurs de Figma qui doivent comprendre les chemins conventionnels ;
- aux enseignants qui souhaitent expliquer les concepts sans les enfermer dans un logiciel.

## 1.4 Résultats d’apprentissage globaux

À la fin du parcours, l’apprenant doit pouvoir :

- lire l’anatomie d’une courbe ;
- créer et corriger un segment droit, une courbe en C et une courbe en S ;
- distinguer un angle, une cuspide, un raccord tangent et un raccord symétrique ;
- comprendre le rôle du premier point lors de la fermeture ;
- distinguer terminer, laisser ouvert, fermer et remplir ;
- diagnostiquer une ouverture cachée par un remplissage ;
- comprendre la différence entre chemin, contour, surface et région ;
- utiliser les règles de remplissage et les chemins composés ;
- ajouter un nœud par subdivision sans altérer immédiatement la silhouette ;
- distinguer retrait avec raccord, suppression topologique, coupure et simplification ;
- construire une forme avec un nombre raisonnable de nœuds ;
- comparer un chemin ordonné et un réseau vectoriel ;
- passer d’Illustrator à Affinity ou Figma en traduisant l’intention ;
- expliquer les principaux compromis micro- et macro-ergonomiques de chaque logiciel ;
- reconnaître les grandes familles de courbes et splines ;
- construire, analyser et réparer une forme complexe.

---

# 2. Modèle conceptuel commun

## 2.1 Les quatre plans à ne jamais confondre

Chaque notion du cours doit être rattachée explicitement à l’un des quatre plans suivants.

| Plan | Question centrale | Exemples |
|---|---|---|
| **Mathématique** | Quelle courbe est calculée ? | Bézier quadratique, cubique, paramètre `t`, dérivée |
| **Géométrique et topologique** | Quels points, segments et connexions constituent l’objet ? | chemin ouvert, boucle, sous-chemin, réseau, branche |
| **Graphique et pictural** | Comment la géométrie est-elle peinte ? | remplissage, contour, jointure, région, opacité |
| **Interaction et ergonomie** | Comment l’utilisateur modifie-t-il l’objet ? | clic-glissé, `Alt`, mode Smart, entrée dans l’édition vectorielle |

Une partie importante des confusions vient du mélange de ces plans.

Exemples :

- **Sharp**, **Smooth**, **Smart**, **Mirror angle** et `Alt` ne sont pas des familles mathématiques de Bézier ;
- un chemin fermé est une propriété géométrique ou topologique ;
- un remplissage est une opération de peinture ;
- `Entrée`, `Échap`, `P` ou `Ctrl/Cmd+J` sont des commandes d’interface ;
- une symétrie globale de cœur n’est pas le miroir local des poignées d’un nœud.

## 2.2 Vocabulaire neutre recommandé

Le cours doit introduire un vocabulaire universel avant les noms propres aux logiciels.

| Terme neutre | Définition |
|---|---|
| **Nœud** | Point appartenant à la géométrie du chemin |
| **Segment** | Portion de chemin comprise entre deux nœuds |
| **Poignée d’entrée** | Contrôle la direction d’arrivée vers un nœud |
| **Poignée de sortie** | Contrôle la direction de départ depuis un nœud |
| **Tangente** | Direction instantanée de la courbe au voisinage d’un point |
| **Cuspide** | Nœud dont les deux tangentes peuvent être orientées indépendamment |
| **Raccord tangent** | Nœud dont les deux côtés partagent une direction de tangente |
| **Raccord symétrique** | Nœud dont les poignées sont alignées et de même longueur |
| **Point assisté** | Nœud ou courbe dont une partie du lissage est calculée par le logiciel |
| **Chemin ouvert** | Chaîne possédant deux extrémités distinctes |
| **Chemin fermé** | Boucle sans extrémités, incluant un segment de fermeture réel |
| **Sous-chemin** | Chaîne ou boucle contenue dans un même objet path/curve |
| **Réseau vectoriel** | Graphe de sommets et d’arêtes pouvant comporter des branches |
| **Région** | Surface fermée détectée dans une géométrie ou un réseau |
| **Contour** | Bande peinte autour du chemin géométrique |
| **Remplissage** | Peinture appliquée à une surface considérée comme intérieure |
| **Chemin composé** | Ensemble de sous-chemins dont les interactions créent surfaces et trous |

## 2.3 Terminer, laisser ouvert, fermer et remplir

Ces quatre actions doivent être séparées dans toute l’application.

### Terminer le tracé

On cesse d’ajouter des segments.

### Laisser ouvert

Le premier et le dernier nœud restent deux extrémités différentes.

```text
●────────────────●
début            fin
```

### Fermer géométriquement

Un vrai segment relie l’extrémité active au point de fermeture.

```text
●────────────────●
└────────────────┘
```

Conséquences :

- il n’y a plus de caps d’extrémité ;
- le contour suit aussi le segment de fermeture ;
- le dernier et le premier segment se rencontrent sur un nœud commun ;
- la géométrie et la topologie de l’objet ont changé.

### Remplir

Le logiciel calcule une surface intérieure et applique une peinture. Une surface peut parfois être remplie sans que le chemin soit réellement fermé.

C’est précisément le cas d’Illustrator et d’Affinity dans certaines configurations, contrairement à une simple chaîne ouverte dans Figma.

## 2.4 Miroir local et symétrie globale

Deux notions doivent être enseignées séparément.

### Couplage local des poignées

```text
←────────●────────→
```

Il concerne les deux poignées d’un même nœud.

### Symétrie globale d’une forme

```text
moitié gauche │ moitié droite
              │
          axe de symétrie
```

Elle concerne deux parties différentes de la forme.

Une poignée miroir ne produit pas automatiquement un cœur symétrique. La méthode de construction la plus sûre pour une forme parfaitement symétrique consiste souvent à dessiner une moitié, la dupliquer, la réfléchir puis joindre les extrémités.

---


## 2.5 Ajouter, supprimer, couper et simplifier

L’ajout ou la suppression d’un nœud ne doit pas être enseigné comme une simple variation du nombre de points. Chaque commande possède un résultat géométrique et topologique distinct.

### Ajouter un nœud : subdiviser un segment

Lorsqu’un nœud est ajouté sur un segment existant, l’opération correcte consiste à remplacer ce segment par deux segments décrivant exactement la même courbe.

```text
Avant
P0 ╭────────────────────╮ P3

Après
P0 ╭──────────●─────────╮ P3
              B(t)
```

Au moment de l’insertion :

- le nombre de nœuds augmente de `1` ;
- le nombre de segments augmente de `1` ;
- la topologie de la chaîne est subdivisée ;
- la silhouette doit rester inchangée ;
- les nouvelles poignées sont recalculées.

Pour une Bézier cubique, cette opération peut être réalisée exactement par De Casteljau. Le point ajouté correspond à une valeur `t` du segment et les deux nouvelles cubiques reconstituent exactement la cubique originale.

Le point n’ajoute donc aucune information visuelle tant qu’il n’est pas déplacé ou que ses poignées ne sont pas modifiées. Il ajoute cependant un nouveau degré de liberté d’édition.

### Retirer un nœud et raccorder ses voisins

```text
A ───── B ───── C
        retirer B

A ───────────── C
```

Cette opération conserve la connexion entre les voisins de `B`, mais remplace généralement deux segments par un seul.

Deux segments cubiques quelconques ne sont pas, en général, représentables exactement par une seule cubique. Le logiciel doit choisir de nouvelles poignées ou réutiliser certaines tangentes. La silhouette peut donc changer.

Même si `B` provenait initialement d’une subdivision exacte, l’application ne doit pas promettre que sa suppression restituera toujours exactement le segment d’origine : les logiciels ne conservent pas nécessairement la provenance mathématique du point, et la courbe a pu être modifiée entre-temps. **Annuler** reste l’inverse exact de l’ajout dans l’historique utilisateur.

### Couper ou ouvrir au niveau d’un nœud

Couper ne signifie pas retirer et raccorder. La connexion est rompue et le nœud peut être dupliqué en deux extrémités coïncidentes.

```text
Avant
A ───── B ───── C

Après coupure
A ───── B    B ───── C
        fin  début
```

Conséquences possibles :

- un chemin fermé devient ouvert ;
- des caps apparaissent ;
- une région remplie disparaît ;
- le nombre de composantes ou d’extrémités change ;
- dans un réseau, plusieurs arêtes ou régions peuvent être affectées.

### Supprimer et lisser, ou simplifier

Une commande de type **Delete and heal**, **Simplify** ou **Smooth Curve** retire des points puis calcule une approximation plus simple.

Elle doit être évaluée avec :

- une tolérance de déviation ;
- la préservation des cuspides importantes ;
- la conservation de l’état ouvert ou fermé ;
- la conservation des régions et trous ;
- la qualité à l’échelle d’usage, pas seulement au zoom maximal.

Cette opération peut modifier aussi les poignées de points voisins. Elle ne doit jamais être présentée comme une suppression purement topologique.

### Cas des extrémités et des branches

- retirer l’extrémité d’un chemin ouvert raccourcit le chemin ;
- retirer un nœud interne d’une chaîne peut raccorder ses deux voisins ;
- retirer un nœud d’une boucle doit conserver ou rompre la boucle selon la commande choisie ;
- retirer un sommet de degré supérieur à `2` dans un réseau Figma peut supprimer plusieurs arêtes et modifier plusieurs régions ; il n’existe pas toujours une manière unique de « guérir » une branche.

### Vocabulaire neutre à utiliser dans l’application

```text
Ajouter un nœud
Retirer et raccorder
Couper ici
Supprimer du réseau
Supprimer et lisser
Simplifier le tracé
```

Éviter un bouton générique **Supprimer le point** lorsque plusieurs sémantiques sont disponibles.

---

# 3. Nouvelle architecture de l’application

## 3.1 Deux parcours, une seule surface Apprendre

Le choix du parcours et le type de contenu ne doivent pas former deux navigations concurrentes.

```text
Apprendre
├── Essentiel — Parcours débutant
└── Avancé — Géométrie, topologie et diagnostic

Types de contenu internes
Démonstration | Explication | Laboratoire
```

Le mode Essentiel propose un parcours rapide composé de six missions et d’un bonus de transfert. Il sélectionne, condense et relie des démonstrations, explications et laboratoires.

Le mode Avancé expose l’architecture complète :

- treize micro-leçons ;
- onze chapitres ;
- douze laboratoires ;
- diagnostic initial ;
- évaluation finale ;
- matrices de transfert et analyses ergonomiques.

### Règle de non-duplication

Une notion ne doit pas être réécrite dans deux bases indépendantes.

Exemple recommandé :

```text
concept.handles.direction
├── bloc core — explication courte et manipulation
├── bloc software — traduction Illustrator / Affinity / Figma
└── bloc deep-dive — tangente, dérivée et continuité
```

### Nommage visible

Utiliser :

```text
Essentiel
Avancé
Approfondir
Comparer
```

Éviter :

```text
Facile
Novice
Débutant faible
Contenu verrouillé
```

## 3.2 Les trois types de contenu

### 1. Démonstration — Atelier du geste

Fonction : apprendre à manipuler et anticiper les gestes fondamentaux.

Caractéristiques :

- micro-leçons interactives ;
- peu de texte long ;
- visualisation immédiate ;
- objectifs courts ;
- erreurs volontaires à diagnostiquer ;
- traduction rapide dans les trois logiciels.

Question traitée :

> **Que produit mon geste sur les points, les poignées et les segments ?**

### 2. Explication — Comprendre le vectoriel

Fonction : expliquer les mathématiques, le rendu, la topologie, les familles de courbes et les modèles logiciels.

Caractéristiques :

- textes structurés ;
- diagrammes ;
- animations ;
- formules expliquées visuellement ;
- comparatifs ;
- glossaire ;
- mini-simulations.

Question traitée :

> **Pourquoi les courbes et les outils se comportent-ils ainsi ?**

### 3. Laboratoire — Construire et diagnostiquer

Fonction : résoudre des problèmes complets et transférer les compétences.

Caractéristiques :

- laboratoires ;
- formes à produire ;
- contraintes ;
- diagnostics ;
- comparaison entre logiciels ;
- évaluation progressive.

Question traitée :

> **Comment choisir une stratégie, construire proprement, diagnostiquer et réparer ?**

## 3.3 Ce qui doit disparaître ou changer

L’ancienne interface séparait notamment :

- `Cours` avec un compteur du type `0 / 9` ;
- `Académie` avec un compteur du type `0 / 12` ;
- `Niveaux` avec un compteur du type `0 / 16` ;
- `Évaluation` avec un compteur du type `0 / 1` ;
- `Parcours recommandé`, annoncé comme onze étapes et `0 / 38 unités`.

La nouvelle structure doit éviter cette fragmentation.

- **Niveaux** ne doit plus être une quatrième catégorie indépendante.
- **Essentiel / Avancé** désigne les deux parcours visibles de la page Apprendre.
- **Parcours recommandé** devient la séquence Essentiel, pas une destination supplémentaire.
- **Évaluation** devient un jalon intégré au parcours et à l’Académie.

## 3.4 Progression par compétences

Ne pas se limiter à un compteur du type `0 / 38 unités`.

Afficher six axes de progression :

| Compétence | Mesure |
|---|---|
| **Geste** | clic, glissement, poignées, modificateurs |
| **Continuité** | angles, tangentes, raccords, courbure |
| **Topologie** | ouverture, fermeture, jonction, sous-chemins |
| **Peinture** | contours, remplissages, trous, régions |
| **Construction** | booléens, symétrie, offsets, simplification |
| **Transfert** | passage entre Illustrator, Affinity et Figma |

L’utilisateur peut ainsi être avancé en geste mais encore faible en topologie ou en transfert.

La progression par parcours est affichée séparément :

```text
Essentiel : 4 / 7 missions
Avancé : 4 / 35 unités acquises ou amorcées
```

La progression Avancé doit inclure les acquis obtenus dans Essentiel.

## 3.5 Structure commune d’une leçon

Chaque leçon ou laboratoire doit pouvoir être décrit avec les champs suivants :

```text
Titre
Intention universelle
Profondeur
Prérequis
Concepts
Démonstration neutre
Geste attendu
Résultat géométrique attendu
Résultat visuel attendu
Variante Illustrator
Variante Affinity
Variante Figma
Erreurs fréquentes
Méthode de diagnostic
Méthode de récupération
Exercice guidé
Exercice contraint
Exercice de transfert
Critères de validation
Blocs Approfondir
Captures à ajouter
Références
```

La rubrique **Geste attendu** ne doit jamais remplacer **Résultat géométrique attendu**.

## 3.6 Parcours Essentiel recommandé

Le mode Essentiel comporte :

| Nº | Mission | Résultat concret |
|---:|---|---|
| 01 | Lire et tracer | Ligne et première courbe |
| 02 | Piloter les poignées | Courbes en C et en S |
| 03 | Créer des angles et des raccords | Cuspide et tangence |
| 04A | Corriger avec les nœuds existants | Poignées, position et type de raccord |
| 04B | Ajouter ou retirer un nœud | Subdivision et retrait avec connexion conservée |
| 05 | Ouvrir, fermer, remplir | Topologie et apparence |
| 06 | Construire un cœur | Benchmark à quatre nœuds |
| Bonus | Transférer | Réparation dans un second logiciel ou dans le simulateur |

Chaque mission suit :

```text
Observer
→ comprendre une idée
→ essayer
→ diagnostiquer une erreur
→ valider
→ refaire sans guide ou sur une variante
→ approfondir en option
```

Le document `parcours_essentiel_bezier_debutants_v3.md` contient les textes courts, exercices, validations, traductions et critères d’acceptation correspondants.

---
# 4. Partie I — Apprentissage : Atelier du geste

## Vue d’ensemble

Treize micro-leçons sont recommandées.

| Nº | Leçon | Compétence principale |
|---:|---|---|
| 01 | Lire une courbe | Reconnaître nœuds, segments et poignées |
| 02 | Clic et clic-glissé | Produire une ligne ou une courbe |
| 03 | Orientation et longueur | Comprendre l’action des poignées |
| 04 | Courbes en C et en S | Anticiper le sens des glissements |
| 05 | Angle, continuité et cuspide | Distinguer les comportements de nœuds |
| 06 | Poignées indépendantes, alignées et symétriques | Comprendre le couplage local |
| 07 | Corriger pendant le dessin | Déplacer un point et modifier une poignée |
| 08 | Ajouter, supprimer, couper ou simplifier | Modifier le nombre de nœuds sans confondre géométrie et topologie |
| 09 | Terminer, laisser ouvert et fermer | Distinguer les actions topologiques |
| 10 | Premier point et couture finale | Anticiper le dernier segment |
| 11 | Chemin, contour et remplissage | Séparer géométrie et apparence |
| 12 | Économie de nœuds | Construire une forme stable |
| 13 | Le cœur de référence | Mobiliser et comparer les compétences |

## 4.1 Leçon 01 — Lire une courbe

### Concepts

- point d’extrémité ;
- point interne ;
- segment ;
- poignée d’entrée ;
- poignée de sortie ;
- polygone de contrôle ;
- chemin ouvert ;
- chemin fermé.

### Interaction proposée

Afficher une courbe sans légende. L’apprenant doit identifier :

- le premier nœud ;
- le dernier nœud ;
- la poignée qui agit sur le début du segment sélectionné ;
- la poignée qui agit sur la fin ;
- les éléments qui appartiennent réellement à la courbe.

### Erreur à corriger

> « La courbe passe par les extrémités des poignées. »

Les points de contrôle attirent la courbe ; les extrémités des poignées ne sont normalement pas traversées.

## 4.2 Leçon 02 — Clic et clic-glissé

### Gestes fondamentaux

```text
clic
→ point sans poignée

clic-glissé
→ point doté de poignées
```

Le premier segment n’apparaît qu’après la création d’un deuxième point.

### Variantes logicielles

- Illustrator : Plume `P` ;
- Affinity : Pen Tool `P`, vérifier qu’il est en **Pen Mode** ;
- Figma : Pen `P`.

Le même geste de base existe dans les trois logiciels, mais Affinity peut rester en Smart, Polygon ou Line Mode, ce qui modifie fortement le résultat.

## 4.3 Leçon 03 — Orientation et longueur

Séparer deux paramètres :

- **orientation de la poignée** : direction initiale de la tangente ;
- **longueur de la poignée** : influence exercée sur la forme du segment.

L’application doit permettre de verrouiller alternativement :

- l’angle ;
- la longueur ;
- le nœud ;
- l’autre poignée.

L’objectif est de montrer qu’une poignée ne « déplace pas toute la courbe » uniformément.

## 4.4 Leçon 04 — Courbes en C et en S

Faire expérimenter le sens des glissements.

```text
Glissements orientés de manière opposée
→ courbe en C

Glissements orientés dans le même sens général
→ courbe en S
```

L’exercice doit demander :

- une courbe en C ;
- une courbe en S ;
- une courbe présentant une inflexion imposée ;
- la correction d’une courbe dont les poignées ont été inversées.

## 4.5 Leçon 05 — Angle, continuité et cuspide

Introduire la taxonomie neutre suivante :

| Terme neutre | Description |
|---|---|
| Point sans poignées | Deux segments droits possibles |
| Cuspide | Poignées présentes mais indépendantes |
| Point tangent | Poignées collinéaires |
| Point symétrique | Poignées collinéaires et de même longueur |
| Point assisté | Lissage ou poignées calculés par le logiciel |

Traduction :

| Neutre | Illustrator | Affinity | Figma |
|---|---|---|---|
| Indépendant | Corner point avec poignées indépendantes | Sharp | No mirroring |
| Tangent | Smooth point | Smooth | Mirror angle |
| Symétrique | Pas de type persistant principal séparé | Réglage gestuel, pas un type principal séparé | Mirror angle and length |
| Assisté | Outil Courbure ou lissage, sans équivalent exact de type de nœud | Smart | Pas d’équivalent exact |

## 4.6 Leçon 06 — Poignées indépendantes, alignées et symétriques

Cette leçon remplace l’ancien intitulé trop vague **Miroirs**.

```text
Poignées indépendantes

↙       ●       →


Poignées alignées, longueurs libres

←───────●────────────→


Poignées alignées et symétriques

←────────●────────→
```

Message pédagogique :

> L’alignement crée une continuité tangentielle visuelle. L’égalité de longueur ajoute une contrainte supplémentaire.

Un point lisse ne nécessite pas automatiquement deux poignées de même longueur.

## 4.7 Leçon 07 — Corriger pendant le dessin

Exercices :

- déplacer le dernier nœud sans recommencer ;
- modifier une poignée avant le point suivant ;
- casser une poignée ;
- reprendre le segment précédent ;
- annuler la dernière action ;
- comparer correction immédiate et correction après coup.

Introduire les quasi-modes :

- `Alt` ou `Option` ;
- `Shift` ;
- `Ctrl` ou `Cmd` ;
- `Espace`.

Le rôle exact varie selon le logiciel, mais l’intention doit rester stable.


## 4.8 Leçon 08 — Ajouter, supprimer, couper ou simplifier

Cette leçon doit faire manipuler quatre commandes qui peuvent toutes sembler « enlever ou ajouter un point », mais n’ont pas le même résultat.

### Expérience 1 — insertion exacte

1. Afficher une courbe et une copie fantôme superposée.
2. Ajouter un nœud sur un segment.
3. Vérifier que le nombre de segments augmente sans écart visuel.
4. Déplacer ensuite le nouveau nœud pour créer une nouvelle décision locale.

Le moteur doit valider séparément :

```text
nodeCountDelta = +1
segmentCountDelta = +1
shapeDeviationBeforeEdit ≤ toleranceInsertion
```

### Expérience 2 — retrait avec raccord

Supprimer un nœud interne tout en conservant la connexion entre ses voisins.

Afficher :

- l’écart de silhouette ;
- les nouvelles tangentes ;
- l’état ouvert ou fermé ;
- le maintien ou la perte des régions.

### Expérience 3 — coupure

Couper au même emplacement sur une copie de la forme. L’étudiant doit constater que le nombre d’extrémités change alors que les deux points de coupure peuvent rester visuellement superposés.

### Expérience 4 — suppression et lissage

Retirer plusieurs points d’un tracé irrégulier avec une commande de simplification, puis comparer :

- nombre de points ;
- déviation maximale ;
- conservation des cuspides ;
- régularité de la courbure.

### Traduction logicielle rapide

| Intention | Illustrator | Affinity | Figma |
|---|---|---|---|
| Insérer | `+` ou Plume en ajout automatique | Node Tool, clic sur le segment | `Entrée`, `P`, clic sur l’arête |
| Retirer et raccorder | `-` ou Remove selected anchor points | Delete/Retour arrière ou Delete Node | Delete and heal `Shift + Delete` pour une reconstruction lissée |
| Couper | Cut path / Ciseaux | Break Curve | Cut `X` |
| Simplifier | Object > Path > Simplify | Smooth Curve | Simplify vector ou Delete and heal |

### Erreurs à diagnostiquer

- la silhouette bouge dès l’insertion ;
- le chemin est ouvert alors que l’utilisateur voulait seulement retirer un nœud ;
- une région disparaît après suppression ;
- un algorithme de simplification efface une cuspide utile ;
- l’utilisateur ajoute plusieurs points avant d’essayer les poignées existantes ;
- dans Figma, l’utilisateur prolonge involontairement une branche depuis le point inséré ;
- dans Illustrator, le curseur passe de `+` à `-` sans que l’utilisateur l’ait anticipé.

Message central :

> **L’insertion peut conserver exactement la courbe ; la suppression exige de choisir entre raccord, coupure et approximation.**

## 4.9 Leçon 09 — Terminer, laisser ouvert et fermer

L’application doit imposer les trois termes distincts.

### Exercice 1

Terminer un tracé sans le fermer.

### Exercice 2

Fermer pendant le dessin.

### Exercice 3

Terminer, puis fermer après coup.

### Exercice 4

Identifier les caps d’un chemin ouvert.

### Exercice 5

Rouvrir un chemin fermé.

Ne jamais considérer `Échap`, `Entrée`, une désélection ou un remplissage visible comme une preuve universelle de fermeture.

## 4.10 Leçon 10 — Premier point et couture finale

Le premier point peut contenir une poignée qui ne deviendra utile qu’au moment du dernier segment.

### Départ par clic simple

```text
●
```

Aucune poignée d’arrivée n’est préparée. La fermeture tend naturellement vers une cuspide ou demande une correction.

### Départ par clic-glissé

```text
←──────●──────→
```

Une poignée contrôle le premier segment ; l’autre peut contrôler l’arrivée finale.

L’apprenant doit produire :

- une couture préparée dès le premier geste ;
- une couture corrigée après fermeture ;
- une forme dont la fermeture est volontairement située sur une cuspide ;
- une forme dont la fermeture est située au milieu d’une zone lisse.

## 4.11 Leçon 11 — Chemin, contour et remplissage

Afficher simultanément trois couches activables :

```text
géométrie réelle
contour visible
surface remplie
```

Inclure un chemin volontairement ouvert.

Résultat attendu :

- Illustrator peut afficher un remplissage sur un chemin ouvert ;
- Affinity peut afficher un remplissage pendant ou après le tracé d’une courbe ouverte selon ses options ;
- Figma ne remplit pas une simple chaîne ouverte qui ne délimite aucune région fermée.

Le remplissage ne doit donc jamais être utilisé comme preuve universelle de fermeture.

## 4.12 Leçon 12 — Économie de nœuds

Comparer trois versions d’une même forme :

- trop peu de nœuds ;
- nombre adéquat ;
- trop de nœuds.

Critères :

- fidélité ;
- régularité ;
- absence d’inflexions parasites ;
- facilité d’édition ;
- stabilité lors de l’agrandissement ;
- lisibilité du polygone de contrôle.

Règle :

> Chaque nœud doit correspondre à une décision géométrique identifiable.

Il ne faut pas enseigner « moins de nœuds est toujours mieux » comme une règle absolue.

## 4.13 Leçon 13 — Le cœur de référence

Le cœur est le premier benchmark complet. Il révèle :

- cuspides ;
- lobes continus ;
- rôle du premier point ;
- fermeture ;
- couture ;
- symétrie ;
- économie de nœuds ;
- remplissage ;
- raccourcis ;
- différences de modèle logiciel.

Le protocole détaillé se trouve au chapitre 8.

## Sous-ensemble affiché en mode Essentiel

Le parcours court ne présente pas les treize leçons comme une liste préalable. Il les regroupe en six missions :

| Mission Essentiel | Leçons avancées réutilisées |
|---|---|
| Lire et tracer | 01–02 |
| Piloter les poignées | 03–04 |
| Angles et raccords | 05–06 |
| Ajouter, supprimer et corriger | 07–08 et 12 |
| Ouvrir, fermer, remplir | 09–11 |
| Construire un cœur | 13 |

Les leçons avancées restent les sources détaillées. Le mode Essentiel affiche leurs blocs `core`, dans un ordre plus direct et avec moins de paramètres visibles.

---

# 5. Partie II — Cours généraliste : comprendre le vectoriel

## Vue d’ensemble

Onze chapitres sont recommandés.

| Nº | Chapitre |
|---:|---|
| 01 | Histoire et représentation vectorielle |
| 02 | Anatomie mathématique |
| 03 | Familles de courbes de Bézier et splines voisines |
| 04 | Algorithme de De Casteljau |
| 05 | Paramètre, vitesse et longueur d’arc |
| 06 | Tangente, courbure et continuités |
| 07 | Zoom, tessellation et rasterisation |
| 08 | Grammaire des chemins et SVG |
| 09 | Topologie des chemins et réseaux |
| 10 | Chemin, contour, remplissage et régions |
| 11 | Implémentations et ergonomie des logiciels |

## Fiches théoriques affichées en mode Essentiel

Le mode Essentiel expose cinq fiches courtes, intégrées au flux des missions :

1. **Qu’est-ce qu’une courbe de Bézier ?** — extrémités, contrôles et vectoriel ;
2. **Pourquoi les poignées fonctionnent-elles ainsi ?** — direction et influence ;
3. **Chemin, contour et remplissage** — géométrie et apparence ;
4. **Pourquoi les logiciels semblent-ils différents ?** — outils, modes et profondeur ;
5. **Pourquoi ajouter et supprimer ne sont-ils pas symétriques ?** — subdivision exacte, raccord et approximation.

Ces fiches sont des vues condensées des chapitres avancés. Elles ne doivent pas créer une seconde version divergente des définitions.

## 5.1 Chapitre 01 — Histoire et représentation vectorielle

### Contenu

- Pierre Bézier ;
- Paul de Casteljau ;
- CAO automobile ;
- description mathématique contre grille de pixels ;
- courbe paramétrique ;
- contrôle par un petit nombre de points ;
- approximation et interchangeabilité ;
- distinction entre vecteur mathématique et graphisme vectoriel.

### Message central

Le vectoriel n’est pas une image « déjà infinie ». Le document conserve une description géométrique, qui est réévaluée puis rasterisée pour l’écran, l’impression ou l’export.

## 5.2 Chapitre 02 — Anatomie mathématique

### Formule générale

\[
B(t)=\sum_{i=0}^{n}\binom{n}{i}(1-t)^{n-i}t^iP_i,
\qquad 0\leq t\leq1
\]

### Contenu

- points de contrôle ;
- degré ;
- polygone de contrôle ;
- fonctions de Bernstein ;
- influence de chaque point ;
- enveloppe convexe ;
- invariance affine ;
- extrémités appartenant à la courbe ;
- points intermédiaires attirant la courbe sans être nécessairement traversés.

L’interface doit permettre d’activer et désactiver visuellement chaque contribution.

## 5.3 Chapitre 03 — Différents types de courbes de Bézier

Ce chapitre doit devenir une vraie taxonomie.

### Bézier linéaire — degré 1

Deux points :

\[
B(t)=(1-t)P_0+tP_1
\]

C’est un segment droit.

### Bézier quadratique — degré 2

Trois points :

\[
B(t)=(1-t)^2P_0+2(1-t)tP_1+t^2P_2
\]

Caractéristiques :

- deux extrémités ;
- un point de contrôle ;
- une seule influence interne ;
- commandes SVG `Q` et `T`.

### Bézier cubique — degré 3

Quatre points :

\[
B(t)=(1-t)^3P_0+
3(1-t)^2tP_1+
3(1-t)t^2P_2+
t^3P_3
\]

Caractéristiques :

- deux extrémités ;
- deux points de contrôle ;
- contrôle séparé des tangentes de départ et d’arrivée ;
- modèle le plus directement exposé par les poignées des outils Plume ;
- commandes SVG `C` et `S`.

### Bézier de degré supérieur

Une courbe de degré `n` utilise `n + 1` points de contrôle.

À montrer :

- contrôle de plus en plus global ;
- complexité accrue ;
- intérêt limité dans les éditeurs courants ;
- avantage fréquent de la subdivision en segments de plus faible degré.

### Bézier rationnelle

Chaque point de contrôle reçoit un poids.

À illustrer :

- poids faible ;
- poids égal ;
- poids fort ;
- représentation exacte de certaines coniques ;
- différence entre approximation polynomiale d’un cercle et représentation rationnelle.

### Polybézier ou courbe composée

Une forme d’illustration n’est généralement pas une seule Bézier de degré élevé. Elle est composée de plusieurs segments, souvent cubiques.

```text
segment 1 → segment 2 → segment 3 → segment 4
```

Le problème principal devient alors la qualité des raccords.

### Familles voisines à distinguer

| Élément | Nature |
|---|---|
| Arc elliptique | Primitive géométrique distincte |
| Courbe de Hermite | Formulation utilisant positions et tangentes |
| Catmull–Rom | Spline interpolante passant par ses points |
| B-spline | Famille à contrôle local |
| NURBS | B-spline rationnelle non uniforme |
| Sharp / Smooth / Smart | Contraintes ou comportements d’éditeur, pas familles mathématiques |

## 5.4 Chapitre 04 — Algorithme de De Casteljau

### Contenu

- interpolations linéaires successives ;
- construction d’un point pour une valeur de `t` ;
- stabilité numérique ;
- subdivision exacte ;
- courbes gauche et droite ;
- calcul géométrique de tangentes ;
- relation entre interpolation et subdivision.

### Interaction

Un curseur `t` doit animer :

1. le premier niveau d’interpolation ;
2. le deuxième niveau ;
3. le point final ;
4. les deux sous-courbes obtenues par subdivision.

### Insertion exacte d’un nœud dans une cubique

Pour une cubique de points de contrôle `P0`, `P1`, `P2`, `P3`, choisir le paramètre `t` et calculer :

```text
P01  = lerp(P0, P1, t)
P12  = lerp(P1, P2, t)
P23  = lerp(P2, P3, t)
P012 = lerp(P01, P12, t)
P123 = lerp(P12, P23, t)
P    = lerp(P012, P123, t)
```

Le point inséré est `P = B(t)`.

Les deux nouvelles cubiques sont :

```text
courbe gauche : P0, P01, P012, P
courbe droite : P, P123, P23, P3
```

Leur réunion décrit exactement la courbe d’origine. Cette démonstration doit être reliée directement à la commande **Ajouter un nœud** du cours pratique.

### Pourquoi la suppression n’est pas l’opération inverse générale

Après modification des deux sous-courbes, reconstruire une seule cubique nécessite un ajustement de courbe. Même sans modification visible, l’éditeur ne conserve pas nécessairement la valeur `t` et les données de provenance de la subdivision.

Le chapitre doit donc distinguer :

- **subdivision exacte** ;
- **réduction ou fusion exacte**, possible seulement dans certains cas ;
- **curve fitting**, approximation d’une courbe plus simple ;
- **undo**, restauration exacte de l’état historique.

## 5.5 Chapitre 05 — Paramètre, vitesse et longueur d’arc

### Contenu

- `t` progresse de 0 à 1 ;
- `t` n’est pas une distance ;
- progression uniforme de `t` et vitesse non uniforme ;
- vitesse paramétrique ;
- longueur d’arc ;
- approximation numérique ;
- tables de correspondance distance/paramètre ;
- reparamétrisation ;
- animation à vitesse constante ;
- différence entre milieu paramétrique et milieu géométrique.

### Démonstration

Comparer :

```text
t avance uniformément
→ distance parcourue généralement non uniforme
```

et :

```text
distance avance uniformément
→ t doit être réévalué
```

## 5.6 Chapitre 06 — Tangente, courbure et continuités

Ce chapitre doit devenir central.

### Continuités géométriques

- `G0` : les segments se touchent ;
- `G1` : les tangentes ont la même direction ;
- `G2` : la courbure évolue continûment.

### Continuités paramétriques

- `C0` : même position ;
- `C1` : même première dérivée ;
- `C2` : même seconde dérivée.

### Traduction vers l’interface

- poignées non alignées : raccord anguleux ;
- poignées alignées : raccord visuellement tangent, souvent `G1` ;
- poignées alignées avec longueurs correctement proportionnées : possibilité d’une continuité paramétrique plus forte ;
- Smart ou lissage automatique : assistance, pas garantie universelle d’un niveau mathématique précis.

Ne pas écrire :

> « Des poignées alignées donnent toujours une continuité C1. »

Elles garantissent surtout une direction commune ; la continuité `C1` dépend aussi de la magnitude des dérivées et de la paramétrisation.

## 5.7 Chapitre 07 — Zoom, tessellation et rasterisation

### Contenu

- équation ou points conservés dans le document ;
- approximation géométrique ;
- tessellation adaptative ;
- critère de platitude ;
- anticrénelage ;
- couverture des pixels ;
- aperçu pixel ;
- différence entre rendu écran, export et impression.

### Expérience

À fort zoom, montrer successivement :

1. la courbe mathématique ;
2. son approximation géométrique ;
3. la couverture de la grille de pixels ;
4. l’anticrénelage.

## 5.8 Chapitre 08 — Grammaire des chemins et SVG

| Commande | Rôle |
|---|---|
| `M` | déplacer le point courant |
| `L` | ligne |
| `H`, `V` | ligne horizontale ou verticale |
| `Q` | Bézier quadratique |
| `T` | quadratique lissée implicite |
| `C` | Bézier cubique |
| `S` | cubique lissée implicite |
| `A` | arc elliptique |
| `Z` | fermer le sous-chemin |

À couvrir :

- coordonnées absolues et relatives ;
- réflexion implicite dans `S` et `T` ;
- ordre des commandes ;
- sens du sous-chemin ;
- compatibilité structurelle pour le morphing ;
- un élément `path` contenant plusieurs sous-chemins ;
- différence entre fermer visuellement un remplissage et utiliser réellement `Z`.

## 5.9 Chapitre 09 — Topologie des chemins et réseaux

### Contenu

- chaîne ouverte ;
- boucle fermée ;
- sous-chemin ;
- chemin composé ;
- réseau ;
- branche ;
- cycle ;
- région ;
- orientation ;
- auto-intersection.

### Comparaison fondamentale

```text
Illustrator et Affinity
modèle principalement ordonné

A → B → C → D
```

```text
Figma
réseau pouvant comporter des branches

        C
        │
A ───── B ───── D
```

Dans Figma, une chaîne active peut être connectée à un autre sommet existant, pas uniquement à son point initial. Un réseau peut rester globalement ouvert tout en contenant une boucle locale remplissable.

## 5.10 Chapitre 10 — Chemin, contour, remplissage et régions

### Contenu

- remplissage ;
- contour ;
- fermeture implicite du remplissage ;
- caps ;
- jointures ;
- limite d’onglet ;
- alignement intérieur, centré ou extérieur ;
- contours multiples ;
- largeur variable ;
- contour vectorisé ;
- chemin composé ;
- règles `nonzero` et `evenodd` ;
- région de réseau ;
- peinture dynamique ;
- opérations booléennes.

### Message central

```text
Fermer le chemin
≠
calculer une surface remplie
≠
dessiner un contour
```

## 5.11 Chapitre 11 — Implémentations et ergonomie

Analyser :

- modèle d’objet ;
- typologie des points ;
- machine à états ;
- barre contextuelle ;
- profondeur d’édition ;
- raccourcis ;
- quasi-modes ;
- premier point ;
- fermeture ;
- remplissage d’un chemin ouvert ;
- réparation ;
- export.

La question n’est pas « quel logiciel est le meilleur ? », mais :

> **Quelle intention universelle faut-il traduire dans le dialecte de chaque logiciel ?**

---

# 6. Partie III — Académie vectorielle

## 6.1 Règle commune des laboratoires

Chaque laboratoire possède exactement trois étapes :

1. **Guidé** — reproduction expliquée ;
2. **Contraint** — objectif avec restrictions ;
3. **Transfert** — même problème dans un autre logiciel ou sans indications.

Le compteur `0 / 3` devient ainsi cohérent et stable.

## 6.2 Cycle A — Maîtrise des courbes

| Nº | Laboratoire | Travail |
|---:|---|---|
| 01 | Tangentes et poignées | Orientation, longueur, couplage |
| 02 | Courbes en C et en S | Rythme et points d’inflexion |
| 03 | Cercle et ellipse | Quatre nœuds, approximation, régularité |
| 04 | Le cœur | Cuspides, lobes, fermeture et symétrie |

## 6.3 Cycle B — Chirurgie des chemins

| Nº | Laboratoire | Travail |
|---:|---|---|
| 05 | Ouvrir, reprendre et fermer | Extrémités, couture, reprise |
| 06 | Couper et joindre | Segments, nœuds coïncidents, raccords |
| 07 | Ajouter, supprimer et économiser les nœuds | Subdivision, raccord, coupure et simplification |
| 08 | Contours | Caps, jointures, pointillés, développement |

## 6.4 Cycle C — Construction et transfert

| Nº | Laboratoire | Travail |
|---:|---|---|
| 09 | Trous et chemins composés | Sens, `nonzero`, `evenodd`, régions |
| 10 | Construction de formes | Booléens, Shape Builder, Paint, Flood Fill |
| 11 | Offsets et géométrie problématique | Marges, auto-intersections, disparition |
| 12 | Certification tri-logicielle | Production et diagnostic dans deux ou trois outils |

## 6.5 Sous-ensemble de l’Académie en mode Essentiel

Le débutant n’a pas besoin de parcourir immédiatement les douze laboratoires. Le parcours court mobilise trois expériences :

1. **Courbes en C et en S** — dérivé du laboratoire 02 ;
2. **Cœur à quatre nœuds** — dérivé du laboratoire 04 ;
3. **Diagnostic et transfert** — sélection d’erreurs issues des laboratoires 05, 07, 09 et 12.

Chaque expérience Essentiel crédite les mêmes axes de compétence que les laboratoires avancés associés.

## 6.6 Détail du laboratoire 01 — Tangentes et poignées

### Étape guidée

- orienter une poignée ;
- modifier sa longueur ;
- observer la tangente ;
- comparer poignées indépendantes et alignées.

### Étape contrainte

Reproduire une courbe imposée avec exactement deux nœuds.

### Étape transfert

Créer le même raccord dans deux logiciels en nommant l’intention et non seulement la commande.

## 6.7 Détail du laboratoire 02 — Courbes en C et en S

### Étape guidée

Créer les deux familles à partir des mêmes points.

### Étape contrainte

Imposer l’emplacement de l’inflexion et limiter le nombre de nœuds.

### Étape transfert

Corriger une courbe dont les poignées ont été inversées dans un second logiciel.

## 6.8 Détail du laboratoire 03 — Cercle et ellipse

### Étape guidée

Construire un cercle avec quatre nœuds.

### Étape contrainte

Créer une ellipse avec quatre nœuds et contrôler la régularité des tangentes.

### Étape transfert

Comparer :

- construction manuelle ;
- primitive native ;
- conversion en chemin ;
- nombre et placement des nœuds.

## 6.9 Détail du laboratoire 04 — Le cœur

Voir le protocole complet au chapitre 8.

## 6.10 Détail du laboratoire 05 — Ouvrir, reprendre et fermer

### Étape guidée

- terminer sans fermer ;
- reprendre depuis une extrémité ;
- fermer pendant le dessin ;
- fermer après le dessin.

### Étape contrainte

Réparer une forme dont le remplissage masque l’ouverture.

### Étape transfert

Réaliser la même réparation dans deux logiciels et expliquer pourquoi les commandes ne sont pas équivalentes.

## 6.11 Détail du laboratoire 06 — Couper et joindre

### Étape guidée

- couper un segment ;
- créer deux extrémités ;
- joindre des nœuds coïncidents ;
- relier des extrémités éloignées.

### Étape contrainte

Obtenir une couture tangentielle plutôt qu’une simple jointure anguleuse.

### Étape transfert

Comparer `Join`, `Close Curve` et connexion dans un réseau.

## 6.12 Détail du laboratoire 07 — Ajouter, supprimer et économiser les nœuds

### Étape guidée

- insérer un nœud sur une cubique sans modifier la silhouette ;
- déplacer ce nœud puis observer son influence locale ;
- retirer un nœud en raccordant ses voisins ;
- couper le même chemin sur une copie ;
- comparer suppression simple, suppression avec lissage et simplification globale.

### Étape contrainte

Réduire une forme à un nombre maximal de nœuds tout en respectant :

- une tolérance de déviation ;
- les cuspides imposées ;
- l’état ouvert ou fermé ;
- les régions et trous ;
- le nombre attendu de composantes.

### Étape transfert

Comparer :

- Illustrator : Add/Delete Anchor Point et Simplify ;
- Affinity : ajout avec Node Tool, Delete Node, Break Curve et Smooth Curve ;
- Figma : insertion dans le réseau, Delete, Delete and heal et Simplify vector.

L’étudiant doit expliquer quelles commandes modifient seulement le nombre de points, lesquelles modifient la topologie et lesquelles effectuent une approximation.

## 6.13 Détail du laboratoire 08 — Contours

### Étape guidée

- caps ;
- jointures ;
- limite d’onglet ;
- pointillés ;
- alignement.

### Étape contrainte

Créer un contour dont les angles aigus ne produisent pas de pointes excessives.

### Étape transfert

Créer un double contour et observer les différences de modèle d’apparence.

## 6.14 Détail du laboratoire 09 — Trous et chemins composés

### Étape guidée

- chemin composé ;
- sens ;
- `nonzero` ;
- `evenodd` ;
- sous-chemin intérieur.

### Étape contrainte

Construire une icône avec deux trous et une surface interne réversible.

### Étape transfert

Comparer chemin composé Illustrator/Affinity et région/réseau Figma.

## 6.15 Détail du laboratoire 10 — Construction de formes

### Étape guidée

- union ;
- soustraction ;
- intersection ;
- exclusion ;
- Shape Builder ;
- Live Paint ;
- Vector Flood Fill ;
- Paint dans Figma.

### Étape contrainte

Construire la même icône avec deux stratégies différentes.

### Étape transfert

Choisir la stratégie native la plus efficace dans chaque logiciel.

## 6.16 Détail du laboratoire 11 — Offsets et géométrie problématique

### Étape guidée

- offset intérieur et extérieur ;
- signe ;
- disparition de petites cavités ;
- auto-intersections ;
- effets de l’épaisseur sur les angles.

### Étape contrainte

Créer une marge régulière autour d’une forme comportant un trou et un étranglement.

### Étape transfert

Comparer offset dynamique, contour vectorisé et construction booléenne.

## 6.17 Détail du laboratoire 12 — Certification tri-logicielle

L’apprenant choisit deux ou trois logiciels et doit :

- produire une forme ;
- expliquer sa stratégie ;
- diagnostiquer un fichier fourni ;
- traduire au moins trois intentions entre les logiciels ;
- identifier une différence de topologie et une différence d’ergonomie.

---

# 7. Comparaison détaillée des modèles logiciels

## 7.1 Vue générale

| Application | Modèle principal | Typologie visible | Accès à l’édition | Philosophie UX dominante |
|---|---|---|---|---|
| **Illustrator** | Chemins et sous-chemins ordonnés | Corner, Smooth, variantes implicites | Sélection directe `A`, Point d’ancrage `Maj+C` | Outils spécialisés et quasi-modes |
| **Affinity** | Courbes et sous-courbes ordonnées | Sharp, Smooth, Smart | Outil Nœud `A`, barre contextuelle | Modes explicites et contexte visible |
| **Figma** | Réseau vectoriel, graphe de sommets et d’arêtes | No mirroring, Mirror angle, Mirror angle and length | `Entrée`, puis outils vectoriels secondaires | Profondeur d’édition et manipulation contextuelle |

## 7.2 Chemin ordonné contre réseau vectoriel

### Illustrator et Affinity

Modèle principal : une succession ordonnée.

```text
A ─── B ─── C ─── D
```

- `A` est le début ;
- `D` est la fin ;
- fermer revient normalement à relier la fin au début ;
- les branches nécessitent plusieurs chemins ou des constructions supplémentaires.

### Figma

Modèle : réseau vectoriel.

```text
        B
        │
A ───── C ───── D
```

Le sommet `C` peut accueillir plus de deux arêtes.

Conséquences :

- branche native ;
- fermeture possible sur un sommet qui n’est pas le premier ;
- plusieurs régions dans un même réseau ;
- remplissages régionaux ;
- certaines fonctions limitées sur les réseaux comportant des branches.

## 7.3 Création des points et poignées

### Illustrator

- clic : point d’angle sans poignées visibles ;
- clic-glissé : point avec lignes directrices ;
- `Alt/Option` : modification d’un seul côté ou dissociation ;
- `Maj+C` : outil Point d’ancrage ;
- `A` : Sélection directe.

### Affinity

- clic : Sharp node en Pen Mode ;
- clic-glissé : nœud doté de poignées ;
- modes Pen, Smart, Polygon, Line ;
- types Sharp, Smooth, Smart ;
- outil Nœud centralisant une grande partie des conversions.

### Figma

- clic : sommet sans poignées ;
- clic-glissé : création d’une courbe ;
- Bend : création et modification de poignées ;
- contraintes explicites : No mirroring, Mirror angle, Mirror angle and length.


## 7.4 Ajouter et supprimer des nœuds

### Principe universel

Ajouter un point sur un segment doit normalement subdiviser la géométrie sans déplacer la silhouette. Supprimer un point oblige au contraire à préciser si l’on souhaite conserver la connexion, couper le chemin ou approximer une courbe plus simple.

### Illustrator

**Ajouter**

- sélectionner le chemin ;
- utiliser l’outil **Add Anchor Point** ou `+` ;
- cliquer sur le segment ;
- avec la Plume active, le curseur peut basculer automatiquement vers l’ajout lorsqu’il survole un chemin sélectionné.

**Retirer et raccorder**

- utiliser **Delete Anchor Point** ou `-` ;
- ou sélectionner les points et utiliser **Remove selected anchor points** dans la barre contextuelle.

**Couper**

- utiliser **Cut path at selected anchor points** ;
- ou l’outil Ciseaux lorsque la coupure doit être placée sur le chemin.

**Simplifier**

- `Object > Path > Simplify` réduit les points selon une approximation contrôlée.

**Risque ergonomique**

Le changement automatique de la Plume entre ajout et suppression dépend de la position exacte du curseur. `Shift` neutralise temporairement cette automatisation ; la préférence **Disable Auto Add/Delete** la désactive durablement.

### Affinity

**Ajouter**

- activer le **Node Tool** `A` ;
- sélectionner la courbe ;
- cliquer sur le segment à subdiviser.

**Retirer et raccorder**

- sélectionner un ou plusieurs nœuds ;
- utiliser `Delete/Retour arrière` ;
- ou choisir **Delete Node** dans le menu contextuel.

**Couper**

- sélectionner le nœud ;
- utiliser **Break Curve** pour transformer la connexion en extrémités.

**Simplifier**

- **Smooth Curve** peut ajouter et retirer des nœuds pour produire une courbe plus douce ;
- pour un résultat contrôlé, comparer cette commande à une reconstruction manuelle.

**Risque ergonomique**

L’ajout est direct et visible dans l’Outil Nœud, mais la différence entre supprimer un nœud et casser la courbe dépend d’une commande contextuelle distincte. Le feedback doit afficher le futur nombre d’extrémités.

### Figma

**Ajouter**

- sélectionner le calque vectoriel ;
- presser `Entrée` ;
- choisir la Plume `P` ;
- cliquer sur une arête du réseau.

Le point inséré peut aussi devenir le départ d’une nouvelle arête. Cette possibilité découle du modèle en réseau et peut produire une branche.

**Supprimer du réseau**

- sélectionner un ou plusieurs points, directement ou avec le Lasso ;
- utiliser `Delete` pour les retirer du réseau ;
- les arêtes et régions dépendantes peuvent être modifiées ou disparaître.

**Supprimer et lisser**

- `Shift + Delete` active **Delete and heal** ;
- Figma retire les points et calcule une courbe plus simple ;
- l’opération est une approximation et peut sur-simplifier la forme.

**Couper**

- utiliser **Cut** `X` sur un point ou une arête pour créer une rupture explicite.

**Simplifier**

- **Simplify vector** agit sur un tracé entier avec un niveau de simplification réglable.

**Risque ergonomique**

Il faut distinguer :

- le point géométrique ;
- le point de largeur variable ;
- `Delete` ;
- `Shift + Delete` ;
- l’insertion d’un point ;
- le départ d’une branche depuis ce point.

### Comparatif synthétique

| Intention | Illustrator | Affinity | Figma |
|---|---|---|---|
| Subdiviser sans déformer | `+` / Add Anchor Point | Node Tool, clic segment | Vector edit, `P`, clic arête |
| Retirer en raccordant | `-` / Remove selected anchor points | Delete Node | Delete and heal si une reconstruction lissée est souhaitée |
| Supprimer topologiquement | Cut path / Ciseaux | Break Curve puis édition | Delete sur les points du réseau |
| Couper explicitement | Cut path / Ciseaux | Break Curve | Cut `X` |
| Simplifier automatiquement | Simplify | Smooth Curve | Simplify vector / Delete and heal |
| Risque principal | basculement automatique `+`/`-` | confusion Delete Node / Break Curve | confusion Delete / Heal / branche |

## 7.5 Traduction des comportements de nœuds

| Intention géométrique | Illustrator | Affinity | Figma |
|---|---|---|---|
| Côtés indépendants | Corner point avec poignées indépendantes | Sharp | No mirroring |
| Direction tangentielle commune | Smooth point | Smooth | Mirror angle |
| Même direction et même longueur | Geste ou construction, pas un type principal nommé | Réglage gestuel, pas un type principal séparé | Mirror angle and length |
| Lissage assisté | Outil Courbure ou lissage, sans équivalent exact | Smart | Pas d’équivalent exact |

## 7.6 Terminer et fermer

### Illustrator

- fermeture pendant le dessin : cliquer ou cliquer-glisser sur le premier point ;
- indicateur : petit cercle près du curseur ;
- terminer ouvert : selon le contexte, `Ctrl/Cmd`-clic hors du chemin, changement d’outil, désélection ou `Échap` ;
- joindre après coup : `Ctrl/Cmd+J` ;
- attention : joindre après coup peut ajouter un segment et produire une jointure anguleuse ;
- fermer avec un clic-glissé sur le premier point permet de régler la poignée d’arrivée.

### Affinity

- fermeture pendant le dessin : cliquer sur le nœud initial ;
- commande explicite : **Close Curve** ;
- terminer ouvert : `P` ou `Échap` ;
- reprise possible depuis une extrémité ;
- le mode actif de la Plume peut modifier le comportement du tracé.

### Figma

- `Échap` laisse la chaîne ouverte ;
- cliquer sur un sommet existant crée une connexion ;
- la cible n’est pas obligatoirement le premier point ;
- `Entrée` ouvre ou ferme le **mode d’édition vectorielle**, pas nécessairement la géométrie ;
- certains libellés contextuels comme **Close** peuvent signifier quitter ou terminer l’édition, et non fermer topologiquement le chemin ;
- la fermeture peut créer une boucle locale dans un réseau plus vaste.

Cette ambiguïté de vocabulaire doit être montrée explicitement : **Close Curve** dans Affinity décrit une opération géométrique, tandis qu’un bouton **Close** dans un contexte Figma peut seulement refermer le mode ou l’action en cours.

## 7.7 Courbe ouverte et remplissage

### Illustrator

Un chemin ouvert peut être rempli. Le logiciel calcule la surface comme si une arête invisible reliait les extrémités pour le remplissage. Cette arête implicite ne devient pas automatiquement un segment de contour.

Conséquence :

- la forme peut paraître fermée ;
- les caps ou un affichage contour révèlent l’ouverture ;
- un remplissage visible ne prouve pas la fermeture.

### Affinity

Une courbe ouverte peut également recevoir ou prévisualiser un remplissage selon les options, notamment **Use fill** pendant le tracé.

Conséquence identique :

- une petite ouverture peut être masquée visuellement ;
- **Close Curve** reste nécessaire pour la fermeture géométrique.

### Figma

Une simple chaîne ouverte sans cycle ne délimite aucune région remplissable.

Nuance : un réseau peut être globalement ouvert tout en contenant localement une boucle fermée, donc une région remplissable.

### Comparaison

| Question | Illustrator | Affinity | Figma |
|---|---|---|---|
| Une chaîne ouverte simple peut-elle sembler remplie ? | Oui | Oui | Non |
| Le remplissage prouve-t-il la fermeture ? | Non | Non | Plus souvent, mais vérifier la région |
| Une partie fermée d’un objet globalement ouvert peut-elle être remplie ? | Via sous-chemins ou système de peinture | Via sous-courbes ou outil de remplissage | Oui, naturellement dans le réseau |

## 7.8 Premier point et segment de fermeture

Pour une fermeture, le dernier segment dépend :

- de la poignée de sortie du dernier nœud ;
- de la poignée d’entrée du premier nœud.

```text
Pn ── Hn+ ··· H0− ── P0
```

Pendant que le chemin est ouvert, la poignée d’entrée du premier nœud peut être « dormante ». Elle devient active lors de la fermeture.

### Premier point créé par clic

- aucune poignée d’arrivée préparée ;
- couture naturellement anguleuse ou limitée ;
- adapté à une pointe volontaire.

### Premier point créé par clic-glissé

- une poignée contrôle le premier segment ;
- l’autre peut contrôler le dernier segment ;
- couture lisse possible ;
- relation entre poignées à vérifier selon le logiciel.

## 7.9 Encoche du cœur

L’encoche supérieure d’un cœur est généralement une cuspide, pas un point lisse.

### Mauvais modèle

```text
←────────●────────→
```

Les tangentes sont collinéaires ; le creux devient trop lisse ou aplati.

### Modèle adapté

```text
   ↖         ↗
       ●
```

Les poignées sont indépendantes et orientées vers les deux lobes.

Le « miroir de poignées » peut donc être précisément ce qu’il ne faut pas utiliser sur l’encoche.

---

# 8. Benchmark du cœur

## 8.1 Pourquoi utiliser le cœur

Le cœur est une forme pédagogique idéale car il combine :

- deux lobes courbes ;
- une encoche en cuspide ;
- une pointe inférieure ;
- une symétrie globale ;
- une fermeture ;
- une couture ;
- des poignées indépendantes ;
- un remplissage ;
- un nombre limité de nœuds.

## 8.2 Parcours neutre à quatre nœuds

```text
                 C
              encoche

        D                   B
    lobe gauche         lobe droit


                 A
           pointe inférieure
```

Ordre :

```text
A → B → C → D → fermeture sur A
```

### Pourquoi commencer en A

`A` est une pointe volontairement anguleuse. Si la couture finale est cuspide, elle reste cohérente avec la forme. Cela évite de placer la couture au milieu d’un lobe lisse.

## 8.3 Construction commune

1. Placer `A` par clic simple.
2. Créer `B` par clic-glissé pour former le lobe droit.
3. Créer `C` comme cuspide à deux poignées indépendantes.
4. Créer `D` par clic-glissé pour former le lobe gauche.
5. Fermer sur `A`.
6. Vérifier la fermeture réelle.
7. Ajouter le remplissage seulement après contrôle topologique.

## 8.4 Expérience A — Parcours comparable

Contraintes :

- quatre nœuds ;
- départ en bas ;
- pas de remplissage pendant le tracé ;
- encoche en cuspide ;
- lobes continus ;
- fermeture géométrique réelle.

Cette expérience minimise artificiellement les divergences afin de comparer la géométrie.

## 8.5 Expérience B — Remplissage trompeur

1. Laisser volontairement le cœur ouvert.
2. Ajouter un remplissage.
3. Observer le résultat.
4. Ajouter un contour avec caps visibles.
5. Diagnostiquer la géométrie.

Résultats :

- Illustrator : remplissage visible malgré l’ouverture ;
- Affinity : remplissage possible malgré l’ouverture ;
- Figma : absence de région remplissable tant que la boucle n’est pas fermée.

## 8.6 Expérience C — Mauvaise position de couture

Placer le premier point au milieu du lobe droit.

Créer deux variantes :

1. premier point par clic ;
2. premier point par clic-glissé.

Comparer :

- tangente de départ ;
- tangente d’arrivée ;
- continuité de la couture ;
- corrections nécessaires ;
- différence entre les trois logiciels.

## 8.7 Expérience D — Parcours natif

Ne pas imposer le même déroulement.

### Illustrator

- construction en un passage ;
- quasi-modes clavier ;
- correction avec `Alt/Option` ;
- fermeture par clic ou clic-glissé sur le premier point ;
- correction avec `A` ou `Maj+C`.

### Affinity

- vérifier Pen Mode ;
- utiliser les conversions Sharp/Smooth ;
- fermeture par clic initial ou Close Curve ;
- correction via l’Outil Nœud.

### Figma

- construction approximative ;
- `Entrée` pour l’édition vectorielle ;
- Bend ;
- No mirroring sur l’encoche ;
- Mirror angle ou Mirror angle and length sur les zones lisses ;
- Paint pour vérifier la région.

Cette expérience distingue :

- le parcours comparable, utile pédagogiquement ;
- le parcours natif, utile en production.

## 8.8 Construction par demi-cœur

Pour une symétrie parfaite :

1. tracer une moitié de l’encoche à la pointe ;
2. dupliquer ;
3. réfléchir horizontalement ;
4. aligner ;
5. joindre ou combiner ;
6. corriger les deux points de jonction ;
7. vérifier la continuité et la fermeture.

Pendant cette construction, travailler sans remplissage :

- Illustrator et Affinity pourraient remplir implicitement chaque demi-chemin ;
- Figma ne remplirait pas la demi-chaîne ;
- le contour seul garantit une comparaison lisible.

---

# 9. Contours, remplissages et apparence

## 9.1 Les quatre couches

1. **Géométrie** : le chemin et ses nœuds.
2. **Région** : la surface considérée comme intérieure.
3. **Peinture** : couleur, dégradé, image, opacité.
4. **Apparence** : ordre des remplissages, contours et effets.

## 9.2 Remplissage d’objet et remplissage de région

### Illustrator

- remplissage conventionnel appliqué au chemin ;
- chemins composés pour les trous ;
- Live Paint pour colorier des faces et arêtes visibles ;
- Live Paint est un système particulier, pas le comportement ordinaire de tous les chemins.

### Affinity

- remplissage conventionnel de courbe ;
- panneau Appearance ;
- Vector Flood Fill pour remplir des zones délimitées visuellement ;
- outil distinct du Fill Tool normal.

### Figma

- remplissage du calque ;
- régions natives d’un réseau vectoriel ;
- Paint pour activer ou désactiver le remplissage d’une région ;
- la notion de région est intégrée au modèle du réseau.

## 9.3 Règles de remplissage

### Even-odd / Alternate

Chaque traversée d’un contour inverse l’état intérieur/extérieur.

### Non-zero / Winding

Le nombre et la direction des contours traversés influencent le résultat.

### Traduction

- Illustrator : Non-Zero Winding et Even-Odd ;
- Affinity : Winding et Alternate ;
- Figma : davantage orienté régions et booléens dans l’interface.

## 9.4 Contours multiples

### Illustrator

Véritable pile d’apparence :

- plusieurs contours indépendants ;
- poids différents ;
- alignements différents ;
- effets attachés à une entrée ;
- ordre libre avec les remplissages.

### Affinity

Panneau Appearance :

- plusieurs contours ;
- plusieurs remplissages ;
- largeur et placement indépendants ;
- option Draw Behind Fill ;
- profils et textures.

### Figma

Plusieurs peintures peuvent être appliquées au contour, mais elles partagent généralement la même géométrie de contour :

- même épaisseur ;
- même position ;
- même profil ;
- même style de trait.

Pour un double contour de largeurs différentes, il faut souvent dupliquer ou développer la géométrie.

### Ordre d’apparence

Illustrator et Affinity disposent d’une véritable pile d’apparence permettant d’intercaler et de réordonner plusieurs remplissages, contours et parfois effets. Figma sépare davantage `Fill`, `Stroke` et `Effects` dans des sections dont l’ordre global est plus contraint. Une apparence élaborée importée d’Illustrator doit donc souvent être décomposée en plusieurs calques dans Figma.

## 9.5 Alignement du contour

Pour un contour de 10 px :

- centré : 5 px de chaque côté ;
- intérieur : 10 px vers l’intérieur ;
- extérieur : 10 px vers l’extérieur.

Particularité importante de Figma : l’apparence du contour n’est pas toujours incluse dans les dimensions numériques du calque. Une forme de 100 × 100 avec un contour extérieur peut visuellement dépasser sa boîte de 100 × 100. Cette convention est cohérente avec la mise en page d’interface, mais elle peut surprendre un utilisateur venant de l’illustration.

### Contours par côté dans Figma

Sur certains objets d’interface, notamment rectangles, frames, composants et instances, Figma peut activer séparément les côtés du contour : haut, droite, bas, gauche ou combinaison personnalisée. Cela correspond directement à des intentions CSS comme `border-bottom`.

Illustrator et Affinity traitent plus naturellement le rectangle comme un chemin continu. Pour ne conserver qu’un bord inférieur, il faut souvent créer une ligne distincte, ouvrir ou découper le chemin, ou utiliser une construction d’apparence. Cette différence doit figurer dans les exercices consacrés aux composants d’interface.

### Export SVG et alignement du contour

Le modèle SVG courant représente principalement le contour centré sur le chemin. Un contour intérieur ou extérieur peut donc être exporté au moyen d’une géométrie plus complexe ou d’un contour préalablement développé. Le cours doit distinguer :

- fidélité visuelle dans l’éditeur ;
- simplicité de la géométrie exportée ;
- prévisibilité pour le web, les icônes et la découpe.

## 9.6 Caps et jointures

### Caps

- Butt ;
- Round ;
- Square ;
- flèches ou marqueurs selon le logiciel.

### Jointures

- Miter ;
- Round ;
- Bevel.

La limite d’onglet évite les pointes excessivement longues aux angles aigus.

## 9.7 Largeur variable et pinceaux

### Illustrator

- Width Tool ;
- profils ;
- pinceaux calligraphiques ;
- artistiques ;
- diffus ;
- motif ;
- soies.

### Affinity

- profils de pression ;
- courbe de pression ;
- traits texturés ;
- pinceaux vectoriels.

### Figma

- profils de largeur ;
- outil de largeur variable ;
- restrictions sur certaines topologies, branches ou styles.

## 9.8 Développer ou vectoriser un contour

Distinguer :

```text
chemin + propriété de contour dynamique
```

et :

```text
forme fermée représentant les limites visuelles du contour
```

Commandes typiques :

- Illustrator : Outline Stroke / Expand ;
- Affinity : Expand Stroke ;
- Figma : Outline Stroke.

Avantages :

- géométrie explicite ;
- booléens ;
- export ;
- découpe ;
- logos.

Coût :

- perte de l’édition simple de l’épaisseur ;
- plus de nœuds ;
- géométrie parfois complexe.

---

# 10. Raccourcis, micro-ergonomie et macro-ergonomie

## 10.1 Définitions

### Micro-ergonomie

Analyse du geste instantané :

- touches simultanées ;
- précision temporelle ;
- taille des cibles ;
- déplacement du pointeur ;
- visibilité de l’état ;
- facilité d’annulation ;
- charge de mémoire musculaire.

### Macro-ergonomie

Analyse du parcours complet :

- enchaînement des outils ;
- profondeur de navigation ;
- cohérence globale ;
- récupération après erreur ;
- transfert d’un logiciel à l’autre ;
- découvrabilité ;
- efficacité expert.

## 10.2 Illustrator — quasi-modes et outils spécialisés

### Principe

L’outil actif reste en place, mais des touches maintenues changent temporairement le geste.

```text
Plume
+ Alt/Option
+ Ctrl/Cmd
+ Shift
+ Espace
```

### Avantages

- faible déplacement vers l’interface ;
- dessin en un passage ;
- très grande efficacité après apprentissage ;
- nombreuses stratégies de réparation ;
- raccourcis personnalisables.

### Coûts

- forte mémoire musculaire ;
- importance de l’ordre des touches ;
- petits symboles de curseur ;
- multiplication des outils ;
- état réparti entre outil, sélection et pointeur ;
- comportement pouvant varier avec certaines préférences, par exemple la prévisualisation Rubber Band, l’affichage des poignées ou l’ajout/suppression automatique de points.

### Erreur typique

L’utilisateur ne sait plus s’il va :

- créer ;
- ajouter ;
- supprimer ;
- convertir ;
- prolonger ;
- fermer.

La Plume peut changer automatiquement de fonction au survol d’un point ou d’un segment.

### Parcours macro

```text
Plume
→ modificateurs
→ fermeture
→ Sélection directe
→ Point d’ancrage
→ correction
```

Illustrator optimise prioritairement le temps de l’expert.

## 10.3 Affinity — modes explicites et barre contextuelle

### Principe

L’outil expose des modes persistants :

- Pen ;
- Smart ;
- Polygon ;
- Line.

L’Outil Nœud expose :

- Sharp ;
- Smooth ;
- Smart ;
- Close Curve ;
- snapping ;
- autres opérations.

### Avantages

- fonctions visibles ;
- meilleure découvrabilité ;
- Outil Nœud très central ;
- moins de multiplication d’outils qu’Illustrator ;
- options de snapping des nœuds et poignées plus directement exposées ;
- raccourcis personnalisables.

### Coûts

- déplacement vers la barre contextuelle ;
- modes persistants ;
- risque d’oublier Smart, Polygon ou Line ;
- interface changeante selon l’outil et l’objet.

### Erreur typique

> « Ma Plume ne fait plus de courbes normales. »

Le mode actif a changé alors que l’icône générale paraît identique.

### Parcours macro

```text
choisir le mode
→ dessiner
→ convertir le type de nœud
→ Close Curve
→ Outil Nœud
```

Affinity optimise la visibilité de l’intention, au prix d’erreurs de mode persistant.

## 10.4 Figma — profondeur d’édition et outils contextuels

### Principe

```text
calque
→ vector edit mode
→ sommet / arête / région
→ Move / Bend / Paint / Cut / Lasso
```

### Avantages

- interface générale peu encombrée ;
- topologie de réseau flexible ;
- contraintes de poignées clairement nommées ;
- régions natives ;
- diagnostic par Paint.

### Coûts

- transitions de mode ;
- déplacements vers la barre secondaire ;
- ambiguïté de la profondeur d’édition ;
- `Entrée` et `Close` contextuels ;
- personnalisation clavier plus limitée.

### Erreur typique

L’utilisateur ne sait plus s’il manipule :

- le calque entier ;
- un sommet ;
- une arête ;
- une région ;
- une largeur de trait ;
- le mode d’édition lui-même.

### Parcours macro

```text
créer le réseau
→ fermer une région
→ entrer dans l’édition
→ sélectionner une entité
→ Bend / Paint / Cut / Lasso
→ sortir de l’édition
```

Figma optimise la manipulation contextuelle de l’objet plutôt que le tracé traditionnel en un seul passage.

## 10.5 Comparatif macro

| Critère | Illustrator | Affinity | Figma |
|---|---|---|---|
| État principal | Outil + modificateurs | Mode + barre contextuelle | Profondeur d’édition |
| Parcours expert | Très compact | Compact | Souvent en deux passages |
| Découvrabilité | Faible à moyenne | Bonne | Bonne pour le simple, plus faible en profondeur |
| Aller-retour vers l’UI | Faible pour l’expert | Moyen | Moyen à élevé |
| Risque principal | Mauvais quasi-mode | Mauvais mode persistant | Mauvais niveau d’édition |
| Correction locale | Très puissante | Centralisée | Puissante mais contextuelle |
| Topologie complexe | Outils de construction | Outils de construction | Réseau natif |
| Remplissage régional | Live Paint | Vector Flood Fill | Natif |
| Personnalisation clavier | Étendue | Étendue | Plus limitée |

## 10.6 Raccourcis essentiels à afficher comme contenu configurable

Les raccourcis peuvent varier selon OS, disposition de clavier, version et préférences. Ils ne doivent pas être codés en dur dans les composants UI ; les stocker dans des données configurables.

| Intention | Illustrator | Affinity | Figma |
|---|---|---|---|
| Plume | `P` | `P` | `P` |
| Sélection objet | `V` | `V` | `V` |
| Édition nœuds | `A` | `A` | `Entrée`, puis `V` |
| Conversion point | `Maj+C` | Barre contextuelle / geste | Bend + Mirroring |
| Poignée indépendante | `Alt/Option` | `Alt/Option` | No mirroring |
| Contrainte angulaire | `Shift` | `Shift` | `Shift` selon contexte |
| Repositionner pendant le tracé | `Espace` | `Espace` | À traiter selon contexte |
| Ajouter un nœud | `+` ou Plume en ajout automatique | Node Tool `A`, clic sur le segment | `Entrée`, `P`, clic sur l’arête |
| Retirer et raccorder | `-` / Remove selected anchor points | `Delete/Retour arrière` / Delete Node | `Shift + Delete` pour Delete and heal, avec approximation |
| Couper au nœud | Cut path / Ciseaux | Break Curve | Cut `X` |
| Simplifier | Object > Path > Simplify | Smooth Curve | Simplify vector |
| Terminer ouvert | `Ctrl/Cmd`-clic, `Échap` ou changement d’outil selon contexte | `P` ou `Échap` | `Échap` |
| Joindre après coup | `Ctrl/Cmd+J` | Close Curve / commandes de jointure | Connexion dans le réseau |
| Entrer/sortir de l’édition interne | Outil `A` | Outil Nœud `A` | `Entrée` |
| Peindre une région | Live Paint `K` | Vector Flood Fill | Paint `Maj+B` |
| Couper | Ciseaux / outils de coupe | Knife / Break Curve | Cut `X` |

Ajouter dans l’UI :

- sélecteur Windows/macOS ;
- sélecteur AZERTY/QWERTY ;
- avertissement « raccourci dépendant de la version » ;
- possibilité de masquer les raccourcis pour les exercices purement conceptuels.

---

# 11. Matrices de transfert

## 11.1 Modèle géométrique et topologique

| Sujet | Illustrator | Affinity | Figma | Règle de transfert |
|---|---|---|---|---|
| Objet principal | Path et subpaths | Curve et sous-courbes | Vector network | Identifier la structure avant l’outil |
| Organisation | Chaîne ou boucle ordonnée | Chaîne ou boucle ordonnée | Graphe | Figma peut comporter des branches |
| Départ | Premier point | Nœud initial | Premier sommet de la chaîne active | Même geste, topologie différente |
| Fermeture normale | Premier point | Nœud initial | Sommet existant quelconque | Vérifier la cible dans Figma |
| Branche à trois segments | Plusieurs chemins ou construction | Plusieurs courbes ou construction | Native | Ne pas traduire une branche Figma comme un path simple |
| Région indépendante | Live Paint ou chemins | Flood Fill ou formes | Région native | Région ≠ remplissage général de l’objet |

## 11.2 Points et poignées

| Intention | Illustrator | Affinity | Figma |
|---|---|---|---|
| Point sans poignée | Clic | Clic en Pen Mode | Clic |
| Créer des poignées | Clic-glissé | Clic-glissé | Clic-glissé ou Bend |
| Cuspide | Corner avec poignées indépendantes | Sharp | No mirroring |
| Continuité tangentielle | Smooth | Smooth | Mirror angle |
| Symétrie locale | Geste, pas un type principal séparé | Geste, pas un type principal séparé | Mirror angle and length |
| Lissage assisté | Pas d’équivalent exact de type | Smart | Pas d’équivalent exact |
| Modifier un côté | `Alt/Option` | `Alt/Option` | No mirroring puis déplacement |
| Ajouter sur un segment | `+` / Plume auto | Node Tool, clic segment | `Entrée`, `P`, clic arête |
| Retirer et raccorder | `-` / Remove selected | Delete Node | Delete and heal, approximation |
| Couper au point | Cut path / Ciseaux | Break Curve | Cut `X` |
| Simplifier | Simplify | Smooth Curve | Simplify vector |

## 11.3 Ouverture, fermeture et remplissage

| Comportement | Illustrator | Affinity | Figma |
|---|---|---|---|
| Terminer en laissant ouvert | `Ctrl/Cmd`-clic, `Échap` ou changement d’outil selon contexte | `P` ou `Échap` | `Échap` |
| Fermer pendant le dessin | Clic ou glissement sur le premier point | Clic sur le nœud initial | Clic sur un sommet du réseau |
| Fermer après coup | Join ou reprise | Close Curve ou reprise | Connexion dans l’édition vectorielle |
| Remplissage d’une chaîne ouverte | Oui | Oui | Non |
| Le remplissage prouve la fermeture | Non | Non | Plus souvent, vérifier la région |
| Extrémités ouvertes | Caps | Caps | Caps |

## 11.4 Contours et apparence

| Sujet | Illustrator | Affinity | Figma |
|---|---|---|---|
| Plusieurs remplissages | Oui | Oui | Oui |
| Plusieurs contours indépendants | Oui | Oui | Limité : peintures partageant souvent une même géométrie |
| Pile globale libre | Très avancée | Avancée | Sections plus contraintes |
| Alignement intérieur/centre/extérieur | Oui | Oui | Oui selon type |
| Côtés de contour indépendants pour UI | Non natif de la même manière | Non natif de la même manière | Oui sur certains objets |
| Largeur variable | Très avancée | Avancée | Disponible avec limites |
| Pinceaux vectoriels | Très avancés | Avancés | Non équivalent |
| Développer le contour | Expand / Outline | Expand Stroke | Outline Stroke |

## 11.5 Fiche de transfert mental

Avant de changer de logiciel, poser cinq questions :

1. **Quel objet suis-je en train de manipuler ?**
   - Illustrator : path ;
   - Affinity : curve ;
   - Figma : vector network.

2. **Quel comportement de poignées est recherché ?**
   - indépendantes ;
   - alignées ;
   - alignées et symétriques ;
   - assistées.

3. **Suis-je en train de terminer ou de fermer ?**

4. **La surface vient-elle du chemin ou d’une région ?**

5. **Où se trouve l’état du logiciel ?**
   - Illustrator : outil + touche ;
   - Affinity : mode + barre contextuelle ;
   - Figma : profondeur + outil secondaire.

---

# 12. Scénarios de diagnostic et erreurs fréquentes

## 12.1 Ouverture cachée par le remplissage

### Symptômes

- la forme paraît pleine ;
- des caps apparaissent ;
- un contour en pointillés révèle une discontinuité ;
- une opération de jointure se comporte de façon inattendue.

### Diagnostic

- masquer le remplissage ;
- afficher les nœuds ;
- inspecter les extrémités ;
- activer des caps visibles ;
- dans Figma, utiliser Paint pour vérifier la présence d’une région.

## 12.2 Mauvais premier point

### Symptômes

- couture anguleuse au milieu d’une zone lisse ;
- dernier segment difficile à contrôler ;
- poignée d’arrivée absente ;
- déformation lors de la fermeture.

### Récupération

- convertir le premier nœud ;
- créer ou ajuster la poignée d’arrivée ;
- rouvrir puis reprendre ;
- déplacer la couture vers une cuspide volontaire ;
- reconstruire une moitié symétrique si nécessaire.

## 12.3 Encoche du cœur trop lisse

### Cause

Poignées alignées ou miroir local appliqué à un nœud qui devrait être cuspide.

### Correction

Passer à :

- Corner indépendant dans Illustrator ;
- Sharp dans Affinity ;
- No mirroring dans Figma.

## 12.4 Trop de nœuds

### Symptômes

- ondulations parasites ;
- correction difficile ;
- forme instable ;
- handles courts et désordonnés.

### Correction

- identifier les décisions géométriques réelles ;
- supprimer les nœuds redondants ;
- allonger les tangentes ;
- reconstruire le segment plutôt que déplacer tous les points.

## 12.5 Mode inattendu dans Affinity

### Symptômes

- clics produisant des courbes automatiques ;
- segments toujours droits ;
- fin automatique ;
- impossibilité apparente de retrouver le comportement habituel.

### Diagnostic

Vérifier Pen, Smart, Polygon ou Line Mode.

## 12.6 Mauvaise profondeur dans Figma

### Symptômes

- déplacement du calque entier au lieu d’un point ;
- raccourci qui semble ne rien faire ;
- sélection d’une région au lieu d’une arête ;
- `Entrée` quittant l’édition plutôt que fermant la forme.

### Diagnostic

Afficher explicitement dans l’UI pédagogique :

```text
Niveau actuel : calque / réseau / point / arête / région
```

## 12.7 Mauvais quasi-mode dans Illustrator

### Symptômes

- point ajouté ou supprimé involontairement ;
- poignée cassée ;
- mauvais outil de sélection temporaire ;
- fermeture involontaire.

### Diagnostic

Afficher :

- outil actif ;
- modificateur actif ;
- symbole de curseur attendu ;
- résultat géométrique prédit.

---


## 12.8 Le point supprimé a ouvert la forme

### Symptômes

- deux nouvelles extrémités apparaissent ;
- des caps deviennent visibles ;
- le remplissage ou une région disparaît ;
- le nombre de composantes augmente.

### Cause

Une commande de coupure ou de suppression topologique a été utilisée alors que l’intention était de retirer le nœud en raccordant ses voisins.

### Récupération

1. annuler si l’action vient d’être effectuée ;
2. choisir **Retirer et raccorder** ou l’équivalent logiciel ;
3. si la coupure est déjà intégrée à d’autres modifications, sélectionner les extrémités et reconstruire explicitement la connexion ;
4. vérifier l’état ouvert/fermé et les régions.

## 12.9 Le retrait du nœud déforme fortement la courbe

### Symptômes

- la silhouette s’aplatit ;
- une bosse ou une inflexion apparaît ;
- les tangentes voisines changent fortement ;
- une cuspide importante disparaît.

### Cause

Deux segments possédant trop d’information locale ont été remplacés par un seul segment, ou un algorithme de lissage a utilisé une tolérance trop forte.

### Récupération

- restaurer le point ;
- déplacer d’abord les nœuds voisins ;
- réduire la tolérance de simplification ;
- conserver un nœud aux extrema, cuspides ou changements de courbure significatifs ;
- reconstruire manuellement le segment avec une comparaison fantôme avant/après.

## 12.10 Un point a été ajouté sans nécessité

### Symptômes

- le nombre de nœuds augmente, mais la forme n’exige aucune nouvelle décision locale ;
- de petites oscillations apparaissent après correction ;
- l’utilisateur corrige chaque écart par un nouveau point.

### Diagnostic

Masquer temporairement le nouveau point ou revenir à l’état précédent, puis essayer :

1. orientation de la poignée ;
2. longueur de la poignée ;
3. déplacement du nœud voisin ;
4. changement de type de raccord.

Le point est justifié seulement si ces réglages ne permettent pas de produire la structure attendue.

# 13. Évaluation

## 13.1 Diagnostic initial non noté

Six tâches :

1. tracer une ligne puis une courbe ;
2. créer une cuspide ;
3. ajouter un point sans modifier la silhouette ;
4. retirer un point sans ouvrir le chemin ;
5. fermer une forme ;
6. corriger une couture.

Mesures :

- nombre de nœuds ;
- nombre d’annulations ;
- changements d’outils ;
- temps ;
- fermeture réelle ou seulement apparente ;
- recours aux raccourcis ou à l’interface ;
- logiciel utilisé.

## 13.2 Évaluation finale

### Épreuve 1 — Courbe contrôlée

Reproduire une forme organique avec un nombre maximal de nœuds.

### Épreuve 2 — Cœur

Créer :

- une version d’un seul tenant ;
- une version par demi-forme symétrique ;
- une version dans un second logiciel.

### Épreuve 3 — Topologie

Construire une icône contenant :

- un trou ;
- une portion ouverte ;
- une région remplie ;
- un contour avec jointure imposée.

### Épreuve 4 — Diagnostic

Réparer un fichier comportant :

- une ouverture cachée par le remplissage ;
- une suppression ayant involontairement coupé le chemin ;
- un nœud inutile ;
- une cuspide accidentelle ;
- une auto-intersection ;
- une mauvaise règle de remplissage.

## 13.3 Barème

| Critère | Part |
|---|---:|
| Géométrie et fidélité | 25 % |
| Continuité et qualité des raccords | 20 % |
| Topologie et fermeture | 20 % |
| Économie de nœuds | 10 % |
| Contour et remplissage | 10 % |
| Transfert et explication | 15 % |

---

# 14. Exigences UX/UI de l’application

## 14.1 Principes généraux

- interface sobre ;
- hiérarchie nette ;
- pas d’empilement de cartes redondantes ;
- progression visible sans gamification envahissante ;
- vocabulaire stable ;
- concepts neutres présentés avant les noms logiciels ;
- état de l’outil toujours visible ;
- distinction nette entre géométrie, contour et remplissage ;
- distinction visible entre insertion exacte, raccord, coupure et approximation ;
- comparatif logiciel accessible sans dupliquer le contenu complet ;
- navigation clavier ;
- prise en charge `prefers-reduced-motion` ;
- textes en français ;
- terminologie anglaise affichée lorsque c’est le nom du logiciel ;
- parcours Essentiel recommandé par défaut ;
- mode Avancé accessible sans verrou ;
- révélation progressive des détails ;
- conservation de l’état lors du changement de parcours.

## 14.2 Sélecteur de parcours

Afficher un contrôle stable :

```text
Essentiel | Avancé
```

### Essentiel

- six missions et un bonus de transfert facultatif ;
- un seul logiciel affiché par défaut ;
- explication sans formule longue ;
- une action principale par écran ;
- risque principal et récupération courte ;
- boutons **Comparer** et **Approfondir**.

### Avancé

- accès à tous les types de contenu avancés ;
- formules, topologie, SVG et rendu ;
- matrices détaillées ;
- diagnostics avancés ;
- comparatif simultané des logiciels ;
- laboratoires et certification complète.

Le changement de parcours conserve :

- la leçon ou mission courante ;
- la géométrie de travail si possible ;
- le logiciel ;
- la plateforme ;
- la disposition clavier ;
- la progression et les scores de compétence.

## 14.3 Dashboard

Afficher :

- parcours actif ;
- dernière mission ou leçon ;
- progression Essentiel ;
- progression Avancé incluant les acquis Essentiel ;
- progression par six compétences ;
- parcours recommandé ;
- accès direct aux démonstrations, explications et laboratoires avancés ;
- logiciel de référence choisi ;
- plateforme choisie : Windows ou macOS ;
- clavier : AZERTY ou QWERTY.

En mode Essentiel, le dashboard doit mettre en avant la prochaine mission et masquer la densité du catalogue avancé.

## 14.4 Sélecteur de logiciel

Un sélecteur global :

```text
Universel | Illustrator | Affinity | Figma | Comparer
```

- **Universel** : vocabulaire géométrique neutre ;
- **Illustrator** : commandes et risques propres ;
- **Affinity** : modes et barre contextuelle ;
- **Figma** : réseau et profondeur ;
- **Comparer** : matrice multi-colonnes.

En Essentiel, afficher d’abord le logiciel choisi. Les autres restent accessibles dans **Comparer**.

## 14.5 Visualisation des couches

Dans les exercices, fournir des interrupteurs indépendants :

- afficher le chemin ;
- afficher le contour ;
- afficher le remplissage ;
- afficher les régions ;
- afficher les poignées ;
- afficher le polygone de contrôle ;
- afficher les extrémités ;
- afficher les caps ;
- afficher la fermeture implicite du remplissage ;
- afficher la topologie du réseau ;
- afficher une silhouette fantôme avant modification ;
- afficher la déviation après suppression ou simplification ;
- afficher le nombre de nœuds, segments, extrémités et régions.

En Essentiel, n’afficher initialement que les contrôles pertinents pour la mission. Le mode Avancé expose l’ensemble.

## 14.6 Machine à états pédagogique

Toujours pouvoir afficher :

```text
Outil actif
Mode actif
Niveau d’édition
Entité sélectionnée
Touches modificatrices
Action prédite
Résultat géométrique attendu
Sémantique de l’opération : insertion | raccord | coupure | approximation
Variation attendue : nœuds | segments | extrémités | régions
```

Exemple :

```text
Logiciel : Figma
Niveau : réseau vectoriel
Outil : Bend
Sélection : nœud C
Mirroring : No mirroring
Action prédite : déplacer uniquement la poignée de sortie
```

En Essentiel, cette information peut être condensée sous forme d’une ligne d’état et développée à la demande.

## 14.7 Comparateur de gestes

Composant conseillé :

```text
Intention universelle
↓
Illustrator | Affinity | Figma
↓
Geste / commande
↓
Résultat géométrique
↓
Risque fréquent
```

Ne pas se contenter d’une table de raccourcis.

Version Essentiel :

```text
Commande principale
Geste principal
Risque principal
Récupération principale
```

Version Avancé : matrice complète.

## 14.8 Blocs Approfondir

Chaque mission Essentiel peut proposer un ou deux liens maximum :

```text
Pourquoi Illustrator peut-il remplir un chemin ouvert ?
Différence entre continuité G¹ et C¹
Comment fonctionne le réseau vectoriel de Figma ?
```

Le bloc ne doit pas interrompre l’exercice. Il ouvre un panneau, une route avancée ou une simulation liée.

## 14.9 Feedback et erreurs utiles

Éviter les messages binaires du type « incorrect ».

Préférer :

```text
La forme paraît fermée, mais deux extrémités existent encore.
Affiche les caps ou la géométrie pour les repérer.
```

```text
Un nouveau nœud n’était pas nécessaire : la poignée droite permet encore de rapprocher la courbe de la cible.
```

```text
Le point a disparu, mais le chemin est maintenant ouvert.
Tu as coupé la connexion au lieu de retirer et raccorder.
```

```text
L’insertion a modifié la silhouette avant tout déplacement.
Une insertion correcte doit subdiviser le segment sans le déformer.
```

```text
L’encoche reste lisse parce que ses deux poignées sont alignées.
Rends-les indépendantes.
```

## 14.10 Captures et emplacements

Chaque fiche doit comporter des placeholders :

```text
[CAPTURE À AJOUTER — Illustrator — outil Plume avec indicateur de fermeture]
[CAPTURE À AJOUTER — Affinity — barre contextuelle Pen/Smart/Polygon/Line]
[CAPTURE À AJOUTER — Figma — Vector edit mode et réglage Mirroring]
[CAPTURE À AJOUTER — Illustrator — curseurs Add Anchor Point et Delete Anchor Point]
[CAPTURE À AJOUTER — Affinity — Node Tool, Delete Node et Break Curve]
[CAPTURE À AJOUTER — Figma — Delete, Delete and heal et Simplify vector]
```

Codex ne doit pas inventer des captures. Prévoir le composant et les légendes ; les images seront ajoutées ultérieurement.

---
# 15. Modèle de données recommandé

Adapter aux conventions du dépôt existant. Ne pas réécrire l’architecture sans audit préalable.

```ts
type SoftwareId = "universal" | "illustrator" | "affinity" | "figma";
type PlatformId = "windows" | "macos";
type KeyboardLayout = "azerty" | "qwerty";
type LearningDepth = "essential" | "advanced";

type ContentVisibility =
  | "core"
  | "deep-dive"
  | "software-comparison"
  | "teacher-note";

type SkillAxis =
  | "gesture"
  | "continuity"
  | "topology"
  | "painting"
  | "construction"
  | "transfer";

type LearningArea = "learning" | "course" | "academy" | "assessment";

type NodeEditIntent =
  | "insert-preserve"
  | "remove-reconnect"
  | "delete-topology"
  | "cut-open"
  | "delete-heal"
  | "simplify";

type ShapePreservation = "exact" | "approximate" | "not-required";

type NodeConstraint =
  | "independent"
  | "tangent"
  | "symmetric"
  | "assisted";

type GeometryState =
  | "open-path"
  | "closed-path"
  | "subpath"
  | "compound-path"
  | "vector-network"
  | "region";

interface ShortcutVariant {
  software: Exclude<SoftwareId, "universal">;
  platform: PlatformId;
  layout?: KeyboardLayout;
  keys: string[];
  notes?: string;
  versionSensitive?: boolean;
}

interface SoftwareTranslation {
  software: Exclude<SoftwareId, "universal">;
  label: string;
  command?: string;
  shortcutIds?: string[];
  gesture: string;
  geometricResult: string;
  visualResult?: string;
  typicalError?: string;
  recovery?: string;
  modeWarning?: string;
}

interface LearningUnitLink {
  unitId: string;
  relation: "extends" | "prerequisite" | "practice" | "assessment";
}

interface ContentBlock {
  id: string;
  visibility: ContentVisibility;
  title?: string;
  markdown: string;
  softwareIds?: Array<Exclude<SoftwareId, "universal">>;
}

interface LessonStep {
  id: string;
  title: string;
  instruction: string;
  expectedGeometry: string;
  expectedVisual?: string;
  nodeEditIntent?: NodeEditIntent;
  expectedShapePreservation?: ShapePreservation;
  expectedNodeCountDelta?: number;
  expectedSegmentCountDelta?: number;
  expectedEndpointCountDelta?: number;
  validationRuleIds: string[];
  hints?: string[];
}

interface Lesson {
  id: string;
  area: LearningArea;
  availableIn: LearningDepth[];
  order: number;
  title: string;
  subtitle?: string;
  intent: string;
  prerequisites: string[];
  links: LearningUnitLink[];
  skillAxes: SkillAxis[];
  concepts: string[];
  neutralExplanation: string;
  contentBlocks: ContentBlock[];
  steps: LessonStep[];
  translations: SoftwareTranslation[];
  commonErrors: string[];
  diagnostics: string[];
  recoveryMethods: string[];
  screenshotPlaceholders: string[];
  references?: string[];
}

interface AcademyLab extends Lesson {
  stages: {
    guided: LessonStep[];
    constrained: LessonStep[];
    transfer: LessonStep[];
  };
}

interface ProgressState {
  selectedDepth: LearningDepth;
  completedLessonIds: string[];
  completedBlockIds: string[];
  lessonEvidence: Record<string, {
    status: "seen" | "tried" | "assisted" | "independent" | "transferred" | "review";
    software: SoftwareId;
    hintLevel: number;
    attempts: number;
    updatedAt: string;
  }>;
  skillScores: Record<SkillAxis, number>;
  preferredSoftware: SoftwareId | "undecided";
  platform: PlatformId;
  keyboardLayout: KeyboardLayout;
}
```

## 15.1 Règles de données

- Les raccourcis doivent être des données, pas du texte codé en dur dans les composants.
- Les traductions logicielles doivent être liées à une intention universelle.
- Les erreurs fréquentes et méthodes de récupération doivent être structurées.
- Les validations doivent porter sur la géométrie, pas uniquement sur l’ordre des clics.
- Aucune validation ne doit prendre la forme d’un QCM, d’une association de cartes ou d’une question bloquante.
- Une verbalisation peut enrichir le feedback, mais seule une manipulation observable peut valider la compétence.
- Chaque opération de nœud doit déclarer sa sémantique : insertion, raccord, coupure, suppression topologique ou approximation.
- Une insertion doit pouvoir exiger une préservation exacte de la silhouette.
- Une simplification doit déclarer sa tolérance de déviation et les invariants topologiques à conserver.
- Un exercice peut accepter plusieurs parcours valides.
- Les étapes comparables et les parcours natifs doivent être distingués.
- Le mode Essentiel et le mode Avancé doivent partager les mêmes concepts.
- Une définition commune ne doit pas être copiée dans deux fichiers de contenu divergents.
- Les blocs `core` sont affichés dans les deux profondeurs.
- Les blocs `deep-dive` sont affichés en Avancé ou via **Approfondir**.
- Une unité Essentiel peut pointer vers plusieurs unités Avancé avec `links`.
- Changer de parcours ne doit pas réinitialiser `ProgressState`.
- Une étape guidée enregistre `assisted`, jamais `independent`.
- Chaque compétence fondamentale doit proposer au moins deux formes afin d’éviter l’apprentissage d’un seul modèle.

## 15.2 Calcul de progression

Le calcul doit distinguer :

- missions Essentiel terminées ;
- unités Avancé terminées ;
- blocs d’approfondissement consultés ou validés ;
- scores de compétence communs.

Ne pas utiliser deux profils séparés.

Exemple :

```text
Mission Essentiel 05 terminée
→ completedLessonIds contient essential.open-close-fill
→ les axes topology et painting progressent
→ les chapitres avancés liés apparaissent comme amorcés
```

---
# 16. Exigences pour le moteur interactif

## 16.1 Entités minimales

Le moteur doit pouvoir représenter :

- nœuds ;
- segments droits ;
- Bézier quadratiques ;
- Bézier cubiques ;
- poignées d’entrée et de sortie ;
- chemins ouverts ;
- chemins fermés ;
- sous-chemins ;
- réseaux simples ;
- régions fermées ;
- contour ;
- remplissage ;
- caps ;
- jointures ;
- opérations d’insertion de nœud ;
- retrait avec raccord ;
- coupure et duplication d’extrémités ;
- suppression de sommets d’un réseau ;
- simplification avec tolérance.

## 16.2 États pédagogiques

Le moteur doit permettre de simuler au minimum :

- poignées indépendantes ;
- poignées alignées ;
- poignées symétriques ;
- mode assisté ;
- fermeture implicite du remplissage ;
- fermeture géométrique ;
- réseau avec branche ;
- boucle locale dans un réseau ouvert ;
- chemin composé avec trou ;
- règles `nonzero` et `evenodd` ;
- auto-intersection ;
- subdivision exacte d’une cubique ;
- suppression avec raccord ;
- suppression topologique ;
- Delete and heal / approximation ;
- suppression d’un nœud de branche.

## 16.3 Validation géométrique

Ne pas valider uniquement des coordonnées exactes.

Prévoir des critères :

- nombre maximal de nœuds ;
- distance à une cible ;
- angle entre tangentes ;
- fermeture réelle ;
- absence d’extrémités ;
- présence d’une région ;
- nombre de composantes ;
- nombre de trous ;
- absence d’auto-intersection ;
- continuité approximative ;
- symétrie globale ;
- tolérance configurable ;
- écart nul ou quasi nul lors d’une insertion ;
- variation attendue du nombre de nœuds et de segments ;
- variation attendue du nombre d’extrémités ;
- conservation ou modification explicitement attendue des régions ;
- déviation maximale après simplification.

## 16.4 Instrumentation pédagogique

Enregistrer, localement :

- clics ;
- glissements ;
- changement d’outil ;
- changement de mode ;
- annulations ;
- temps ;
- nœuds ajoutés ou supprimés ;
- type de suppression choisi ;
- insertion ayant ou non préservé la silhouette ;
- coupures involontaires ;
- tolérance et résultat des simplifications ;
- fermetures tentées ;
- erreurs topologiques ;
- aide utilisée.

La progression reste locale si l’application existante le prévoit. Respecter la logique déjà en place plutôt que d’introduire un compte serveur sans nécessité.

---

# 17. Migration depuis l’ancien cours

## 17.1 Ancien inventaire

L’ancienne version comportait notamment :

1. Anatomie ;
2. De Casteljau ;
3. Paramètre & longueur ;
4. Zoom vectoriel ;
5. SVG & chemins ;
6. Chemin & peinture ;
7. Miroirs ;
8. Implémentations ;
9. Au-delà.

Le parcours recommandé comportait onze étapes :

1. Comprendre la courbe ;
2. Paramètre et rendu ;
3. Premières formes ;
4. Maîtriser les poignées ;
5. Comprendre les chemins ;
6. Séparer géométrie et apparence ;
7. Optimiser le tracé ;
8. Gérer les surfaces complexes ;
9. Diagnostiquer et construire ;
10. Comparer les écosystèmes ;
11. Valider les acquis.

L’ancienne Académie proposait notamment :

- Miroirs et continuité ;
- Raccords et chirurgie ;
- Jointures de contour ;
- Économie de nœuds ;
- Tracés composés ;
- Auto-intersections ;
- Opérations booléennes ;
- Offsets et marges ;
- Régions Figma ;
- Shape Builder et opérations constructives.

## 17.2 Correspondance de migration

| Ancien contenu | Nouveau placement |
|---|---|
| Anatomie | Apprentissage 01–03 + Cours 02 |
| Ajout et suppression de nœuds | Apprentissage 08 + Cours 04 + Académie 07 |
| De Casteljau | Cours 04 |
| Paramètre & longueur | Cours 05 |
| Zoom vectoriel | Cours 07 |
| SVG & chemins | Cours 08 |
| Chemin & peinture | Apprentissage 11 + Cours 10 |
| Miroirs | Apprentissage 05–06 + Académie 01 |
| Implémentations | Cours 11 + comparateurs transversaux |
| Au-delà | Cours 03 avec taxonomie complète |
| Miroirs et continuité | Académie 01–02 |
| Raccords et chirurgie | Académie 05–06 |
| Jointures de contour | Académie 08 |
| Économie de nœuds | Apprentissage 12 + Académie 07 |
| Tracés composés | Académie 09 |
| Auto-intersections | Académie 11 |
| Opérations booléennes | Académie 10 |
| Offsets et marges | Académie 11 |
| Régions Figma | Académie 09–10 dans un comparatif plus large |
| Shape Builder | Académie 10 |
| Trois lectures du trou | Cours 09–10 + Académie 09 |

## 17.3 Contenus à fusionner

Les anciennes répétitions doivent être transformées en montée en compétence :

```text
Apprentissage
Je sais produire le geste.

Cours
Je comprends le mécanisme.

Académie
Je sais choisir, diagnostiquer et réparer.
```

---


## 17.4 Migration vers Essentiel / Avancé

La migration doit conserver les anciens acquis.

Règles :

- mapper les anciennes leçons vers les nouveaux identifiants de concepts ;
- marquer comme terminées les missions Essentiel dont les prérequis anciens sont déjà acquis ;
- ne jamais remettre un compteur à zéro uniquement parce que le parcours change ;
- conserver les anciens scores et les convertir vers les six axes ;
- introduire `selectedDepth = "essential"` seulement pour les nouveaux utilisateurs ;
- pour les utilisateurs existants avancés, choisir le parcours initial selon leur historique ou conserver leur dernière route ;
- fournir une migration versionnée du stockage local.

La version courte ne remplace aucune donnée avancée. Elle constitue une nouvelle vue et un nouvel ordre de parcours.

---

# 18. Roadmap d’implémentation pour Codex

## Phase 0 — Audit du dépôt

Avant toute modification :

- identifier le framework ;
- repérer la structure de données existante ;
- repérer le stockage de progression ;
- lister les routes et composants ;
- localiser le moteur de courbe ;
- lancer les tests, lint et build existants ;
- ne pas réécrire l’architecture sans nécessité ;
- produire un état des lieux court dans le dépôt.

## Phase 1 — Nettoyage du périmètre

- retirer Penpot des comparateurs ;
- supprimer les références obsolètes ;
- conserver les données utiles pour Illustrator, Affinity et Figma ;
- créer des identifiants stables pour les trois logiciels ;
- séparer contenu universel et traduction logicielle.

## Phase 2 — Parcours et navigation

- ajouter `LearningDepth = essential | advanced` ;
- créer le sélecteur Essentiel / Avancé ;
- définir Essentiel comme recommandation des nouveaux utilisateurs ;
- conserver l’accès immédiat à Avancé ;
- regrouper les trois types de contenu dans la page Apprendre ;
- faire d’Essentiel le parcours recommandé sans vue transversale supplémentaire ;
- intégrer l’évaluation au parcours ;
- remplacer le compteur unique par six axes ;
- préserver ou migrer proprement la progression locale.

## Phase 3 — Graphe de contenu partagé

- créer les types de données ;
- séparer blocs `core`, `software-comparison` et `deep-dive` ;
- migrer les neuf anciens cours ;
- créer les treize micro-leçons ;
- créer les onze chapitres ;
- créer les douze laboratoires ;
- relier les six missions Essentiel et le bonus aux unités Avancé ;
- ajouter erreurs, diagnostics et récupérations ;
- ajouter placeholders de captures ;
- interdire la duplication de définitions communes.

## Phase 4 — Premier parcours vertical Essentiel

Implémenter dans cet ordre :

```text
Mission 01 — Lire et tracer
→ Mission 02 — Piloter les poignées
→ Mission 04A — Corriger sans ajouter
→ Mission 04B — Ajouter ou retirer
→ Mission 05 — Ouvrir, fermer, remplir
→ Mission 06 — Construire un cœur
→ Bonus de transfert proposé
```

Ce parcours doit déjà inclure :

- sélection du logiciel ;
- validation géométrique ;
- progression partagée ;
- changement Essentiel / Avancé ;
- bloc Approfondir ;
- feedback de diagnostic ;
- persistance locale.

## Phase 5 — Compléter le parcours Essentiel

- Mission 03 — angles et raccords ;
- cinq fiches théoriques courtes ;
- diagnostic final ;
- affichage progressif des comparatifs ;
- tests du changement de parcours.

## Phase 6 — Comparateur logiciel avancé

- créer le sélecteur Universel / Illustrator / Affinity / Figma / Comparer ;
- afficher geste, résultat géométrique, risque et récupération ;
- intégrer les matrices ;
- gérer Windows/macOS et AZERTY/QWERTY ;
- stocker les raccourcis comme données.

## Phase 7 — Moteur interactif avancé

Priorité :

1. nœuds et segments ;
2. poignées ;
3. contraintes de poignées ;
4. chemin ouvert/fermé ;
5. fermeture implicite du remplissage ;
6. contour et caps ;
7. réseau simple avec branche ;
8. régions ;
9. chemins composés ;
10. règles de remplissage ;
11. validation géométrique.

## Phase 8 — Benchmark complet du cœur

Étendre la mission Essentiel avec les quatre expériences avancées :

- parcours comparable ;
- remplissage trompeur ;
- mauvaise couture ;
- parcours natif.

Ajouter :

- construction demi-cœur ;
- contrôle de symétrie ;
- affichage des tangentes ;
- validation de la fermeture ;
- comparaison tri-logicielle.

## Phase 9 — Cours mathématiques

- De Casteljau interactif ;
- degré 1, 2, 3 ;
- polybézier ;
- rationnelles ;
- paramètre et longueur ;
- continuités ;
- tessellation ;
- SVG ;
- topologie.

## Phase 10 — Académie et évaluation

- implémenter les trois étapes par laboratoire ;
- ajouter contraintes ;
- enregistrer les mesures ;
- créer diagnostic initial ;
- créer évaluation finale ;
- produire un rapport local exportable si cette fonction existe déjà.

## Phase 11 — QA

Tester :

- navigation clavier ;
- responsive ;
- light/dark si présent ;
- réduction des animations ;
- progression locale ;
- migration de données ;
- reprise après rafraîchissement ;
- changement Essentiel / Avancé ;
- conservation de la géométrie courante ;
- reprise, passage, rejeu de la démonstration et reset local ;
- absence de QCM, cartes à associer et questions bloquantes ;
- distinction visible entre réussite guidée et réussite autonome ;
- tolérances géométriques ;
- raccourcis par plateforme ;
- absence de Penpot ;
- cohérence terminologique ;
- absence de contenu commun dupliqué ;
- build et lint.

---
# 19. Critères d’acceptation

## Parcours

- [ ] Essentiel est recommandé par défaut aux nouveaux utilisateurs.
- [ ] Avancé est accessible immédiatement.
- [ ] Le changement de parcours conserve l’état et la progression.
- [ ] Les acquis Essentiel comptent dans la progression Avancé.
- [ ] Six missions, dont la mission 04 en deux pratiques courtes, constituent le parcours débutant.
- [ ] Le transfert logiciel est un bonus recommandé et non un verrou de fin de parcours.
- [ ] Chaque mission possède au moins un lien **Approfondir** pertinent.
- [ ] Les définitions communes ne sont pas dupliquées dans deux bases indépendantes.
- [ ] Un seul logiciel est affiché par défaut en Essentiel.
- [ ] Le comparatif complet reste accessible avec **Comparer**.

## Architecture

- [ ] Une seule page plein écran **Apprendre** donne accès à Essentiel et Avancé.
- [ ] Démonstration, explication et laboratoire sont des types de contenu internes, pas trois menus principaux.
- [ ] Penpot totalement retiré du périmètre.
- [ ] Essentiel constitue le parcours recommandé, sans destination supplémentaire.
- [ ] Évaluation intégrée.
- [ ] Six axes de progression.

## Contenu

- [ ] Treize micro-leçons.
- [ ] Onze chapitres de cours.
- [ ] Douze laboratoires en trois étapes.
- [ ] Taxonomie complète des courbes de Bézier.
- [ ] Distinction mathématique / topologique / graphique / ergonomique.
- [ ] Comparatif Illustrator / Affinity / Figma.
- [ ] L’ajout d’un nœud est relié à la subdivision exacte de De Casteljau.
- [ ] Retirer/raccorder, supprimer topologiquement, couper et simplifier sont distingués.
- [ ] Les différences Illustrator/Affinity/Figma pour ces opérations sont documentées.
- [ ] Aucune compétence n’est validée par QCM, carte à associer ou question bloquante.
- [ ] Chaque compétence fondamentale possède au moins deux formes de pratique.
- [ ] Les états `assisted` et `independent` ne sont jamais confondus.

## Fermeture et remplissage

- [ ] Terminer, laisser ouvert, fermer et remplir sont distincts.
- [ ] Le premier point et la couture finale sont enseignés.
- [ ] L’ouverture cachée par le remplissage est démontrée.
- [ ] Figma est présenté comme réseau à régions.
- [ ] `Entrée` dans Figma n’est pas présenté comme fermeture géométrique universelle.

## Ergonomie

- [ ] Micro-ergonomie documentée.
- [ ] Macro-ergonomie documentée.
- [ ] Outil, mode et profondeur sont différenciés.
- [ ] Raccourcis configurables par OS et clavier.
- [ ] Erreurs fréquentes et récupérations présentes.
- [ ] Le résultat prédit d’une suppression indique les changements de segments, extrémités et régions.
- [ ] Une silhouette fantôme permet de vérifier l’insertion et la simplification.

## Cœur

- [ ] Parcours à quatre nœuds.
- [ ] Encoche en cuspide.
- [ ] Expérience de remplissage trompeur.
- [ ] Expérience de couture sur un lobe.
- [ ] Parcours natif par logiciel.
- [ ] Construction demi-cœur symétrique.

## Technique

- [ ] Données séparées des composants.
- [ ] Le moteur sait subdiviser exactement une Bézier cubique à un paramètre `t`.
- [ ] Le moteur distingue suppression avec raccord, coupure et simplification approximative.
- [ ] Validation géométrique plutôt que simple validation des clics.
- [ ] Plusieurs parcours valides acceptés.
- [ ] Progression persistante.
- [ ] Aucun contenu critique codé en dur dans un composant.
- [ ] Tests existants maintenus ou améliorés.

---

# 20. Décisions consolidées

1. La structure en trois parties est conservée, mais chaque partie reçoit une fonction exclusive.
2. Penpot est retiré du comparatif.
3. Le cours doit enseigner l’intention universelle avant le geste logiciel.
4. Les plans mathématique, topologique, graphique et ergonomique doivent être séparés.
5. Le cœur devient le benchmark principal de transfert.
6. La fermeture, la fin du tracé et le remplissage sont trois notions distinctes.
7. Le remplissage d’un chemin ouvert diffère entre Illustrator/Affinity et Figma.
8. Le premier point doit être enseigné comme préparation potentielle de la couture finale.
9. L’encoche du cœur doit être une cuspide, pas un point lisse par défaut.
10. Le miroir local des poignées ne doit pas être confondu avec la symétrie globale.
11. Illustrator est analysé comme une interface fondée sur outils et quasi-modes.
12. Affinity est analysé comme une interface fondée sur modes persistants et barre contextuelle.
13. Figma est analysé comme une interface fondée sur réseau et profondeur d’édition.
14. Les raccourcis doivent être des données configurables.
15. L’évaluation doit mesurer la géométrie, la topologie et le transfert, pas seulement l’ordre des actions.
16. Les anciennes répétitions doivent être transformées en progression : geste, compréhension, diagnostic.
17. La taxonomie des courbes doit distinguer Bézier linéaire, quadratique, cubique, degrés supérieurs, rationnelles, polybézier et familles voisines.
18. Les régions Figma doivent être enseignées avec Live Paint et Vector Flood Fill, pas isolément.
19. Le comparatif final doit toujours comporter : intention, geste, résultat, risque et récupération.
20. L’application doit être suffisamment structurée pour rester valable malgré l’évolution des interfaces et raccourcis.
21. Deux parcours sont retenus dans une seule page Apprendre : Essentiel et Avancé.
22. Essentiel est un parcours court partagé avec Avancé, pas une copie indépendante.
23. La progression et les axes de compétence sont communs aux deux profondeurs.
24. Le mode Essentiel comporte six missions ; le transfert logiciel est un bonus recommandé.
25. Le mode Avancé reste accessible sans verrou et conserve la structure complète du handoff.
26. Les blocs Approfondir relient les explications courtes aux chapitres avancés.
27. Le premier parcours vertical à implémenter doit aller du tracé élémentaire au cœur puis au transfert logiciel.
28. L’ajout et la suppression des nœuds constituent une compétence autonome du cursus.
29. L’insertion est enseignée comme une subdivision normalement exacte et sans déformation immédiate.
30. La suppression doit toujours préciser sa sémantique : raccorder, couper, supprimer du réseau ou lisser.
31. Figma doit distinguer `Delete` de `Delete and heal`; Illustrator doit signaler l’auto Add/Delete; Affinity doit distinguer Delete Node de Break Curve.
32. Aucun quiz, QCM, appariement de cartes ou rappel verbal ne bloque la progression.
33. La maîtrise se prouve par un tracé, une modification, un diagnostic ou une réparation observable.
34. Une réussite guidée et une réussite autonome sont deux états distincts.

---

# 21. Références à conserver dans le contenu ou les notes de vérification

Les liens ci-dessous ont servi de base à la conversation. Les détails de version et certains raccourcis doivent être revérifiés au moment de finaliser le contenu de production.

## Adobe Illustrator

- https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/draw-shapes/draw-line-segments-with-the-pen-tool.html
- https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/draw-shapes/draw-curves-with-the-pen-tool.html
- https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/modify-paths/convert-anchor-points-on-a-path.html
- https://helpx.adobe.com/illustrator/using/adjust-path-segments.html
- https://helpx.adobe.com/illustrator/desktop/paint-and-fill/learn-painting-basics/about-fills-and-strokes.html
- https://helpx.adobe.com/illustrator/desktop/paint-and-fill/learn-painting-basics/about-live-paint.html
- https://helpx.adobe.com/illustrator/desktop/paint-and-fill/learn-painting-basics/create-multiple-fills-and-strokes.html
- https://helpx.adobe.com/illustrator/using/default-keyboard-shortcuts.html
- https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/modify-paths/add-or-remove-anchor-points.html
- https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/modify-paths/turn-off-automatic-addition-or-deletion-of-anchor-points.html
- https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/modify-paths/auto-simplify-paths.html

## Affinity

- https://affinity.studio/help/tools-tools-pen/
- https://affinity.studio/help/tools-tools-node/
- https://affinity.studio/help/curves-shapes-draw-lines-and-shapes/
- https://affinity.studio/help/curves-shapes-edit-lines-and-shapes/
- https://affinity.studio/help/panels-appearance-panel/
- https://affinity.studio/help/tools-tools-vector-flood-fill/
- https://affinity.studio/help/curves-shapes-expand-stroke/
- https://affinity.studio/help/workspace-shortcuts-vector-studio/

## Figma

- https://help.figma.com/hc/en-us/articles/360040450213-Vector-networks
- https://help.figma.com/hc/en-us/articles/360039957634-Edit-vector-layers
- https://help.figma.com/hc/en-us/articles/360041003694-Guide-to-fills
- https://help.figma.com/hc/en-us/articles/360049283914-Apply-and-adjust-stroke-properties
- https://help.figma.com/hc/en-us/articles/5665442977431-Select-keyboard-layout
- https://help.figma.com/hc/en-us/articles/33792593975575-Simplify-a-vector-path
- https://developers.figma.com/docs/plugins/api/VectorNetwork/

## SVG et mathématiques

- https://www.w3.org/TR/SVG/paths.html
- https://www.w3.org/TR/SVG2/painting.html
- https://pages.mtu.edu/~shene/COURSES/cs3621/NOTES/

---

# 22. Instruction de démarrage pour Codex

À partir de ce document et de son compagnon `parcours_essentiel_bezier_debutants_v3.md` :

1. inspecter le dépôt existant ;
2. produire un inventaire des routes, composants, données et mécanismes de progression ;
3. comparer cet inventaire à la cible décrite ici ;
4. proposer un plan de migration sans réécriture inutile ;
5. introduire le graphe de contenu partagé et `LearningDepth` ;
6. créer le sélecteur Essentiel / Avancé ;
7. conserver l’existant fonctionnel et la progression locale ;
8. commencer par le parcours vertical Essentiel :

```text
Lire et tracer
→ piloter les poignées
→ ajouter, supprimer et simplifier
→ ouvrir, fermer et remplir
→ cœur à quatre nœuds
→ transfert vers un second logiciel
```

9. relier chaque mission aux blocs avancés correspondants ;
10. ne pas inventer de captures ou de raccourcis non vérifiés ;
11. implémenter par petites étapes testables ;
12. documenter les décisions dans le dépôt ;
13. traiter le benchmark avancé du cœur comme l’extension du premier parcours complet, pas comme un module séparé sans continuité ;
14. vérifier que le changement Essentiel ↔ Avancé ne réinitialise ni l’exercice, ni les préférences, ni la progression.
