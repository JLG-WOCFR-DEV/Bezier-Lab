# Guidage Academy — état du 2 octobre 2026

## Implémenté

- Modèle de démonstration indépendant du dessin de l’apprenant, commun aux 22 exercices Academy : clic, poignée symétrique, Alt, fermeture, fin ouverte et changement de contour.
- Parcours interactif pilote sur Pont, Cercle et Cœur débutant : un repère actif, reproduction réelle, vérification des gestes, rappel adapté et reprise après annulation. Les aides s’effacent progressivement ; elles ne constituent pas une validation de score.
- Scène simplifiée seulement pendant la leçon, plume du profil, commandes natives nommées, focus visible, mouvement réduit, pause/relecture et sortie libre.
- Plumes des quatre profils redessinées en SVG pur : canevas 16 × 16 px (silhouette de 14 px), contour de 1 px, marge transparente et point actif aligné sur la pointe. La démonstration utilise le même SVG à 16 px ; l’icône du bandeau pointeur mesure 12 px. Aucun changement des hitboxes. Chaque changement de caméra recalcule l’échelle de démonstration, y compris en pause, sans redémarrer l’animation.
- Aides harmonisées : départ/fin de 12 px, halo bref de 20 px sans pulsation continue, repères numérotés de 16 px, poignées de 6 px et touches de démonstration de 22 px de haut. Les anciennes démonstrations conservent aussi ces dimensions au zoom. Bandeau clavier allégé, sans réduire les commandes tactiles.
- Chevauchement des flèches et du bouton Niveaux corrigé à partir de la capture utilisateur : le groupe réservait 61 px pour deux boutons occupant 75 px. Sa largeur est désormais intrinsèque, sans rétrécissement, avec 4 px entre les flèches et les 8 px existants avant Niveaux.
- Pont sans Alt superflu ; Goutte réellement asymétrique à trois raccords lisses de longueurs inégales ; ordre Anneau puis Coupé. Coupé à dix points : capot tendu, pavillon asymétrique, ruptures toit / pare-brise / capot, roues plus petites ; identifiant inchangé.
- Ancien identifiant `goutte` conservé dans les archives, sans transfert des réussites vers `goutte-asymetrique`.
- Tests navigateur adaptés à la construction animée et aux trois pilotes ; test pur ajouté aux gates rapide et complet.

## Validation et réserves

Les contrôles autorisés sont exécutés localement via Portly. La suite pure n’ouvre ni navigateur ni serveur ; elle compare le modèle aux solutions canoniques et ne prouve pas le fonctionnement de l’éditeur réel.

Contrôles passés : lint, 29 vérifications du modèle, 21 tests isolés du contrôleur, des assets et des contrats CSS, génération et vérification déterministe de la version autonome. Les contrats vérifient les quatre SVG sans bitmap ni débordement de contour, leur ratio, le point actif et les dimensions écran des aides pour des facteurs de zoom simulés de 0,5 à 16. Un test initialement rouge reproduit le grossissement à un changement d’échelle sans événement resize ; le rappel de caméra le corrige aussi pendant une pause. Un contrat CSS initialement rouge protège désormais la largeur intrinsèque du groupe de flèches ; ce n’est pas une mesure de rendu.

Le scan statique Impeccable ne relève rien dans les deux modules de démonstration et leur feuille de style. Il signale six alertes dans d’autres règles de `styles.css` : une bordure latérale épaisse et cinq transitions de dimensions/marges. Ces règles, non modifiées dans cette passe, restent à examiner séparément ; le scan global n’est donc pas annoncé vert.

La suite `test:tutorial-controller` exécute le vrai contrôleur avec une horloge déterministe, des éléments factices et un état d’éditeur simulé. Elle n’ouvre pas l’application. Trois reproductions initialement rouges ont été corrigées : la suspension immédiate sur `visibilitychange` (sans dépendre d’une frame en arrière-plan), le retrait du tracé de démonstration quand l’apprenant commence pendant une pause, et le retour aux repères sans nouvelle démonstration après annulation d’une fin de leçon. Les tests voisins couvrent le relâchement d’Alt, la sortie sans perte du dessin, la reprise sans aide, le mouvement réduit et le redimensionnement.

Inspection visuelle autorisée du 19 septembre 2026, via Portly `ChatGPT_bezier_game/web` (HTTP 6203, serveur Python threadé) et Playwright MCP. Captures locales dans `qa/artifacts/ergonomie/` (gitignoré) : `maison-desktop-1440.png`, `maison-mobile-390-full.png`, `maison-mobile-390-tools.png`, `maison-761-tools.png`, `pont-practice-1440.png`. Les références visuelles et rapports historiques ne sont pas régénérés.

Maison (`angles-nets`) : le groupe de flèches mesure 76 px (36 + 4 + 36) aux six largeurs 390 / 760 / 761 / 815 / 1280 / 1440. Aucun rectangle de bouton ne se recouvre. En mode focus, l’écart flèches → Niveaux est de 9 px en flex et ~16 px en grille mobile. Avec les outils et « Voir le geste », 390 × 844 et 1440 × 900 restent lisibles ; à 761 px avec les deux panneaux ouverts le bandeau passe en colonnes sans collision, mais il occupe beaucoup de hauteur.

Aides mesurées sur le rendu réel : départ 12 px et halo 20 px de 0,5× à 16× ; repère numéroté 16 px et poignée 6 px de 0,5× à 8× sur Pont. Le halo n’a plus de boîte une fois l’animation brève terminée. Les touches SVG de 22 px des anciennes démos n’apparaissent pas dans la leçon Academy (la leçon affiche une `kbd` dans le bandeau).

Le contrôle `qa/ergonomics.mjs` chargeait `maison`, identifiant inexistant renvoyé au premier niveau. Il charge désormais `angles-nets`. Ce n’est pas une exécution de `qa:fast` ni de `qa`.

Coupé (`coupe-retro`) : silhouette revue à dix points, même identifiant. Capot tendu, pavillon plus bas, pare-brise incliné, coffre marqué par une arrivée horizontale au montant arrière, roues plus petites. Les poignées du toit restent alignées et inégales. Inspecté à 1440 × 900 et 390 × 844. La référence `desktop-academy-coupe.png` a été actualisée après cette inspection. Le modèle pédagogique compte 30 vérifications. Standalone et manifeste régénérés et déterministes. Aucun nouveau défi, changement du moteur de score ou déploiement distant.

## Correctifs du 1 octobre

- Consigne initiale visible dans Bézier Game, objectif de nœuds distingué du maximum avant le dessin, consigne mobile développable et Annuler accessible sans ouvrir les outils. Le texte développé revient à la ligne sans coupure, vérifié à 280 et 390 px. Reflow couvert de 280 à 1280 px, avec outils ouverts sur les petits écrans.
- Accueil explicite : Academy, défis Game ou reprise de la session. Les deux destinations et les courbes interactives sont testées au clavier et au pointeur.
- « Continuer » conserve l’ordre Anneau puis Coupé du catalogue ; les démonstrations automatiques sont vérifiées par identifiant plutôt que par position numérique.
- Annuler après le score automatique restaure la leçon guidée, qui reste au repos jusqu’à la sortie de l’utilisateur. Quitter une démonstration via un bouton attend désormais le clic : restaurer l’en-tête dès l’appui déplaçait « Outils » avant le relâchement et perdait son action. Le contrôleur comporte désormais 23 tests ; les trois pilotes sont aussi rejoués avec de vrais gestes dans le navigateur, et la capture avec les panneaux vérifie l’ouverture au premier clic.
- Page de tests chargée avec son catalogue Plume, benchmark aligné sur les douze chargeurs différés, attentes du dock clavier alignées sur ses commandes actuelles. Les seuils de performance et de comparaison visuelle sont conservés.
- Ombre verte du bouton de validation remplacée par une ombre neutre ; textes du benchmark et messages de diagnostic Atelier agrandis.
- Lisibilité : zoom et Focus à 12 px, libellés et commandes de l’Atelier à 12–14 px, actions constructives de 44 px. Le pied de l’Atelier tient désormais dans les écrans étroits ; les libellés longs peuvent revenir à la ligne. Le contrôle de rendu couvre 280, 390 et 1280 px.
- Assemblage autonome : insertion littérale des sources minifiées via callback, afin que `$&` ne réinjecte pas une balise HTML. La génération vérifie l’intégrité de chaque source intégrée ; le smoke HTTP/file détecte le code affiché comme texte et charge réellement la démonstration différée.
- Deux faux positifs Impeccable sont limités à `index.html` : la lecture statique des templates pédagogiques ignore leurs CSS différées. Les sous-titres rendus mesurent 13–14 px et les titres 19–27 px. Aucun fichier ni règle globale n’est ignoré.
- Les 68 alertes du hook ont été triées après autorisation de prioriser : 58 corrigées, 10 faux positifs documentés. Les exclusions supplémentaires restent limitées au couple règle/fichier : marque masquée et insets de descendants dans `index.html`, version technique et cartes correctement espacées dans `performance.html`. Les avis stylistiques sur l’ombre et les tirets, ainsi que les anciennes transitions, restent actifs.

La preuve complète, son hash de sources et les résultats fonctionnels/visuels sont dérivés par `npm run qa` dans `QA-REPORT.json` et `qa/qa-run.json`. La gate rapide précède cette exécution ; toutes les vérifications passent par Portly sur le Mac Mini. Les comparaisons examinées et captures de cette passe sont conservées dans `qa/artifacts/corrections-2026-10-01/`.

## Point de reprise

Les corrections ci-dessus remplacent les réserves de reprise du 19 septembre. Consulter la preuve datée dans `QA-REPORT.json` et `qa/qa-run.json` avant de poursuivre ; un rapport historique ne prouve pas une nouvelle modification.

## Continuité des premiers exercices — 2 octobre

- Les huit introductions, Segment, Angle, Chevron, Maison, Pont, Cercle, Vague et Cœur, vérifient désormais les gestes réellement produits. Une erreur garde le repère actif ; attendre ne valide aucune étape.
- L’en-tête reste simplifié pendant tout l’exercice. Outils révèle volontairement les contrôles avancés ; Niveaux propose les 22 exercices dans un sélecteur natif, sans ouvrir les panneaux. La sélection n’efface pas la tentative avant « Ouvrir l’exercice ».
- Le cadrage couvre toute la chronologie, poignées réfléchies comprises, sans changement de caméra entre deux points ni au résultat compact. La géométrie cible et la tolérance de score ne changent pas.
- Les trois premiers tracés ouverts se terminent à l’arrivée uniquement pendant leur leçon Bézier Game. Les autres profils et la préférence persistée gardent leur comportement.
- Les réussites introductives donnent priorité à Continuer et proposent les détails à la demande. Consulter le score ou revoir la comparaison conserve la session de guidage afin qu’Annuler retrouve l’étape réelle.
- `qa/academy-introduction.mjs` couvre 1280 × 900, 390 × 844 et 280 × 844 : stabilité, fin automatique, résultat, détails, historique, continuation, choix de niveau et outils. Il vérifie aussi le cadrage et la pause d’un geste animé. Les huit introductions sont rejouées dans `qa/tutorial-lessons.mjs`, avec erreur, annulation, réussite aidée et reprise sans aide.

Les captures de contrôle sont dans `qa/artifacts/academy-introduction/`. Le statut de livraison et les totaux exécutés sont ceux de la preuve courante `QA-REPORT.json` / `qa/qa-run.json` ; aucun seuil de comparaison ou budget n’est assoupli pour cette évolution.
