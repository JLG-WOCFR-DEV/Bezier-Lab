# Tutoriel — Figma, Illustrator, Affinity et Bézier Game

Bézier Lab propose quatre **modes de Plume** : Figma, Illustrator, Affinity et Bézier Game. Chaque mode associe la disposition familière de ses outils au comportement correspondant : création des poignées, fin d’un chemin ouvert et fermeture.

Les icônes du haut et le sélecteur **Comportement Plume**, dans le panneau Propriétés, représentent donc le même réglage. Choisir un mode dans l’un met immédiatement l’autre à jour. Le mode Bézier Game utilise une interface simplifiée, sans outil de sélection directe après la pose d’un point.

Le tutoriel comparatif s’ouvre avec le petit bouton `?` en haut à gauche ou avec `T`. Le bouton **R**, juste à côté, ou le raccourci `R` hors d’un champ, ouvre un texte de 15 à 20 minutes : cubiques, ancres, poignées, gestes de Plume, et ce qui change pour fermer un chemin. La pratique du profil actif se lance avec `G`.

Dans le menu **Parcours**, à gauche d’Annuler/Rétablir, deux parcours se choisissent :

- **Bézier Game** reprend les formes d’origine de The Bézier Game (angle, maison, cercle, puis les défis). C’est le parcours par défaut, utile comme point de référence.
- **Bézier Academy** conserve les seize exercices pédagogiques (angles nets, cercle équilibré, etc.).

**Bézier Academy** a trois tutoriels guidés ; **Bézier Game** en a quatre, comme le site original (angle, maison, cercle, cœur). **Passer les tutoriels** saute au premier défi.

Sur ordinateur, quand le zoom masque une partie de la forme, maintenez `Espace` : le pointeur devient une main. Sans relâcher la touche, glissez pour déplacer la vue, puis relâchez `Espace` pour retrouver la Plume ou la Sélection directe. Un clic sur la scène, ou le chargement d’un niveau, rend le focus au canevas pour que `Espace` ne déclenche plus **Niveau suivant**. Ce geste déplace seulement la caméra : il ne déplace aucun nœud et ne modifie pas le tracé.

## 1. Lire le Live Coach

Lorsque la Plume est active, une petite fiche suit le pointeur. Elle annonce l’action qui sera produite au prochain clic ou glisser.

Exemples :

- **Commencer un tracé** : aucun chemin n’est actif ;
- **Ajouter un nœud** : le prochain point prolongera le chemin ;
- **Reprendre cette extrémité** : le nœud appartient à un chemin ouvert terminé ;
- **Fermer sur ce nœud** : le profil Figma créera une boucle sur un nœud intérieur ;
- **Cliquer ou glisser pour fermer** : le profil Illustrator rejoint le premier nœud ;
- **Fermer et valider** : le budget Bézier Game est atteint ;
- **2 nœuds manquants** : la fermeture guidée reste verrouillée ;
- **Clic : finir · glisser : poignées inégales** : `Ctrl/Cmd` est maintenu dans le profil Illustrator.

Le trait en pointillés entre le dernier nœud et le pointeur est un **aperçu**, pas encore une partie du chemin. Lorsqu’un nœud de fermeture est survolé, l’aperçu se fixe exactement sur lui. Sa couleur et son rythme distinguent la fermeture standard, la fermeture de réseau et la fin guidée.

Le Live Coach n’est pas affiché sur les appareils tactiles, où il masquerait la zone de contact.

## 2. Tableau comparatif

| Geste | Figma | Illustrator | Affinity | Bézier Game |
|---|---|---|---|---|
| Point d’angle | clic | clic | Sharp : clic | clic dans le repère attendu |
| Point courbe | clic-glisser | clic-glisser | Smooth : clic-glisser | clic-glisser |
| Contrainte | `Maj` | `Maj` | `Maj` | `Maj` |
| Dissocier les poignées | `Alt/Option` ou miroir **Aucun** | `Alt/Option` | Sharp, ou `Alt/Option` | `Alt/Option` |
| Laisser ouvert | `Échap` | `Ctrl/Cmd` + clic hors du chemin ; `Échap` avec aperçu | `Échap` ou `Ctrl/Cmd` + clic | atteindre le repère **Fin**, puis `Entrée` |
| Fermer | cliquer un nœud déjà présent | cliquer ou glisser le premier nœud | cliquer ou glisser le premier nœud | revenir dans le repère **Départ** |
| Fin de niveau | manuelle | manuelle | manuelle | automatique après aimantation et validation |

## 3. Pratique guidée interactive

La pratique guidée ne modifie pas le niveau en cours. Bézier Lab mémorise avant de commencer :

- le niveau et le profil actifs ;
- le tracé et la sélection ;
- l’historique d’annulation/rétablissement ;
- le zoom et la position de la caméra ;
- le score, le diagnostic et l’état de la solution.

À la sortie, ces éléments sont restaurés.

Le coach reconnaît les gestes. Une étape n’avance donc pas parce que l’utilisateur clique sur « Suivant », mais parce que la géométrie ou le raccourci attendu a effectivement été utilisé.

### Commandes de la pratique

- **Recommencer** : efface l’exercice et revient à l’étape 1 ;
- **×** : quitte immédiatement et restaure la session ;
- **Revenir au niveau** : apparaît après les quatre gestes reconnus ;
- `G` pendant une pratique : recommence la séquence active.

## 4. Profil Figma — réseau vectoriel

### Logique générale

Figma ne limite pas la géométrie à une suite orientée allant strictement du premier au dernier point. Un réseau peut contenir des branches et plusieurs régions fermées. Bézier Lab représente cette logique sur une branche à la fois.

### Créer les poignées

Dans **Propriétés > Miroir des poignées**, choisissez :

1. **Aucun** : la poignée opposée reste indépendante ;
2. **Angle** : l’angle est réfléchi, mais la longueur opposée reste inchangée ;
3. **Angle + longueur** : la poignée opposée est symétrique en angle et en longueur.

`Alt/Option` libère temporairement la poignée pendant le glisser.

### Laisser ouvert

Appuyez sur `Échap`. La branche est désélectionnée sans relier ses extrémités. Le Live Coach affiche ensuite **Reprendre cette extrémité** au survol du premier ou du dernier nœud.

### Fermer

Avec la Plume active, revenez sur **un nœud déjà présent**. Il n’est pas nécessaire de revenir au premier point. Bézier Lab conserve la branche qui précède ce nœud et crée une région fermée entre ce nœud et l’extrémité active.

### Séquence reconnue par le coach

1. Posez deux nœuds et créez au moins une vraie poignée.
2. Appuyez sur `Échap`.
3. Cliquez une extrémité ouverte pour reprendre la branche.
4. Ajoutez des nœuds, puis cliquez un nœud intérieur pour former une boucle.

Une fermeture sur le premier nœud ne valide pas la dernière étape : le coach demande volontairement un nœud intérieur afin de montrer ce qui différencie Figma.

## 5. Profil Illustrator — chemin orienté

### Logique générale

Illustrator traite le tracé comme une suite possédant un premier et un dernier nœud. Une fermeture standard relie le dernier point au **premier**.

### Créer et modifier les poignées

- clic : point d’angle sans poignées ;
- clic-glisser : point lisse avec deux poignées colinéaires ;
- `Ctrl/Cmd` pendant le glisser : conserve l’axe commun mais autorise des longueurs différentes ;
- `Alt/Option` : casse la liaison ;
- clic sur le dernier nœud actif : retire sa poignée sortante pour repartir en segment droit.

### Pourquoi `Ctrl/Cmd` peut produire deux actions

Sur une zone vide, Illustrator utilise `Ctrl/Cmd` pour deux gestes proches :

- **clic sans déplacement** : terminer le chemin ouvert ;
- **clic-glisser réel** : créer un nouveau nœud et conserver l’axe des poignées avec des longueurs différentes.

Bézier Lab crée provisoirement le nœud au pointerdown, puis tranche au relâchement :

- si le pointeur n’a pas bougé, le point provisoire est retiré et le chemin se termine ;
- s’il a bougé, le point est conservé et les poignées deviennent asymétriques.

Le Live Coach résume cette ambiguïté par **Clic : finir · glisser : poignées inégales**.

### Laisser ouvert

Deux gestes sont représentés :

- `Ctrl/Cmd` + clic hors du chemin ;
- `Échap`, puisque l’aperçu élastique est toujours visible dans Bézier Lab.

### Fermer

Revenez sur le premier nœud :

- **clic** : fermeture sans modifier les poignées du premier point ;
- **clic-glisser** : fermeture et réglage de la poignée entrante du premier point ;
- `Alt/Option` pendant ce glisser : ajuste la poignée entrante sans déplacer la poignée sortante.

### Séquence reconnue par le coach

1. Créez un segment courbe avec au moins deux nœuds.
2. Ajoutez un nœud avec `Ctrl/Cmd`-glisser jusqu’à obtenir deux longueurs différentes.
3. Maintenez `Alt/Option` et déplacez une poignée.
4. Revenez sur le premier nœud et glissez avant de relâcher.

Un clic simple sur le premier nœud ferme bien le chemin, mais ne valide pas la dernière étape de l’exercice : le coach attend le réglage de tangente par glisser.

## 6. Profil Affinity — Sharp, Smooth, Smart

### Logique générale

Affinity construit une **courbe orientée**, comme Illustrator : un clic crée un angle, un clic-glissé crée une courbe, on ferme sur le premier nœud et on laisse ouvert par `Échap` ou `Ctrl/Cmd`-clic.

**Sharp, Smooth et Smart ne sont pas trois modes de dessin.** Ce sont les trois commandes **Convertir** du nœud sélectionné, documentées dans les barres contextuelles des outils Plume et Nœud. Dans **Propriétés > Convertir le nœud sélectionné** :

1. **Sharp** : poignées indépendantes. Un clic sans glisser ne crée aucune courbe.
2. **Smooth** : poignées colinéaires, longueurs libres (G1, pas G2).
3. **Smart** : assistance qui égalise l’angle et la longueur d’une poignée **déjà posée**. Ce n’est pas une magie.

Sans sélection, les trois commandes restent visibles mais désactivées. Smart Mode de la Plume Affinity, qui ajuste automatiquement une courbe à partir de simples clics, est une autre fonction et n’est pas reproduit.

### Séquence reconnue par le coach

1. Cliquez sans glisser : le nœud posé est Sharp.
2. Cliquez-glissez le point suivant : le nœud posé est Smooth.
3. Sélectionnez un nœud courbe et choisissez Smart.
4. Fermez sur le premier nœud.

## 7. Profil Bézier Game — départ et fin guidés

Le parcours **Bézier Game** du menu Parcours reprend les quatre tutoriels d’origine (angle, maison avec Maj, cercle avec poignées, cœur avec Alt/Option) puis les défis, avec les mêmes budgets de nœuds que le site original : un maximum disponible et un idéal plus serré. En mode Bézier Game, la silhouette grise fait 12 px et votre trait 3 px, comme sur le site. Chaque tutoriel lance une démo rejouable (bouton reset). Le parcours **Bézier Academy** reste disponible pour les seize exercices pédagogiques, dont trois tutoriels.

### Ce qui est spécifique au jeu

Le jeu ajoute une mécanique de niveau à des conventions proches d’Illustrator :

- le premier point doit être placé sur le repère **Départ** ;
- un budget de nœuds limite la complexité ;
- un contour ouvert se termine au repère **Fin** ;
- une silhouette fermée se termine au retour dans **Départ** ;
- un tiroir descend du haut avec le compteur de nœuds, **Niveau suivant** et **Réessayer** ; le tracé et ses poignées restent lisibles.

### Forme ouverte

1. Posez le premier nœud dans Départ.
2. Tracez la forme.
3. Placez le dernier nœud dans la zone magnétique de Fin.
4. L’ancre est alignée sur le repère, le chemin est terminé et la validation démarre.

### Forme fermée

1. Posez le premier nœud dans Départ.
2. Utilisez le nombre de nœuds attendu.
3. Revenez dans la zone de Départ.
4. Cliquez pour conserver les poignées existantes, ou glissez pour régler la poignée entrante.
5. Le contour se ferme et la validation démarre.

Une fermeture trop précoce est refusée et le Live Coach indique le nombre de nœuds manquants.

### Ce qui est aimanté — et ce qui ne l’est pas

Bézier Lab aimante uniquement **l’ancre finale** au repère attendu. Il n’effectue pas d’optimisation globale et invisible des poignées.

L’impression d’un ajustement automatique à la fin peut provenir de deux phénomènes visibles :

- la dernière ancre est replacée exactement sur le repère ;
- un glisser sur le point de fermeture modifie explicitement la poignée entrante du premier point.

### Séquence reconnue par le coach

1. Cliquez dans le repère Départ.
2. Créez une vraie courbe.
3. Continuez jusqu’au nombre idéal indiqué.
4. Revenez dans Départ pour fermer automatiquement.

Les validations de précision et le score sont neutralisés pendant cet exercice : l’objectif est d’apprendre le geste, pas de reproduire parfaitement le cercle.

## 8. Lire les messages de validation

En dehors de la pratique, Bézier Lab peut afficher :

- **Trait bien placé** : le segment reste dans le corridor de tolérance ;
- **Déborde à l’extérieur** : une partie du trait dépasse la silhouette ;
- **Rentre trop à l’intérieur** : le trait coupe la forme ;
- **Cible non couverte** : une portion attendue n’est pas suivie.

Le message précise la zone — sommet, base, côté gauche, côté droit ou quadrant — et une ligne relie l’erreur au point cible le plus proche.

Quand le dernier contour est valide, **Forme réussie** apparaît et le bouton **Vérifier** devient **Score**.

Les messages sont repositionnés pour éviter les barres, panneaux, dock et autres notifications flottantes.

## 9. Séquence pédagogique générale

1. **Segments droits** — profil Illustrator, clics simples et fermeture sur le premier nœud.
2. **Courbe symétrique** — profil Figma, miroir Angle + longueur.
3. **Courbe asymétrique** — profil Illustrator, `Ctrl/Cmd` pendant le glisser.
4. **Cassure de tangente** — `Alt/Option` sur une poignée.
5. **Chemin ouvert** — comparer `Échap` en Figma, `Ctrl/Cmd`-clic ou `Échap` en Illustrator, puis le repère Fin du Bézier Game.
6. **Fermeture intérieure** — profil Figma, boucle sur un nœud antérieur.
7. **Fermeture guidée** — profil Bézier Game, clic puis glisser dans Départ.
8. **Optimisation** — refaire le niveau avec le nombre idéal de nœuds.

## 10. Limites assumées

- Le profil Figma représente une branche et une fermeture intérieure, pas tout un réseau multi-branches éditable simultanément.
- L’aperçu élastique Illustrator est toujours actif.
- `Entrée` confirme un tracé Bézier Game et ouvre le score une fois le contour terminé ; dans Affinity et Illustrator, terminer ouvert se fait par `Échap`.
- Le profil Bézier Game n’applique aucune correction cachée des poignées.
- La pratique guidée valide les gestes significatifs, mais ne remplace pas un test exhaustif de toutes les commandes des logiciels d’origine.

## 11. Sources de comportement consultées

- Figma Help Center — réseaux vectoriels et édition des couches vectorielles.
- Adobe Illustrator Help — dessin avec la Plume et aperçu du chemin.
- Affinity Designer — [outil Plume](https://affinity.help/designer2/fr.lproj/pages/Tools/tools_pen.html) et [outil Nœud](https://affinity.help/designer2/fr.lproj/pages/Tools/tools_node.html).
- Method of Action — journaux de conception et interface publique de The Bézier Game.

Les différences qui ne sont pas publiquement vérifiables sont signalées comme limites au lieu d’être présentées comme une reproduction exacte.

---

## Créer vos propres exercices

La version 1.7 ajoute un atelier accessible avec `A`. Il permet d’associer le comportement de Plume le plus pertinent à chaque SVG :

- **Bézier Game** pour un exercice très guidé avec départ et arrivée imposés ;
- **Illustrator** pour enseigner un chemin orienté et une fermeture explicite sur le premier point ;
- **Affinity** pour Sharp, Smooth et Smart, sans lissage inventé ;
- **Figma** pour travailler les branches ouvertes et les fermetures de réseau.

Le profil conseillé est une propriété pédagogique du niveau. Il ne modifie pas le SVG et n’empêche pas l’apprenant de tester un autre comportement.

Une solution experte peut être enregistrée dans le canevas principal. Elle sert à afficher l’indice, à fixer le nombre idéal de nœuds et à donner des extrémités exactes aux contours. Le flux complet est documenté dans `ATELIER-NIVEAUX.md`.

---

## Aide et difficulté

Le tutoriel des profils explique **comment les outils se comportent**. Le menu **Aide** choisit à la fois la difficulté et ce qui est révélé. La couleur décrit la difficulté : rouge est le plus difficile, vert est facile.

Après avoir choisi Figma, Illustrator, Affinity ou Bézier Game :

1. choisissez **Difficile — sans aide** pour une tentative autonome ;
2. utilisez **Normal — nœuds** si la structure du tracé est mauvaise ;
3. utilisez **Facile — tangentes** si les nœuds sont corrects mais les courbes restent tendues ou aplaties ;
4. conservez **Guidé — tracé exact** pour la démonstration finale ;
5. lancez **Vérifier**, puis ouvrez les zones du **Plan de reprise** dans l’ordre proposé.

Le profil actif change la manière de construire et fermer le chemin. Le plan de reprise, lui, utilise la même mesure géométrique pour les quatre profils.

Le bouton de reset placé avant Annuler/Rétablir demande confirmation : il efface la scène courante et relance la démonstration du niveau, sans réinitialiser toute la progression.


---

## Académie vectorielle, intégrée au parcours 2.1

Le tutoriel des profils explique **comment construire et fermer un chemin**. L’Académie, accessible avec `L`, isole cinq notions complémentaires :

1. miroir des poignées et continuité locale ;
2. reprise, jonction, ouverture et direction d’un chemin ;
3. apparence des jointures et extrémités d’un contour épais ;
4. réduction des nœuds avec mesure de la perte géométrique ;
5. trous, sens des sous-chemins et règles nonzero/evenodd.

Après le tutoriel initial, le parcours recommandé est : **Miroirs → Raccords → Jointures → Simplification → Tracés composés**. Le détail des exercices et leurs limites sont documentés dans `ACADEMIE.md`.


## Cours généraliste, intégré au parcours 2.1

La touche `C` ouvre un parcours distinct consacré aux fondations : formule cubique, De Casteljau, paramètre et longueur d’arc, rendu vectoriel, SVG, comparaison des principaux éditeurs et autres familles de courbes. Le cours explique la géométrie commune avant de revenir aux différences de gestes présentées dans ce tutoriel.
