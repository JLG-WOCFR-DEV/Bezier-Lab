# Journal des modifications

## Non publié — Silhouettes redessinées et révélation

- Academy : les 22 silhouettes revues, 16 redessinées avec plus de caractère (Goutte, Flamme, Hippocampe, Champignon, Bottine, Fusée, Vague…) et le même nombre de nœuds ; les formes déjà exactes ne bougent pas ;
- six nouveaux défis facultatifs : **Mouette en vol**, **Poire**, **Fantôme**, **Raie manta**, **Cygne sur le lac** et **Chat assis** ;
- **révélation finale** : à la réussite, le tracé de l’élève se remplit, un détail apparaît (l’œil du cygne, les lacets de la bottine) et les poignées s’effacent, puis tout disparaît en 2,4 s ; fixe si le système demande moins d’animations ;
- défi **Un point de moins** : après une réussite sans aide, le bilan propose la même forme avec un nœud de moins, puis encore un, tant que la géométrie le permet (29 niveaux, 60 solutions courtes) ; un essai raté ne retire rien ;
- records : un tracé enregistré sur un ancien dessin garde ses nœuds et son badge, mais ne se superpose plus à la nouvelle forme ; une nouvelle réussite à égalité le remplace ;
- téléphone : les commandes ne couvrent plus le prochain point d’un tracé ouvert, et la progression des défis tient dans le bilan ;
- QA : les 60 solutions courtes sont tracées à la souris ;
- QA : les 28 silhouettes sont tracées à la souris avec contrôle de leur révélation ; aucun point à poser n’est couvert pendant le dessin.

## Non publié — Clarté du geste et verre liquide

- trait coloré de nœud à nœud dans le jeu ; ce qui sort de la zone autorisée passe en **rouge pointillé** pendant le geste même ;
- un tracé arrivé à sa fin ne propose plus de segment supplémentaire : le clic suivant termine ;
- départ en bulle avec un point clignotant ; points de passage colorés dans les démonstrations ;
- option **Points de passage** sur les niveaux de quatre nœuds et plus, conservée d’un niveau à l’autre et comptée comme une aide ;
- démonstrations : le modèle n’apparaît qu’après la plume, les poignées tiennent entières à l’écran, et « À vous » montre exactement les poignées de la démonstration ;
- bilan, carte de leçon et menu Aide redessinés : une icône par action, une seule action mise en avant ;
- téléphone couché : consigne, démonstration et bilan passent dans une colonne à gauche, le dessin occupe toute la hauteur à droite ;
- petits écrans : le dessin, le départ et leurs étiquettes ne passent plus sous la consigne ni sous les commandes ; chaque étiquette cherche la place libre la plus proche de son repère ;
- démonstrations sur téléphone : la barre de progression devient un curseur, on touche ou on glisse jusqu’au geste voulu ; « Pause », « Revoir » et « Dessiner » tiennent sur une rangée ;
- Safari : après une démonstration, l’étiquette « Départ » ne sort plus de l’écran ;
- petits téléphones debout : tous les contours sont accessibles dans la démonstration, et le dessin récupère la rangée vide de l’en-tête ;
- choisir un geste n’affiche plus brièvement la fin du précédent ;
- interface en **verre liquide** avec réfraction des bords sous Chrome et Edge ; opaque en mode économie ou si le système demande moins de transparence ;
- QA : `qa/learner-view.mjs` mesure sur la page rendue ce que l’élève voit (démos, bilan, hors zone, contraste d’au moins 4,5:1 sur fond blanc, noir et coloré dans les trois thèmes) ;
- QA : les 46 niveaux sont mesurés sur cinq tailles de téléphone, debout et couché ; les captures ne dépendent plus de la charge de la machine ;
- QA : la suite HTML directe attend la fin des scripts différés avant de fermer une page de test ; elle n’échoue plus au hasard ;
- QA : le contrôle sur téléphone tourne aussi sous WebKit, le moteur de Safari, avec des appuis tactiles ;
- `npm run build:artifact` produit une page unique pour un hébergement isolé.

## Non publié — Robustesse, fluidité et calque image

- **calque image libre** dans l’éditeur : importer, déplacer, redimensionner et régler l’opacité d’une image à décalquer, sans rien envoyer en ligne ;
- changement de niveau environ huit fois plus court, et plus aucune image calculée quand la page est au repos ;
- mode simple sur une seule barre en grand écran, raccourcis nommés dans le dock et équivalents tactiles sur mobile ;
- le repère « Départ » s’écarte de la silhouette au lieu de la recouvrir ;
- deux onglets ouverts ne s’écrasent plus leurs niveaux personnels ; le dernier niveau est repris au rechargement ;
- import SVG : unités physiques, pourcentages, arcs compactés, `fill-rule` hérité et cadrage des fichiers sans `viewBox` ;
- Entrée et Vérifier restent actifs après un résultat fermé avec Échap ; un geste interrompu au clavier ne laisse plus de tracé fantôme ;
- laboratoires : curseurs conservés pendant le glisser, validations plus strictes, nœuds et poignées utilisables au clavier ;
- défis « même forme, deux logiciels » replacés hors du tracé, y compris sur mobile ;
- l’export des résultats couvre les trois parcours et les niveaux personnels ;
- QA : explorateur aléatoire rejouable (`npm run test:fuzz`), smokes et captures répartis sur quatre navigateurs.

## Non publié — Boucle de campagne

- chaque réussite enregistre son record de nœuds et le tracé correspondant ; les anciennes sauvegardes restent valides, sans record déduit ;
- badges `★` (par ou sous le par) et `✓` (validé) sur les miniatures du tiroir et dans la liste latérale ;
- nouveau **Bilan du parcours** différé : statistiques, planche des silhouettes avec le tracé record, ouverture d’une forme et export d’une planche SVG ;
- budget initial relevé à `< 150 Kio` Brotli.

## 2.3.22 — Durcissement géométrique, concurrence et preuves

- l’aire signée reste stable après une forte translation ; normalisation, rattachement des trous et Worker bornent désormais entrées, sorties, candidats et résultats agrégés ;
- l’élévation quadratique exige une primitive explicitement marquée et ne réinterprète plus une cubique à poignées coïncidentes ;
- `latest-wins` termine réellement le Worker obsolète en multi-canal, rejoue les requêtes encore valides et isole les erreurs d’anciennes générations ;
- Atelier et Académie capturent des snapshots immuables à jeton/révision ; l’ouverture Atelier est elle aussi `latest-wins`, les sélecteurs concurrents sont bloqués pendant le calcul et le clavier du cours respecte les widgets, l’IME et le point focal ;
- toute première mutation attend la même promesse d’hydratation et fusionne les niveaux déjà persistés avant de sauvegarder ; le journal fallback le plus récent est réconcilié atomiquement au retour d’IndexedDB ;
- un examen Parcours en cours n’est plus effacé par un autre onglet, un quota plein est annoncé et le radiogroupe miroir se parcourt au clavier ;
- l’Atelier entier est chargé à la demande ; les budgets passent à `< 136 Kio` Brotli initiaux et `< 256 Kio` pour le standalone, dont 1 Kio finance la couverture d’accueil, 0,5 Kio la lecture colorée des écarts et le catalogue Bézier Game d’origine avec ses démos de tutoriel ;
- le résultat colore désormais chaque portion du tracé selon son écart local : vert précis, orange à la limite et rouge hors cible, avec des transitions intermédiaires et une légende textuelle ; le score raster reste l’unique décisionnaire ;
- un bouton « Stack » ouvre une présentation concise de l’architecture et du trajet d’une interaction ; vingt-trois notions techniques disposent d’une définition pour débutants au survol, au focus ou au toucher, et Cavalier y est expliqué avec un lien vers son dépôt GitHub officiel, tandis que panneau, styles et contrôleur restent chargés à la demande ;
- le reset de scène est isolé à gauche d’Annuler/Rétablir et confirme l’effacement avant de relancer la démonstration ; le contrôle « Aide » exprime désormais la difficulté sans ambiguïté, du rouge difficile sans aide au mode guidé ;
- sur ordinateur, `Espace` + glisser active une main temporaire pour déplacer la scène zoomée ; le tutoriel et l’aide contextuelle l’expliquent, le gros bouton Tutoriel devient un « ? » compact, et les simulations de barres d’outils couvrent Illustrator, Figma et Affinity ;
- le tutoriel Aide et la liste des raccourcis passent à 13–14 px, avec une grille de comparaison 2×2 pour rester lisibles ;
- les copies pédagogiques du cours, de l’espace Apprendre, du tiroir de résultat, des consignes d’atelier et du Stack suivent le même plancher de 13 px (kickers 11 px, code 12 px) ;
- l’ouverture hébergée montre d’abord une couverture « Bezier Academy » superposée sur verre sombre, avec dix lignes réactives dans le rose des aides ; le fond reprend la scène du thème enregistré (sombre, clair ou Bézier) pour que l’entrée dans l’atelier ne change pas de couleur ; le soulignage n’apparaît qu’au survol ; un clic entre dans l’atelier (`?skipIntro=1` ou les URL de test la sautent) ;
- le parcours Bézier Game reprend les quatre tutoriels d’origine (angle, maison, cercle, cœur) et les budgets officiels : disponible / idéal, Maj sur la maison, poignées liées sur le cercle, Alt/Option sur le cœur ; chaque tutoriel a une démo rejouable ; **Passer les tutoriels** ouvre la Voiture ;
- en mode Bézier Game, la cible fait 12 px et le tracé 3 px, comme The Bézier Game, sans couloir de tolérance superposé ; le compteur part du budget disponible officiel (3 sur l’Angle, 15 sur la Voiture) ;
- Annuler et Rétablir reprennent un crochet en U avec flèche en haut à gauche / à droite, distincts du Reset circulaire ;
- Entrée et Échap terminent un tracé Bézier Game ouvert même si le focus est resté sur un bouton ou le sélecteur de parcours ; le repère Fin rappelle alors d’appuyer sur Entrée ;
- changer de Plume (Illustrator, Figma, Affinity, Bézier Game) relance la tentative notée pour éviter de mélanger les styles ; le **Mode libre** désactive score et contraintes pour dessiner et tester chaque comportement ;
- l’Angle de Bézier Game reste deux segments ouverts : recliquer le départ ne le ferme plus en triangle ;
- un bouton **R** (raccourci `R`) ouvre un mode court de 15 à 20 minutes sur les cubiques et la Plume, chargé à la demande comme Stack ;
- les quatre modes affichent leurs marques officielles : Illustrator CC, Figma, Affinity Designer V2, et la plume de The Bézier Game à la place du favicon « bo » ;
- le menu **Parcours** occupe sa propre pastille à gauche de la barre centrée Annuler/Rétablir/zoom, **Difficulté** reste à droite ; il bascule entre **Bézier Game** et **Bézier Academy** ;
- dans Affinity et Illustrator, un tracé ouvert se termine par **Échap** (ou Ctrl/Cmd-clic), plus par Entrée ; Entrée reste la confirmation Bézier Game et le score ;
- à la fermeture du dernier contour, un tiroir descend du haut avec le score en nœuds, **Niveau suivant** et **Réessayer** ; le tracé et ses poignées restent le sujet de la scène, et `Espace` reste la main car le canevas récupère le focus ;
- une ligne calme et fixe au-dessus des outils accueille désormais tous les messages : aucun toast ne masque plus un nœud ou une poignée ; le cadrage, le menu Parcours et la barre d’outils respectent cette zone sans se superposer ;
- la Maison et le Cœur démarrent par une démonstration visuelle non bloquante de l’ordre des nœuds ; le Cœur montre aussi ses poignées et commence désormais au creux supérieur central ;
- le Cœur reprend une construction compacte à deux nœuds et l’Anneau double explique puis signale visuellement son second contour séparé ; le parcours pratique double de huit à seize exercices, soit trente-huit unités pédagogiques au total ;
- des commentaires centrés sur les invariants documentent les frontières humaines du noyau, des Workers, du stockage, des chargeurs et de la publication QA ;
- le moteur IndexedDB est servi derrière une façade différée, hydratée après le premier rendu et embarquée comme source inerte dans le standalone ; les smokes prouvent la course pré-hydratation et un round-trip HTTP/`file:` ;
- le fuzz traverse assainissement/import, `L/Q/C/A/Z`, normalisation, Worker, SVG et double réimport ; le benchmark publie corpus de complexité, séries froides/chaudes, allocations approximatives et fallbacks ;
- `QA-REPORT.json` est dérivé d’un run complet réussi, daté et lié au hash SHA-256 des sources ; chaque ticket référence désormais son critère et une preuve QA nommée vérifiée.

## 2.3.21 — Hydratation, rAF Académie et persistance

- l’hydratation IndexedDB ne change plus de niveau sans recharger la cible si un tracé est déjà commencé ;
- un rAF Académie en attente est annulé à la fermeture ou au changement de module ;
- un quota plein à la sauvegarde de progression est annoncé, et le rapport Parcours porte la version produit ;
- 192 tests, 25 smokes, 34 références visuelles.

## 2.3.20 — Cache d’arc-length, HUD calmé, toast quota

- la démo « paramètre » réutilise table d’arc et échantillons de vitesse tant que les points ne bougent pas ;
- la boucle rAF du HUD ne tourne plus en mode précis/économie sans overlay ni listener ;
- un quota de stockage plein est annoncé clairement à l’atelier ;
- 191 tests, 25 smokes, 34 références visuelles.

## 2.3.19 — Robustesse des imports et lecture G0

- `formatNumber` refuse NaN/Infinity au lieu de les masquer en « 0 » ; SVG et packs trop volumineux sont rejetés avant le parse ;
- après une panne IndexedDB, la lecture retombe sur le backup local plutôt que sur une bibliothèque vide ; un quota plein est signalé ;
- le fallback cours mesure enfin G0 ; Compare et Readings s’ouvrent avec − et = ; titres Académie échappés ;
- Recadrer et les points draggables du cours ont un nom accessible ; le HUD perf ne construit plus de snapshot sans listener ;
- 189 tests, 25 smokes, 34 références visuelles.

## 2.3.18 — Correctifs stockage, raccourcis et Worker

- la migration IndexedDB n’écrase plus les niveaux après un marqueur posé ; l’ouverture IDB se retente après un échec ou un onglet bloquant ;
- C/J/L ne volent plus un bouton, un widget ARIA ou une composition IME ; les handlers de secours cours/parcours/académie sont retirés ;
- l’abort Worker est limité au canal ; un résultat NaN/Infinity est rejeté ;
- le cours restaure le focus et annule un drag à la fermeture ; l’examen conserve le focus radio ;
- 187 tests, 25 smokes, 34 références visuelles.

## 2.3.17 — Code mort retiré, app.js découpé

- la modale `#result-dialog` et les fonctions mortes `_showResultDialog` / `_nearestDetail` sont retirées ; le score reste dans la feuille de scène ;
- le catalogue Plume vit dans `pen-catalog.js`, l’atelier dans `workshop.js` ; `app.js` redescend sous 6 500 lignes ;
- DOM initial 1 056 ; 181 tests, 25 smokes, 34 références visuelles.

## 2.3.16 — Outillage QA, lint et debug

- ESLint sur le dépôt ; `npm run lint` et `npm run qa:fast` avant la suite visuelle, en local sur le Mac Mini ;
- `BezierLab.dump()`, `?debug=1` et Ctrl+Alt+D ; les erreurs runtime s’annoncent en toast ;
- les raccourcis n’interceptent plus un champ via `composedPath()` ; 181 tests, 25 smokes.

## 2.3.15 — QA fill, alignement et Shape Builder

- l’aperçu Shape Builder n’est plus confondu avec Appliquer ; l’alignement intérieur active un clip visible ;
- références overlay activé : `desktop-academy-strokes-align`, `desktop-academy-builder-preview`, `desktop-figma-region-preview` ; le défaut SVG/centré et les labos appliqués restent inchangés dans leur rôle ;
- miroir Figma et nœuds Affinity restent hors du DOM initial, comme les contrôles constructifs ;
- budget standalone porté à 230 Kio Brotli pour le cursus fill / assemblage ;
- standalone, manifeste et documentation de livraison alignés : 180 tests, 24 smokes, 34 références, DOM initial 1 085, 226,1 Kio Brotli autonomes.

## 2.3.14 — Parcours autonome recalé

- le cursus compte trente unités : neuf chapitres, douze laboratoires, huit niveaux et une évaluation ;
- les onze étapes et la banque de trente questions d’examen correspondent au produit ;
- 179 tests navigateur, 24 smokes, 30 références visuelles.

## 2.3.13 — Profil Affinity jouable

- Sharp, Smooth et Smart sont pratiquables dans l’éditeur ; Smart propose un lissage documenté (angle + longueur), jamais une magie ;
- les profils Figma, Illustrator et Bézier Game restent commutables ; Gate P3 : insertion, élévation et lecture G2 inchangées ;
- 178 tests navigateur, 24 smokes, 30 références visuelles dont `desktop-pen-affinity`.

## 2.3.12 — Peigne de courbure / G2

- le chapitre Miroirs et le labo Académie affichent un peigne de courbure ; G1 et G2 se distinguent visuellement ;
- une subdivision De Casteljau est G2 ; une symétrie locale C1 ne prétend pas G2 ;
- 176 tests navigateur, 23 smokes, 29 références visuelles dont `desktop-course-curvature-comb`.

## 2.3.11 — Élévation de degré et cercle exact

- une quadratique s’élève en cubique exacte dans le cours et l’éditeur ; la courbe avant/après coïncide ;
- le quart de cercle rationnel (`w = √2/2`) est distingué de l’approximation cubique κ ;
- 174 tests navigateur, 23 smokes, 28 références visuelles dont `desktop-course-circle-compare`.

## 2.3.10 — Insertion de nœud à t

- un nœud peut être inséré sur un segment à `t` par subdivision De Casteljau, dans le cours et dans l’éditeur ;
- la courbe avant/après coïncide à la tolérance d’aplatissement ; l’historique annule l’insertion ;
- 172 tests navigateur, 23 smokes, 27 références visuelles dont `desktop-course-casteljau-insert`.

## 2.3.9 — Chapitre Miroirs

- neuvième chapitre de cours : le même geste de poignée sur Figma, Illustrator et Affinity ;
- Sharp / Smooth / Smart visibles ; Smart annoncé comme assistance Affinity, jamais comme magie ;
- 170 tests navigateur, 23 smokes, 26 références visuelles dont `desktop-course-mirrors`.

## 2.3.8 — Trois lectures du même trou

- douzième laboratoire : assembler l’anneau par Shape Builder, puis le relire en `nonzero` et en régions Figma ;
- Join, Unite et Shape Builder restent distingués ; les trois lectures valident « Maîtriser » sans toucher au score des niveaux ;
- 171 tests navigateur, 23 smokes, 25 références visuelles dont `desktop-academy-readings`.

## 2.3.7 — Join ≠ Unite ≠ Merge

- laboratoire Raccords : trois cartes Join / Unite / Merge (chemin, aire, région) à côté de Joindre / Ouvrir ;
- chapitre cours « Implémentations » et `COURS-BEZIER.md` § 6.5 : Join concatène, Unite fusionne des aires, Merge fusionne des régions Figma ;
- glossaire et question d’examen alignés ;
- 170 tests navigateur, 23 smokes, 24 références visuelles dont `desktop-academy-topology`.

## 2.3.6 — Comparateur d’assemblage

- onzième laboratoire : Unite / Minus / Intersect / Exclude relus côte à côte (Pathfinder, calque Figma, cellules Shape Builder) ;
- mention Affinity Geometry (Add, Subtract, Intersect, Xor) ;
- 168 tests navigateur, 23 smokes, 23 références visuelles dont `desktop-academy-compare`.

## 2.3.5 — Shape Builder

- dixième laboratoire Académie : arrangement A/B en trois cellules, clic pour garder, Alt-clic pour retirer, glisser ou bouton pour fusionner ;
- aperçu puis appliquer via le Worker ; aucun apply pendant le drag ; ce n’est pas Pathfinder ;
- glossaire : Arrangement, Shape Builder ;
- 167 tests navigateur, 23 smokes, référence `desktop-academy-builder` et nav Académie à 10 modules.

## 2.3.4 — Régions Figma

- neuvième laboratoire Académie : seau et liste de cellules (couronne, trou, lobe, chevauchement) distincts des boutons `fill-rule` ;
- même anneau qu’un `nonzero` opposé en peignant la couronne et en laissant le trou vide ; le seau peut remplir le chevauchement qu’evenodd laisse vide ;
- profil Figma de l’éditeur : aperçu puis peindre/vider une région fermée, une seule branche, historique, tracé inchangé ;
- glossaire, cours et Académie alignés sur « fill par région ≠ fill-rule ≠ Shape Builder » ;
- 166 tests navigateur, 23 smokes, référence `desktop-academy-regions` et nav Académie à 9 modules.

## 2.3.3 — Chemin, contour et remplissage

- chapitre de cours « Chemin, contour et remplissage » : trois couches superposées, règle de fill et sens des sous-chemins ;
- laboratoire des jointures étendu à l’alignement du trait (centré / intérieur / extérieur) sur un contour fermé, verrouillé pour SVG et les chemins ouverts ;
- laboratoire des tracés composés : îlot dans le trou, rayon de winding et lecture clavier du point de sondage ;
- glossaire aligné (alignement ≠ offset, fill-rule ≠ fill par région Figma, annoncé pour PED-104) ;
- 163 tests navigateur, 23 smokes, référence `desktop-course-beyond-overlay` mise à jour (8e chapitre dans la nav).

## 2.3.2 — Confort du cours

- zoom et pan des démonstrations du cours, avec recadrage et molette ancrée sous le pointeur ;
- zoom éditeur porté à 16× ;
- déplacement clavier des points sélectionnés (flèches, Maj pour un pas large) ;
- mode « Manipuler » qui masque théorie et quiz sans démonter la démo.

## 2.3.1 — Cours comparatif

- correctif du drag et des animations du cours (`window.BezierPerf` à la place de `global` non défini) ;
- chapitre « Au-delà » : points déplaçables, superposition quadratique / cubique / Catmull–Rom, fantômes et curseur τ explicités ;
- `aria-current` retiré des niveaux, chapitres et ateliers inactifs (plus de `false` dans l’arbre d’accessibilité) ;
- évaluations de courbe (`cubicPoint`, quadratique, De Casteljau) bornées à `t ∈ [0, 1]` ;
- libellé statique « Niveau 1 sur 8 » aligné sur les huit niveaux ;
- standalone, manifeste et QA resynchronisés : 159 tests navigateur, 22 smokes, 20 références visuelles (dont le chapitre « Au-delà »).

## 2.3.0 — Atelier vectoriel constructif

- ajout d’une passerelle adaptative SVG/Bézier vers polylignes avec provenance `{path, segment, t0, t1}`, limites explicites et round-trip déterministe ;
- normalisation des extérieurs, trous et îlots, conversion Cavalier vers commandes SVG `M/L/A/Z` et cache borné par révision ;
- intégration locale de `cavalier-contours-js@0.1.1`, chargée à la demande dans un Worker annulable, y compris dans le standalone HTTP et `file:` ;
- diagnostic de fermeture, orientation, répétitions, redondances et auto-intersections avec localisation segment/`t`, mesures et overlay Santé du tracé ;
- projection continue sur lignes, quadratiques, cubiques et arcs, avec réparations strictement sûres prévisualisées et historisées ;
- score IoU vectoriel en mode shadow, export des écarts et conservation du raster pour les formes ouvertes, composées, dégénérées ou non calibrées ;
- opérations Atelier union, intersection, soustraction ordonnée et XOR, avec prévisualisation Worker, états vides, régions explicites, annulation et refus atomique des ambiguïtés ;
- offsets signés de contours fermés et formes composées, zone de sécurité non destructive, création SVG distincte et parallèle ouvert limité à l’aperçu ;
- Académie portée à huit laboratoires avec auto-intersections, booléens, offsets, règles de remplissage déterministes et recommandations adaptatives séparées du score ;
- fuzz reproductible du pipeline `import → flatten → opération → SVG`, trois régressions minimisées et 156 tests navigateur intégrés ;
- matrice fonctionnelle desktop/mobile sur les modes Précis, Automatique et Économie, 21 smokes Playwright et 19 références visuelles ;
- durcissement WCAG 2.2 AA : états pressés, curseurs nommés, zones live, `aria-busy`, focus restauré après Worker, raccourcis respectueux des contrôles natifs et contrastes vérifiés ;
- hydratation différée des contrôles constructifs : 1 083 éléments au démarrage et Cavalier absent du thread principal ;
- budgets automatisés : 131,6 Kio Brotli initiaux, 20,1 Kio pour Worker + Cavalier différés et 198,4 Kio pour le standalone ;
- version, documentation, skills Terra/Luna, rapports QA, manifeste SHA-256 et standalone synchronisés pour la livraison 2.3.

## 2.2.1 — Correctifs de fiabilité

- mode Focus minimal actif par défaut, mémorisé localement et réversible avec `F` ou le bouton **Outils** ;
- suppression du tutoriel imposé au démarrage au profit d’une ouverture à la demande avec `T` ;
- panneaux avancés retirés de l’arbre d’interaction lorsqu’ils sont masqués ;
- hiérarchie mobile recentrée sur la cible, la consigne courante et des commandes tactiles d’au moins 36 px ;
- résultat de niveau intégré au plateau, sans ouverture automatique de la modale détaillée ;
- sélecteur compact des huit niveaux accessible depuis le statut central, au pointeur comme au clavier ;
- conseil contextuel après deux répétitions du même écart, avec centrage direct de la correction prioritaire ;
- correction directionnelle indiquant le type de geste, la direction et l’amplitude approximative ;
- relecture superposée du tracé réalisé et de la solution experte, avec repli sans animation ;
- profil adaptatif persistant par compétence et recommandation d’un niveau ciblé ;
- distinction persistante entre niveau validé avec aide et maîtrise sans aide dans le budget idéal ;
- mode sidecar sous 720 px avec tiroir d’outils, panneaux superposés et barre de dessin compacte jusqu’à 240 px ;
- huit références visuelles Playwright couvrant desktop, mobile, thèmes, résultat, relecture et correction ;
- restauration des niveaux sauvegardés dans `localStorage` après une panne IndexedDB temporaire ;
- validation des préférences persistées avant l’initialisation de l’application ;
- nouvelle tentative réelle des CSS et scripts différés après un échec réseau ;
- barre de commandes entièrement visible et atteignable à 390 px ;
- neutralisation des préfixes de formule dans les exports CSV ;
- génération déterministe de `bezier-lab-standalone.html` et du manifeste SHA-256 ;
- ajout d’une commande QA Playwright couvrant huit smokes HTTP, mobile et `file://` ;
- schémas versionnés et migrations défensives pour les préférences, la progression et les niveaux personnalisés ;
- extraction de l’historique annuler/rétablir dans un module autonome et borné ;
- ajout de tests de propriétés déterministes sur 840 cas de géométrie et de scoring ;
- focus initial explicite des dialogues, navigation fléchée des onglets du tutoriel et reflow contrôlé à 400 % ;
- correction des raccourcis globaux qui interceptaient `Entrée` et `Espace` sur les liens et boutons ;
- ajout de quatorze scénarios QA ciblés au total, en complément des 108 tests navigateur intégrés.

## 2.2 — Performance & Architecture

- remplacement du rendu destructif pendant les glissements par un rendu SVG conservé ;
- regroupement des mouvements du pointeur avec `requestAnimationFrame` ;
- registres indexés pour les ancres, poignées et lignes de contrôle ;
- comparaison géométrique bidirectionnelle calculée une seule fois par validation ;
- ajout d’une grille spatiale uniforme avec équivalence testée face à la recherche exhaustive ;
- réutilisation du résultat pour le score, le diagnostic et le plan de reprise ;
- emploi de tableaux typés pour les distances et indices de correspondance ;
- accélération du calcul de silhouette avec `Path2D`, Canvas hors écran et repli SVG ;
- chargement différé du cours, de l’Académie et du parcours, avec CSS et JavaScript séparés ;
- déplacement des grandes interfaces dans des gabarits `<template>` inertes ;
- préchargement au survol ou au focus sans initialisation prématurée ;
- activation différée également disponible dans le fichier autonome ;
- réduction du DOM initial de 1 465 à 979 éléments, soit 33,2 % dans la scène de contrôle ;
- migration des niveaux personnalisés vers IndexedDB avec repli `localStorage` ;
- hydratation asynchrone des niveaux après le premier rendu ;
- modes Précis, Automatique et Économie ;
- HUD de performance accessible avec `Ctrl + Alt + P` ou `?perf=1` ;
- ajout du banc autonome `performance.html`, du stress test 10/50/100/200 nœuds et de l’export JSON ;
- mesure de référence à 200 nœuds : p95 de 1,00 ms pour la mise à jour conservée ;
- comparaison 560 × 1 200 : p95 de 7,53 ms et accélération de 7,47× face à la recherche exhaustive ;
- transfert initial structuré estimé à 97,9 Kio Brotli ; fichier autonome estimé à 144,8 Kio Brotli ;
- ajout de `PERFORMANCE.md`, `PERFORMANCE-RESULTS.json`, `QA-REPORT.json` et `QA-PERFORMANCE.json` ;
- passage de 90 à 95 tests navigateur ;
- responsive contrôlé de 390 × 844 à 5 120 × 1 440 ;
- version des packs mise à jour vers 2.2.

## 2.1 — Parcours autonome

- ajout d’un centre d’apprentissage plein écran accessible avec `J` ;
- réunion du cours, de l’Académie et des huit niveaux dans une progression commune ;
- suivi de vingt et une unités : sept chapitres, cinq maîtrises, huit niveaux et une évaluation ;
- parcours recommandé en dix étapes et reprise automatique de la prochaine unité incomplète ;
- ajout d’une évaluation théorique de douze questions tirées d’une banque de dix-huit ;
- correction détaillée avec retour direct vers le chapitre ou le laboratoire concerné ;
- ajout de quatre seuils pratiques et d’un calcul combiné théorie/pratique ;
- ajout d’un glossaire filtrable de plus de cinquante notions, avec recherche sans accents ;
- ajout d’un rapport local consolidant cours, Académie, niveaux et évaluation ;
- export du rapport en JSON et CSV, plus mode impression ;
- champ apprenant facultatif, sans compte ni transfert réseau ;
- nouvelle documentation `PARCOURS-AUTONOME.md` ;
- raccourcis du jeu isolés lorsque le parcours est ouvert ;
- ouverture directe d’un cours, d’un laboratoire ou d’un niveau depuis le parcours ;
- breakpoints du parcours contrôlés du mobile 390 px au 5K 5120 px ;
- suppression du cadre de focus décoratif sur le titre programmatique du parcours ;
- passage de 76 à 90 tests navigateur ;
- version des packs mise à jour vers 2.1.

## 2.0 — Cours généraliste Bézier

- ajout d’un cours plein écran accessible avec `C` ;
- sept chapitres interactifs : anatomie, De Casteljau, paramétrage, zoom, SVG, implémentations et autres familles ;
- deux profondeurs de lecture : Essentiel et Technique ;
- manipulation directe des points de contrôle ;
- visualisation complète de l’algorithme de De Casteljau et de sa subdivision ;
- comparaison entre paramètre uniforme et longueur d’arc ;
- démonstration vectoriel/bitmap avec tessellation adaptative ;
- explorateur de commandes SVG ;
- comparaison de douze éditeurs ou implémentations ;
- distinction Paper Design / Paper.js ;
- ajout des contours de polices TrueType quadratiques et CFF/CFF2 cubiques ;
- quiz court pour chacun des sept chapitres ;
- progression indépendante enregistrée localement ;
- isolation des raccourcis du jeu pendant le cours ;
- correction de la course entre ouverture du cours et tutoriel automatique ;
- breakpoints dédiés jusqu’aux écrans 5K ;
- ajout de `COURS-BEZIER.md` et `SOURCES-COURS.md` ;
- passage de 49 à 76 tests navigateur ;
- version des packs mise à jour vers 2.0.

## 1.9 — Académie vectorielle

- ajout d’une Académie plein écran accessible avec `L` ;
- cinq modules interactifs : miroirs, raccords, jointures de contour, simplification et tracés composés ;
- trois phases par module : Comprendre, Pratiquer, Maîtriser ;
- diagnostic en direct des longueurs de poignées et de la continuité locale ;
- opérations de reprise, jonction, fermeture, ouverture, coupe, inversion et branchement ;
- laboratoire de jointures avec comparaison Figma et SVG/Illustrator ;
- simplification automatique et suppression de nœuds avec mesure d’erreur ;
- comparaison `nonzero` / `evenodd` et sens des sous-chemins ;
- stockage de la progression de l’Académie séparé des scores ;
- isolation des raccourcis du canevas lorsque l’Académie est ouverte ;
- responsive contrôlé de 390 px à 5120 px ;
- passage de 40 à 49 tests navigateur.

## 1.8 — Smart Correction

- aide progressive ;
- plan de correction priorisé ;
- densité adaptative ;
- prise en charge des chemins SVG composés et trous `evenodd` ;
- 40 tests navigateur.

## 1.7 — Atelier de niveaux

- création, édition, export et import de niveaux SVG ;
- repères de départ et de fin ;
- solution experte enregistrable.

## 1.6 — Live Coach

- coach contextuel ;
- pratiques Figma, Illustrator et Bézier Game.

## 1.5 — Profils de Plume

- comportements distincts pour Figma, Illustrator et Bézier Game ;
- tutoriel comparatif.
