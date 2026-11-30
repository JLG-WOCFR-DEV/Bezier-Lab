# Roadmap Continuation — Style Bézier Game, Art SVG, Gimmicks Logiciels & UX/UI

## Vision

Faire de **Bézier Lab / Bézier Academy** la véritable continuation moderne de [The Bézier Game](https://bezier.method.ac/) : conserver l’épure tactile de la planche à dessin d’origine tout en offrant le meilleur outil d’apprentissage des courbes de Bézier et des conventions réelles d’**Adobe Illustrator**, **Figma**, **Affinity Designer** et **The Bézier Game**.

Cette roadmap prolonge les trois roadmaps déjà livrées (`ROADMAP-VECTORIEL.md`, `ROADMAP-PEDAGOGIE.md`, `ROADMAP-ERGONOMIE.md`) sans casser le modèle SVG/Bézier canonique, le mode hors ligne (`file:` / standalone), ni les budgets de performance.

## Principes non négociables

1. **La toile avant les panneaux.** Le tracé reste le héros visuel ; les aides et gimmicks apparaissent près du geste, pas derrière trois menus.
2. **Chaque silhouette cible = géométrie optiquement juste et traçable au budget annoncé.** Ancres aux extrema H/V, ratio de poignées harmonieux, zéro nœud décoratif impossible à reproduire ; les détails narratifs passent par `overlayMarkup` (hors cible, hors score).
3. **Des gimmicks authentiques, pas des skins.** Changer de logiciel doit se sentir sous la souris et au clavier : repositionnement `Espace` (Illustrator), pliage direct de segment / Bend Tool (Figma), formes de nœuds `□ / ○ / ⊙` et égaliseur `=` (Affinity), rythme « Par » et révélation douce (Bézier Game).
4. **Compatibilité et discipline QA.** Les 22 identifiants du parcours Academy et les 14 originaux Bézier Game restent intacts ; chaque livraison respecte les budgets (`Transfert initial Brotli < 140 Kio`, `taille du standalone suivie à titre indicatif`, `DOM initial < 1 100`) et passe `npm run lint`, `npm run qa:fast` et `npm run qa`.

## Lecture des affectations et effort

- **Core / Géométrie (Terra)** : mathématique Bézier (pliage de segment, égaliseur de tangentes, extrema), contraintes de drag, scoring/comparaison.
- **Craft / Produit (Luna)** : silhouettes SVG, `overlayMarkup`, CSS/UI, micro-HUD, accessibilité, tests et synchronisation standalone/QA.
- **Charge relative** : `S` (localisé), `M` (multi-états), `L` (transversal).

---

## État d’avancement

### Phase 1 — Art SVG & Parcours « Suite Bézier »
- [x] `CONT-101` — Refonte géométrique optique des silhouettes faibles du parcours Academy (`nuage-trois-lobes`, `coupe-retro`, `coeur-cuspide`, `cygne-col-de-cygne`, `ruban-mouvement`, `fusee`, `goutte-asymetrique`).
- [x] `CONT-102` — Filigranes narratifs `overlayMarkup` (détails intérieurs hors cible qui se révèlent doucement à la validation sur le parcours Suite Bézier, tout en conservant les contours autonomes Academy purs).
- [x] `CONT-103` — Nouveau 3ᵉ parcours **« Suite Bézier »** (8 silhouettes iconiques objets & typographie : *Feuille, Tasse fumante, Lettre S typographique, Bec de plume, Guitare acoustique, Appareil photo, Colibri, Voilier*) + planche `docs/academy-contours.html` étendue à 44 contours.

### Phase 2 — Gimmicks authentiques des 4 logiciels
- [x] `CONT-201` — **Illustrator** : maintenir `Espace` pendant la pose d’un nœud (`create`) pour repositionner l’ancre et ses poignées en vol avant de relâcher.
- [x] `CONT-202` — **Illustrator** : préférence « Aperçu élastique (Rubber Band) » activable/désactivable pour s’entraîner à anticiper les tangentes.
- [x] `CONT-203` — **Affinity** : morphologie visuelle des nœuds sur le canvas (`□` Sharp, `○` Smooth, `⊙` Smart) + aimantation/indicateur d’égalité de longueur `=` entre poignées opposées.
- [x] `CONT-204` — **Figma** : **Bend Tool** direct sur segment (glisser une courbe existante en mode Sélection / Courber déforme les deux poignées adjacentes pour suivre le pointeur à `t`, tout en gardant le clic simple pour insérer un nœud).
- [x] `CONT-205` — **Bézier Game** : notation « Par » de nœuds (*Sous le par / Par parfait / Par N*) et révélation douce de la silhouette (`overlayMarkup`) à la réussite.

### Phase 3 — UX / UI « Planche à dessin » & Feedback géométrique
- [x] `CONT-301` — **Comparer (maintenir)** sur la fiche de résultat : superposer instantanément la solution experte et ses poignées sur le tracé de l’élève pendant l’appui (pointeur et clavier, sans compter comme aide).
- [x] `CONT-302` — **Micro-HUD live pendant le drag** : puce discrète près du curseur indiquant `45°`, `Alt · angle libre`, `Espace · ancre`, `= poignées égales`, ou `Courber le segment`.
- [x] `CONT-303` — **Affinage visuel « Bézier Game »** : bouton `#stage-levels-button` sans retour à la ligne brutal, `<select>` harmonisés, splash épuré sans pilule grise opaque.
- [x] `CONT-304` — **Micro-barre contextuelle par logiciel en mode Focus** : exposer `Sharp / Smooth / Smart` (Affinity), `Miroir / Courber / Seau` (Figma) et `Élastique / Espace` (Illustrator) sans ouvrir la sidebar droite (`modules/continuation.js`, `css/continuation.css`).
- [x] `CONT-305` — **Tiroir visuel de niveaux à miniatures SVG** : grille cliquable de vignettes SVG par parcours dans `#stage-level-picker` tout en conservant le `<select>` accessible (`modules/level-demo.js`, `css/level-demo.css`).

### Phase 4 — Pédagogie comparative & Extrema (Vague 2)
- [x] `CONT-401` — Overlay optionnel **« Extrema H/V »** sur le tracé validé (résolution analytique $x'(t)=0$, $y'(t)=0$ et tangentes cardinales 0°/90° vert/rose dans `modules/continuation.js`).
- [x] `CONT-402` — Défis **« Même forme, 2 logiciels »** (3 défis guidés enchaînant deux profils sur une même silhouette : Bézier Game → Figma Bend, Illustrator → Seau Figma, Vague S → Affinity Sharp/Smooth/Smart).
- [x] `CONT-403` — Démonstration fantôme allégée en pilule translucide flottante (`backdrop-filter: blur(12px)`, chrome discret sur la toile dans `css/level-demo.css`).

### Phase 5 — Durcissement, Tests & Livraison
- [x] `CONT-501` — Tests automatisés pour chaque gimmick et module Vague 2 (Space reposition, Bend Tool, nœuds Affinity, Rubber Band, Comparer, Suite Bézier, Extrema H/V, barre Focus, défis 2 logiciels, galerie SVG) dans `tests.html`.
- [x] `CONT-502` — Reconstruction `build:contours` (44 contours) + `build:standalone`, synchronisation des rapports (`QA-PERFORMANCE.json`, `qa/qa-inventory.json`) et baselines visuelles.
- [x] `CONT-503` — Validation `npm run lint`, `npm run qa:fast` et budgets (`< 140 Kio` initial et `< 256 Kio` standalone) verts.

### Phase 6 — Boucle de campagne (Vague 3, lot 1)
- [x] `CAMP-01` — **Record de nœuds** : une réussite enregistre `bestNodes`, `bestPath` et `bestPathScore` (plus petit nombre de nœuds, puis meilleur score à égalité). Champs facultatifs validés par `state-codecs.js` ; un tracé hors alphabet SVG `MCLQZ` est rejeté. Pas de record déduit des anciennes sauvegardes.
- [x] `CAMP-02` — **Badges Par** : `★` au par ou sous le par, `✓` validé au-dessus, sur les miniatures du tiroir (avec annonce accessible) et dans la liste latérale.
- [x] `CAMP-03` — **Bilan de parcours** (`modules/campaign.js`, `css/campaign.css`, module différé) : onglets des trois parcours, validés, nœuds contre par, étoiles, précision moyenne, planche des silhouettes avec le tracé record, ouverture d’une forme au clic, export d’une planche SVG autonome. Accès par la liste latérale, le tiroir et la fiche du dernier niveau.
- Budget initial relevé de 140 à 150 Kio Brotli sur décision produit ; le module campagne reste absent du démarrage.

---

### Phase 7 — Diagnostic du tracé (lot 2)

- [x] Depuis une réussite, examiner sur la toile les nœuds et poignées de la tentative en cours. Chaque observation localise le contour et le point concernés.
- [x] Signaler les raccords légèrement cassés, les extrema voisins, les retraits qui conservent le bord et les poignées longues. Le peigne optionnel représente la courbure signée.
- [x] Revenir au résultat ou passer en retouche avec le tracé du joueur. Les observations sont indépendantes du score.

## Tableau détaillé des lots

| ID | Lot | Effort | Charge | Critère de sortie observable |
|---|---|---|---|---|
| `CONT-101` | Art SVG | high | M | Les 7 silhouettes faibles d’Academy ont des courbes tendues et optiquement justes ; `qa/academy-curriculum.mjs` les retrace toutes par vrais gestes à ≥ 85/100 au budget idéal. |
| `CONT-102` | Art SVG | medium | S | Les niveaux illustrés portent un `overlayMarkup` purifié (hors cible, hors score) qui reste subtil pendant le dessin et s’illumine sur `.is-success` / validation. |
| `CONT-103` | Art SVG | high | M | Le sélecteur de parcours propose `Bézier Game`, `Bézier Academy` et `Suite Bézier` (8 formes objets & typo avec solutions exactes et `overlayMarkup`), reflété dans `docs/academy-contours.html`. |
| `CONT-201` | Gimmicks | high | M | Maintenir `Espace` pendant `drag.kind === "create"` déplace l’ancre et ses poignées ; relâcher `Espace` reprend la poignée ; l’historique `Ctrl/Cmd+Z` reste atomique. |
| `CONT-202` | Gimmicks | medium | S | En profil Illustrator, le basculeur `Aperçu élastique` masque/affiche `#preview-path` et s’enregistre dans les préférences locales. |
| `CONT-203` | Gimmicks | high | M | En profil Affinity, chaque ancre porte `data-affinity-kind` (`sharp` carré, `smooth` rond, `smart` rond pointé) et un repère visuel `=` s’allume quand `‖in‖ ≈ ‖out‖`. |
| `CONT-204` | Gimmicks | xhigh | L | En profil Figma (mode `edit`), glisser sur un segment cubique déforme `p0.out` et `p1.in` pour que $B(t)$ suive le pointeur ; clic court continue d’insérer un nœud ; annulable en 1 étape. |
| `CONT-205` | Gimmicks | medium | S | L’écran de résultat affiche le statut Par (`Sous le par`, `Par parfait`, `+N`) et déclenche la révélation douce de la silhouette validée. |
| `CONT-301` | UX/UI | high | M | Un bouton `Comparer (maintenir)` sur la carte de résultat affiche la solution experte et ses poignées tant qu’il est pressé (souris, tactile, clavier). |
| `CONT-302` | UX/UI | medium | S | Le micro-HUD curseur affiche un indice court pendant le drag (`45°`, `Alt · angle`, `Espace · ancre`, `= égal`, `Courber`) sans gêner les hitboxes ni le drag. |
| `CONT-303` | UX/UI | medium | M | Aucun wrap disgracieux sur `#stage-levels-button`, `<select>` intégrés au design, thème `bezier` poli, splash allégé sans pilule grise opaque. |
| `CONT-304` | UX/UI | medium | M | En mode avancé + Focus, une puce contextuelle dans le dock bas donne accès au gimmick principal du logiciel actif. |
| `CONT-305` | UX/UI | high | L | Fusion de la double barre haute + tiroir visuel à miniatures SVG (lot dédié après validation des phases 1–3). |
| `CONT-401` | Pédagogie | high | M | Overlay `Extrema H/V` activable en révision pour lire les tangentes cardinales de la solution. |
| `CONT-402` | Pédagogie | high | L | 3 défis guidés comparant deux logiciels sur la même géométrie. |
| `CONT-403` | Pédagogie | high | L | Démonstration fantôme directement sur la toile sans carte supérieure intrusive. |
| `CONT-501..503` | QA | high | M | Tous les nouveaux comportements testés dans `tests.html` / QA, budgets Brotli et DOM verts, `npm run lint` + `npm run qa:fast` + `npm run qa` verts. |

## Découpage d’exécution (Vagues 1 & 2 livrées)

- **Vague 1 — Socle Bézier Game, Art SVG & Gimmicks** : `CONT-101` → `CONT-103`, `CONT-201` → `CONT-205`, `CONT-301` → `CONT-303`.
- **Vague 2 — Modules différés & Pédagogie comparative** : `CONT-304`, `CONT-305`, `CONT-401` → `CONT-403` (`modules/continuation.js`, `css/continuation.css`, enrichissement `modules/level-demo.js` / `css/level-demo.css`), tout en maintenant le budget initial `< 140 Kio` Brotli, `0 module` différé chargé au boot et le standalone `< 256 Kio`.
- **QA & Build** : `CONT-501`, `CONT-502`, `CONT-503`.
