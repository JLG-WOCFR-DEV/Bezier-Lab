# Atelier de niveaux SVG — Guide complet

Ce guide décrit le flux recommandé pour transformer vos SVG en exercices Bézier Lab.

## 1. Préparer le SVG

Utilisez de préférence un fichier avec :

- un `viewBox` explicite ;
- une forme centrée et suffisamment grande ;
- un élément géométrique distinct par contour ;
- des transformations simples ;
- aucun texte non vectorisé ;
- aucun élément raster indispensable ;
- un nombre raisonnable de contours.

Les géométries compatibles sont `path`, `circle`, `ellipse`, `rect`, `line`, `polyline` et `polygon`.

### Plusieurs contours

Pour un logo comprenant une silhouette externe et un trou interne, créez deux éléments `<path>` distincts. Évitez un unique `path` composé de plusieurs sous-chemins si vous souhaitez placer un départ différent sur chaque contour.

### Ouvert ou fermé

Un niveau applique actuellement une même règle à tous ses contours :

- **fermé** : chaque tracé revient à son départ ;
- **ouvert** : chaque tracé possède un départ et une fin.

Pour un SVG mélangeant les deux cas, créez deux niveaux séparés ou adaptez la géométrie avant import.

## 2. Ouvrir l’atelier

Utilisez l’une des entrées suivantes :

- bouton Atelier dans la barre supérieure ;
- bouton **Ouvrir l’atelier de niveaux** dans le panneau Propriétés ;
- touche `A`.

Vous pouvez aussi utiliser le bouton d’import rapide : le fichier est directement ouvert dans l’atelier.

## 3. Lire le diagnostic

Le diagnostic indique :

- le nombre de géométries reconnues ;
- le `viewBox` normalisé ;
- les transformations conservées ;
- les éléments ignorés ;
- la présence de contours ouverts ;
- la présence éventuelle de plusieurs sous-chemins dans un même `path`.

Le nettoyage supprime les scripts et ignore les éléments non géométriques. Le fichier reste local dans le navigateur.

## 4. Définir les repères

### Silhouette fermée

1. Laissez **Silhouette fermée** activé.
2. Sélectionnez le contour `01`, `02`, etc.
3. Cliquez sur le contour à l’endroit où l’apprenant doit commencer.
4. Répétez pour chaque contour.

Le repère est affiché sous la forme `D1`, `D2`, etc. Le dernier geste reviendra sur ce repère.

### Chemin ouvert

1. Désactivez **Silhouette fermée**.
2. Activez **Départ** et cliquez sur le début du contour.
3. Activez **Fin** et cliquez sur l’autre extrémité.
4. Utilisez **Inverser** pour échanger rapidement le sens.

Les repères sont affichés sous la forme `D1`/`F1`, `D2`/`F2`, etc.

## 5. Définir les règles

### Nœuds idéaux

Le nombre idéal sert de référence pédagogique et influence la note d’efficacité. Avant d’enregistrer une solution experte, l’atelier propose une estimation issue du SVG.

Après l’enregistrement d’une solution, ce nombre est remplacé par le nombre réel de nœuds de la solution.

### Nœuds maximum

Le budget maximal indique au joueur combien de nœuds restent disponibles. Il doit être supérieur ou égal au nombre idéal.

### Score requis

Le score requis marque le niveau comme réussi. Une valeur entre 65 et 75 convient généralement :

- 60–67 : exercice d’initiation ;
- 68–75 : exercice standard ;
- 76–85 : exercice de précision.

### Tolérance

- **Strict** : contour fin, utile pour les formes géométriques ;
- **Standard** : compromis recommandé ;
- **Souple** : utile pour les premières courbes organiques.

La tolérance agit sur le corridor de validation et les messages d’erreur localisés.

### Profil conseillé

- **Bézier Game** : départ/fin guidés et fermeture magnétique ;
- **Illustrator** : chemin orienté, fermeture sur le premier nœud ;
- **Figma** : réseau vectoriel et fermeture sur un nœud existant.

Le profil conseillé est enregistré avec le niveau. L’apprenant peut toujours comparer les autres comportements.

## 6. Enregistrer sans solution

Le bouton **Créer le niveau** enregistre immédiatement :

- la géométrie ;
- les repères ;
- les règles ;
- les textes pédagogiques.

Le niveau apparaît à la fin du panneau Niveaux avec un badge `SVG`.

Un niveau sans solution reste jouable, mais l’indice visuel et la démonstration experte ne sont pas disponibles.

## 7. Enregistrer une solution experte

Utilisez **Créer puis enregistrer la solution** ou, pour un niveau existant, la commande de solution du panneau Propriétés.

L’application ouvre une session temporaire :

1. tracez le premier contour ;
2. fermez-le ou terminez-le selon sa règle ;
3. tracez les contours suivants dans l’ordre ;
4. vérifiez les compteurs de la barre d’auteur ;
5. cliquez **Enregistrer la solution**.

La solution met à jour :

- le budget idéal ;
- les départs ;
- les fins des chemins ouverts ;
- l’indice visuel.

`Entrée` termine un chemin ouvert pendant l’enregistrement. **Annuler** restaure la session de jeu précédente sans modifier la solution.

## 8. Modifier un niveau

Sur un niveau local, le panneau Propriétés affiche une section **Atelier SVG**.

Vous pouvez :

- modifier les textes et règles ;
- replacer les repères ;
- remplacer le SVG ;
- réenregistrer la solution ;
- exporter uniquement ce niveau ;
- le supprimer du navigateur.

La suppression retire également ses scores locaux.

## 9. Exporter et partager

### Un seul niveau

Utilisez **Exporter** dans la section du niveau courant. Le fichier JSON contient la géométrie nettoyée, les règles et la solution.

### Tous les niveaux

Utilisez **Exporter mes niveaux** ou `Ctrl/Cmd + Maj + E`.

### Importer

Utilisez **Importer un pack**. Les entrées valides sont ajoutées ; les entrées invalides sont ignorées avec un bilan. Une collision d’identifiant crée une copie avec un nouvel identifiant.

Aucun serveur n’est requis pour échanger les packs entre enseignants ou postes de travail.

## 10. Conseils pédagogiques

Pour une progression cohérente :

1. droites et angles ;
2. cercle à quatre points ;
3. courbe en S ouverte ;
4. alternance angle/courbe ;
5. cuspide avec poignées dissociées ;
6. plusieurs contours ;
7. logo ou pictogramme ;
8. silhouette organique optimisée.

Une solution experte doit viser la stabilité des tangentes et non seulement le nombre minimal absolu de nœuds.

## 11. Résolution des problèmes

### Le SVG est vide

Vérifiez que la forme n’est pas uniquement du texte, une image, un masque ou un `clipPath`.

### Un seul contour est détecté alors que la forme en contient plusieurs

Le fichier contient probablement plusieurs sous-chemins dans un seul élément `<path>`. Séparez-les dans Illustrator, Figma, Inkscape ou votre éditeur SVG.

### Les repères ne sont pas au bon endroit

Cliquez directement sur la ligne dans l’aperçu. La position est aimantée à l’échantillon le plus proche. Utilisez **Réinitialiser** pour revenir aux extrémités détectées.

### La fermeture est impossible

Vérifiez la règle ouverte/fermée, le nombre maximal de nœuds et le profil de Plume actif.

### Les niveaux ont disparu

Les niveaux sont conservés dans `localStorage`. Un nettoyage des données du navigateur peut les supprimer. Exportez régulièrement un pack JSON pour les archiver.


---

## Sous-chemins composés en version 1.8

Un seul élément `<path>` peut contenir plusieurs contours séparés par des commandes `M`. Bézier Lab les détecte et les transforme automatiquement en contours éditables distincts.

```svg
<path fill-rule="evenodd"
      d="M10 10H90V90H10Z M30 30V70H70V30Z" />
```

Dans l’atelier, cet exemple devient deux contours pour :

- l’ordre de tracé ;
- les repères `D1`, `D2` ;
- les solutions expertes multi-contours ;
- le budget et la validation de fin.

Le chemin original est aussi conservé comme source de remplissage invisible. Cela permet au score de silhouette de respecter les trous et la règle `evenodd`, alors que les deux contours restent accessibles séparément.

Les commandes relatives sont converties en coordonnées absolues. Les commandes prises en charge sont `M`, `L`, `H`, `V`, `C`, `S`, `Q`, `T`, `A` et `Z`.

### Vérification recommandée

Après l’import :

1. contrôlez le nombre de contours indiqué dans le diagnostic ;
2. sélectionnez chaque numéro sous l’aperçu ;
3. placez les repères dans l’ordre pédagogique voulu ;
4. vérifiez le sens de chaque contour avec **Inverser** ;
5. enregistrez une solution experte si les trous ou les contours internes doivent être expliqués.

L’import, l’export et la réimportation sont idempotents : le balisage ne s’enveloppe pas dans de nouveaux groupes à chaque passage.
