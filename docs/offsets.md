# Décalages, contours et marges

## Contrat utilisateur

L’Atelier propose un décalage signé sur une forme SVG importée :

- sur un contour fermé, une valeur positive crée une marge extérieure et une valeur négative un retrait intérieur ;
- sur une forme composée, l’extérieur, les trous et les îlots sont envoyés ensemble et reclassés après le calcul ;
- un retrait qui élimine toute la zone produit un état vide explicite et désactive la création ;
- la zone de sécurité est un overlay non destructif qui superpose la source et le résultat ;
- **Créer une géométrie** ajoute le résultat comme objet SVG distinct, sans supprimer la source, et crée un snapshot annulable.

La valeur visible est la convention du produit. Cavalier définit un offset positif vers l’intérieur d’un contour anti-horaire ; l’adaptateur inverse donc le signe des contours fermés afin que `+` signifie toujours « extérieur » dans l’Atelier. L’orientation des anneaux est normalisée avant l’appel : extérieurs anti-horaires, trous horaires et îlots à nouveau anti-horaires.

## Formes composées

Une forme SVG `evenodd` assainie peut être rendue comme plusieurs chemins auxiliaires dans l’Atelier. Le sélecteur de décalage les regroupe néanmoins en un seul opérande à partir de sa source composée. Le Worker utilise `Shape.fromPlines()`, puis restitue chaque région extérieure avec ses trous. Un trou sans extérieur propriétaire est rejeté au lieu de produire un résultat partiel.

L’aperçu et la géométrie créée peuvent contenir plusieurs régions. Chaque région est un chemin SVG explicite ; ses trous restent des sous-chemins du même objet avec `fill-rule="evenodd"`.

## Chemins ouverts

Un chemin ouvert dispose uniquement d’un aperçu parallèle. Pour un chemin parcouru de son départ vers sa fin, une valeur positive suit le côté droit dans le repère SVG et une valeur négative le côté gauche. L’aperçu conserve les extrémités ouvertes et ne produit jamais de `Z`.

Cette fonction ne prétend pas développer un stroke complet : elle ne synthétise ni cap, ni onglet, ni biseau, ni variante de jointure. La conversion en nouvelle géométrie reste donc désactivée pour les chemins ouverts ; le rendu SVG existant demeure la référence pour ces attributs.

## Exécution et sûreté

Les aperçus passent par le Worker géométrique et le canal `workshop-offset` en mode `latest-wins`. Les polylignes sont des copies dérivées du SVG canonique. Chaque requête capture un snapshot immuable `{révision, opérande, distance, jeton}` ; opérande, curseur, sélection pointeur et actions concurrentes restent désactivés pendant le calcul. Le résultat ne peut être publié ni appliqué si son jeton ou sa révision est devenu obsolète, puis le focus revient au contrôle déclencheur.

Avant toute mutation, l’application :

1. compose le SVG suivant dans un conteneur isolé ;
2. repasse l’ensemble par l’assainissement SVG ;
3. vérifie le nombre de contours attendu, trous compris ;
4. enregistre l’état précédent dans l’historique local ;
5. remplace enfin l’analyse affichée.

Une erreur, un résultat vide ou une réponse obsolète ne modifie ni le SVG ni l’historique. Cavalier reste local, différé et absent du thread principal lorsque seul le Worker est utilisé.

## Couverture

Les tests couvrent la marge extérieure, le retrait, la disparition, une forme composée extérieur + trou, le regroupement de l’opérande, l’overlay activable, la création distincte, l’annulation et un chemin ouvert sans fermeture inventée. `performance.html` mesure `geometry.offset` sur le corpus de complexité avec un budget p95 commun aux opérations géométriques de 60 ms. La valeur courante, les séries froides/chaudes et l’environnement restent consignés dans `QA-PERFORMANCE.json` et `PERFORMANCE-RESULTS.json`.
