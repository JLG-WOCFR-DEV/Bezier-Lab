# Rapport de livraison de la roadmap vectorielle

Version livrée : **Bézier Lab 2.3.22** (`package.json`)

Périmètre exécuté : **VEC-001 à VEC-705**

Moteur constructif : **cavalier-contours-js 0.1.1**, fourni localement et chargé à la demande

## Résultat

La roadmap est livrée sans changer le modèle canonique : les chemins SVG/Bézier restent éditables et sources de vérité. Les polylignes, formes Cavalier, diagnostics et previews sont des dérivés reconstruisibles. Toute mutation constructive demande une action explicite, passe par l’assainissement et crée une entrée d’historique.

Le même contrat fonctionne dans la version structurée, dans le standalone servi en HTTP et dans le standalone ouvert depuis `file:`. Aucun CDN ni service distant n’est nécessaire.

## Matrice ticket → preuve

| Phase | Tickets | Preuve de sortie |
|---|---|---|
| Fondation | VEC-001 à VEC-004 | ADR, bundle local/licence, fixtures et banc `geometry.*` sont versionnés. Le rapport de performance expose temps froids/chauds par complexité, octets d’entrée estimés, buffers de sortie réels par opération/fixture et agrégés, ainsi que les fallbacks ventilés par raison. |
| Passerelle | VEC-101 à VEC-106 | Flatten adaptatif, provenance segment/`t`, normalisation déterministe, SVG `M/L/A/Z`, cache par révision et Worker `Float64Array` annulable sont couverts dans `tests.html` et documentés dans `docs/geometry-flattening.md`. |
| Diagnostics | VEC-201 à VEC-206 | Auto-intersections localisées, rapport topologique, projection continue, overlay activable, mesures et deux réparations sûres sont vérifiés par les tests navigateur et les smokes Atelier. |
| Score | VEC-301 à VEC-305 | IoU par aires `and`/`or`, shadow exportable, fallback raster, calibration inchangée, correction localisée et métriques `geometry.*` sont couverts par `docs/vector-score-calibration.md` et le banc de performance. |
| Booléens | VEC-401 à VEC-407 | Sélection A/B, quatre opérations, ordre visible, résultats vides, régions multiples, historique et refus atomique sont rejoués dans les smokes fonctionnels et décrits dans `docs/constructive-operations.md`. |
| Offsets | VEC-501 à VEC-505 | Marge/retrait, trous et îlots, overlay, parallèle ouvert et création explicite annulable sont rejoués dans les smokes et décrits dans `docs/offsets.md`. |
| Académie | VEC-601 à VEC-606 | Douze laboratoires, trois phases, provenance, quatre booléens, disparition d’offset, remplissages déterministes et recommandation adaptative sont vérifiés par le smoke Académie et `ACADEMIE.md`. |
| Durcissement | VEC-701 | Le corpus seedé traverse réellement assainissement/import `L/Q/C/A/Z`, flatten, normalisation, opération Worker, SVG puis deux réimports. Il couvre trous, îlots, chemins ouverts et rejets, répète les opérations et impose déterminisme, finitude, bornes et refus atomique. |
| Livraison multi-mode | VEC-702 | Le smoke compare une signature géométrique exacte dans les modes Précis, Automatique et Économie sur desktop/mobile ; le nombre courant de références visuelles vient du rapport QA généré. |
| Accessibilité | VEC-703 | Le smoke vérifie navigation clavier, états pressés, focus initial et restauré après Worker, `aria-busy`, zones live, descriptions, alternative d’intersection, overlays non bloquants et contraste AA. |
| Budgets | VEC-704 | `qa/performance-budget.mjs` échoue sur dépassement du DOM, des p95, du transfert initial `< 135 Kio`, du Worker différé ou du standalone `< 224 Kio`. Atelier et moteur IndexedDB sont absents du premier rendu ; leurs sources restent disponibles hors ligne. |
| Artefacts | VEC-705 | `npm run qa` ne publie `QA-REPORT.json` qu’après lint, manifeste, budgets, fonctionnel et visuel réussis ; `qa/qa-run.json` lie ces résultats au hash des sources. Les 66 tickets portent chacun critère, claim de livraison et preuve QA nommée vérifiée. |

## Gates et fallbacks

- **Gate B — noyau fiable :** tolérance et récursion bornées, round-trip déterministe, Worker annulable, source SVG inchangée.
- **Gate C — première livraison :** diagnostics optionnels, recalcul hors `pointermove`, clavier et explications textuelles.
- **Gate D — NO-GO, bascule différée :** le score vectoriel reste exclusivement shadow ; le raster décide pour toutes les formes. Aucune activation progressive n’est incluse dans cette livraison.
- **Gate E — édition constructive :** previews non destructives, résultats complets uniquement, historique et annulation pour chaque application.

Les chemins ouverts, les formes dégénérées et les topologies ambiguës ne sont jamais forcés dans Cavalier. Selon le contexte, ils reviennent au mécanisme historique ou produisent un refus actionnable. Les offsets ouverts restent une prévisualisation parallèle sans invention de caps ni de jointures.

## Budgets de livraison

| Mesure | Gate |
|---|---:|
| Rendu conservé, 200 nœuds, p95 | ≤ 8 ms |
| Comparaison et chaque opération géométrique, p95 | ≤ 60 ms |
| DOM structuré initial | < 1 100 |
| Modules pédagogiques, Atelier et moteur IndexedDB hydratés au démarrage | 0 |
| Transfert initial structuré, Brotli | < 135 Kio |
| Worker + Cavalier différés, Brotli | < 24 Kio |
| Standalone, Brotli | < 224 Kio |

Les mesures courantes ne sont pas dupliquées ici : `QA-PERFORMANCE.json` fait foi pour les tailles, p95, allocations approximatives et fallbacks ; `QA-REPORT.json` fait foi pour les résultats fonctionnels et visuels, avec `qa/qa-run.json` comme preuve datée et hashée. Les rapports conservent aussi l’environnement et les données brutes.

## Commande de preuve

```text
npm run lint
npm run qa:fast
npm run qa
npm run check:reports
```

La dernière vérification recalcule le hash des sources et refuse un rapport qui ne correspond pas au run complet. Aucune valeur historique n’est recopiée dans ce document.
