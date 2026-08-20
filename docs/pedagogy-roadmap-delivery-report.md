# Rapport de livraison de la roadmap pédagogique

Version de référence : **Bézier Lab 2.3.22** (`package.json`)

Périmètre : **PED-001 à PED-403**

Contenu livré : **9 chapitres, 12 laboratoires, 16 niveaux et 1 évaluation**

## Résultat

La roadmap pédagogique complète le produit sans créer un second modèle géométrique. Le SVG/Bézier reste canonique ; les lectures SVG/Illustrator, Figma et Affinity sont présentées comme des conventions d’édition ou de peinture appliquées à la même géométrie. Les validations de laboratoire restent séparées du score et de la maîtrise des niveaux de dessin.

Les interfaces pédagogiques sont chargées à la demande et fonctionnent dans la distribution structurée, dans le standalone servi en HTTP et depuis `file:`. Toute manipulation constructive suit `aperçu → appliquer/annuler → historique`.

## Matrice ticket → preuve

| Lot | Tickets couverts | Contrat livré | Preuve observable |
|---|---|---|---|
| Confort et inspection | `PED-001`, `PED-002`, `PED-003`, `PED-004` | Zoom/pan des démos, zoom éditeur 0,5–16×, nudge clavier et mode manipulation seule. | Parcours directs molette, pincement et boutons ; viewports 390 px et 1440 px après zoom ; focus clavier et reduced-motion vérifiés par la QA locale. |
| Fill, contour et régions | `PED-101`, `PED-102`, `PED-103`, `PED-104`, `PED-105`, `PED-106` | Chapitre chemin/contour/remplissage, alignement, winding/îlot/ouvert, régions Figma, peinture de région et vocabulaire commun. | Chapitre `fill`, laboratoires `strokes`, `compound`, `regions`, profil Figma, `ACADEMIE.md`, `COURS-BEZIER.md` et `docs/vector-glossary.md` ; tests de fermeture, règles de fill, historique et alternatives textuelles. |
| Assemblage | `PED-201`, `PED-202`, `PED-203`, `PED-204` | Shape Builder, comparateur Pathfinder/Figma, Join ≠ Unite ≠ Merge et trois lectures d’un trou. | Laboratoires `builder`, `compare`, `topology`, `readings` ; clic pour garder, Alt-clic pour retirer, glisser pour fusionner, aucune application pendant le glisser, aperçu Worker et historique. Chaque calcul capture opération/distance/cellules dans un snapshot à jeton ; une réponse obsolète ne peut pas écrire dans le labo courant. |
| Miroirs et conversions | `PED-301`, `PED-302`, `PED-303`, `PED-304`, `PED-305` | Profils Miroirs, insertion à `t`, élévation quadratique, cercle rationnel/cubique, peigne G2 et profil Affinity. | Chapitre Miroirs et gestes éditeur ; tests de coïncidence avant/après, conservation des extrémités, distinction G1/G2 et raccourcis protégés dans les widgets. |
| Parcours, QA et livraison | `PED-401`, `PED-402`, `PED-403` | Parcours de 38 unités, QA responsive/fonctionnelle/visuelle et distribution hors ligne synchronisée. | Tests, smokes et références visuelles sont exécutés avant publication ; `qa/qa-run.json` lie le résultat au hash des sources, puis standalone et manifeste sont revérifiés. |

Tous les identifiants `PED-001` à `PED-403` apparaissent dans une ligne de la matrice ; les plages absentes de la numérotation ne correspondent à aucun ticket défini.

## Gates pédagogiques

- **Gate P0 — inspection possible :** zoom, recadrage et lecture aux deux viewports de référence.
- **Gate P1 — deux modèles de fill :** un même trou est explicable en `nonzero` et en région Figma.
- **Gate P2 — assemblage expliqué :** Join, Unite, Merge et Shape Builder ne sont pas présentés comme synonymes.
- **Gate P3 — conversions :** insertion, élévation et lecture G2 préservent le contrat Bézier canonique.
- **Gate P4 — livrable enseignant :** cours, Académie, parcours et standalone racontent la même progression hors ligne.

## Commande de preuve

```text
npm run lint
npm run qa:fast
npm run qa
npm run check:reports
```

Les compteurs exacts ne sont pas recopiés ici. Le rapport QA n’est valide qu’avec son run complet hashé ; toute modification ultérieure des sources le rend explicitement périmé.
