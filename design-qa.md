# Design QA — en-tête, dock et tutoriel pratique

**Source visuelle de référence**

- `/Users/legoussejerome/Desktop/Capture d’écran 2026-08-15 à 19.01.42.png` — dock et message annotés, 1477 × 929 px.
- `/Users/legoussejerome/Desktop/Capture d’écran 2026-08-15 à 19.04.25.png` — disposition de l’en-tête ultralarge, 2553 × 119 px.
- `/Users/legoussejerome/Desktop/Capture d’écran 2026-08-15 à 19.09.54.png` — repères de cercle et largeur des poignées, 526 × 409 px.

**Implémentation capturée**

- `qa/design-qa/header-dock-focus-1478x930.png` — mode Focus, viewport CSS 1478 × 930, densité 1, capture 1478 × 930 px.
- `qa/design-qa/header-normal-1478x930.png` — mode normal, viewport CSS 1478 × 930, densité 1, capture 1478 × 930 px.
- `qa/design-qa/tutorial-circle-blueprint-1478x930.png` — tutoriel du cercle, viewport CSS 1478 × 930, densité 1, capture 1478 × 930 px.
- `qa/design-qa/combined-comparison.png` — source et implémentation réunies dans une seule vue de comparaison.

La première paire est comparée à taille quasi identique ; l’écart de 1 px de la source est négligeable et n’a pas demandé de rééchantillonnage. La référence du cercle décrit un comportement et un détail, pas un écran complet : la comparaison ciblée aligne donc la forme, les quatre nœuds et les huit extrémités de poignées plutôt que le chrome des deux applications.

**État et interactions vérifiés**

- Mode Focus : groupe Annuler/Rétablir/zoom centré à 0 px d’erreur ; bouton Outils à 18 px du bord droit.
- Mode normal : même groupe centré ; aucune superposition avec les commandes de droite.
- Dock : ancien sélecteur « Bézier Game » absent ; icône clavier vectorielle colorée de 42 × 36 px.
- Message « Point déjà posé » : carte dans la ligne fixe, avec 29 px de séparation au-dessus du dock et sans découpe.
- Tutoriel « Cercle équilibré » : quatre nœuds cibles et huit longueurs de poignées visibles dès le départ ; les huit poignées mesurent 105 unités dans cette solution.
- Ouverture/fermeture du mode Outils, sélection du niveau, message de point déjà posé et démonstration animée testés dans le navigateur.
- Console : aucune erreur.

**Comparaison des surfaces de fidélité**

- Polices et typographie : la famille, les graisses et la hiérarchie existantes de Bézier Lab sont conservées. Les nouvelles explications restent courtes et lisibles à la taille des autres aides.
- Espacement et rythme : le sélecteur inférieur a été supprimé ; la ligne de message ne chevauche plus les raccourcis. Le groupe de vue est réellement centré dans les deux modes et Outils possède une marge de sécurité.
- Couleurs et tokens : l’icône clavier et le repère initial réutilisent `--accent`/`--accent-soft`; le séparateur central réutilise la couleur d’alerte existante. Aucun nouveau coloris isolé.
- Qualité des assets : le clavier réutilise le pictogramme vectoriel déjà présent dans le produit. Le tutoriel est une géométrie SVG native, adaptée au zoom sans pixellisation.
- Copie : « Solution parfaite », « grands cercles » et « petits points » expliquent directement le placement et la longueur des poignées à un débutant.

**Historique de comparaison**

- Première passe — P2 : les règles historiques de `.zoom-controls` plaçaient le zoom en absolu au-dessus d’Annuler/Rétablir ; Outils ne gardait que 12 px de marge. Correction : neutralisation de la position dans `.header-view-controls`, regroupement central stable et marge droite de 18 px.
- Deuxième passe — preuve : groupe central mesuré à 215 px de large, centre exact à x = 739 sur 1478 px ; Annuler, Rétablir et zoom visibles ; aucune superposition avec le groupe droit.
- Première passe tutoriel — P2 : les poignées n’apparaissaient qu’au moment de leur animation, donc l’élève ne pouvait pas anticiper leur longueur parfaite. Correction : plan fantôme permanent avec nœuds, lignes et extrémités exactes.
- Deuxième passe tutoriel — preuve : quatre nœuds, huit lignes et huit points terminaux visibles en même temps que le faux pointeur ; correspondance visuelle avec la référence fournie.

**Findings**

- Aucun P0, P1 ou P2 restant.
- P3 accepté : la référence Bézier Game emploie une palette bleu-gris, tandis que Bézier Lab conserve volontairement son thème noir et or.

**Implementation Checklist**

- [x] Retirer le sélecteur inférieur.
- [x] Agrandir et colorer l’icône clavier.
- [x] Centrer Annuler/Rétablir/zoom dans les deux modes.
- [x] Protéger Outils du bord droit.
- [x] Séparer les messages du dock.
- [x] Montrer les nœuds et les longueurs de poignées exactes dans le tutoriel.

## Synchronisation des quatre modes de Plume

**Vérité visuelle et état comparé**

- Source : `/Users/legoussejerome/Desktop/Capture d’écran 2026-08-15 à 19.13.28.png`, 2499 × 1168 px.
- Implémentation : `qa/design-qa/profile-mode-sync-2499x1168.png`, viewport CSS 2499 × 1168, densité 1, capture 2499 × 1168 px.
- État : exercice « Goutte souple », thème sombre, panneau Niveaux fermé, panneau Propriétés ouvert, mode Figma actif.
- Comparaison côte à côte : `qa/design-qa/profile-mode-comparison-2499x1168.png`.
- Région détaillée : l’en-tête gauche et le radiogroupe « Comportement Plume » restent lisibles dans la comparaison à dimensions identiques ; aucune seconde découpe n’était nécessaire.

**Interactions et accessibilité vérifiées**

- Clic sur l’icône Illustrator : `data-layout`, `data-pen-profile`, icône supérieure et choix de Propriétés deviennent tous `illustrator`.
- Clic sur Figma dans Propriétés : les quatre mêmes états reviennent à `figma`.
- Bézier Game possède une quatrième radio accessible et utilise la plume officielle `https://bezier.method.ac/img-penne.png`, pas le favicon « bo ».
- Un seul choix est exposé avec `aria-checked="true"` dans chaque radiogroupe ; les noms accessibles sont « Mode Illustrator », « Mode Figma », « Mode Affinity » et « Mode Bézier Game ».
- Console : aucune erreur pendant le smoke navigateur correspondant.

**Surfaces de fidélité**

- Typographie : aucun changement ; les modes restent uniquement iconographiques dans l’en-tête et conservent les libellés complets dans Propriétés.
- Espacement : la quatrième icône tient dans le groupe existant sans déplacer l’historique/zoom centré ni les commandes de droite.
- Couleurs : les trois icônes applicatives conservent leurs couleurs officielles ; Bézier Game reprend son favicon orange officiel.
- Assets : aucun pictogramme approximatif ; le favicon 48 px est stocké localement pour fonctionner hors ligne.
- Copie : « disposition » et « comportement » ne sont plus présentés comme deux réglages indépendants ; le tutoriel explique leur synchronisation.

**Historique de comparaison**

- Première preuve rouge : le smoke trouvait seulement trois icônes et les changements du haut ne modifiaient pas `data-pen-profile`.
- Correction : ajout du quatrième mode et passage des deux menus par `setPenProfile()` ; `layout` devient une représentation dérivée du même état.
- Preuve après correction : synchronisation bidirectionnelle Illustrator/Figma, quatre icônes visibles et radiogroupes cohérents. Aucun P0, P1 ou P2 restant.

final result: passed

## Affinity — mode Plume et conversions Sharp / Smooth / Smart

**Vérité visuelle et captures**

- Source : `/Users/legoussejerome/Desktop/Capture d’écran 2026-08-15 à 19.18.47.png`, 2479 × 1027 px, densité 1. Le nœud courbe sélectionné y est affiché comme Smooth.
- Implémentation : `qa/design-qa/affinity-node-convert-1280x720.png`, viewport CSS 1280 × 720, capture 1280 × 720 px, densité 1. L’état capturé est volontairement celui qui précède la première sélection : les conversions sont visibles et désactivées.
- Comparaison complète : `qa/design-qa/affinity-node-comparison-1280x720.png`.
- Comparaison ciblée des panneaux : `qa/design-qa/affinity-node-panel-comparison-1280x720.png`. Les panneaux source 480 × 1027 et implémentation 320 × 720 sont affichés à hauteur commune pour juger la hiérarchie et l’accès aux commandes malgré les viewports différents.

**Interactions et accessibilité vérifiées**

- L’activation d’Affinity affiche immédiatement « Convertir le nœud sélectionné » sous les quatre profils.
- Sans nœud, Sharp, Smooth et Smart sont trois radios natives désactivées et aucune conversion ne modifie le prochain tracé.
- Le smoke navigateur réel vérifie : clic = Sharp, clic-glissé = Smooth, puis conversion Smart du nœud courbe sélectionné.
- À 1280 × 720, la zone de conversions est automatiquement révélée dans le panneau sans chevaucher le canevas ; elle reste parcourable dans le flux de défilement normal.
- Le changement de mode via l’en-tête, l’ouverture du panneau, la pose des deux types de nœuds et la conversion Smart ont été exercés ; le collecteur d’erreurs navigateur reste vide.

**Surfaces de fidélité**

- Typographie : la hiérarchie et les tailles du panneau existant sont conservées ; le libellé décrit une action de conversion, pas un faux mode global.
- Espacement : les trois choix sont rapprochés du profil Affinity et passent avant la longue carte explicative. L’auto-révélation protège leur accès sur un écran de 720 px de haut.
- Couleurs : l’état actif réutilise l’or existant ; l’état indisponible utilise l’opacité native du système de composants, sans nouvelle couleur.
- Assets : aucun asset ou pictogramme n’a été ajouté ; les icônes Affinity existantes sont conservées.
- Copie : « clic = Sharp » et « clic-glissé = Smooth » rapprochent explicitement Affinity d’Illustrator ; Smart est présenté comme conversion du nœud sélectionné.

**Historique de comparaison**

- Première passe — P2 : à 1280 × 720, le titre des conversions était visible mais la rangée Sharp / Smooth / Smart restait partiellement sous le bas du panneau.
- Correction : révélation bornée de la zone Affinity lors du changement de profil, de l’ouverture du panneau ou de la sortie du mode Focus.
- Deuxième passe : les trois boutons, leur état désactivé et l’explication sont intégralement visibles. La capture ciblée montre la même hiérarchie que la référence, avec la différence d’état intentionnelle avant sélection. Aucun P0, P1 ou P2 restant.

**Follow-up Polish**

- P3 accepté : la référence est ultralarge alors que la preuve d’implémentation utilise le viewport de contrôle 1280 × 720 ; la comparaison ciblée normalise le panneau plutôt que l’ensemble du canevas.

final result: passed
