# Sources des icônes d’outils

Les pictogrammes de la Plume, de la sélection et de la Main proviennent de
jeux existants. Ils ne sont pas redessinés à partir de captures d’écran.

- **Illustrator / Photoshop** : `VectorDraw` et `AnchorSelect` de
  [Spectrum Web Components](https://opensource.adobe.com/spectrum-web-components/components/icons-workflow/),
  version 1.12.2, licence Apache-2.0. La Plume Photoshop est le même geste
  qu’Illustrator ; le labo n’ajoute pas un cinquième mode.
- **Figma** : `Pen` et `Move` de
  [UI3 Icons](https://3icons.pages.dev/), version 0.1.0, licence MIT. Ce jeu
  indique utiliser les formes du fichier UI3 publié par Figma.
- **Main** : `Hand` de [Lucide](https://lucide.dev/), version 1.31.0,
  licence ISC. Sa silhouette reste lisible à 16 px et évite d’alourdir le
  premier chargement.
- **Affinity** : l’[aide officielle de l’outil Plume](https://affinity.help/designer2/fr.lproj/pages/Tools/tools_pen.html)
  et celle de l’[outil Nœud](https://affinity.help/designer2/fr.lproj/pages/Tools/tools_node.html)
  servent de référence sémantique et visuelle. Affinity ne proposant pas de
  kit SVG public réutilisable, l’interface emploie les équivalents ouverts les
  plus proches : la plume UI3 et la sélection d’ancrage Spectrum.

Les boutons conservent des noms accessibles indépendants de l’image affichée.

## Marques des quatre modes

Les logos du sélecteur supérieur sont des SVG inline, pour rester lisibles hors
ligne et à 18 px. Chaque nœud garde `data-icon-source` vers le fichier officiel :

- **Illustrator** : [Adobe Illustrator CC icon](https://commons.wikimedia.org/wiki/File:Adobe_Illustrator_CC_icon.svg)
  (carré `#300`, lettres Ai `#ff9a00`).
- **Figma** : [Figma-logo.svg](https://commons.wikimedia.org/wiki/File:Figma-logo.svg)
  (cinq blobs aux couleurs officielles, proportions 2×3 conservées).
- **Affinity** : [Affinity Designer V2 icon](https://commons.wikimedia.org/wiki/File:Affinity_Designer_V2_icon.svg)
  (navy `#134881` et dégradé cyan).
- **The Bézier Game** : la [plume verticale](https://bezier.method.ac/img-penne.png)
  du jeu, sur le orange `#e66f33` de la marque — pas le favicon « bo », illisible
  en flèche à cette taille.

Photoshop n’a pas d’icône dédiée : sa Plume est celle du mode Illustrator.
Une copie locale des SVG d’Adobe, Figma, Affinity et de la plume Bézier Game
vit dans `assets/`. `index.html` les charge en `<img>` pour rester sous le
budget de transfert initial ; le build autonome les inline pour `file:`.
