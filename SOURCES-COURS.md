# Sources officielles du cours Bézier

Dernière vérification documentaire : **juillet 2026**.

Cette liste privilégie les spécifications, documentations éditeurs et références primaires. Les descriptions intégrées à Bézier Lab sont des synthèses, pas des citations longues.

## SVG, rendu et géométrie

- SVG 2 — Paths : https://www.w3.org/TR/SVG/paths.html
- SVG 2 — Rendering Model : https://www.w3.org/TR/SVG/render.html
- SVG 2 — Painting / fill rules : https://www.w3.org/TR/SVG/painting.html
- SVG Strokes — `vector-effect` et contours : https://svgwg.org/specs/strokes/
- MDN — `getTotalLength()` : https://developer.mozilla.org/en-US/docs/Web/API/SVGGeometryElement/getTotalLength
- MDN — `getPointAtLength()` : https://developer.mozilla.org/en-US/docs/Web/API/SVGGeometryElement/getPointAtLength
- ECMAScript Number / IEEE 754 : https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number

## Courbes et algorithmes

- UC Berkeley CS184 — Bézier curves et De Casteljau : https://cs184.eecs.berkeley.edu/sp26/hw/hw2/section1/
- Apple TrueType Reference Manual — quadratic Bézier splines : https://developer.apple.com/fonts/TrueType-Reference-Manual/RM01/Chap1.html

## OpenType et polices

- OpenType `glyf` — contours quadratiques : https://learn.microsoft.com/en-us/typography/opentype/spec/glyf
- OpenType CFF2 — contours cubiques : https://learn.microsoft.com/en-us/typography/opentype/spec/cff2

## Adobe

- Illustrator — Pen tool : https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/draw-shapes/draw-curves-with-the-pen-tool.html
- Illustrator — adjustment and joining of path segments : https://helpx.adobe.com/illustrator/using/adjust-path-segments.html
- Illustrator — compound paths : https://helpx.adobe.com/illustrator/desktop/manage-objects/reshape-transform-objects/create-compound-paths.html
- Photoshop — Pen tool settings : https://helpx.adobe.com/photoshop/desktop/draw-shapes-paths/draw-lines-curves/overview-of-pen-tool-settings.html

## Figma

- Vector networks : https://help.figma.com/hc/en-us/articles/360040450213-Vector-networks
- Edit vector layers et mirroring : https://help.figma.com/hc/en-us/articles/360039957634-Edit-vector-layers
- Stroke properties : https://help.figma.com/hc/en-us/articles/360049283914-Apply-and-adjust-stroke-properties

## Penpot

- Paths et layers : https://help.penpot.app/user-guide/designing/layers/
- Site et documentation du projet open source : https://penpot.app/

## Paper Design et Paper.js

- Paper Design — SVG/vector editing : https://paper.design/docs/svg
- Paper Design — roadmap : https://paper.design/roadmap
- Paper.js — Path : https://paperjs.org/reference/path/
- Paper.js — Segment : https://paperjs.org/reference/segment/

## Autres éditeurs

- Sketch — Vector editing : https://www.sketch.com/docs/designing/vector-editing/
- Affinity Designer — Pen Tool : https://affinity.help/designer2/English.lproj/pages/Tools/tools_pen.html
- Inkscape — Advanced tutorial / nodes : https://inkscape.org/fr/doc/advanced/tutorial-advanced.fr.html
- Linearity Curve — drawing tools : https://www.linearity.io/academy/curve/mac/user-guide/vector-editing/drawing-tools/
- CorelDRAW — node types : https://product.corel.com/help/CorelDRAW/540240626/Main/EN/Doc/CorelDRAW-Using-node-types.html

## Apprentissage guidé

- The Bézier Game : https://bezier.method.ac/
- Journal de conception Method : https://method.ac/writing/work_journal/

## Règle de maintenance

Le comparateur doit être revu lorsqu’un éditeur modifie :

- ses types de nœuds ;
- ses modes de mirroring ;
- sa logique d’ouverture ou de fermeture ;
- son modèle de réseau ou de chemin ;
- son format d’export ;
- son statut de roadmap.
