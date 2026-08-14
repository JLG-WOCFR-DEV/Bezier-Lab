# Rapport de livraison de la roadmap vectorielle

Version livrée : **Bézier Lab 2.3.0**  
Périmètre exécuté : **VEC-102 à VEC-705**  
Moteur constructif : **cavalier-contours-js 0.1.1**, fourni localement et chargé à la demande  
Date de contrôle : **9 août 2026**

## Résultat

La roadmap est livrée sans changer le modèle canonique : les chemins SVG/Bézier restent éditables et sources de vérité. Les polylignes, formes Cavalier, diagnostics et previews sont des dérivés reconstruisibles. Toute mutation constructive demande une action explicite, passe par l’assainissement et crée une entrée d’historique.

Le même contrat fonctionne dans la version structurée, dans le standalone servi en HTTP et dans le standalone ouvert depuis `file:`. Aucun CDN ni service distant n’est nécessaire.

## Matrice ticket → preuve

| Phase | Tickets | Preuve de sortie |
|---|---|---|
| Passerelle | VEC-102 à VEC-106 | Provenance segment/`t`, normalisation déterministe, SVG `M/L/A/Z`, cache par révision et Worker `Float64Array` annulable sont couverts dans `tests.html` et documentés dans `docs/geometry-flattening.md`. |
| Diagnostics | VEC-201 à VEC-206 | Auto-intersections localisées, rapport topologique, projection continue, overlay activable, mesures et deux réparations sûres sont vérifiés par les tests navigateur et les smokes Atelier. |
| Score | VEC-301 à VEC-305 | IoU par aires `and`/`or`, shadow exportable, fallback raster, calibration inchangée, correction localisée et métriques `geometry.*` sont couverts par `docs/vector-score-calibration.md` et le banc de performance. |
| Booléens | VEC-401 à VEC-407 | Sélection A/B, quatre opérations, ordre visible, résultats vides, régions multiples, historique et refus atomique sont rejoués dans les smokes fonctionnels et décrits dans `docs/constructive-operations.md`. |
| Offsets | VEC-501 à VEC-505 | Marge/retrait, trous et îlots, overlay, parallèle ouvert et création explicite annulable sont rejoués dans les smokes et décrits dans `docs/offsets.md`. |
| Académie | VEC-601 à VEC-606 | Huit modules, trois phases, provenance, quatre booléens, disparition d’offset, remplissages déterministes et recommandation adaptative sont vérifiés par le smoke Académie et `ACADEMIE.md`. |
| Durcissement | VEC-701 | `qa/vector-fuzz-seeds.json` rejoue 24 cas générés et trois régressions minimisées sur le pipeline complet, avec déterminisme, finitude et délai borné. |
| Livraison multi-mode | VEC-702 | Le smoke compare une signature géométrique exacte dans les modes Précis, Automatique et Économie sur desktop/mobile ; les 20 références visuelles incluent les trois états de performance et le chapitre « Au-delà ». |
| Accessibilité | VEC-703 | Le smoke vérifie navigation clavier, états pressés, focus initial et restauré après Worker, `aria-busy`, zones live, descriptions, alternative d’intersection, overlays non bloquants et contraste AA. |
| Budgets | VEC-704 | `qa/performance-budget.mjs` échoue sur dépassement du DOM, des p95, du transfert initial, du Worker différé ou du standalone. Les résultats sont consignés dans `QA-PERFORMANCE.json`. |
| Artefacts | VEC-705 | `npm run check:standalone` compare la génération attendue au fichier autonome et à `MANIFEST.sha256`; `npm run qa` enchaîne manifeste, budgets, fonctionnel et visuel. |

## Gates et fallbacks

- **Gate B — noyau fiable :** tolérance et récursion bornées, round-trip déterministe, Worker annulable, source SVG inchangée.
- **Gate C — première livraison :** diagnostics optionnels, recalcul hors `pointermove`, clavier et explications textuelles.
- **Gate D — bascule contrôlée :** le score vectoriel reste shadow ; le raster décide toujours pour les formes non calibrées ou non prises en charge.
- **Gate E — édition constructive :** previews non destructives, résultats complets uniquement, historique et annulation pour chaque application.

Les chemins ouverts, les formes dégénérées et les topologies ambiguës ne sont jamais forcés dans Cavalier. Selon le contexte, ils reviennent au mécanisme historique ou produisent un refus actionnable. Les offsets ouverts restent une prévisualisation parallèle sans invention de caps ni de jointures.

## Budgets de livraison

| Mesure | Budget | Mesure |
|---|---:|---:|
| Rendu conservé, 200 nœuds, p95 | ≤ 8 ms | 0,10 ms |
| Comparaison 560 × 1 200, p95 | ≤ 60 ms | 0,71 ms |
| Booléen / offset / score, p95 | ≤ 60 ms chacun | 0,10 / 0,10 / 0,20 ms |
| DOM structuré initial | < 1 100 | 1 085 |
| Modules pédagogiques initiaux | 0 | 0 |
| Transfert initial structuré, Brotli | < 150 Kio | 138,0 Kio |
| Worker + Cavalier différés, Brotli | < 24 Kio | 20,1 Kio |
| Standalone, Brotli | < 230 Kio | 226,1 Kio |

Ces nombres sont des mesures locales de non-régression sous Chromium headless 151. Les rapports JSON conservent l’environnement, les données brutes et les horodatages.

## Commande de preuve

```text
npm run build:standalone
npm run qa
```

La première commande reconstruit le bundle Cavalier ciblé, le fichier autonome et le manifeste. La seconde vérifie leur déterminisme, les budgets, 22 scénarios fonctionnels comprenant 159 tests navigateur, puis 20 références visuelles.
