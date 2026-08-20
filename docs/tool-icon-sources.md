# Sources des icônes d’outils

Les pictogrammes de la Plume, de la sélection et de la Main proviennent de
jeux existants. Ils ne sont pas redessinés à partir de captures d’écran.

- **Illustrator** : `VectorDraw` et `AnchorSelect` de
  [Spectrum Web Components](https://opensource.adobe.com/spectrum-web-components/components/icons-workflow/),
  version 1.12.2, licence Apache-2.0.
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
Les trois logos d’application proviennent des fichiers Wikimedia Commons déjà
référencés par l’interface ; ils vivent désormais dans `assets/` afin de garder
le HTML lisible et leur provenance séparée du code des contrôles.
