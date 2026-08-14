---
name: bezier-vector-delivery
description: Intégrer, documenter et valider les fonctions vectorielles de Bézier Lab. Utiliser ce skill pour les tickets Luna/VEC, les options et overlays UI, fixtures, documentation, accessibilité, benchmarks, tests navigateur, régressions visuelles, build autonome, manifeste et rapports QA liés à Cavalier ou geometry-core.js.
---

# Livraison vectorielle de Bézier Lab

Transformer un contrat géométrique stabilisé en fonctionnalité compréhensible, accessible, mesurée et distribuable hors ligne.

## S’orienter

1. Lire `AGENTS.md`, le ticket dans `ROADMAP-VECTORIEL.md` et le contrat concerné dans `docs/`.
2. Vérifier les API existantes dans `geometry-core.js` et `geometry-loader.js` avant de construire une intégration.
3. Si le ticket exige de modifier un algorithme numérique ou son format, appliquer d’abord `$bezier-vector-core`.

## Intégrer sans surprendre

- Garder le tracé SVG/Bézier original inchangé tant que l’utilisateur n’a pas confirmé une opération constructive.
- Distinguer clairement aperçu, appliquer et annuler. Toute mutation doit entrer dans l’historique.
- Expliquer un état vide, une géométrie non prise en charge et un fallback sans exposer le jargon interne de Cavalier.
- Conserver le chargement différé du moteur et ne pas ajouter de dépendance réseau.
- Ne pas exécuter de booléen, offset ou diagnostic lourd à chaque `pointermove`.
- Pour un aperçu asynchrone, utiliser un canal Worker `latest-wins`, afficher uniquement le résultat de la révision courante et fermer le client avec son interface.
- Pour un contrôle ou overlay visible, garantir clavier, focus, nom accessible, annonce utile, contraste et désactivation.
- Présenter les diagnostics comme une liste de problèmes localisables avec gravité et recommandation ; conserver une alternative textuelle complète à tout marqueur SVG.
- Mettre à jour les mesures après la fin d'une interaction ou lors d'un rendu complet. Un panneau fermé ne doit créer aucun coût dans le chemin chaud du drag.
- Une réparation suit toujours `aperçu → appliquer/annuler` : l'aperçu est un overlay sans mutation, appliquer crée une entrée d'historique, annuler restaure seulement l'interface.
- Pour deux opérandes, afficher A/B et leur ordre, permettre sélection pointeur et clavier, et rendre l'inversion accessible avant toute soustraction.
- Un résultat vide désactive Appliquer. Un résultat multiple présente chaque région comme un objet distinct ; un trou reste attaché à son extérieur.
- Un contrôle d’offset affiche la valeur signée et sa convention. La zone de sécurité reste désactivable et non destructive ; une création fermée ajoute un objet nommé sans retirer la source et partage le même historique annulable que les booléens.
- Pour un chemin ouvert, annoncer le côté du parcours et limiter l’action à l’aperçu tant que caps, onglets, biseaux et jointures ne sont pas réellement développés.
- Un laboratoire pédagogique distingue toujours source/opérandes/résultat, expose une lecture textuelle équivalente au schéma et ne calcule les opérations lourdes qu’après une action bornée via le Worker.
- Les validations d’Académie peuvent alimenter tentatives, progression et recommandation du laboratoire concerné, mais ne doivent jamais modifier le score, la maîtrise ou la progression des niveaux de dessin.

## Construire la preuve

- Étendre `qa/geometry-fixtures.json` pour les cas géométriques déterministes.
- Ajouter les tests de contrat dans `tests.html` et les parcours utilisateur dans `qa/smoke.mjs`.
- Ajouter ou ajuster une référence visuelle seulement pour un changement UI intentionnel.
- Pour un nouvel overlay, ajouter une référence où l'option est explicitement activée, tout en gardant les références par défaut avec l'option désactivée afin de détecter les faux blocages.
- Mesurer `geometry.*` dans `performance.html` quand une nouvelle opération ou un nouveau chemin chaud apparaît.
- Un mode shadow ne doit modifier ni score affiché, ni réussite, ni maîtrise, ni recommandation. Son rapport doit rester exportable par niveau et famille avec sa version de calibration.
- Vérifier au minimum formes ouvertes/fermées, trous, résultat vide, résultats multiples, dégénérescences et échec récupérable selon le ticket.
- Pour l’Académie, vérifier les trois phases, la manipulation clavier/pointeur, la persistance, la recommandation après échec, la clôture après réussite et l’indépendance stricte des scores du jeu.
- Pour les trois modes de performance, vérifier la même signature de résultat géométrique, l’état accessible du radiogroupe, au moins un viewport desktop et mobile, puis le standalone HTTP et `file:` dans chaque mode.
- Pour un calcul Worker lancé depuis un contrôle, exposer `aria-busy` et restaurer le focus au contrôle qui a déclenché le calcul après le rerender. Une alternative textuelle décrit source, opérandes, résultat, régions, trous et état vide.
- Un raccourci global ne doit jamais voler `Entrée`, `Espace`, les flèches ou une touche imprimable à un bouton, lien, champ, `select`, widget ARIA ou descendant `contenteditable`. Inspecter `composedPath()`, `activeElement`, la composition IME et `defaultPrevented`, puis ajouter un cas négatif automatisé.
- Contrôler le contraste réel des nouveaux textes et états dans les deux thèmes, l’ordre et la restauration du focus, les noms, descriptions, annonces, overlays `aria-hidden` et leur absence de capture du pointeur.
- Vérifier que les buffers transférés sont détachés, qu’une annulation laisse le prochain calcul fonctionnel et qu’une réponse périmée ne modifie aucun état visible.
- Vérifier au clavier l'activation, le parcours des problèmes, le focus de la zone concernée, puis appliquer et annuler ; contrôler aussi que l'overlay ne capture pas les événements du canevas.
- Ne pas assouplir une comparaison visuelle ou un budget sans démontrer que la variation est sans effet fonctionnel.

## Synchroniser les artefacts

1. Mettre à jour README, ADR, documentation de contrat et roadmap lorsque leur contenu devient obsolète.
2. Régénérer `bezier-lab-standalone.html` et `MANIFEST.sha256` avec `npm run build:standalone`.
3. Vérifier le fonctionnement structuré, autonome via HTTP et autonome via `file:`.
   Pour le Worker autonome, conserver une seule copie inerte de Cavalier dans le HTML et composer le Blob à l’exécution avec `geometry-worker.js` ; le Worker ne doit pas charger le moteur sur le thread principal.
4. Exécuter `npm run qa` et conserver les rapports déterministes attendus.
   Le banc `npm run test:performance` doit échouer dès qu’un budget est rouge ; `npm run update:performance` régénère les rapports de référence lors d’une livraison intentionnelle.
5. Utiliser Portly pour démarrer, arrêter, reprendre ou inspecter tout serveur persistant.

## Terminer un ticket Luna

Ne cocher le ticket que lorsque son critère de sortie est observable, la documentation reflète le comportement livré, les fallbacks restent disponibles et la QA fonctionnelle comme visuelle est verte. Signaler explicitement ce qui reste derrière un ticket Terra ou un gate ultérieur.
