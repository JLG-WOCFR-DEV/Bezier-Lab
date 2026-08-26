# Espace Apprendre — Bézier Lab 2.3

Ce document décrit l’organisation pédagogique de l’espace plein écran accessible avec le bouton livre ou la touche `J`. Son menu réunit trois onglets — parcours d’apprentissage, cours généraliste et Académie vectorielle — sans dupliquer leurs contenus, puis calcule un état de progression commun. Le bouton « Retour au jeu » est l’unique action de sortie dans son en-tête.

Pour un groupe qui n’a que 15 à 20 minutes de théorie, le bouton **R** (à côté du `?`, raccourci `R`) suffit : cubiques, Plume, fermer/ouvrir. Ce n’est pas un substitut des 38 unités ci-dessous.

Les copies du parcours, des cartes, des notes, de l’examen et du rapport sont composées à 13 px minimum, comme le tutoriel Aide.

Les compteurs ci-dessous sont ceux du produit : neuf chapitres, douze laboratoires, seize niveaux et une évaluation.

## Finalité

À la fin du parcours, l’apprenant doit être capable de :

- reconnaître la structure d’une courbe de Bézier linéaire, quadratique ou cubique ;
- expliquer le rôle des ancres, points de contrôle, poignées et tangentes ;
- décrire le principe de l’algorithme de De Casteljau, y compris l’insertion d’un nœud à `t` sans changer la courbe ;
- distinguer paramètre, vitesse paramétrique et longueur d’arc ;
- expliquer pourquoi une forme vectorielle peut être rerastérisée à une nouvelle échelle ;
- utiliser l’outil Plume pour créer, reprendre, ouvrir et fermer un chemin ;
- choisir un mode de miroir adapté à la continuité recherchée, et distinguer Sharp, Smooth et Smart ;
- distinguer G1, C1 local et G2 ; une paire de poignées égales ne prétend pas G2 ;
- distinguer géométrie du chemin, apparence du contour et remplissage ;
- produire le même trou en `nonzero` et en région Figma, et expliquer pourquoi les interfaces diffèrent ;
- distinguer Join, Unite, Merge et Shape Builder ;
- réduire le nombre de nœuds sans détériorer la silhouette ;
- comparer les principaux modèles d’édition de Figma, Illustrator, Affinity, Penpot et autres environnements vectoriels ;
- exporter un rapport local attestant des chapitres, laboratoires et niveaux réalisés.

## Les 38 unités suivies

La progression globale repose sur trente-huit unités indépendantes :

| Composante | Unités | Validation |
|---|---:|---|
| Cours généraliste | 9 | question de fin de chapitre réussie |
| Académie vectorielle | 12 | phase « Maîtriser » réussie |
| Niveaux pratiques | 16 | niveau marqué comme terminé |
| Évaluation finale | 1 | théorie, pratique et résultat global validés |
| **Total** | **38** | |

Un score pratique élevé ne valide donc pas automatiquement la théorie, et l’inverse est également vrai. Les laboratoires n’altèrent jamais le score, la maîtrise ou la tentative des niveaux de dessin.

## Le cursus en onze étapes

Le bouton **Continuer** reprend la première unité incomplète, dans cet ordre.

### 01 — Comprendre la courbe

Contenus :

- Anatomie d’une courbe ;
- algorithme de De Casteljau.

Objectif : passer d’une représentation intuitive de « ligne courbe » à une représentation paramétrique définie par quelques points. L’insertion d’un nœud à `t` subdivise exactement le segment.

### 02 — Paramètre et rendu

Contenus :

- paramètre, tangente et longueur d’arc ;
- zoom vectoriel et tessellation.

Objectif : comprendre pourquoi une progression uniforme de `t` n’est pas une vitesse uniforme et comment le moteur produit finalement des pixels.

### 03 — Premières formes

Niveaux :

- Angles nets ;
- Cercle équilibré.

Objectif : placer les points aux changements structurels et contrôler une forme régulière avec un minimum de nœuds.

### 04 — Maîtriser les poignées

Contenus :

- chapitre cours Miroirs (Sharp / Smooth / Smart) ;
- laboratoire Miroirs et continuité, avec peigne de courbure ;
- Goutte ;
- Cœur et pointes.

Objectif : distinguer point lisse, point symétrique et cuspide ; reconnaître Smart comme une assistance Affinity, jamais comme une magie ; lire G1 sans prétendre G2.

### 05 — Comprendre les chemins

Contenus :

- SVG et chemins ;
- laboratoire Raccords et chirurgie (Join ≠ Unite ≠ Merge) ;
- Vague en S.

Objectif : comprendre la direction, les extrémités, les sous-chemins et les opérations de reprise ou de jonction.

### 06 — Séparer géométrie et apparence

Contenus :

- chapitre Chemin, contour et remplissage ;
- laboratoire Jointures de contour (alignement centré vs intérieur / extérieur).

Objectif : ne plus confondre la courbe centrale avec la silhouette produite par l’épaisseur, les extrémités, la limite d’onglet ou l’alignement du trait.

### 07 — Optimiser le tracé

Contenus :

- laboratoire Économie de nœuds ;
- Feuille ;
- Nuage.

Objectif : supprimer les points redondants, éviter les micro-bosses et produire un rythme plus régulier.

### 08 — Gérer les surfaces complexes

Contenus :

- laboratoire Tracés composés (`nonzero` / `evenodd`, winding, îlot) ;
- laboratoire Régions Figma (seau, cellules, pas une fill-rule globale) ;
- Anneau double.

Objectif : gérer plusieurs contours, les trous, le sens, et produire le même trou en fill-rule et en région Figma.

### 09 — Diagnostiquer et construire

Contenus :

- laboratoire Auto-intersections ;
- laboratoire Opérations booléennes ;
- laboratoire Shape Builder ;
- laboratoire Comparateur d’assemblage ;
- laboratoire Trois lectures du trou ;
- laboratoire Offsets et marges.

Objectif : localiser un croisement, assembler sans confondre Pathfinder et Shape Builder, relire le même trou sous trois conventions, puis décaler un contour.

### 10 — Comparer les écosystèmes

Contenus :

- comparaison des logiciels ;
- arcs, splines, NURBS, élévation de degré et cercle rationnel vs cubique.

Objectif : comprendre qu’une même géométrie peut être présentée par des modèles d’édition très différents, et qu’une cubique de cercle reste une approximation.

### 11 — Valider les acquis

Contenus :

- questionnaire théorique ;
- quatre niveaux pratiques imposés ;
- rapport final.

Objectif : vérifier à la fois le vocabulaire, le raisonnement et l’exécution.

## Évaluation théorique

La banque contient trente questions. Une tentative en sélectionne douze sans doublon. Le jeu de questions change avec le numéro de la tentative, tout en restant déterministe pour faciliter les tests et la reproductibilité.

Le calcul est :

```text
résultat théorique = réponses correctes / 12 × 100
```

Le seuil minimal est de `70 %`. Le meilleur résultat est conservé. Une tentative peut être relue après soumission : chaque question affiche la réponse attendue, une justification et un retour vers le contenu associé.

## Évaluation pratique

Les quatre niveaux obligatoires représentent quatre familles de compétences :

| Niveau | Seuil | Compétence observée |
|---|---:|---|
| Angles nets | 85 | nœuds structurels et segments sans courbure parasite |
| Cercle équilibré | 80 | tangentes régulières et économie de points |
| Cœur et pointes | 78 | cuspides et poignées dissociées |
| Anneau double | 75 | plusieurs contours et trou central |

Le score pris en compte est le meilleur score enregistré pour le niveau. Le nombre de tentatives et le niveau d’aide utilisé restent visibles dans les données du jeu et dans les exports détaillés.

## Résultat combiné

```text
résultat global = théorie × 0,40 + moyenne pratique × 0,60
```

La validation exige simultanément :

- théorie au moins égale à `70 %` ;
- quatre seuils pratiques atteints ;
- résultat global au moins égal à `75 %`.

Cette règle évite qu’une excellente théorie compense totalement une pratique absente, ou qu’un tracé réussi masque une incompréhension des notions fondamentales.

## Glossaire

Le glossaire sert de porte d’entrée transversale. La recherche est normalisée :

- conversion en minuscules ;
- suppression des diacritiques ;
- comparaison sur le terme, la catégorie et la définition.

Une recherche de `bezier`, `Bézier` ou `BEZIER` produit donc le même résultat.

Chaque définition possède un lien vers un chapitre ou un laboratoire. Le glossaire n’est pas une page isolée : il doit ramener l’apprenant vers une démonstration manipulable.

## Rapport

Le rapport local contient :

- la version de Bézier Lab ;
- la date de génération ;
- le nom ou identifiant local, lorsqu’il est renseigné ;
- le pourcentage global et le détail des 38 unités ;
- l’état de chaque chapitre ;
- les trois phases de chaque laboratoire ;
- le meilleur score et les tentatives de chaque niveau ;
- le meilleur résultat théorique ;
- les quatre seuils pratiques ;
- le résultat combiné.

### JSON

Le JSON conserve la structure complète. Il convient à l’archivage, à une future importation ou à un traitement automatisé.

### CSV

Le CSV utilise le point-virgule et ajoute un BOM UTF-8. Il s’ouvre correctement dans les tableurs francophones courants. Les guillemets et séparateurs présents dans les textes sont échappés.

### Impression

Le mode impression masque la navigation, les contrôles et les éléments non nécessaires. Il permet d’imprimer ou d’enregistrer le rapport en PDF depuis le navigateur.

## Confidentialité et persistance

Bézier Lab ne possède aucun serveur de comptes. Les informations sont enregistrées dans `localStorage` sous des clés distinctes pour :

- le jeu ;
- le cours ;
- l’Académie ;
- le parcours et l’évaluation.

Conséquences :

- la progression ne quitte pas la machine ;
- deux navigateurs possèdent deux progressions différentes ;
- un nettoyage des données du site supprime la progression ;
- l’export du rapport est nécessaire avant un changement de poste lorsque les résultats doivent être conservés.

## Usage en cours

### Parcours entièrement autonome

L’étudiant suit le bouton **Continuer** jusqu’à l’évaluation, puis remet le JSON ou le CSV exporté. Cette voie convient à une séance asynchrone ou à un travail à distance.

### Parcours accompagné

L’enseignant peut interrompre le cursus après chaque bloc :

1. fondements (étapes 01–03) ;
2. poignées et continuité (étape 04) ;
3. chemins et apparence (étapes 05–06) ;
4. surfaces, régions et assemblage (étapes 07–09) ;
5. écosystèmes et évaluation (étapes 10–11).

Les laboratoires servent alors de démonstrations collectives et les niveaux de travaux individuels.

### Évaluation formative

Les seuils restent visibles mais le rapport n’est pas utilisé comme note. L’étudiant recommence les niveaux après consultation du plan de correction.

### Évaluation certificative locale

Les seuils par défaut peuvent servir de barème minimal. Comme l’application n’utilise ni authentification ni serveur, le rapport ne constitue pas une preuve d’identité inviolable. Il doit être combiné à une surveillance, une remise de fichier contrôlée ou une activité présentielle lorsqu’un enjeu certificatif réel existe.

## Accessibilité

Le parcours fournit :

- une navigation au clavier ;
- des intitulés accessibles pour les boutons et dialogues ;
- un ordre de focus cohérent ;
- des états communiqués en texte, pas uniquement par couleur ;
- une interface responsive jusqu’aux écrans 5K ;
- un mode imprimable.

Les laboratoires géométriques restent principalement visuels. Ils doivent être accompagnés d’explications textuelles pour les utilisateurs qui ne peuvent pas exploiter la manipulation graphique.
