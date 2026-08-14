---
name: bezier-vector-core
description: Concevoir et modifier le noyau de géométrie vectorielle de Bézier Lab. Utiliser ce skill pour les tickets Terra/VEC portant sur geometry-core.js, Cavalier Contours, l’aplatissement adaptatif SVG/Bézier, la provenance segment/t, la normalisation topologique, les booléens, offsets, workers, caches, scoring vectoriel ou robustesse numérique.
---

# Noyau vectoriel de Bézier Lab

Implémenter les changements géométriques à fort risque sans remplacer le chemin SVG/Bézier canonique ni affaiblir les fallbacks existants.

## S’orienter

1. Lire `AGENTS.md`, le ticket concerné dans `ROADMAP-VECTORIEL.md`, puis `docs/adr/0001-cavalier-contours.md`.
2. Lire `docs/geometry-flattening.md` pour toute modification de la passerelle SVG → polyligne.
3. Inspecter le contrat public et ses tests avant de modifier `geometry-core.js`, `geometry-loader.js`, `geometry-worker.js`, `core.js` ou le bundle Cavalier.
4. Traiter le critère de sortie du ticket comme une condition mesurable, pas comme une intention.

## Préserver les invariants

- Conserver le modèle SVG/Bézier comme source de vérité.
- Utiliser Cavalier uniquement sur une représentation dérivée ; ne jamais réécrire silencieusement le tracé éditable.
- Garder Cavalier local, versionné, hors ligne et chargé à la demande.
- Exprimer chaque approximation par une tolérance géométrique. Refuser l’opération si un budget empêche de tenir cette tolérance.
- Borner récursion, entrées, sorties et travail asynchrone. Rejeter les coordonnées non finies et les résultats partiels.
- Conserver exactement les extrémités et produire des résultats déterministes.
- Maintenir la provenance `{path, segment, t0, t1}` dès qu’un diagnostic doit revenir vers la courbe source.
- Pour une correction précise, utiliser l'aplatissement seulement comme graine puis raffiner sur la primitive SVG canonique ; borner les itérations et conserver le résultat échantillonné comme fallback.
- Pour les auto-intersections, distinguer croisement, contact et chevauchement, conserver la provenance des deux branches et borner les paires candidates comme les résultats.
- Ne pas lancer un calcul géométrique lourd dans la boucle directe `pointermove`.
- Garder le comportement actuel comme fallback jusqu’à validation explicite de la nouvelle catégorie de forme.
- Pour un score vectoriel, commencer en mode shadow, conserver le score historique comme décision et exporter l'écart par niveau et famille avant toute Gate D.
- Ne déclarer une catégorie éligible que si fermeture, topologie, solution canonique, tolérance et corpus sont explicitement validés ; sinon retourner une raison stable et utiliser le raster.

## Implémenter un ticket Terra

1. Stabiliser d’abord le format d’entrée, de sortie, les erreurs et les bornes.
2. Séparer les fonctions numériques pures du chargement, de l’interface et de la persistance.
3. Couvrir lignes, courbes, arcs, chemins ouverts/fermés, sous-chemins, trous et dégénérescences selon le périmètre du ticket.
4. Ne publier un résultat constructif qu’après validation complète ; une erreur ne doit muter ni le document ni l’historique.
5. Prévoir l’annulation et le rejet des réponses obsolètes pour tout worker ou calcul asynchrone.
6. Limiter une réparation automatique aux invariants prouvés : par exemple, ne retirer un sommet que s'il est strictement colinéaire et situé entre ses voisins.
7. Pour un booléen multi-régions, regrouper chaque extérieur avec ses trous dans le Worker ; rejeter tout trou orphelin et restituer chaque région comme objet explicite.
8. Pour un offset fermé, normaliser extérieurs/trous avant `Shape.fromPlines()`, documenter la convention de signe de l’adaptateur et tester marge, retrait et disparition. Ne jamais appliquer directement la convention Cavalier à un libellé utilisateur ambigu.
9. Pour un offset ouvert, conserver `closed: false`, les extrémités exactes et l’ordre du parcours. Ne pas présenter un parallèle comme une expansion de stroke avec caps ou jointures.

## Construire un diagnostic actionnable

- Retourner pour chaque problème un code stable, une gravité, le chemin et les segments concernés, un message, une recommandation et une action éventuelle.
- Séparer le calcul pur du focus caméra, de la sélection et de l'overlay.
- Recalculer le rapport après l'interaction ou au rendu complet, jamais pour chaque événement pointeur.
- Une action proposée ne modifie rien avant confirmation ; l'application doit pouvoir reconstruire exactement l'état précédent via l'historique.

## Utiliser le Worker géométrique

- Emballer les contours avec `BezierGeometry.packContour()` ; le transfert détache volontairement les buffers d’entrée.
- Passer les aperçus remplaçables par `createWorkerClient().runLatest(channel, operation, payload)` afin que le dernier calcul gagne.
- Annuler un calcul synchrone long en terminant le Worker, puis recréer une instance saine ; ne pas simuler l’annulation sur le thread principal.
- Faire porter `{id, generation}` à chaque échange et ignorer toute réponse inconnue ou d’une génération antérieure.
- Borner le nombre de contours et sommets dans le Worker, puis revalider les coordonnées finies avant d’appeler Cavalier.
- Fermer le client à la destruction de l’outil ou du panneau qui le possède.
- Tester le transfert réel, l’annulation, le redémarrage, le rejet des réponses périmées et le fonctionnement après échec.
- Un aperçu constructif porte la révision des opérandes. N'appliquer que cette révision, valider le SVG complet suivant avant mutation, puis enregistrer un snapshot d'historique.
- Une forme composée assainie peut être matérialisée en plusieurs chemins de rendu : reconstruire l’opérande d’offset depuis sa source composée et compter les trous lors de la validation du SVG suivant.

## Vérifier la géométrie

- Mesurer l’écart réel sur un échantillonnage plus fin que la sortie testée.
- Tester extrémités, orientation, aire, fermeture, trous, auto-intersections, répétitions, coordonnées extrêmes et limites volontairement trop faibles.
- Ajouter les cas réutilisables à `qa/geometry-fixtures.json` quand le format s’y prête.
- Vérifier déterminisme, absence de `NaN`/`Infinity` et absence de boucle ou récursion non bornée.
- Comparer au mécanisme existant avant toute bascule de scoring ou de comportement utilisateur.
- Pour l'IoU, vérifier séparément les aires `and` et `or`, l'identité, le chevauchement partiel, l'union vide et les catégories refusées. Ne pas déduire une nouvelle pondération d'un seul niveau.
- Pour le durcissement final, maintenir un corpus fuzz seedé et versionné qui traverse `import SVG → flatten → normalisation → opération Worker → SVG → flatten`. Publier l’algorithme du générateur, les seeds, le nombre de cas et tout cas réduit issu d’une régression.
- Un fuzz de livraison doit être borné en cas, sommets et durée, répéter chaque opération pour prouver le déterminisme, puis refuser toute sortie contenant `NaN`, `Infinity`, crash, résultat partiel ou round-trip SVG illisible.
- Exécuter les mêmes booléens, offsets, diagnostics et scores en modes `precise`, `auto` et `economy`. Ces modes peuvent réduire le rendu interactif, jamais changer la géométrie canonique ni la validation finale.
- Mesurer le DOM et le chargement avant toute ouverture d’outil. Si une interface constructive dépasse le budget initial, la placer dans un `<template>` inerte et l’hydrater une seule fois à l’ouverture ; ne pas relever le budget pour masquer le coût.

## Livrer

1. Ajouter les tests navigateur ciblés dans `tests.html` et les mesures de performance pertinentes.
2. Mettre à jour l’ADR ou `docs/geometry-flattening.md` si le contrat change.
3. Régénérer le standalone et le manifeste avec `npm run build:standalone`.
4. Exécuter `npm run test:performance` puis `npm run qa` ; utiliser Portly pour tout serveur de développement persistant.
5. Marquer le ticket terminé dans la roadmap uniquement si son critère de sortie et toute la QA sont verts.

Pour une option visible, sa documentation, ses fixtures mécaniques ou sa livraison UI, appliquer aussi `$bezier-vector-delivery`.
