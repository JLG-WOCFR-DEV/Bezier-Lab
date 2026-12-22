(function startBezierLearningPath() {
  "use strict";

  const STORAGE_KEY = "bezier-lab-learning-v1";
  const VIEWS = Object.freeze(["overview", "course", "academy", "game", "assessment", "glossary", "report"]);
  const COURSE_ORDER = Object.freeze([
    "anatomy",
    "casteljau",
    "parameter",
    "zoom",
    "svg",
    "paint",
    "mirrors",
    "software",
    "beyond",
  ]);
  const ACADEMY_MODULES = Object.freeze([
    Object.freeze({
      id: "mirrors",
      number: "01",
      title: "Miroirs et continuité",
      meta: "Poignées, tangentes et types de points",
    }),
    Object.freeze({
      id: "topology",
      number: "02",
      title: "Raccords et chirurgie",
      meta: "Ouvrir, reprendre, joindre, couper",
    }),
    Object.freeze({
      id: "strokes",
      number: "03",
      title: "Jointures de contour",
      meta: "Onglets, arrondis, biseaux et extrémités",
    }),
    Object.freeze({ id: "simplify", number: "04", title: "Économie de nœuds", meta: "Simplifier sans déformer" }),
    Object.freeze({
      id: "compound",
      number: "05",
      title: "Tracés composés",
      meta: "Trous, sens et règles de remplissage",
    }),
    Object.freeze({
      id: "intersections",
      number: "06",
      title: "Auto-intersections",
      meta: "Branches, localisation segment et paramètre t",
    }),
    Object.freeze({
      id: "booleans",
      number: "07",
      title: "Opérations booléennes",
      meta: "Union, intersection, soustraction et exclusion",
    }),
    Object.freeze({
      id: "offsets",
      number: "08",
      title: "Offsets et marges",
      meta: "Squelette, signe, trous et disparition",
    }),
    Object.freeze({
      id: "regions",
      number: "09",
      title: "Régions Figma",
      meta: "Seau, cellules du réseau, pas fill-rule",
    }),
    Object.freeze({
      id: "builder",
      number: "10",
      title: "Shape Builder",
      meta: "Garder, retirer, fusionner des cellules",
    }),
    Object.freeze({
      id: "compare",
      number: "11",
      title: "Comparateur d’assemblage",
      meta: "Pathfinder, Figma, Shape Builder",
    }),
    Object.freeze({
      id: "readings",
      number: "12",
      title: "Trois lectures du trou",
      meta: "Shape Builder, nonzero, régions Figma",
    }),
  ]);

  const PRACTICAL_REQUIREMENTS = Object.freeze([
    Object.freeze({
      levelId: "angles-nets",
      title: "Marque-page",
      minimum: 85,
      competency: "Placer des nœuds structurels sans courbure parasite",
    }),
    Object.freeze({
      levelId: "cercle-equilibre",
      title: "Cercle",
      minimum: 80,
      competency: "Créer quatre tangentes régulières",
    }),
    Object.freeze({
      levelId: "coeur-debutant",
      title: "Croissant de lune",
      minimum: 78,
      competency: "Dissocier les poignées aux cuspides",
    }),
    Object.freeze({
      levelId: "anneau-double",
      title: "Anneau double",
      minimum: 75,
      competency: "Gérer plusieurs contours et un trou",
    }),
  ]);

  const EXAM_QUESTIONS = Object.freeze([
    Object.freeze({
      id: "cubic-points",
      topic: "Géométrie",
      prompt: "Combien de points définissent un segment de Bézier cubique ?",
      options: ["Deux", "Trois", "Quatre", "Une quantité dépendant du zoom"],
      answer: 2,
      explanation: "Une cubique utilise deux extrémités et deux points de contrôle intermédiaires.",
      link: { kind: "course", id: "anatomy" },
    }),
    Object.freeze({
      id: "handles",
      topic: "Géométrie",
      prompt: "Les poignées d’un point lisse servent principalement à contrôler…",
      options: [
        "la couleur du trait",
        "la direction et l’intensité de la tangente",
        "le nombre de pixels",
        "la règle de remplissage",
      ],
      answer: 1,
      explanation:
        "La direction de la poignée donne la tangente locale ; sa longueur influence l’intensité de la courbure.",
      link: { kind: "course", id: "anatomy" },
    }),
    Object.freeze({
      id: "casteljau",
      topic: "Algorithme",
      prompt: "Que produit la dernière interpolation de De Casteljau ?",
      options: [
        "un nœud supplémentaire",
        "le point B(t) sur la courbe",
        "la longueur exacte du tracé",
        "un polygone fermé",
      ],
      answer: 1,
      explanation: "Les interpolations successives convergent vers l’unique point B(t).",
      link: { kind: "course", id: "casteljau" },
    }),
    Object.freeze({
      id: "subdivision",
      topic: "Algorithme",
      prompt: "Pourquoi De Casteljau est-il utile pour le rendu ?",
      options: [
        "Il convertit automatiquement toute courbe en cercle",
        "Il subdivise exactement la courbe en portions plus petites",
        "Il supprime tous les points de contrôle",
        "Il choisit une police",
      ],
      answer: 1,
      explanation:
        "La subdivision fournit deux courbes qui reproduisent exactement l’originale et peuvent être raffinées séparément.",
      link: { kind: "course", id: "casteljau" },
    }),
    Object.freeze({
      id: "insert-node",
      topic: "Algorithme",
      prompt: "Insérer un nœud à t sur une cubique…",
      options: [
        "déplace la courbe vers le nouveau point",
        "subdivise exactement le segment : la silhouette ne change pas",
        "convertit la cubique en quadratique",
        "n’est possible que sur un trait droit",
      ],
      answer: 1,
      explanation: "De Casteljau redistribue les poignées. B(t) devient un nœud, la courbe reste la même.",
      link: { kind: "course", id: "casteljau" },
    }),
    Object.freeze({
      id: "parameter",
      topic: "Paramétrage",
      prompt: "À t = 0,5, le point se trouve-t-il toujours à mi-longueur du tracé ?",
      options: ["Oui", "Non, sauf formes particulières", "Seulement dans Figma", "Seulement avec une quadratique"],
      answer: 1,
      explanation: "t mesure un avancement paramétrique, pas une distance parcourue.",
      link: { kind: "course", id: "parameter" },
    }),
    Object.freeze({
      id: "arc-length",
      topic: "Paramétrage",
      prompt: "Pour déplacer un objet à vitesse presque constante, un moteur utilise généralement…",
      options: ["une table distance → t", "un nombre fixe de pixels", "la règle evenodd", "la limite d’onglet"],
      answer: 0,
      explanation: "Une table d’arc associe une distance cumulée à une valeur de t approchée.",
      link: { kind: "course", id: "parameter" },
    }),
    Object.freeze({
      id: "vector-zoom",
      topic: "Rendu",
      prompt: "Pourquoi une courbe vectorielle reste-t-elle nette lorsqu’on zoome ?",
      options: [
        "Elle contient une infinité de pixels",
        "Sa géométrie est réévaluée puis rasterisée à l’échelle demandée",
        "Le navigateur floute les bords",
        "Son épaisseur devient toujours nulle",
      ],
      answer: 1,
      explanation: "Les points et l’équation sont conservés ; le moteur recalcule une approximation adaptée à l’écran.",
      link: { kind: "course", id: "zoom" },
    }),
    Object.freeze({
      id: "tessellation",
      topic: "Rendu",
      prompt: "Quand le zoom augmente, une tessellation adaptative tend à…",
      options: [
        "réduire systématiquement le nombre de segments",
        "augmenter le nombre de segments pour respecter la tolérance écran",
        "supprimer les tangentes",
        "modifier les points de contrôle",
      ],
      answer: 1,
      explanation:
        "La tolérance en coordonnées objet devient plus stricte, ce qui nécessite davantage de segments droits.",
      link: { kind: "course", id: "zoom" },
    }),
    Object.freeze({
      id: "svg-c",
      topic: "SVG",
      prompt: "Quelle commande SVG décrit un segment de Bézier cubique ?",
      options: ["Q", "C", "A", "Z"],
      answer: 1,
      explanation: "C utilise deux contrôles et une extrémité ; Q décrit une quadratique.",
      link: { kind: "course", id: "svg" },
    }),
    Object.freeze({
      id: "svg-z",
      topic: "SVG",
      prompt: "Que fait la commande Z dans un chemin SVG ?",
      options: ["Elle zoome", "Elle ferme le sous-chemin courant", "Elle crée un arc", "Elle inverse les coordonnées"],
      answer: 1,
      explanation: "Z relie la position courante au début du sous-chemin.",
      link: { kind: "course", id: "svg" },
    }),
    Object.freeze({
      id: "figma-network",
      topic: "Logiciels",
      prompt: "Quelle particularité distingue surtout le modèle vectoriel de Figma ?",
      options: [
        "Il interdit les courbes cubiques",
        "Une couche peut contenir un réseau avec plusieurs branches",
        "Il ne permet aucun contour ouvert",
        "Il stocke uniquement des bitmaps",
      ],
      answer: 1,
      explanation: "Le réseau vectoriel n’impose pas qu’une couche soit un chemin linéaire unique.",
      link: { kind: "course", id: "software" },
    }),
    Object.freeze({
      id: "illustrator-close",
      topic: "Logiciels",
      prompt: "Dans le comportement Illustrator classique, on ferme un chemin en revenant…",
      options: [
        "sur n’importe quel pixel",
        "sur le premier point du chemin",
        "sur la poignée la plus longue",
        "dans le panneau Calques",
      ],
      answer: 1,
      explanation:
        "Le chemin orienté se ferme sur son premier point ; un glisser peut régler la tangente de fermeture.",
      link: { kind: "course", id: "software" },
    }),
    Object.freeze({
      id: "mirror-angle",
      topic: "Poignées",
      prompt: "Le miroir d’angle conserve…",
      options: [
        "l’axe des deux poignées mais pas nécessairement leur longueur",
        "toujours la même longueur sans conserver l’axe",
        "aucune relation entre les poignées",
        "le nombre de sous-chemins",
      ],
      answer: 0,
      explanation: "Les poignées restent colinéaires, mais peuvent avoir des longueurs différentes.",
      link: { kind: "academy", id: "mirrors" },
    }),
    Object.freeze({
      id: "affinity-smart",
      topic: "Poignées",
      prompt: "Le mode Smart d’Affinity est surtout…",
      options: [
        "une NURBS magique",
        "une assistance de lissage, pas une contrainte magique",
        "le nom Figma du miroir d’angle",
        "un offset du chemin",
      ],
      answer: 1,
      explanation: "Smart propose un lissage. On peut ensuite convertir le nœud en Smooth ou Sharp.",
      link: { kind: "course", id: "mirrors" },
    }),
    Object.freeze({
      id: "g1",
      topic: "Continuité",
      prompt: "Une continuité G1 signifie que deux segments partagent…",
      options: [
        "uniquement le même point",
        "une même direction de tangente",
        "la même couleur",
        "obligatoirement la même courbure",
      ],
      answer: 1,
      explanation:
        "G1 impose une tangente géométriquement continue, sans exiger une égalité complète des dérivées ou de la courbure.",
      link: { kind: "academy", id: "mirrors" },
    }),
    Object.freeze({
      id: "miter",
      topic: "Contour",
      prompt: "À quoi sert la limite d’onglet ?",
      options: [
        "À choisir le nombre de nœuds",
        "À empêcher une pointe de contour démesurément longue",
        "À fermer un chemin ouvert",
        "À convertir une cubique en quadratique",
      ],
      answer: 1,
      explanation: "Au-delà de la limite, l’onglet est remplacé par un biseau.",
      link: { kind: "academy", id: "strokes" },
    }),
    Object.freeze({
      id: "evenodd",
      topic: "Remplissage",
      prompt: "Avec la règle evenodd, une zone est intérieure lorsque le rayon de test traverse les contours…",
      options: [
        "un nombre impair de fois",
        "toujours deux fois",
        "dans le sens horaire uniquement",
        "sans jamais rencontrer de courbe",
      ],
      answer: 0,
      explanation: "Chaque traversée alterne intérieur et extérieur, indépendamment du sens des contours.",
      link: { kind: "academy", id: "compound" },
    }),
    Object.freeze({
      id: "figma-region-fill",
      topic: "Remplissage",
      prompt: "Dans le modèle Figma, comment remplit-on une cellule d’un réseau ?",
      options: [
        "En changeant la fill-rule globale",
        "En peignant la région cliquée, indépendamment de nonzero/evenodd",
        "En épaississant le contour jusqu’au centre",
        "En convertissant la courbe en pixels",
      ],
      answer: 1,
      explanation:
        "Le seau s’applique à une région fermée. Ce n’est pas une fill-rule SVG et ce n’est pas un Shape Builder.",
      link: { kind: "academy", id: "regions" },
    }),
    Object.freeze({
      id: "node-economy",
      topic: "Qualité",
      prompt: "Quel critère justifie le mieux l’ajout d’un nœud ?",
      options: [
        "Il rend le fichier plus long",
        "Il porte un changement structurel que les poignées voisines ne décrivent pas proprement",
        "Il se trouve au milieu de chaque bosse",
        "Il augmente automatiquement la précision",
      ],
      answer: 1,
      explanation: "Un nœud doit porter une extrémité, un angle, une inflexion ou une variation structurelle utile.",
      link: { kind: "academy", id: "simplify" },
    }),
    Object.freeze({
      id: "self-intersection-provenance",
      topic: "Topologie",
      prompt: "Pour localiser précisément une auto-intersection, que faut-il conserver ?",
      options: [
        "Seulement sa couleur",
        "Les deux segments et leur paramètre t",
        "Le nombre de pixels du viewport",
        "Une seule des deux branches",
      ],
      answer: 1,
      explanation:
        "Le croisement appartient à deux positions du chemin ; chaque branche doit garder son segment et son paramètre t.",
      link: { kind: "academy", id: "intersections" },
    }),
    Object.freeze({
      id: "boolean-xor",
      topic: "Construction",
      prompt: "Quelle opération conserve les zones appartenant à A ou B, mais pas aux deux ?",
      options: ["Union", "Intersection", "Soustraction A − B", "Exclusion XOR"],
      answer: 3,
      explanation: "XOR retire la zone commune et peut restituer plusieurs régions indépendantes.",
      link: { kind: "academy", id: "booleans" },
    }),
    Object.freeze({
      id: "shape-builder",
      topic: "Construction",
      prompt: "En quoi le Shape Builder diffère-t-il d’un Pathfinder ?",
      options: [
        "Il applique une seule opération globale à A et B",
        "Il sélectionne des cellules de l’arrangement, puis on applique",
        "Il change uniquement la fill-rule",
        "Il convertit la courbe en pixels",
      ],
      answer: 1,
      explanation:
        "L’arrangement est d’abord découpé. On garde, retire ou fusionne des cellules ; ce n’est pas Unite / Intersect / Exclude.",
      link: { kind: "academy", id: "builder" },
    }),
    Object.freeze({
      id: "figma-boolean-layer",
      topic: "Construction",
      prompt: "Après une Union Figma, que deviennent les opérandes A et B ?",
      options: [
        "Ils sont effacés du document",
        "Ils restent enfants d’un calque résultat",
        "Ils deviennent un unique nœud d’ancre",
        "Ils changent de fill-rule",
      ],
      answer: 1,
      explanation:
        "Figma crée un calque booléen. Pathfinder et Affinity Geometry consomment plutôt les objets sélectionnés.",
      link: { kind: "academy", id: "compare" },
    }),
    Object.freeze({
      id: "join-unite-merge",
      topic: "Construction",
      prompt: "Que fait Join, par opposition à Unite ou Merge ?",
      options: [
        "Il fusionne les aires de A et B",
        "Il concatène deux chemins ouverts, sans calculer d’aire",
        "Il peint une région Figma",
        "Il aligne le trait à l’intérieur",
      ],
      answer: 1,
      explanation: "Join raccorde des extrémités. Unite fusionne des aires. Merge fusionne des régions Figma.",
      link: { kind: "academy", id: "topology" },
    }),
    Object.freeze({
      id: "hole-three-readings",
      topic: "Construction",
      prompt: "Un anneau assemblé par Shape Builder est-il le même trou qu’en nonzero et en régions Figma ?",
      options: [
        "Non : chaque logiciel invente une autre géométrie",
        "Oui, si la couronne est pleine et le centre vide, quelle que soit l’UI",
        "Seulement si on a aussi utilisé Join",
        "Seulement après une Unite Pathfinder",
      ],
      answer: 1,
      explanation:
        "La silhouette est la même. Shape Builder sélectionne des cellules, nonzero juge un winding, Figma peint une région.",
      link: { kind: "academy", id: "readings" },
    }),
    Object.freeze({
      id: "offset-sign",
      topic: "Construction",
      prompt: "Dans l’Atelier et l’Académie, une distance d’offset fermée positive signifie…",
      options: [
        "une marge extérieure",
        "un retrait intérieur",
        "une fermeture automatique",
        "une inversion de la règle evenodd",
      ],
      answer: 0,
      explanation: "La convention du produit est stable : positif agrandit la zone, négatif la retire.",
      link: { kind: "academy", id: "offsets" },
    }),
    Object.freeze({
      id: "truetype",
      topic: "Typographie",
      prompt: "Les contours TrueType de la table glyf utilisent principalement des Bézier…",
      options: ["linéaires", "quadratiques", "cubiques uniquement", "NURBS"],
      answer: 1,
      explanation: "TrueType glyf repose sur des quadratiques ; CFF/CFF2 emploient des cubiques.",
      link: { kind: "course", id: "beyond" },
    }),
    Object.freeze({
      id: "elevate-circle",
      topic: "Familles",
      prompt: "Quelle affirmation est juste ?",
      options: [
        "Élever Q en C approxime la courbe",
        "Une cubique κ trace un quart de cercle exact",
        "L’élévation Q → C est exacte ; la cubique d’un cercle reste une approximation",
        "Le poids √2/2 déforme le cercle",
      ],
      answer: 2,
      explanation:
        "L’élévation de degré réécrit la quadratique sans la changer. Un quart de cercle cubique, même avec κ ≈ 0,552, n’est pas le cercle ; la rationnelle de poids √2/2 l’est.",
      link: { kind: "course", id: "beyond" },
    }),
    Object.freeze({
      id: "c1-not-g2",
      topic: "Continuité",
      prompt: "Des poignées colinéaires et de même longueur garantissent-elles G2 ?",
      options: [
        "Oui, c’est la définition de G2",
        "Non : c’est C1 local ; la courbure dépend aussi des autres contrôles",
        "Oui, si le logiciel s’appelle Affinity",
        "Seulement sur un chemin ouvert",
      ],
      answer: 1,
      explanation:
        "C1 local équilibre les dérivées au nœud. G2 exige aussi la même courbure. Le peigne saute encore tant que les contrôles plus loin ne sont pas accordés.",
      link: { kind: "course", id: "mirrors" },
    }),
  ]);

  const GLOSSARY = Object.freeze(
    [
      [
        "Ancre",
        "Géométrie",
        "Point appartenant au chemin. Une ancre peut porter une poignée entrante, une poignée sortante ou aucune poignée.",
        { kind: "course", id: "anatomy" },
      ],
      [
        "Point de contrôle",
        "Géométrie",
        "Point qui attire la courbe sans être nécessairement traversé. Dans une cubique, P₁ et P₂ contrôlent les tangentes.",
        { kind: "course", id: "anatomy" },
      ],
      [
        "Poignée",
        "Édition",
        "Représentation interactive d’un point de contrôle relativement à une ancre.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Poignée entrante",
        "Édition",
        "Contrôle du segment qui arrive sur une ancre.",
        { kind: "academy", id: "mirrors" },
      ],
      ["Poignée sortante", "Édition", "Contrôle du segment qui quitte une ancre.", { kind: "academy", id: "mirrors" }],
      [
        "Point d’angle",
        "Édition",
        "Ancre où les directions entrante et sortante peuvent être indépendantes, créant une cassure.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Point lisse",
        "Édition",
        "Ancre dont les poignées restent colinéaires afin de conserver une tangente continue.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Sharp",
        "Édition",
        "Nœud à poignées indépendantes : Affinity Sharp, Illustrator point d’angle, Figma sans miroir.",
        { kind: "course", id: "mirrors" },
      ],
      [
        "Smooth",
        "Édition",
        "Nœud à poignées colinéaires, longueurs éventuellement différentes. G1, pas G2.",
        { kind: "course", id: "mirrors" },
      ],
      [
        "Smart",
        "Édition",
        "Assistance Affinity qui propose un lissage. Ce n’est pas une magie, ni un mode Figma ou Illustrator.",
        { kind: "course", id: "mirrors" },
      ],
      [
        "Point symétrique",
        "Édition",
        "Point lisse dont les deux poignées ont en plus la même longueur.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Cuspide",
        "Édition",
        "Pointe ou creux où les tangentes entrante et sortante forment une cassure volontaire.",
        { kind: "game", id: "coeur-cuspide" },
      ],
      [
        "Tangente",
        "Calcul",
        "Direction instantanée de la courbe, donnée par le vecteur dérivé B′(t).",
        { kind: "course", id: "parameter" },
      ],
      [
        "Courbure",
        "Calcul",
        "Mesure de la vitesse à laquelle la direction de la tangente change le long de la courbe.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Inflexion",
        "Calcul",
        "Point où la courbure change de signe ; la courbe passe d’un côté à l’autre de sa tangente.",
        { kind: "game", id: "vague-s" },
      ],
      [
        "Degré",
        "Calcul",
        "Degré du polynôme : 1 pour une ligne, 2 pour une quadratique, 3 pour une cubique.",
        { kind: "course", id: "anatomy" },
      ],
      [
        "Paramètre t",
        "Calcul",
        "Variable comprise entre 0 et 1 qui repère une position paramétrique sur un segment.",
        { kind: "course", id: "parameter" },
      ],
      [
        "Polynômes de Bernstein",
        "Calcul",
        "Coefficients pondérant les points de contrôle dans la forme polynomiale d’une Bézier.",
        { kind: "course", id: "anatomy" },
      ],
      [
        "De Casteljau",
        "Algorithme",
        "Algorithme d’interpolations successives permettant d’évaluer et de subdiviser une Bézier.",
        { kind: "course", id: "casteljau" },
      ],
      [
        "Subdivision",
        "Algorithme",
        "Découpage exact d’une courbe en deux segments de même forme globale, souvent à l’aide de De Casteljau.",
        { kind: "course", id: "casteljau" },
      ],
      [
        "Insertion de nœud",
        "Édition",
        "Ajout d’une ancre à un paramètre t sans changer la courbe : les deux cubiques reproduisent l’originale.",
        { kind: "course", id: "casteljau" },
      ],
      [
        "Élévation de degré",
        "Familles",
        "Réécriture exacte d’une quadratique en cubique : P₁′ = (P₀+2P₁)/3 et P₂′ = (2P₁+P₂)/3. La courbe ne change pas.",
        { kind: "course", id: "beyond" },
      ],
      [
        "Quart de cercle rationnel",
        "Familles",
        "Conique exacte obtenue par une quadratique rationnelle de poids √2/2. Une cubique à poignées κ ≈ 0,552 n’est qu’une approximation.",
        { kind: "course", id: "beyond" },
      ],
      [
        "Longueur d’arc",
        "Calcul",
        "Distance mesurée en suivant la courbe, généralement approchée numériquement pour une cubique générale.",
        { kind: "course", id: "parameter" },
      ],
      [
        "Reparamétrage",
        "Calcul",
        "Construction d’une correspondance entre distance parcourue et paramètre t afin d’obtenir une vitesse plus régulière.",
        { kind: "course", id: "parameter" },
      ],
      [
        "Tessellation",
        "Rendu",
        "Conversion d’une courbe en primitives plus simples, souvent des segments, adaptées au rendu.",
        { kind: "course", id: "zoom" },
      ],
      [
        "Aplatissement",
        "Rendu",
        "Approximation d’une courbe par une polyligne dans une tolérance donnée.",
        { kind: "course", id: "zoom" },
      ],
      [
        "Rasterisation",
        "Rendu",
        "Transformation de la géométrie vectorielle en couverture de pixels pour l’affichage.",
        { kind: "course", id: "zoom" },
      ],
      [
        "Anticrénelage",
        "Rendu",
        "Calcul de couvertures intermédiaires pour réduire les marches d’escalier visibles sur les bords.",
        { kind: "course", id: "zoom" },
      ],
      [
        "Tolérance écran",
        "Rendu",
        "Écart maximal accepté entre la courbe et son approximation, exprimé dans l’espace de l’écran.",
        { kind: "course", id: "zoom" },
      ],
      [
        "Chemin",
        "SVG",
        "Suite ordonnée de segments formant un ou plusieurs sous-chemins.",
        { kind: "course", id: "svg" },
      ],
      [
        "Sous-chemin",
        "SVG",
        "Partie d’un path démarrant par M et pouvant se terminer par Z ou rester ouverte.",
        { kind: "course", id: "svg" },
      ],
      [
        "Tracé composé",
        "SVG",
        "Ensemble de sous-chemins participant à une même surface remplie, éventuellement avec des trous.",
        { kind: "academy", id: "compound" },
      ],
      [
        "viewBox",
        "SVG",
        "Rectangle de coordonnées internes qu’un SVG mappe dans son viewport d’affichage.",
        { kind: "course", id: "svg" },
      ],
      [
        "Commande C",
        "SVG",
        "Commande de path SVG décrivant une Bézier cubique avec deux contrôles et une extrémité.",
        { kind: "course", id: "svg" },
      ],
      [
        "Commande Q",
        "SVG",
        "Commande de path SVG décrivant une Bézier quadratique avec un contrôle et une extrémité.",
        { kind: "course", id: "svg" },
      ],
      [
        "Commande A",
        "SVG",
        "Commande décrivant un arc elliptique par rayons, rotation et drapeaux.",
        { kind: "course", id: "svg" },
      ],
      [
        "Commande Z",
        "SVG",
        "Commande fermant le sous-chemin courant vers son point initial.",
        { kind: "course", id: "svg" },
      ],
      [
        "nonzero",
        "Remplissage",
        "Règle d’intérieur fondée sur la somme orientée des traversées d’un contour.",
        { kind: "academy", id: "compound" },
      ],
      [
        "evenodd",
        "Remplissage",
        "Règle d’intérieur alternant plein et vide à chaque traversée, sans dépendre du sens.",
        { kind: "academy", id: "compound" },
      ],
      [
        "Winding",
        "Remplissage",
        "Nombre orienté utilisé par la règle nonzero pour déterminer si une zone est intérieure.",
        { kind: "academy", id: "compound" },
      ],
      [
        "Auto-intersection",
        "Topologie",
        "Point où deux branches non adjacentes d’un même chemin se croisent, se touchent ou se chevauchent.",
        { kind: "academy", id: "intersections" },
      ],
      [
        "Provenance segment/t",
        "Topologie",
        "Association d’un point dérivé au segment SVG canonique et à sa position paramétrique t.",
        { kind: "academy", id: "intersections" },
      ],
      [
        "Opération booléenne",
        "Construction",
        "Combinaison de deux régions par union, intersection, soustraction ordonnée ou exclusion.",
        { kind: "academy", id: "booleans" },
      ],
      [
        "Union",
        "Construction",
        "Région contenant tout point appartenant à au moins un des deux opérandes.",
        { kind: "academy", id: "booleans" },
      ],
      [
        "Intersection",
        "Construction",
        "Région contenant uniquement les points communs aux deux opérandes.",
        { kind: "academy", id: "booleans" },
      ],
      [
        "Soustraction",
        "Construction",
        "Opération ordonnée conservant la partie de A située hors de B.",
        { kind: "academy", id: "booleans" },
      ],
      [
        "Exclusion XOR",
        "Construction",
        "Région appartenant à un seul opérande, jamais simultanément à A et B.",
        { kind: "academy", id: "booleans" },
      ],
      [
        "Offset",
        "Construction",
        "Décalage parallèle d’une frontière selon une distance signée.",
        { kind: "academy", id: "offsets" },
      ],
      [
        "Marge extérieure",
        "Construction",
        "Offset fermé positif qui agrandit la zone remplie selon la convention de Bézier Lab.",
        { kind: "academy", id: "offsets" },
      ],
      [
        "Retrait",
        "Construction",
        "Offset fermé négatif qui réduit une région et peut la faire disparaître.",
        { kind: "academy", id: "offsets" },
      ],
      [
        "Région",
        "Topologie",
        "Composante extérieure indépendante accompagnée de ses éventuels trous.",
        { kind: "academy", id: "booleans" },
      ],
      [
        "Contour",
        "Apparence",
        "Trait peint autour ou le long du chemin central ; il possède une épaisseur, des jointures, des extrémités et un alignement.",
        { kind: "course", id: "paint" },
      ],
      [
        "Alignement de trait",
        "Apparence",
        "Clip de peinture centré, intérieur ou extérieur sur un contour fermé. SVG reste centré ; ce n’est pas un offset du chemin.",
        { kind: "academy", id: "strokes" },
      ],
      [
        "Fill par région",
        "Remplissage",
        "Modèle Figma : on peint une cellule du réseau, pas une fill-rule globale.",
        { kind: "academy", id: "regions" },
      ],
      [
        "Arrangement",
        "Construction",
        "Découpage des boucles qui se croisent en cellules adjacentes, avant toute opération de fill ou d’assemblage.",
        { kind: "academy", id: "builder" },
      ],
      [
        "Shape Builder",
        "Construction",
        "Geste qui garde, retire ou fusionne des cellules d’un arrangement. Ce n’est pas une opération Pathfinder A ⊕ B.",
        { kind: "academy", id: "builder" },
      ],
      [
        "Pathfinder",
        "Construction",
        "Commandes Illustrator Unite, Minus Front, Intersect, Exclude : une opération globale qui remplace A et B.",
        { kind: "academy", id: "compare" },
      ],
      [
        "Calque résultat",
        "Construction",
        "Groupe booléen Figma : le résultat a son propre calque, A et B restent des enfants éditables.",
        { kind: "academy", id: "compare" },
      ],
      [
        "Join",
        "Topologie",
        "Concaténer deux chemins ouverts par leurs extrémités, sans fusionner d’aire.",
        { kind: "academy", id: "topology" },
      ],
      [
        "Unite",
        "Construction",
        "Fusionner les aires de A et B (Pathfinder). Les objets sont consommés.",
        { kind: "academy", id: "compare" },
      ],
      [
        "Merge",
        "Construction",
        "Fusionner des régions Figma déjà peintes. Ce n’est ni Join ni Unite.",
        { kind: "academy", id: "regions" },
      ],
      [
        "Trois lectures",
        "Construction",
        "Le même trou lu en Shape Builder (cellules), en nonzero (winding) et en régions Figma (seau). Ce n’est ni Join ni Unite.",
        { kind: "academy", id: "readings" },
      ],
      [
        "Jointure",
        "Apparence",
        "Forme créée à la rencontre de deux segments de contour : onglet, arrondi ou biseau.",
        { kind: "academy", id: "strokes" },
      ],
      [
        "Extrémité",
        "Apparence",
        "Forme peinte au bout d’un chemin ouvert : franche, ronde ou carrée projetée.",
        { kind: "academy", id: "strokes" },
      ],
      [
        "Limite d’onglet",
        "Apparence",
        "Seuil au-delà duquel une pointe d’onglet trop longue est remplacée par un biseau.",
        { kind: "academy", id: "strokes" },
      ],
      [
        "Continuité G0",
        "Continuité",
        "Les deux segments partagent seulement la même position au raccord.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Continuité G1",
        "Continuité",
        "Les deux segments partagent une même direction de tangente au raccord.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Continuité C1",
        "Continuité",
        "Les dérivées sont égales au raccord, donc direction et vitesse paramétrique coïncident.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Continuité G2",
        "Continuité",
        "La direction et la courbure géométrique restent continues au raccord. Une symétrie locale C1 ne suffit pas.",
        { kind: "academy", id: "mirrors" },
      ],
      [
        "Peigne de courbure",
        "Continuité",
        "Dents normales à la courbe, proportionnelles à κ. G1 aligne les directions ; G2 exige la même hauteur au nœud. C1 local ne prétend pas G2.",
        { kind: "course", id: "mirrors" },
      ],
      [
        "Réseau vectoriel",
        "Logiciels",
        "Topologie où plusieurs segments peuvent se brancher depuis un même nœud, comme dans Figma.",
        { kind: "course", id: "software" },
      ],
      [
        "Chemin orienté",
        "Logiciels",
        "Chemin possédant un premier et un dernier point explicites, modèle classique d’Illustrator et SVG.",
        { kind: "course", id: "software" },
      ],
      [
        "Aimantation",
        "Interaction",
        "Ajustement temporaire ou définitif d’un point vers une cible géométrique proche.",
        { kind: "game", id: "angles-nets" },
      ],
      [
        "Hit-test",
        "Interaction",
        "Test déterminant quel objet, segment, nœud ou poignée se trouve sous le pointeur.",
        { kind: "course", id: "zoom" },
      ],
      [
        "Boîte englobante",
        "Géométrie",
        "Rectangle minimal aligné sur les axes contenant une géométrie donnée.",
        { kind: "course", id: "svg" },
      ],
      [
        "Bézier rationnelle",
        "Familles",
        "Bézier dont les points possèdent des poids, permettant notamment de représenter des coniques exactes.",
        { kind: "course", id: "beyond" },
      ],
      [
        "B-spline",
        "Familles",
        "Spline par morceaux offrant un contrôle local et une continuité réglable sur de longues courbes.",
        { kind: "course", id: "beyond" },
      ],
      [
        "NURBS",
        "Familles",
        "B-spline rationnelle non uniforme, fréquente en CAO pour les courbes et surfaces exactes.",
        { kind: "course", id: "beyond" },
      ],
      [
        "Catmull–Rom",
        "Familles",
        "Spline interpolante passant par ses points, souvent utilisée pour des trajectoires.",
        { kind: "course", id: "beyond" },
      ],
    ].map(([term, category, definition, link]) =>
      Object.freeze({
        id: term
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, ""),
        term,
        category,
        definition,
        link,
      }),
    ),
  );

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number(value) || 0));
  }

  function normalizeText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(
      /[&<>'"]/g,
      (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character],
    );
  }

  function csvEscape(value) {
    const text = String(value ?? "");
    const protectedText = /^[\t\n\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
    return /[;"\n\r]/.test(protectedText) ? `"${protectedText.replace(/"/g, '""')}"` : protectedText;
  }

  function filterGlossary(entries, query = "", category = "all") {
    const needle = normalizeText(query);
    return entries.filter((entry) => {
      if (category !== "all" && entry.category !== category) return false;
      if (!needle) return true;
      return normalizeText(`${entry.term} ${entry.category} ${entry.definition}`).includes(needle);
    });
  }

  function selectQuestions(bank, attemptIndex = 0, count = 12) {
    const source = Array.from(bank || []);
    if (source.length <= count) return source;
    const offset = (((Math.max(0, Math.round(attemptIndex)) * 5) % source.length) + source.length) % source.length;
    const rotated = source.slice(offset).concat(source.slice(0, offset));
    const step = source.length % 2 === 0 ? 5 : 4;
    const selected = [];
    let cursor = 0;
    const budget = source.length * 2;
    for (let index = 0; index < budget && selected.length < count; index += 1) {
      const candidate = rotated[cursor % rotated.length];
      if (!selected.includes(candidate)) selected.push(candidate);
      cursor += step;
    }
    for (const candidate of rotated) {
      if (selected.length >= count) break;
      if (!selected.includes(candidate)) selected.push(candidate);
    }
    return selected;
  }

  function gradeTheory(questions, answers) {
    const list = Array.from(questions || []);
    const answerMap = answers && typeof answers === "object" ? answers : {};
    const details = list.map((question) => {
      const selected = Number.isInteger(answerMap[question.id]) ? answerMap[question.id] : null;
      return { id: question.id, selected, correct: selected === question.answer, answer: question.answer };
    });
    const correct = details.filter((item) => item.correct).length;
    return {
      total: list.length,
      correct,
      unanswered: details.filter((item) => item.selected === null).length,
      percent: list.length ? Math.round((correct / list.length) * 100) : 0,
      details,
    };
  }

  function practicalStatus(gameProgress, requirements = PRACTICAL_REQUIREMENTS) {
    const levels = gameProgress?.levels && typeof gameProgress.levels === "object" ? gameProgress.levels : {};
    return requirements.map((requirement) => {
      const progress = levels[requirement.levelId] || {};
      const score = Number.isFinite(progress.bestUnassistedPassedScore) ? progress.bestUnassistedPassedScore : null;
      return {
        ...requirement,
        score,
        attempts: Number(progress.attempts) || 0,
        hintLevel: Number(progress.lastMetrics?.hintLevel) || 0,
        needsUnassistedAttempt: Boolean(progress.completed && score === null),
        met: Boolean(progress.completed && score !== null && score >= requirement.minimum),
      };
    });
  }

  function gradeAssessment(theoryPercent, gameProgress, requirements = PRACTICAL_REQUIREMENTS) {
    const practical = practicalStatus(gameProgress, requirements);
    const practicalPercent = practical.length
      ? Math.round(practical.reduce((sum, item) => sum + (item.score || 0), 0) / practical.length)
      : 0;
    const practicalComplete = practical.every((item) => item.met);
    const overall = Math.round(clamp(theoryPercent, 0, 100) * 0.4 + practicalPercent * 0.6);
    return {
      theoryPercent: Math.round(clamp(theoryPercent, 0, 100)),
      practicalPercent,
      practical,
      practicalComplete,
      overall,
      passed: Boolean(theoryPercent >= 70 && practicalComplete && overall >= 75),
    };
  }

  function computeProgress(snapshot, catalogs = {}) {
    const chapters = catalogs.chapters || COURSE_ORDER.map((id) => ({ id }));
    const modules = catalogs.modules || ACADEMY_MODULES;
    const levels = (catalogs.levels || []).filter((level) => level.pedagogy?.role !== "challenge");
    const challenges = (catalogs.levels || []).filter((level) => level.pedagogy?.role === "challenge");
    const courseCompleted = chapters.filter((chapter) => Boolean(snapshot?.course?.completed?.[chapter.id])).length;
    const academyMastered = modules.filter((module) =>
      Boolean(snapshot?.academy?.progress?.[module.id]?.master),
    ).length;
    const gameCompleted = levels.filter((level) => Boolean(snapshot?.game?.levels?.[level.id]?.completed)).length;
    const assessmentPassed = Boolean(snapshot?.assessment?.passed);
    const total = chapters.length + modules.length + levels.length + 1;
    const completed = courseCompleted + academyMastered + gameCompleted + (assessmentPassed ? 1 : 0);
    return {
      total,
      completed,
      percent: total ? Math.round((completed / total) * 100) : 0,
      course: {
        completed: courseCompleted,
        total: chapters.length,
        percent: chapters.length ? Math.round((courseCompleted / chapters.length) * 100) : 0,
      },
      academy: {
        completed: academyMastered,
        total: modules.length,
        percent: modules.length ? Math.round((academyMastered / modules.length) * 100) : 0,
      },
      game: {
        completed: gameCompleted,
        total: levels.length,
        percent: levels.length ? Math.round((gameCompleted / levels.length) * 100) : 0,
      },
      challenges: {
        completed: challenges.filter((level) => snapshot?.game?.levels?.[level.id]?.completed).length,
        total: challenges.length,
      },
      assessment: { completed: assessmentPassed ? 1 : 0, total: 1, percent: assessmentPassed ? 100 : 0 },
    };
  }

  function buildCurriculumStatus(snapshot, catalogs = {}) {
    const chapters = new Map((catalogs.chapters || []).map((chapter) => [chapter.id, chapter]));
    const levels = new Map((catalogs.levels || []).map((level) => [level.id, level]));
    const practiceUnits = (block) =>
      Array.from(levels.values())
        .filter((level) => level.pedagogy?.role === "core" && level.pedagogy.block === block)
        .map((level) => ({ kind: "game", id: level.id }));
    const compositions = practiceUnits("compositions");
    const compoundIndex = compositions.findIndex((unit) => levels.get(unit.id).pedagogy.focus === "contours");
    const split = compoundIndex < 0 ? compositions.length : compoundIndex;
    const steps = [
      {
        id: "foundations",
        number: "01",
        title: "Comprendre la courbe",
        copy: "Anatomie puis De Casteljau.",
        units: [
          { kind: "course", id: "anatomy" },
          { kind: "course", id: "casteljau" },
        ],
      },
      {
        id: "parameter-render",
        number: "02",
        title: "Paramètre et rendu",
        copy: "Vitesse, longueur d’arc et zoom vectoriel.",
        units: [
          { kind: "course", id: "parameter" },
          { kind: "course", id: "zoom" },
        ],
      },
      {
        id: "first-shapes",
        number: "03",
        title: "Les segments",
        copy: "Deux clics, un angle, Maj à 45°, puis une maison fermée.",
        units: practiceUnits("segments"),
      },
      {
        id: "handles",
        number: "04",
        title: "Les courbes",
        copy: "Un pont, un cercle, une vague, puis le cœur à quatre points.",
        units: [{ kind: "course", id: "mirrors" }, { kind: "academy", id: "mirrors" }, ...practiceUnits("courbes")],
      },
      {
        id: "paths",
        number: "05",
        title: "Les formes hybrides",
        copy: "Comprendre les chemins et raccorder les droites aux courbes.",
        units: [{ kind: "course", id: "svg" }, { kind: "academy", id: "topology" }, ...practiceUnits("hybrides")],
      },
      {
        id: "appearance",
        number: "06",
        title: "Séparer géométrie et apparence",
        copy: "Chemin, contour, fill et jointures.",
        units: [
          { kind: "course", id: "paint" },
          { kind: "academy", id: "strokes" },
        ],
      },
      {
        id: "quality",
        number: "07",
        title: "Les compositions",
        copy: "Économie de points et rythme des courbes.",
        units: [{ kind: "academy", id: "simplify" }, ...compositions.slice(0, split)],
      },
      {
        id: "compound",
        number: "08",
        title: "Gérer les surfaces complexes",
        copy: "Tracés composés, trous et fill par région, puis silhouette finale.",
        units: [{ kind: "academy", id: "compound" }, { kind: "academy", id: "regions" }, ...compositions.slice(split)],
      },
      {
        id: "construction",
        number: "09",
        title: "Diagnostiquer et construire",
        copy: "Auto-intersections, booléens, Shape Builder, comparateur, trois lectures du trou et offsets signés.",
        units: [
          { kind: "academy", id: "intersections" },
          { kind: "academy", id: "booleans" },
          { kind: "academy", id: "builder" },
          { kind: "academy", id: "compare" },
          { kind: "academy", id: "readings" },
          { kind: "academy", id: "offsets" },
        ],
      },
      {
        id: "ecosystem",
        number: "10",
        title: "Comparer les écosystèmes",
        copy: "Logiciels, formats et familles de courbes.",
        units: [
          { kind: "course", id: "software" },
          { kind: "course", id: "beyond" },
        ],
      },
      {
        id: "assessment",
        number: "11",
        title: "Valider les acquis",
        copy: "Questionnaire et quatre exercices pratiques.",
        units: [{ kind: "assessment", id: "final" }],
      },
    ];

    function unitComplete(unit) {
      if (unit.kind === "course") return Boolean(snapshot?.course?.completed?.[unit.id]);
      if (unit.kind === "academy") return Boolean(snapshot?.academy?.progress?.[unit.id]?.master);
      if (unit.kind === "game") return Boolean(snapshot?.game?.levels?.[unit.id]?.completed);
      if (unit.kind === "assessment") return Boolean(snapshot?.assessment?.passed);
      return false;
    }

    return steps.map((step) => {
      const units = step.units.map((unit) => ({
        ...unit,
        complete: unitComplete(unit),
        title:
          unit.kind === "course"
            ? chapters.get(unit.id)?.navTitle || unit.id
            : unit.kind === "academy"
              ? ACADEMY_MODULES.find((item) => item.id === unit.id)?.title || unit.id
              : unit.kind === "game"
                ? levels.get(unit.id)?.title || unit.id
                : "Évaluation finale",
      }));
      const completed = units.filter((unit) => unit.complete).length;
      return { ...step, units, completed, total: units.length, complete: completed === units.length };
    });
  }

  function selectNextAction(snapshot, catalogs = {}) {
    const curriculum = buildCurriculumStatus(snapshot, catalogs);
    for (const step of curriculum) {
      const unit = step.units.find((candidate) => !candidate.complete);
      if (unit) return { kind: unit.kind, id: unit.id, title: unit.title, stepId: step.id, stepTitle: step.title };
    }
    return {
      kind: "report",
      id: "report",
      title: "Consulter le rapport",
      stepId: "complete",
      stepTitle: "Parcours terminé",
    };
  }

  function createCsvReport(report) {
    const rows = [
      ["Bézier Lab", "Rapport de progression"],
      ["Apprenant", report.learnerName || "Non renseigné"],
      ["Généré le", report.generatedAt],
      ["Progression globale", `${report.progress.percent} %`],
      [],
      ["Section", "Élément", "État", "Score", "Tentatives", "Détail"],
    ];
    report.course.forEach((item) =>
      rows.push(["Cours", item.title, item.completed ? "Validé" : "À faire", "", "", item.id]),
    );
    report.academy.forEach((item) =>
      rows.push([
        "Académie",
        item.title,
        item.master ? "Maîtrisé" : item.practice ? "Pratiqué" : item.understand ? "Compris" : "À faire",
        "",
        "",
        item.id,
      ]),
    );
    report.game.forEach((item) =>
      rows.push([
        "Jeu",
        item.title,
        item.completed ? "Validé" : item.skipped ? "Passé sans valider" : "À faire",
        item.bestScore ?? "",
        item.attempts || 0,
        item.id,
      ]),
    );
    (report.archivedGame || []).forEach((item) =>
      rows.push([
        "Historique",
        item.title,
        item.completed ? "Ancien niveau validé" : "Ancienne tentative",
        item.bestScore ?? "",
        item.attempts || 0,
        item.id,
      ]),
    );
    rows.push(
      [],
      [
        "Évaluation",
        "Théorie",
        report.assessment.theoryPercent >= 70 ? "Validée" : "À renforcer",
        `${report.assessment.theoryPercent} %`,
        report.assessment.attempts || 0,
        "",
      ],
    );
    report.assessment.practical.forEach((item) =>
      rows.push([
        "Évaluation",
        item.title,
        item.met ? "Validé" : "À faire",
        item.score ?? "",
        item.attempts || 0,
        `Seuil ${item.minimum}`,
      ]),
    );
    rows.push([
      "Évaluation",
      "Résultat global",
      report.assessment.passed ? "Validé" : "Non validé",
      `${report.assessment.overall} %`,
      "",
      "",
    ]);
    return rows.map((row) => row.map(csvEscape).join(";")).join("\r\n");
  }

  function reportProductVersion() {
    return window.BezierLab?.version || "2.3";
  }

  function preferLocalActiveAssessment(localAssessment, remoteAssessment) {
    if (localAssessment && typeof localAssessment === "object" && localAssessment.active) {
      return localAssessment;
    }
    return remoteAssessment && typeof remoteAssessment === "object" ? remoteAssessment : localAssessment;
  }

  const LearningCore = Object.freeze({
    normalizeText,
    csvEscape,
    filterGlossary,
    selectQuestions,
    gradeTheory,
    practicalStatus,
    gradeAssessment,
    computeProgress,
    buildCurriculumStatus,
    selectNextAction,
    createCsvReport,
    reportProductVersion,
    preferLocalActiveAssessment,
  });

  window.BezierLearningCore = LearningCore;
  window.BezierLearningCatalog = Object.freeze({
    academyModules: ACADEMY_MODULES,
    practicalRequirements: PRACTICAL_REQUIREMENTS,
    examQuestions: EXAM_QUESTIONS,
    glossary: GLOSSARY,
  });

  const dialog = document.getElementById("learning-dialog");
  if (!dialog) return;

  const elements = {
    dialog,
    openButton: document.getElementById("learning-button"),
    sessionButton: document.getElementById("learning-session-button"),
    closeButton: document.getElementById("learning-close-button"),
    primaryTabs: document.getElementById("learning-primary-tabs"),
    nav: document.getElementById("learning-nav"),
    navButtons: Array.from(document.querySelectorAll("[data-learning-view]")),
    root: document.getElementById("learning-view-root"),
    title: document.getElementById("learning-view-title"),
    subtitle: document.getElementById("learning-view-subtitle"),
    overall: document.getElementById("learning-overall-progress"),
    overallBar: document.getElementById("learning-overall-bar"),
    learnerName: document.getElementById("learning-learner-name"),
  };

  const courseCatalog = Array.from(window.BezierCourseCatalog?.chapters || []);
  const _courseById = new Map(courseCatalog.map((chapter) => [chapter.id, chapter]));
  const levels = Array.from(
    window.BEZIER_ACADEMY_LEVELS || window.BEZIER_FULL_CURRICULUM || window.BEZIER_BUILTIN_LEVELS || [],
  );
  const _levelById = new Map(levels.map((level) => [level.id, level]));
  const categories = [
    "all",
    ...Array.from(new Set(GLOSSARY.map((entry) => entry.category))).sort((a, b) => a.localeCompare(b, "fr")),
  ];

  function defaultStoredState() {
    return {
      version: 1,
      view: "overview",
      learnerName: "",
      glossaryQuery: "",
      glossaryCategory: "all",
      assessment: {
        active: null,
        attempts: [],
        bestTheory: 0,
      },
    };
  }

  function normalizeStoredAssessment(value) {
    const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    const questionById = new Map(EXAM_QUESTIONS.map((question) => [question.id, question]));
    const attempts = Array.isArray(source.attempts)
      ? source.attempts
          .slice(-20)
          .filter((attempt) => {
            if (!attempt || typeof attempt !== "object" || !Array.isArray(attempt.questionIds)) return false;
            return attempt.questionIds.length > 0 && attempt.questionIds.every((id) => questionById.has(id));
          })
          .map((attempt) => ({
            ...attempt,
            questionIds: attempt.questionIds.slice(0, 12),
            answers:
              attempt.answers && typeof attempt.answers === "object" && !Array.isArray(attempt.answers)
                ? attempt.answers
                : {},
            total: clamp(Number(attempt.total) || attempt.questionIds.length, 0, 12),
            correct: clamp(Number(attempt.correct) || 0, 0, 12),
            percent: clamp(Number(attempt.percent) || 0, 0, 100),
          }))
      : [];

    let active = null;
    if (source.active && typeof source.active === "object" && !Array.isArray(source.active)) {
      const questionIds = Array.isArray(source.active.questionIds)
        ? Array.from(new Set(source.active.questionIds.filter((id) => questionById.has(id)))).slice(0, 12)
        : [];
      if (questionIds.length > 0) {
        const answers =
          source.active.answers && typeof source.active.answers === "object" && !Array.isArray(source.active.answers)
            ? source.active.answers
            : {};
        active = {
          questionIds,
          answers,
          index: clamp(Math.round(Number(source.active.index) || 0), 0, questionIds.length - 1),
          submitted: source.active.submitted === true,
          startedAt: typeof source.active.startedAt === "string" ? source.active.startedAt : new Date().toISOString(),
        };
      }
    }

    return {
      active,
      attempts,
      bestTheory: clamp(Number(source.bestTheory) || 0, 0, 100),
    };
  }

  function normalizeStoredState(parsed) {
    const fallback = defaultStoredState();
    if (!parsed || typeof parsed !== "object") return fallback;
    return {
      ...fallback,
      ...parsed,
      view: VIEWS.includes(parsed.view) ? parsed.view : fallback.view,
      learnerName: typeof parsed.learnerName === "string" ? parsed.learnerName.slice(0, 120) : "",
      glossaryQuery: typeof parsed.glossaryQuery === "string" ? parsed.glossaryQuery.slice(0, 120) : "",
      glossaryCategory: categories.includes(parsed.glossaryCategory) ? parsed.glossaryCategory : "all",
      assessment: normalizeStoredAssessment(parsed.assessment),
    };
  }

  function readStoredState() {
    try {
      return normalizeStoredState(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
    } catch (_error) {
      return defaultStoredState();
    }
  }

  function applyStoredState(parsed) {
    const next = normalizeStoredState(parsed);
    state.view = next.view;
    state.learnerName = next.learnerName;
    state.glossaryQuery = next.glossaryQuery;
    state.glossaryCategory = next.glossaryCategory;
    state.assessment = preferLocalActiveAssessment(state.assessment, next.assessment);
    if (elements.learnerName && elements.learnerName.value !== state.learnerName) {
      elements.learnerName.value = state.learnerName;
    }
  }

  const state = readStoredState();
  let returnFocusElement = null;
  let lastSnapshot = null;

  function writeStoredState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_error) {
      // The learning path stays available when storage is unavailable.
    }
  }

  function collectSnapshot() {
    const courseState = window.BezierCourse?.getState?.() || { completed: {} };
    const academyState = window.BezierAcademy?.getState?.() || { progress: {} };
    const labState = window.BezierLab?.getState?.() || { progress: { levels: {} } };
    const assessment = gradeAssessment(state.assessment.bestTheory || 0, labState.progress || { levels: {} });
    assessment.attempts = state.assessment.attempts.length;
    lastSnapshot = {
      course: { completed: courseState.completed || {} },
      academy: { progress: academyState.progress || {} },
      game: labState.progress || { levels: {} },
      assessment,
    };
    return lastSnapshot;
  }

  function catalogs() {
    return { chapters: courseCatalog, modules: ACADEMY_MODULES, levels };
  }

  function updateHeader(snapshot) {
    const progress = computeProgress(snapshot, catalogs());
    elements.overall.textContent = `${progress.percent} %`;
    elements.overallBar.style.width = `${progress.percent}%`;
    elements.learnerName.value = state.learnerName;
  }

  const VIEW_META = Object.freeze({
    overview: ["Vue d’ensemble", "Reprenez le prochain élément utile et voyez la progression du cursus complet."],
    course: [
      "Cours généraliste",
      "Neuf chapitres : géométrie, algorithmes, rendu, SVG, peinture, miroirs et écosystèmes.",
    ],
    academy: [
      "Laboratoires vectoriels",
      "Douze laboratoires pour manipuler le geste, la topologie, les régions Figma, le Shape Builder et les opérations constructives.",
    ],
    game: ["Niveaux pratiques", "Un socle progressif et des défis facultatifs, sans chronomètre."],
    assessment: ["Évaluation finale", "Un questionnaire théorique et quatre tracés pratiques vérifient les acquis."],
    glossary: ["Glossaire vectoriel", "Un lexique consultable reliant les notions aux démonstrations correspondantes."],
    report: ["Rapport de progression", "Synthèse locale, export JSON ou CSV, sans compte ni serveur."],
  });

  const advancedView = (view) => !["game", "course"].includes(view);
  const advancedMode = () => window.BezierLab?.isAdvancedMode?.() !== false;

  function setView(view, { focus = true } = {}) {
    if (!advancedMode() && advancedView(view)) view = "game";
    if (!VIEWS.includes(view)) return;
    state.view = view;
    writeStoredState();
    render();
    if (focus) requestAnimationFrame(() => elements.title.focus({ preventScroll: true }));
  }

  function statusLabel(done, inProgress = false) {
    return done
      ? '<span class="learning-state is-done">Validé</span>'
      : inProgress
        ? '<span class="learning-state is-progress">En cours</span>'
        : '<span class="learning-state">À faire</span>';
  }

  function renderOverview(snapshot) {
    const progress = computeProgress(snapshot, catalogs());
    const curriculum = buildCurriculumStatus(snapshot, catalogs());
    const next = selectNextAction(snapshot, catalogs());
    const nextAction = next.kind === "report" ? "report" : "open-target";
    return `
      <div class="learning-overview-grid">
        <section class="learning-hero-card">
          <div class="learning-hero-copy">
            <span class="eyebrow">Prochaine étape</span>
            <h3>${escapeHtml(next.stepTitle)}</h3>
            <p>${next.kind === "report" ? "Le cursus est terminé. Exportez le rapport ou revoyez un module." : `Continuer avec <strong>${escapeHtml(next.title)}</strong>.`}</p>
          </div>
          <button class="button button-primary" data-learning-action="${nextAction}" data-kind="${escapeHtml(next.kind)}" data-id="${escapeHtml(next.id)}" type="button">${next.kind === "report" ? "Voir le rapport" : next.kind === "game" ? "Continuer les exercices" : next.kind === "course" ? "Continuer le cours" : next.kind === "academy" ? "Continuer les laboratoires" : "Ouvrir l’évaluation"}</button>
        </section>
        <section aria-label="Progression par composante" class="learning-metrics">
          ${[
            ["Cours", progress.course, "course"],
            ["Laboratoires", progress.academy, "academy"],
            ["Niveaux", progress.game, "game"],
            ["Évaluation", progress.assessment, "assessment"],
          ]
            .map(
              ([label, item, view]) =>
                `<button class="learning-metric" data-learning-view-jump="${view}" type="button"><span>${label}</span><strong>${item.completed} / ${item.total}</strong><i aria-hidden="true"><b style="width:${item.percent}%"></b></i></button>`,
            )
            .join("")}
        </section>
      </div>
      <section class="learning-section">
        <div class="learning-section-heading"><div><span class="eyebrow">Parcours recommandé</span><h3>Onze étapes, du point de contrôle au rapport final</h3></div><span>${progress.completed} / ${progress.total} unités</span></div>
        <ol class="learning-timeline">
          ${curriculum
            .map((step) => {
              const nextUnit = step.units.find((unit) => !unit.complete);
              return `<li class="${step.complete ? "is-complete" : ""}">
              <span class="learning-step-number">${step.number}</span>
              <div class="learning-step-copy"><div><strong>${escapeHtml(step.title)}</strong>${statusLabel(step.complete, step.completed > 0)}</div><p>${escapeHtml(step.copy)}</p><small>${step.completed} / ${step.total} éléments</small></div>
              ${nextUnit ? `<button aria-label="Ouvrir ${escapeHtml(nextUnit.title)}" class="icon-button" data-learning-action="open-target" data-kind="${nextUnit.kind}" data-id="${nextUnit.id}" type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"></path></svg></button>` : '<span aria-hidden="true" class="learning-step-check">✓</span>'}
            </li>`;
            })
            .join("")}
        </ol>
      </section>
      <section class="learning-note"><strong>Progression locale</strong><p>Les résultats restent dans ce navigateur. Le rapport peut être exporté pour être archivé ou transmis.</p></section>
    `;
  }

  function renderCourse(snapshot) {
    return `<div class="learning-list">${courseCatalog
      .map((chapter) => {
        const complete = Boolean(snapshot.course.completed[chapter.id]);
        return `<article class="learning-list-card ${complete ? "is-complete" : ""}">
        <span class="learning-list-index">${chapter.number}</span>
        <div><div class="learning-list-title"><h3>${escapeHtml(chapter.navTitle)}</h3>${statusLabel(complete)}</div><p>${escapeHtml(chapter.summary)}</p><small>${escapeHtml(chapter.navMeta)}</small></div>
        <button class="button ${complete ? "button-quiet" : "button-secondary"}" data-learning-action="open-target" data-kind="course" data-id="${chapter.id}" type="button">${complete ? "Revoir" : "Ouvrir"}</button>
      </article>`;
      })
      .join("")}</div>`;
  }

  function renderAcademy(snapshot) {
    return `<div class="learning-list">${ACADEMY_MODULES.map((module) => {
      const phases = snapshot.academy.progress[module.id] || {};
      const master = Boolean(phases.master);
      const phaseCount = ["understand", "practice", "master"].filter((phase) => phases[phase]).length;
      return `<article class="learning-list-card ${master ? "is-complete" : ""}">
        <span class="learning-list-index">${module.number}</span>
        <div><div class="learning-list-title"><h3>${escapeHtml(module.title)}</h3>${statusLabel(master, phaseCount > 0)}</div><p>${escapeHtml(module.meta)}</p><div class="learning-phase-dots" aria-label="${phaseCount} étapes sur 3"><i class="${phases.understand ? "is-done" : ""}"></i><i class="${phases.practice ? "is-done" : ""}"></i><i class="${phases.master ? "is-done" : ""}"></i><span>${phaseCount} / 3</span></div></div>
        <button class="button ${master ? "button-quiet" : "button-secondary"}" data-learning-action="open-target" data-kind="academy" data-id="${module.id}" type="button">${master ? "Revoir" : "Ouvrir"}</button>
      </article>`;
    }).join("")}</div>`;
  }

  function renderGame(snapshot) {
    const progress = computeProgress(snapshot, catalogs());
    const next = levels.find((level) => level.pedagogy?.role === "core" && !snapshot.game.levels[level.id]?.completed);
    const nextChallenge =
      levels.find((level) => level.pedagogy?.role === "challenge" && !snapshot.game.levels[level.id]?.completed) ||
      levels.find((level) => level.pedagogy?.role === "challenge");
    const target = next || nextChallenge;
    const blocks = window.BEZIER_ACADEMY_BLOCKS || [{ id: "all", title: "Niveaux pratiques", objective: "" }];
    return `<section class="learning-note learning-practice-resume"><strong>${progress.game.completed} / ${progress.game.total} niveaux du socle · ${progress.challenges.completed} / ${progress.challenges.total} défis</strong>
      <p>${next ? "Suivez l’ordre conseillé ou choisissez librement un exercice." : "Socle terminé. Les défis prolongent la pratique sans compter dans la validation du cursus."}</p>
      ${target ? `<button class="button button-secondary" data-learning-action="open-target" data-kind="game" data-id="${target.id}" type="button">${next ? `Continuer les exercices : ${escapeHtml(target.title)}` : "Découvrir les défis facultatifs"}</button>` : ""}</section>
      <nav class="learning-block-jumps" aria-label="Étapes des exercices">${blocks.map((block) => `<button type="button" data-learning-block="${block.id}">${escapeHtml(block.title)}</button>`).join("")}</nav>
      ${blocks
        .map(
          (
            block,
          ) => `<section class="learning-practice-block" aria-labelledby="practice-block-${block.id}"><div class="learning-section-heading"><div><h3 id="practice-block-${block.id}">${escapeHtml(block.title)}</h3><p>${escapeHtml(block.objective)}</p></div></div>
      <div class="learning-level-grid">${levels
        .filter((level) => block.id === "all" || level.pedagogy?.block === block.id)
        .map((level) => {
          const progress = snapshot.game.levels[level.id] || {};
          const complete = Boolean(progress.completed);
          const best = Number.isFinite(progress.bestScore) ? Math.round(progress.bestScore) : null;
          const status =
            complete && best === 100
              ? "Parfait"
              : complete
                ? `Réussi${best === null ? "" : ` · ${best}/100`}`
                : "À faire";
          return `<button class="learning-level-card ${complete ? "is-complete" : ""}" data-learning-action="open-target" data-kind="game" data-id="${level.id}" type="button" aria-label="${escapeHtml(`${level.title} — ${status}`)}">
        <svg class="learning-level-preview" aria-hidden="true" viewBox="${level.viewBox.join(" ")}" ${level.closed ? "" : 'data-open="true"'}>${window.BezierLevelArtwork.markup(level, "context")}<g class="learning-level-target">${level.targetMarkup}</g>${window.BezierLevelArtwork.markup(level, "overlay")}</svg>
        <span class="learning-level-title">${escapeHtml(level.title)}</span>
        <span class="learning-state ${complete ? "is-done" : ""}">${status}</span>
      </button>`;
        })
        .join("")}</div></section>`,
        )
        .join("")}`;
  }

  function renderPractical(snapshot) {
    return gradeAssessment(state.assessment.bestTheory || 0, snapshot.game)
      .practical.map(
        (item) => `
      <article class="learning-practical-card ${item.met ? "is-complete" : ""}">
        <div><strong>${escapeHtml(item.title)}</strong>${statusLabel(item.met, item.attempts > 0)}</div>
        <p>${escapeHtml(item.competency)}</p>
        <div class="learning-practical-score"><span>Seuil ${item.minimum} sans aide</span><strong>${item.score === null ? "—" : `${item.score}/100`}</strong></div>
        ${item.needsUnassistedAttempt ? "<p>Résultat historique conservé. Une nouvelle réussite sans aide est nécessaire pour cette évaluation.</p>" : ""}
        <button class="button button-quiet" data-learning-action="open-target" data-kind="game" data-id="${item.levelId}" type="button">Ouvrir l’exercice</button>
      </article>`,
      )
      .join("");
  }

  function renderAssessment(snapshot) {
    const active = state.assessment.active;
    const assessment = gradeAssessment(state.assessment.bestTheory || 0, snapshot.game);
    assessment.attempts = state.assessment.attempts.length;
    if (active && !active.submitted && !state.examPaused) {
      const questions = active.questionIds
        .map((id) => EXAM_QUESTIONS.find((question) => question.id === id))
        .filter(Boolean);
      const question = questions[active.index] || questions[0];
      const selected = Number.isInteger(active.answers[question.id]) ? active.answers[question.id] : null;
      return `<div class="learning-exam-layout">
        <section class="learning-exam-card">
          <div class="learning-exam-progress"><span>Question ${active.index + 1} sur ${questions.length}</span><i><b style="width:${Math.round(((active.index + 1) / questions.length) * 100)}%"></b></i><small>${escapeHtml(question.topic)}</small></div>
          <fieldset><legend>${escapeHtml(question.prompt)}</legend>${question.options.map((option, index) => `<label class="learning-answer ${selected === index ? "is-selected" : ""}"><input ${selected === index ? "checked" : ""} name="learning-answer" type="radio" value="${index}"><span>${String.fromCharCode(65 + index)}</span><strong>${escapeHtml(option)}</strong></label>`).join("")}</fieldset>
          <div aria-live="polite" class="learning-exam-message" id="learning-exam-message"></div>
          <div class="learning-exam-actions"><button class="button button-quiet" data-learning-action="exam-previous" ${active.index === 0 ? "disabled" : ""} type="button">Précédente</button><button class="button button-secondary" data-learning-action="exam-exit" type="button">Mettre en pause</button><button class="button button-primary" data-learning-action="${active.index === questions.length - 1 ? "exam-submit" : "exam-next"}" type="button">${active.index === questions.length - 1 ? "Terminer" : "Suivante"}</button></div>
        </section>
        <aside class="learning-exam-map"><span class="eyebrow">Navigation</span><div>${questions.map((item, index) => `<button aria-label="Question ${index + 1}" class="${index === active.index ? "is-current" : ""} ${Number.isInteger(active.answers[item.id]) ? "is-answered" : ""}" data-learning-question="${index}" type="button">${index + 1}</button>`).join("")}</div><p>Les réponses ne sont corrigées qu’à la fin.</p></aside>
      </div>`;
    }

    const lastAttempt = state.assessment.attempts.at(-1) || null;
    return `<div class="learning-assessment-grid">
      <section class="learning-assessment-intro">
        <span class="eyebrow">Partie théorique · 40 %</span><h3>Douze questions de compréhension</h3><p>Le questionnaire couvre la géométrie, De Casteljau, le paramétrage, le rendu, SVG et les comportements des principaux éditeurs.</p>
        <div class="learning-assessment-stat"><span>Meilleur résultat</span><strong>${state.assessment.bestTheory || 0} %</strong><small>Seuil théorique : 70 %</small></div>
        ${active ? `<button class="button button-primary" data-learning-action="exam-resume" type="button">Reprendre le questionnaire · ${Object.keys(active.answers).length} / ${active.questionIds.length}</button>` : ""}
        <button class="button ${active ? "button-quiet" : "button-primary"}" data-learning-action="exam-start" type="button">${active ? "Recommencer à zéro" : state.assessment.attempts.length ? "Nouvelle tentative" : "Commencer le questionnaire"}</button>
        ${lastAttempt ? `<button class="button button-quiet" data-learning-action="exam-review" type="button">Revoir la dernière correction</button>` : ""}
      </section>
      <section class="learning-assessment-result ${assessment.passed ? "is-passed" : ""}">
        <span class="eyebrow">Résultat combiné</span><strong>${assessment.overall} %</strong><h3>${assessment.passed ? "Acquis validés" : "Validation en cours"}</h3><p>40 % théorie · 60 % pratique. Le résultat exige au moins 70 % en théorie et les quatre exercices pratiques au-dessus de leur seuil.</p>
        <div><span>Théorie <b>${assessment.theoryPercent} %</b></span><span>Pratique <b>${assessment.practicalPercent} %</b></span></div>
      </section>
      <section class="learning-practical-section"><div class="learning-section-heading"><div><span class="eyebrow">Partie pratique · 60 %</span><h3>Quatre compétences observables</h3></div><span>${assessment.practical.filter((item) => item.met).length} / ${assessment.practical.length}</span></div><div class="learning-practical-grid">${renderPractical(snapshot)}</div></section>
    </div>`;
  }

  function renderExamReview() {
    const attempt = state.assessment.attempts.at(-1);
    if (!attempt) return "";
    return `<section class="learning-review"><div class="learning-review-heading"><div><span class="eyebrow">Dernière tentative</span><h3>${attempt.correct} / ${attempt.total} bonnes réponses · ${attempt.percent} %</h3></div><button class="button button-secondary" data-learning-action="exam-review-close" type="button">Retour à l’évaluation</button></div><div class="learning-review-list">${attempt.questionIds
      .map((id, index) => {
        const question = EXAM_QUESTIONS.find((item) => item.id === id);
        const selected = attempt.answers[id];
        const correct = selected === question.answer;
        return `<article class="${correct ? "is-correct" : "is-wrong"}"><span>${index + 1}</span><div><strong>${escapeHtml(question.prompt)}</strong><p>Votre réponse : ${Number.isInteger(selected) ? escapeHtml(question.options[selected]) : "Aucune"}</p><p>Réponse attendue : ${escapeHtml(question.options[question.answer])}</p><small>${escapeHtml(question.explanation)}</small><button class="text-button" data-learning-action="open-target" data-kind="${question.link.kind}" data-id="${question.link.id}" type="button">Revoir la notion</button></div></article>`;
      })
      .join("")}</div></section>`;
  }

  function renderGlossary() {
    const matches = filterGlossary(GLOSSARY, state.glossaryQuery, state.glossaryCategory);
    return `<section class="learning-glossary">
      <div class="learning-glossary-toolbar"><label><span class="sr-only">Rechercher dans le glossaire</span><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"></circle><path d="m16.5 16.5 4 4"></path></svg><input autocomplete="off" id="learning-glossary-search" placeholder="Rechercher une notion…" type="search" value="${escapeHtml(state.glossaryQuery)}"></label><span>${matches.length} terme${matches.length > 1 ? "s" : ""}</span></div>
      <div aria-label="Catégories du glossaire" class="learning-glossary-filters" role="group">${categories.map((category) => `<button aria-pressed="${state.glossaryCategory === category}" class="${state.glossaryCategory === category ? "is-active" : ""}" data-learning-category="${escapeHtml(category)}" type="button">${category === "all" ? "Tout" : escapeHtml(category)}</button>`).join("")}</div>
      <div class="learning-glossary-list" id="learning-glossary-list">${matches.length ? matches.map((entry) => `<article><div><span>${escapeHtml(entry.category)}</span><h3>${escapeHtml(entry.term)}</h3><p>${escapeHtml(entry.definition)}</p></div><button class="button button-quiet" data-learning-action="open-target" data-kind="${entry.link.kind}" data-id="${entry.link.id}" type="button">Voir dans le parcours</button></article>`).join("") : '<div class="learning-empty"><strong>Aucun terme trouvé</strong><p>Essayez une autre orthographe ou retirez le filtre de catégorie.</p></div>'}</div>
    </section>`;
  }

  function buildReport(snapshot) {
    const progress = computeProgress(snapshot, catalogs());
    const assessment = gradeAssessment(state.assessment.bestTheory || 0, snapshot.game);
    assessment.attempts = state.assessment.attempts.length;
    return {
      product: "Bézier Lab",
      version: reportProductVersion(),
      learnerName: state.learnerName.trim(),
      generatedAt: new Date().toISOString(),
      progress,
      course: courseCatalog.map((chapter) => ({
        id: chapter.id,
        title: chapter.navTitle,
        completed: Boolean(snapshot.course.completed[chapter.id]),
      })),
      academy: ACADEMY_MODULES.map((module) => ({
        id: module.id,
        title: module.title,
        ...snapshot.academy.progress[module.id],
      })),
      game: levels.map((level) => {
        const entry = snapshot.game.levels[level.id] || {};
        return {
          ...entry,
          id: level.id,
          title: level.title,
          role: level.pedagogy?.role || "core",
          completed: Boolean(entry.completed),
          skipped: Boolean(entry.skipped) && !entry.completed,
          bestScore: entry.completed && Number.isFinite(entry.bestScore) ? entry.bestScore : null,
          attempts: Number(entry.attempts) || 0,
          lastMetrics: entry.lastMetrics || null,
        };
      }),
      archivedGame: Object.entries(snapshot.game.levels || {})
        .filter(([id]) => !levels.some((level) => level.id === id))
        .map(([id, entry]) => ({ ...entry, id, title: window.BEZIER_ACADEMY_LEGACY_TITLES?.[id] || id })),
      assessment,
    };
  }

  function renderReport(snapshot) {
    const report = buildReport(snapshot);
    return `<div class="learning-report">
      <section class="learning-report-summary"><div><span class="eyebrow">Progression globale</span><strong>${report.progress.percent} %</strong><p>${report.progress.completed} unités validées sur ${report.progress.total}.</p></div><div class="learning-report-actions"><button class="button button-secondary" data-learning-action="export-json" type="button">Exporter JSON</button><button class="button button-secondary" data-learning-action="export-csv" type="button">Exporter CSV</button><button class="button button-quiet" data-learning-action="print-report" type="button">Imprimer</button></div></section>
      <section class="learning-report-grid">
        <article><span>Cours</span><strong>${report.progress.course.completed} / ${report.progress.course.total}</strong><i><b style="width:${report.progress.course.percent}%"></b></i></article>
        <article><span>Académie</span><strong>${report.progress.academy.completed} / ${report.progress.academy.total}</strong><i><b style="width:${report.progress.academy.percent}%"></b></i></article>
        <article><span>Niveaux</span><strong>${report.progress.game.completed} / ${report.progress.game.total}</strong><i><b style="width:${report.progress.game.percent}%"></b></i></article>
        <article><span>Évaluation</span><strong>${report.assessment.overall} %</strong><i><b style="width:${report.assessment.overall}%"></b></i></article>
      </section>
      <section class="learning-report-table-section"><div class="learning-section-heading"><div><span class="eyebrow">Matrice des acquis</span><h3>État détaillé</h3></div><span>${report.assessment.passed ? "Évaluation validée" : "Évaluation non validée"}</span></div>
        <div class="learning-report-table" role="table" aria-label="Progression détaillée">
          <div class="learning-report-row is-header" role="row"><span role="columnheader">Section</span><span role="columnheader">Élément</span><span role="columnheader">État</span><span role="columnheader">Mesure</span></div>
          ${report.course.map((item) => `<div class="learning-report-row" role="row"><span>Cours</span><strong>${escapeHtml(item.title)}</strong><span>${item.completed ? "Validé" : "À faire"}</span><span>—</span></div>`).join("")}
          ${report.academy.map((item) => `<div class="learning-report-row" role="row"><span>Académie</span><strong>${escapeHtml(item.title)}</strong><span>${item.master ? "Maîtrisé" : item.practice ? "Pratiqué" : item.understand ? "Compris" : "À faire"}</span><span>${[item.understand, item.practice, item.master].filter(Boolean).length}/3</span></div>`).join("")}
          ${report.game.map((item) => `<div class="learning-report-row" role="row"><span>Jeu</span><strong>${escapeHtml(item.title)}</strong><span>${item.completed ? "Validé" : item.skipped ? "Passé sans valider" : "À faire"}</span><span>${item.bestScore === null ? "—" : `${item.bestScore}/100`}</span></div>`).join("")}
        </div>
      </section>
      <section class="learning-note"><strong>Données minimales</strong><p>Le nom est facultatif. Aucun résultat n’est transmis automatiquement ; les exports sont créés localement.</p></section>
    </div>`;
  }

  function render() {
    if (!advancedMode() && advancedView(state.view)) state.view = "game";
    const snapshot = collectSnapshot();
    const [title, subtitle] = VIEW_META[state.view];
    elements.title.textContent = title;
    elements.subtitle.textContent = subtitle;
    elements.navButtons.forEach((button) => {
      const active = button.dataset.learningView === state.view;
      button.classList.toggle("is-active", active);
      if (button.closest("#learning-primary-tabs")) {
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
      } else if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const selectedTab = elements.primaryTabs.querySelector('[aria-selected="true"]');
    if (!selectedTab || (advancedMode() && selectedTab.hasAttribute("data-basic-only")))
      elements.primaryTabs.querySelector(
        advancedMode() ? '[data-learning-view="overview"]' : '[data-learning-view="game"]',
      ).tabIndex = 0;
    document.getElementById("learning-subtitle").textContent = advancedMode()
      ? "Parcours d’apprentissage, cours généraliste et Laboratoires vectoriels au même endroit."
      : "Choisissez un exercice ou retrouvez les bases dans le cours.";
    updateHeader(snapshot);
    if (state.view === "overview") elements.root.innerHTML = renderOverview(snapshot);
    else if (state.view === "course") elements.root.innerHTML = renderCourse(snapshot);
    else if (state.view === "academy") elements.root.innerHTML = renderAcademy(snapshot);
    else if (state.view === "game") elements.root.innerHTML = renderGame(snapshot);
    else if (state.view === "assessment")
      elements.root.innerHTML = state.reviewAttempt ? renderExamReview() : renderAssessment(snapshot);
    else if (state.view === "glossary") elements.root.innerHTML = renderGlossary();
    else elements.root.innerHTML = renderReport(snapshot);
  }

  function canOpenLearning() {
    const appState = window.BezierLab?.getState?.();
    if (appState?.authoring?.active) {
      window.BezierLab?.notify?.(
        "Solution experte active",
        "Terminez ou annulez l’enregistrement avant d’ouvrir le parcours.",
        "info",
      );
      return false;
    }
    if (appState?.practice?.active) {
      window.BezierLab?.notify?.("Pratique guidée active", "Quittez la pratique avant d’ouvrir le parcours.", "info");
      return false;
    }
    if (document.getElementById("workshop-dialog")?.open) {
      window.BezierLab?.notify?.(
        "Atelier ouvert",
        "Enregistrez ou annulez le niveau avant d’ouvrir le parcours.",
        "info",
      );
      return false;
    }
    return true;
  }

  function openLearning(view = state.view) {
    if (!canOpenLearning()) return false;
    ["tutorial-dialog", "shortcuts-dialog", "course-dialog", "academy-dialog"].forEach((id) => {
      const candidate = document.getElementById(id);
      if (candidate?.open) candidate.close();
    });
    if (VIEWS.includes(view)) state.view = view;
    returnFocusElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.documentElement.dataset.learning = "true";
    render();
    if (!dialog.open) dialog.showModal();
    requestAnimationFrame(() => elements.title.focus({ preventScroll: true }));
    return true;
  }

  function closeLearning() {
    if (dialog.open) dialog.close();
  }

  function openTarget(kind, id) {
    if (!advancedMode() && advancedView(kind)) return;
    closeLearning();
    requestAnimationFrame(() => {
      if (kind === "course") window.BezierCourse?.open?.(id);
      else if (kind === "academy") window.BezierAcademy?.open?.(id);
      else if (kind === "game") window.BezierLab?.loadLevel?.(id);
      else if (kind === "assessment") openLearning("assessment");
      else if (kind === "report") openLearning("report");
    });
  }

  function startExam() {
    const questionList = selectQuestions(EXAM_QUESTIONS, state.assessment.attempts.length, 12);
    state.assessment.active = {
      questionIds: questionList.map((question) => question.id),
      answers: {},
      index: 0,
      submitted: false,
      startedAt: new Date().toISOString(),
    };
    state.examPaused = false;
    state.reviewAttempt = false;
    writeStoredState();
    render();
  }

  function submitExam() {
    const active = state.assessment.active;
    if (!active) return;
    const questions = active.questionIds
      .map((id) => EXAM_QUESTIONS.find((question) => question.id === id))
      .filter(Boolean);
    const result = gradeTheory(questions, active.answers);
    if (result.unanswered > 0) {
      const firstUnanswered = questions.findIndex((question) => !Number.isInteger(active.answers[question.id]));
      active.index = Math.max(0, firstUnanswered);
      writeStoredState();
      render();
      const message = document.getElementById("learning-exam-message");
      if (message)
        message.textContent = `${result.unanswered} réponse${result.unanswered > 1 ? "s" : ""} manquante${result.unanswered > 1 ? "s" : ""}.`;
      return;
    }
    const attempt = {
      id: `attempt-${Date.now()}`,
      startedAt: active.startedAt,
      submittedAt: new Date().toISOString(),
      questionIds: active.questionIds,
      answers: { ...active.answers },
      total: result.total,
      correct: result.correct,
      percent: result.percent,
    };
    state.assessment.attempts.push(attempt);
    state.assessment.attempts = state.assessment.attempts.slice(-20);
    state.assessment.bestTheory = Math.max(state.assessment.bestTheory || 0, result.percent);
    state.assessment.active = null;
    state.reviewAttempt = true;
    writeStoredState();
    render();
  }

  function download(name, type, content) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function safeFilename(value) {
    const normalized = normalizeText(value)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    return normalized || "apprenant";
  }

  function printReport() {
    document.documentElement.dataset.learningPrint = "true";
    window.print();
    window.setTimeout(() => delete document.documentElement.dataset.learningPrint, 150);
  }

  function handleRootClick(event) {
    const blockJump = event.target.closest("[data-learning-block]");
    if (blockJump) {
      const heading = document.getElementById(`practice-block-${blockJump.dataset.learningBlock}`);
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: "start" });
      }
      return;
    }
    const viewJump = event.target.closest("[data-learning-view-jump]");
    if (viewJump) {
      setView(viewJump.dataset.learningViewJump);
      return;
    }
    const category = event.target.closest("[data-learning-category]");
    if (category) {
      state.glossaryCategory = category.dataset.learningCategory;
      writeStoredState();
      render();
      requestAnimationFrame(() => document.getElementById("learning-glossary-search")?.focus({ preventScroll: true }));
      return;
    }
    const questionButton = event.target.closest("[data-learning-question]");
    if (questionButton && state.assessment.active) {
      state.assessment.active.index = clamp(
        questionButton.dataset.learningQuestion,
        0,
        state.assessment.active.questionIds.length - 1,
      );
      writeStoredState();
      render();
      return;
    }
    const action = event.target.closest("[data-learning-action]");
    if (!action) return;
    const type = action.dataset.learningAction;
    if (type === "open-target") openTarget(action.dataset.kind, action.dataset.id);
    else if (type === "report") setView("report");
    else if (type === "exam-start") startExam();
    else if (type === "exam-previous" && state.assessment.active) {
      state.assessment.active.index = Math.max(0, state.assessment.active.index - 1);
      writeStoredState();
      render();
    } else if (type === "exam-next" && state.assessment.active) {
      const currentId = state.assessment.active.questionIds[state.assessment.active.index];
      if (!Number.isInteger(state.assessment.active.answers[currentId])) {
        document.getElementById("learning-exam-message").textContent = "Sélectionnez une réponse avant de continuer.";
      } else {
        state.assessment.active.index = Math.min(
          state.assessment.active.questionIds.length - 1,
          state.assessment.active.index + 1,
        );
        writeStoredState();
        render();
      }
    } else if (type === "exam-submit") submitExam();
    else if (type === "exam-exit") {
      // Les réponses restent enregistrées : on quitte l’écran, pas la tentative.
      state.examPaused = true;
      writeStoredState();
      render();
    } else if (type === "exam-resume") {
      state.examPaused = false;
      render();
    } else if (type === "exam-review") {
      state.reviewAttempt = true;
      render();
    } else if (type === "exam-review-close") {
      state.reviewAttempt = false;
      render();
    } else if (type === "export-json") {
      const report = buildReport(collectSnapshot());
      download(
        `bezier-lab-rapport-${safeFilename(report.learnerName)}.json`,
        "application/json;charset=utf-8",
        JSON.stringify(report, null, 2),
      );
    } else if (type === "export-csv") {
      const report = buildReport(collectSnapshot());
      download(
        `bezier-lab-rapport-${safeFilename(report.learnerName)}.csv`,
        "text/csv;charset=utf-8",
        `\ufeff${createCsvReport(report)}`,
      );
    } else if (type === "print-report") printReport();
  }

  function updateExamAnswerSelection(input) {
    const fieldset = input.closest("fieldset");
    fieldset?.querySelectorAll(".learning-answer").forEach((label) => {
      const radio = label.querySelector('input[name="learning-answer"]');
      label.classList.toggle("is-selected", radio === input);
    });
    const mapButton = elements.root.querySelector(`[data-learning-question="${state.assessment.active.index}"]`);
    mapButton?.classList.add("is-answered");
  }

  function handleRootChange(event) {
    if (event.target.matches('input[name="learning-answer"]') && state.assessment.active) {
      const questionId = state.assessment.active.questionIds[state.assessment.active.index];
      state.assessment.active.answers[questionId] = Number(event.target.value);
      writeStoredState();
      updateExamAnswerSelection(event.target);
    }
  }

  function handleRootInput(event) {
    if (event.target.id === "learning-glossary-search") {
      state.glossaryQuery = event.target.value.slice(0, 120);
      writeStoredState();
      const cursor = event.target.selectionStart;
      render();
      requestAnimationFrame(() => {
        const input = document.getElementById("learning-glossary-search");
        input?.focus({ preventScroll: true });
        input?.setSelectionRange(cursor, cursor);
      });
    }
  }

  function selectViewFromNavigation(event) {
    const button = event.target.closest("[data-learning-view]");
    if (button) setView(button.dataset.learningView, { focus: false });
  }

  // Les trois onglets principaux suivent le contrat ARIA : flèches, Début et
  // Fin déplacent à la fois le focus et la page active, sans quitter le menu.
  function handlePrimaryTabKey(event) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    const tabs = Array.from(elements.primaryTabs.querySelectorAll("[role='tab']")).filter((tab) =>
      tab.checkVisibility(),
    );
    const currentIndex = Math.max(0, tabs.indexOf(event.target.closest("[role='tab']")));
    const nextIndex =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (currentIndex + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
    event.preventDefault();
    setView(tabs[nextIndex].dataset.learningView, { focus: false });
    tabs[nextIndex].focus({ preventScroll: true });
  }

  document.addEventListener("bezier:advanced-mode", () => {
    if (dialog.open) render();
  });
  elements.primaryTabs.addEventListener("click", selectViewFromNavigation);
  elements.primaryTabs.addEventListener("keydown", handlePrimaryTabKey);
  elements.nav.addEventListener("click", selectViewFromNavigation);
  elements.openButton?.addEventListener("click", () => openLearning());
  elements.sessionButton?.addEventListener("click", () => openLearning());
  elements.closeButton.addEventListener("click", closeLearning);
  elements.learnerName.addEventListener("input", () => {
    state.learnerName = elements.learnerName.value.slice(0, 120);
    writeStoredState();
  });
  elements.root.addEventListener("click", handleRootClick);
  elements.root.addEventListener("change", handleRootChange);
  elements.root.addEventListener("input", handleRootInput);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeLearning();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeLearning();
  });
  dialog.addEventListener("close", () => {
    delete document.documentElement.dataset.learning;
    delete document.documentElement.dataset.learningPrint;
    const target = returnFocusElement;
    returnFocusElement = null;
    requestAnimationFrame(() => target?.focus?.({ preventScroll: true }));
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY || event.newValue == null) return;
    try {
      applyStoredState(JSON.parse(event.newValue));
    } catch (_error) {
      return;
    }
    if (dialog.open) render();
  });

  window.BezierLearning = Object.freeze({
    open: openLearning,
    close: closeLearning,
    setView,
    refresh: render,
    getState: () =>
      JSON.parse(
        JSON.stringify({
          view: state.view,
          learnerName: state.learnerName,
          assessment: state.assessment,
          snapshot: lastSnapshot || collectSnapshot(),
        }),
      ),
    buildReport: () => buildReport(collectSnapshot()),
    core: LearningCore,
  });

  render();
})();
