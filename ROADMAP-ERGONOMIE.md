# Roadmap ergonomie — IA, effort et preuves

## Contrat

Corriger les dix priorités de l’audit du 5 septembre 2026, sans changer les silhouettes, les budgets de réussite, les sauvegardes ni le moteur géométrique. Garder les polices, les thèmes et le fonctionnement HTML local. Exécution en solo dans la tâche courante ; les affectations ci-dessous sont des recommandations, pas des délégations réalisées.

## Choix IA / effort

Effort IA : `medium`, `high`, `xhigh`. Charge relative : S (localisée), M (plusieurs états), L (transversale). Pas d’estimation artificielle en tokens ou en durée.

- **Luna** : textes, noms accessibles et corrections CSS délimitées.
- **Terra** : cadrage, coordonnées d’écran, actions de dessin et tests d’interaction.
- **Sol** : intégration de la navigation, des démonstrations et de la livraison.
- **Astra** : arbitrages transversaux et revue finale des cas difficiles.

Ces affectations sont un jugement adapté au dépôt, pas un benchmark entre modèles. Le [catalogue officiel OpenAI](https://developers.openai.com/api/docs/models), consulté le 5 septembre 2026, sert de référence de gamme ; aucun changement de modèle ou appel API n’est nécessaire à l’application.

## Tickets, dans l’ordre

| ID | Priorité | Correction | IA conseillée | Effort | Charge | Dépend de | Critère de sortie |
|---|---|---|---|---|---|---|---|
| ERG-01 | P1 | Cadrer les segments et silhouettes ; annotations lisibles indépendantes du zoom | Terra | high | M | — | Segment ni minuscule ni coupé ; repères lisibles à 390 et 1280 px, après Ajuster et changement de panneau |
| ERG-02 | P1 | Terminer / vérifier un tracé sans clavier | Terra | high | M | — | Bouton natif contextuel ; mêmes transactions et règles que les gestes clavier ; aucun score assisté promu en maîtrise |
| ERG-03 | P1 | Supprimer le recouvrement compteur / dock | Luna | high | M | ERG-01, 02 | Zone commune, pas de collision aux largeurs intermédiaires ni après réussite |
| ERG-04 | P1 | Consignes adaptées au tracé et à l’état courant | Luna | medium | S | ERG-02 | Aucun ordre de fermeture sur le segment ; une action de fin cohérente |
| ERG-05 | P1 | Noms accessibles et destinations mobiles | Luna | medium | S | — | Les quatre destinations Apprendre ont un nom et un libellé visible ; liste des niveaux disponible sur mobile |
| ERG-06 | P2 | Accès permanents Niveaux / Apprendre ; parcours, plume et laboratoires distincts | Sol | high | M | ERG-05 | Pas d’icône à deviner pour rejoindre un niveau ; choix du parcours non tronqué ; aide regroupée |
| ERG-07 | P2 | Nommer les aides et expliciter objectif / maximum | Luna | medium | S | ERG-04 | « Aides » décrit les repères affichés ; budget idéal distingué du maximum |
| ERG-08 | P2 | Démonstrations consultables et lecture par contour | Sol | high | M | ERG-01, 06 | Vue réduite persistante jusqu’à « À moi » ; contours sélectionnables ; aide toujours comptabilisée |
| ERG-09 | P2 | Résultat sans ellipse ni conseil impossible | Luna | medium | S | ERG-03 | Résumé entier, budget restant masqué après réussite, conseil adapté à l’économie réelle |
| ERG-10 | P2 | Démarrage explicite et catalogue plus direct | Sol | high | M | ERG-06 | Commencer / reprendre explicite ; cours et exercices différenciés ; raccourcis vers les cinq blocs |
| ERG-11 | P2 | Vérification typographique et contrastes dans les trois thèmes | Astra | high | M | ERG-01…10 | Consignes lisibles, focus visible, aucune collision dans la matrice responsive ciblée |
| ERG-12 | Livraison | Tests, standalone, rapports et contrôle final | Sol, revue Astra | high | L | ERG-11 | `lint`, `qa:fast`, puis `qa` verts via Portly ; preuves attachées au hash des sources |

## Avancement

- [x] ERG-01 — cadrage et annotations en pixels d’écran, marge adaptée aux panneaux
- [x] ERG-02 — bouton natif Terminer / Vérifier ; Entrée respecte le bouton ayant le focus
- [x] ERG-03 — compteur et commandes dans un même dock ; bordure existante conservée
- [x] ERG-04 — consignes ouvertes cohérentes, sans perdre Maj ni les gestes propres à chaque forme
- [x] ERG-05 — noms et destinations mobiles visibles ; choisir un niveau referme le panneau
- [x] ERG-06 — accès Niveaux / Apprendre / Aide ; distinction Parcours / Plume / Laboratoires
- [x] ERG-07 — aides nommées et accessibles aussi depuis Aide sur mobile ; objectif et maximum distingués
- [x] ERG-08 — vue réduite persistante, bouton À moi, choix du contour ; premier contour isolé sur mobile
- [x] ERG-09 — résumé entier, compteur masqué après réussite, conseil adapté au budget réellement utilisé
- [x] ERG-10 — Commencer / Reprendre explicite, reprise cours/exercices et cinq raccourcis de blocs
- [x] ERG-11 — matrice desktop/mobile et thèmes contrôlée ; test empêchant le recouvrement des démonstrations

**ERG-12 — statut de livraison :** [QA-REPORT.json](QA-REPORT.json) et [preuve du run](qa/qa-run.json) font autorité. Le statut `passed` n’est publié automatiquement qu’après toutes les commandes, sur un même hash de sources ; une exécution interrompue ou échouée reste non verte.

## Preuves et arbitrages

- `qa/ergonomics.mjs` ajoute huit contrôles regroupés : HTML direct, fin tactile et clavier dans les quatre profils, tracé incomplet refusé, zoom, panneaux, navigation, aides honnêtes, démonstrations persistantes, reflow à 390 / 600 / 820 / 1024 / 1280 px et contraste des repères dans les trois thèmes.
- Les 22 solutions sont retracées par de vrais gestes dans `qa/academy-curriculum.mjs`. Les tests négatifs, sauvegardes anciennes, reprise et distinction réussite/maîtrise restent actifs.
- Les assertions liées à l’ancienne présentation sont remplacées par leurs nouveaux contrats : cadrage effectif à 100 %, entrée Aide, contrôle HTML de la démonstration et compteur absent après réussite. Les tolérances géométriques et les budgets de nœuds ne changent pas.
- Les références visuelles existantes sont inspectées en planches avec `qa/ergonomics-gallery.mjs`, puis comparées automatiquement. Les captures locales de contrôle sont dans `qa/artifacts/ergonomie/`.
- Le transfert initial passe d’environ 135,9 à 138,1 Kio Brotli. Le plafond est explicitement porté de 136 à 140 Kio pour les actions accessibles et le reflow ; aucun nouveau module n’est chargé au démarrage. Le plafond standalone reste 256 Kio et le DOM initial reste sous 1 100 éléments.
- Le contrôle Impeccable a fonctionné en mode dégradé faute de parseurs HTML/CSS dans son environnement : ce n’est pas une preuve complète d’accessibilité. Ses avis concernent surtout les animations de largeur et ornements préexistants, conservés hors du périmètre. Les contrastes des repères sont mesurés dans Chrome et les contrôles clavier/reflow sont exécutés réellement.

## Vérification

Régressions ciblées ajoutées avant les correctifs. Exécuter tous les jobs locaux avec Portly. Valider les interactions par de vrais événements, y compris les cas négatifs. Puis construire la version autonome, actualiser l’inventaire, lancer `npm run lint`, `npm run qa:fast`, et enfin `npm run qa`. Les références visuelles modifiées doivent être inspectées avant acceptation.

### Complément — ouverture HTML sans serveur

| Ticket | IA conseillée | Effort | Taille | Critère |
|---|---|---|---|---|
| HTML-01 | Sol, revue Astra | high | M | Worker réel en fichier local, sans moteur sur le thread principal ; chargement différé, annulation, réessai et nettoyage préservés |
| HTML-02 | Sol | high | M | Tous les tests navigateur et deux runs du benchmark exécutables en `file:` ; aucune assertion ignorée, réseau HTTP/HTTPS bloqué en QA |

- [x] HTML-01 — paquet source local généré et chargé par script classique, puis Blob Worker ; buffers transférés et annulation vérifiés avant même la création du Worker.
- [x] HTML-02 — corpus générés sans `fetch`, fenêtres de tests `srcdoc` issues du vrai HTML, vérification externe supplémentaire de `index.html` et d’un geste de laboratoire. Scénario inclus dans `qa:fast` et `qa`.

Le défaut Worker `file://` est traité séparément de l’ergonomie. `qa/file-html.mjs` constitue la preuve directe ; le statut global de livraison reste celui de `QA-REPORT.json` et `qa/qa-run.json` après validation complète.
