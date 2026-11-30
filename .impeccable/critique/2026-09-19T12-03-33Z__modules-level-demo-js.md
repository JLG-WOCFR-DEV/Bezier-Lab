---
target: Présentation des tutoriels Academy, qualité des SVG et progression
total_score: 26
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:/Volumes/Dev/Code/ChatGPT_bezier_game/modules/level-demo.js"
target_fingerprint: "sha256:f0b1915b1b68333826d4e14af30bcbd5c0bac3ddc6c75b850aae851668d182b2"
target_path: /Volumes/Dev/Code/ChatGPT_bezier_game/modules/level-demo.js
timestamp: 2026-09-19T12-03-33Z
slug: modules-level-demo-js
---
⚠️ DEGRADED: single-context (sub-agents declined by user)

# Bézier Academy — présentation et progression des tutoriels

## Périmètre et verdict

Revue en solo du code actuel, des captures de référence du 5 septembre 2026 et de la première scène de The Bézier Game, observée sur son site public le 19 septembre. Aucun nouveau test interactif de l'application locale : son accès automatisé avait été refusé par la politique du navigateur. Les captures locales sont des références historiques, pas une preuve du rendu actuel à tous les formats.

Les SVG constituent un bon socle technique, avec des exercices finaux intéressants. Je ne considère cependant pas l'expérience pédagogique comme aussi aboutie que celle recherchée chez l'original. L'écart principal porte sur la mise en scène du geste et l'adéquation entre consigne, géométrie et manipulation. Le parcours est plus explicite dans sa structure, mais sa difficulté effective reste irrégulière. Cette appréciation n'est pas une mesure auprès d'apprenants.

## Identité et points forts

L'interface est conçue pour la pratique vectorielle ; elle n'est pas interchangeable avec une application générique. Son caractère d'atelier est pertinent, mais concurrence parfois la simplicité nécessaire à un premier apprentissage.

- La cible est générée depuis la solution : budget et forme ne sont pas deux promesses indépendantes (levels.js:36).
- Le Ruban et le Cygne apportent des tangentes obliques, des amplitudes inégales et une silhouette organique. L'Anneau et le Cadenas abordent réellement les contours multiples.
- Accès libre, défis facultatifs, distinction réussite/maîtrise et comptabilisation des aides constituent de bonnes bases à conserver.

## Priorités

### [P1] Une animation de résultat plutôt qu'une construction fidèle

Dans modules/level-demo.js:479 et :656, le chemin final existe déjà. Son trait est révélé pendant le déplacement du curseur vers le prochain point, avant le clic/glisser sur ce point. Les poignées sont également dessinées vers leurs positions finales. Le risque est d'enseigner une chronologie différente du geste réel de la Plume.

Proposition : démontrer clic, maintien, déplacement de poignée et relâchement en recalculant réellement la courbe à chaque étape. Montrer la différence entre aperçu et segment engagé. Utiliser la plume du profil sélectionné, plutôt que la flèche générique créée dans addCursor. Introduire une boucle « je montre un geste, tu le fais », puis retirer progressivement les repères. Conserver un accès direct sans tutoriel.

Commande adaptée : $impeccable onboard.

### [P1] Des objectifs qui ne correspondent pas toujours aux gestes

Le Pont, première leçon de courbe, génère des gestes Alt parce que les poignées inutilisées aux extrémités sont rétractées dans le modèle. Ces rétractions ne sont pas nécessaires à la forme ouverte finale. L'arrivée réclame aussi de distinguer direction du glisser et direction de la poignée entrante, ce que la consigne « vers le haut et vers l'intérieur » ne clarifie pas.

La Goutte annonce « Poignées inégales », mais ses quatre paires de poignées ont chacune des longueurs égales. Le premier véritable exercice de poignées colinéaires inégales devient le Ruban, au niveau 13 : il cumule alors longueurs inégales, tangentes obliques et rythme irrégulier.

Proposition : enseigner le Pont sans Alt ; préparer le Cercle par un premier quart guidé ; faire de la Goutte une forme légèrement asymétrique comportant réellement des poignées colinéaires inégales, avant le Ruban. Distinguer les prérequis par compétence, et pas seulement par niveau précédent.

Commandes adaptées : $impeccable clarify puis $impeccable onboard.

### [P2] Trop d'informations simultanées autour du dessin

Les captures de référence montrent barre de profils, navigation, consigne, commandes de démonstration, raccourcis et repères complets. Sur mobile, les deux blocs de texte réduisent fortement la hauteur disponible pour le cœur. Un novice doit regarder plusieurs endroits tout en retenant le geste.

Le mode de présentation Bézier Game utilise déjà les épaisseurs 12/3/1 px pour cible, tracé et aperçu (styles.css:9642). Sur l'original observé, la cible de 12 px est très discrète ; les références locales montrent une cible beaucoup plus lumineuse. Le sujet est donc le contraste et la hiérarchie, pas simplement l'épaisseur.

Proposition : une scène d'apprentissage épurée, sans supprimer l'atelier. Cible lisible mais secondaire, trait de l'apprenant prioritaire, seul nœud actif fortement mis en avant ; poignées futures cachées jusqu'à leur utilité. Une consigne courte située hors de la trajectoire du geste, un seul raccourci pertinent, compteur discret. Respecter contraste et mouvement réduit : ne pas copier les textes très faibles de l'original.

Commande adaptée : $impeccable distill.

### [P2] Une progression de compétences présentée comme une difficulté linéaire

L'Anneau après le Coupé est plus simple à tracer mais introduit une nouvelle topologie. Ce n'est pas une erreur en soi ; c'est une transition insuffisamment explicitée. Le Cadenas compte 16 nœuds, mais de nombreux segments sont droits : il n'est pas nécessairement plus difficile gestuellement que le Cygne à 12.

Proposition : situer l'Anneau avant l'exercice de synthèse du Coupé, ou le présenter explicitement comme une nouvelle compétence. Qualifier les défis par précision, choix des points et gestion des contours, sans fabriquer un classement global fondé sur le nombre de nœuds. Mesurer ensuite les hésitations, demandes d'aide et réussites sans modèle auprès de débutants.

Commande adaptée : $impeccable onboard.

## Qualité des formes

| Forme | Jugement et amélioration |
|---|---|
| Segment, Angle, Chevron, Maison | Bon socle ; une compétence dominante et peu de distractions. |
| Cercle et Cœur débutant | Bonnes leçons fondamentales ; améliorer surtout l'explication des poignées et de la fermeture. |
| Goutte | Géométrie exploitable, mais ne remplit pas son objectif annoncé ; la redessiner pour enseigner les longueurs inégales. |
| Ruban | Réel intérêt géométrique ; mieux préparer les poignées inégales. |
| Nuage | Bon travail des lobes et des creux ; conserver les cassures intentionnelles. |
| Coupé rétro | Lisible et réalisable, mais encore proche d'un pictogramme générique ; affiner les proportions toit/capot sans ajouter de détails décoratifs. |
| Cygne | Parmi les meilleurs défis actuels : asymétrie, cou étroit, contre-courbes et espace négatif. |
| Anneau et Cadenas | Bons exercices de contours multiples ; distinguer difficulté topologique et difficulté du geste. |

Une forme vectorielle propre n'est pas automatiquement une bonne leçon. La validation d'une solution prouve sa réalisabilité, pas la compréhension ni le transfert sur une autre forme.

## Charge cognitive et parcours émotionnel

Risques relevés sur les références : attention partagée, hiérarchie concurrente, mémorisation d'une animation complète et affichage anticipé de plusieurs aides. Le regroupement par blocs fonctionne, mais plus de quatre familles de commandes restent visibles sur desktop. L'effet recherché est une découverte immédiate, un petit succès, puis de l'autonomie ; les points faibles actuels sont le premier passage aux courbes et le saut vers le Ruban.

Conserver les diagnostics locaux existants. Les enrichir seulement lorsqu'une cause est identifiable : montrer quelle poignée influe sur l'écart, sans annoncer arbitrairement une cause à partir du seul score.

## Profils à surveiller

- Débutant : Alt apparaît avant la leçon censée l'enseigner ; copier une solution complète peut remplacer la compréhension.
- Utilisateur mobile : les blocs de consignes concurrencent l'espace où régler les poignées ; le geste reste exigeant au doigt.
- Designer revenant pratiquer : préserver l'accès direct, le saut des démonstrations et la répétition sans aide ; ne pas imposer un parcours pas à pas à chaque visite.

## Grille heuristique indicative

Jugement de conception, non certification d'accessibilité ni mesure d'utilisabilité en direct.

| Heuristique | /4 | Motif |
|---|---:|---|
| État du système | 3 | Compteurs et retours présents ; plusieurs messages concurrents. |
| Langage de l'utilisateur | 3 | Consignes concrètes ; quelques promesses géométriques imprécises. |
| Contrôle et liberté | 3 | Accès libre, annulation, reprise ; revoir une démonstration efface le dessin après confirmation. |
| Cohérence | 2 | Chronologie de démonstration et geste réel divergent. |
| Prévention des erreurs | 2 | Pont et Goutte peuvent enseigner une mauvaise interprétation. |
| Reconnaissance plutôt que rappel | 2 | Plan complet utile pour copier, animation à mémoriser. |
| Souplesse et efficacité | 3 | Profils, raccourcis, aides à la demande. |
| Sobriété | 2 | Trop de niveaux d'information pendant l'apprentissage. |
| Compréhension et correction des erreurs | 3 | Écarts localisés ; cause gestuelle encore peu explicitée. |
| Aide contextualisée | 3 | Aides nombreuses ; séquençage à améliorer. |
| Total | 26/40 | Socle utilisable, améliorations pédagogiques importantes. |

## Scan déterministe et réserves

Le détecteur statique a produit 114 alertes dans index.html, sans lignes exploitables : 59 textes fonctionnels petits, 7 autres textes petits, 41 espacements, 3 halos, 2 ombres, 1 hiérarchie typographique, 1 ponctuation. Ce ne sont pas 114 défauts confirmés en affichage : panneaux masqués, styles dynamiques et règles spécifiques au contexte exigent une vérification de rendu. Le signal de densité rejoint l'examen visuel ; les alertes génériques de halo et de ponctuation n'établissent pas un défaut pédagogique. Aucun overlay injecté.

## Proposition de première livraison

Prototype sur Pont → Cercle → Cœur : même langage de trait, vraie construction animée, reproduction guidée par geste puis reprise autonome. Après validation du comportement, généraliser aux autres niveaux et reprendre Goutte, ordre Anneau/Coupé et proportions du Coupé. Ne pas ajouter de nouveaux défis avant cette passe.

## Choix à confirmer

1. Périmètre : prototype Pont/Cercle/Cœur recommandé, ou refonte immédiate des 22 exercices ?
2. Présentation : scène épurée pendant le tutoriel recommandée, ou atelier complet avec aides contextuelles plus discrètes ?
