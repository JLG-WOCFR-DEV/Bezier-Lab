(function attachBezierLevels(global) {
  "use strict";

  function node(x, y, inX = x, inY = y, outX = x, outY = y, linked = true) {
    return {
      x,
      y,
      in: { x: inX, y: inY },
      out: { x: outX, y: outY },
      linked,
    };
  }

  const VIEWBOX = [0, 0, 1000, 700];

  const levels = [
    {
      id: "angles-nets",
      title: "Angles nets",
      skill: "Angles contraints",
      description: "Tracez une forme polygonale : chaque clic crée un angle et Maj verrouille le tracé par pas de 45°.",
      instruction: "Maintenez Maj pour tracer les murs, les deux pentes à 45° et la base, puis fermez au départ.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 250 520 L 250 320 L 500 70 L 750 320 L 750 520 Z" />',
      idealNodes: 5,
      maxNodes: 5,
      closed: true,
      starts: [{ x: 250, y: 520 }],
      tutorial: true,
      demo: "click",
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(250, 520),
            node(250, 320),
            node(500, 70),
            node(750, 320),
            node(750, 520),
          ],
        },
      ],
    },
    {
      id: "cercle-equilibre",
      title: "Cercle équilibré",
      skill: "Poignées liées",
      description: "Un cercle propre se construit avec quatre nœuds et des poignées tangentes de longueur régulière.",
      instruction: "Cliquez-glissez aux quatre points cardinaux. Maintenez Maj pour garder les poignées horizontales ou verticales.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 500 160 C 604.934 160 690 245.066 690 350 C 690 454.934 604.934 540 500 540 C 395.066 540 310 454.934 310 350 C 310 245.066 395.066 160 500 160 Z" />',
      idealNodes: 4,
      maxNodes: 6,
      closed: true,
      starts: [{ x: 500, y: 160 }],
      tutorial: true,
      demo: "handles",
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(500, 160, 395.066, 160, 604.934, 160),
            node(690, 350, 690, 245.066, 690, 454.934),
            node(500, 540, 604.934, 540, 395.066, 540),
            node(310, 350, 310, 454.934, 310, 245.066),
          ],
        },
      ],
    },
    {
      id: "goutte",
      title: "Goutte souple",
      skill: "Courbes organiques",
      description: "Les nœuds restent rares, mais les poignées changent de longueur pour répartir la tension dans la silhouette.",
      instruction: "Utilisez quatre nœuds. Observez que les poignées du sommet sont plus longues que celles de la base.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 500 120 C 620 250 730 350 700 470 C 670 590 550 620 500 620 C 450 620 330 590 300 470 C 270 350 380 250 500 120 Z" />',
      idealNodes: 4,
      maxNodes: 6,
      closed: true,
      starts: [{ x: 500, y: 120 }],
      tutorial: true,
      demo: "handles",
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(500, 120, 380, 250, 620, 250, false),
            node(700, 470, 730, 350, 670, 590, false),
            node(500, 620, 550, 620, 450, 620),
            node(300, 470, 330, 590, 270, 350, false),
          ],
        },
      ],
    },
    {
      id: "vague-s",
      title: "Vague en S",
      skill: "Contour ouvert",
      description: "Une courbe ouverte permet de travailler les points d’inflexion sans se préoccuper d’une silhouette remplie.",
      instruction: "Créez trois nœuds en suivant les deux inflexions, puis terminez selon le comportement Plume actif.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 160 420 C 260 160 390 160 500 350 C 610 540 740 540 840 280" />',
      idealNodes: 3,
      maxNodes: 5,
      closed: false,
      starts: [{ x: 160, y: 420 }],
      passScore: 68,
      solution: [
        {
          closed: false,
          finished: true,
          points: [
            node(160, 420, 160, 420, 260, 160, false),
            node(500, 350, 390, 160, 610, 540),
            node(840, 280, 740, 540, 840, 280, false),
          ],
        },
      ],
    },
    {
      id: "coeur-cuspide",
      title: "Cœur et pointes",
      skill: "Poignées dissociées",
      description: "Le creux et la pointe du cœur sont des cuspides : leurs poignées entrante et sortante ne partagent pas le même axe.",
      instruction: "Commencez au creux supérieur. Maintenez Alt/Option pendant le glissement au creux et à la pointe pour dissocier les poignées.",
      viewBox: VIEWBOX,
      // Deux nœuds suffisent, comme dans The Bézier Game : le geste apprend
      // vraiment les quatre poignées au lieu de multiplier les points.
      targetMarkup: '<path d="M 500 200 C 305 44 175 382 500 512 C 825 382 695 44 500 200 Z" />',
      idealNodes: 2,
      maxNodes: 4,
      closed: true,
      starts: [{ x: 500, y: 200 }],
      cameraPadding: 1.24,
      demo: "handles",
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(500, 200, 695, 44, 305, 44, false),
            node(500, 512, 175, 382, 825, 382, false),
          ],
        },
      ],
    },
    {
      id: "feuille",
      title: "Feuille minimale",
      skill: "Longues tangentes",
      description: "Deux nœuds suffisent à construire cette feuille. Toute la forme dépend de quatre poignées bien placées.",
      instruction: "Placez seulement les deux pointes. Dissociez les poignées pour contrôler séparément le bord supérieur et le bord inférieur.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 230 520 C 250 170 650 100 800 220 C 780 570 380 640 230 520 Z" />',
      idealNodes: 2,
      maxNodes: 4,
      closed: true,
      starts: [{ x: 230, y: 520 }],
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(230, 520, 380, 640, 250, 170, false),
            node(800, 220, 650, 100, 780, 570, false),
          ],
        },
      ],
    },
    {
      id: "pont-courbe",
      title: "Pont en une courbe",
      skill: "Deux poignées",
      description: "Une seule courbe de Bézier relie les deux extrémités. Les longues poignées portent toute l’arche.",
      instruction: "Posez le départ et l’arrivée, puis tirez leurs poignées vers le haut sans ajouter de nœud intermédiaire.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 180 470 C 300 160 700 160 820 470" />',
      idealNodes: 2,
      maxNodes: 3,
      closed: false,
      starts: [{ x: 180, y: 470 }],
      passScore: 68,
      solution: [{ closed: false, finished: true, points: [node(180, 470, 180, 470, 300, 160, false), node(820, 470, 700, 160, 820, 470, false)] }],
    },
    {
      id: "oeil-minimal",
      title: "Œil minimal",
      skill: "Deux nœuds fermés",
      description: "Deux nœuds et quatre poignées suffisent à dessiner les paupières supérieure et inférieure.",
      instruction: "Commencez à gauche. Dissociez les poignées pour régler séparément le haut et le bas, puis fermez à gauche.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 200 350 C 340 120 660 120 800 350 C 660 580 340 580 200 350 Z" />',
      idealNodes: 2,
      maxNodes: 4,
      closed: true,
      starts: [{ x: 200, y: 350 }],
      passScore: 68,
      solution: [{ closed: true, finished: true, points: [node(200, 350, 340, 580, 340, 120, false), node(800, 350, 660, 120, 660, 580, false)] }],
    },
    {
      id: "capsule",
      title: "Capsule",
      skill: "Droites et demi-cercles",
      description: "Les côtés arrondis rejoignent deux segments parfaitement horizontaux.",
      instruction: "Placez quatre nœuds aux raccords. Gardez les poignées verticales sur les arrondis et nulles sur les droites.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 300 200 C 190 200 190 500 300 500 L 700 500 C 810 500 810 200 700 200 Z" />',
      idealNodes: 4,
      maxNodes: 6,
      closed: true,
      starts: [{ x: 300, y: 200 }],
      passScore: 68,
      solution: [{ closed: true, finished: true, points: [
        node(300, 200, 300, 200, 190, 200, false), node(300, 500, 190, 500, 300, 500, false),
        node(700, 500, 700, 500, 810, 500, false), node(700, 200, 810, 200, 700, 200, false),
      ] }],
    },
    {
      id: "losange-doux",
      title: "Losange doux",
      skill: "Courbure symétrique",
      description: "Quatre nœuds cardinaux forment une silhouette symétrique sans angle cassé.",
      instruction: "Posez les quatre pointes. Gardez les poignées horizontales en haut et en bas, verticales sur les côtés.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 500 120 C 600 120 760 250 800 350 C 760 450 600 580 500 580 C 400 580 240 450 200 350 C 240 250 400 120 500 120 Z" />',
      idealNodes: 4,
      maxNodes: 6,
      closed: true,
      starts: [{ x: 500, y: 120 }],
      passScore: 68,
      solution: [{ closed: true, finished: true, points: [
        node(500, 120, 400, 120, 600, 120), node(800, 350, 760, 250, 760, 450),
        node(500, 580, 600, 580, 400, 580), node(200, 350, 240, 450, 240, 250),
      ] }],
    },
    {
      id: "arche",
      title: "Arche",
      skill: "Raccords droits-courbes",
      description: "Un demi-cercle rejoint deux montants et une base droite sans bosse au raccord.",
      instruction: "Posez les quatre coins. Les deux nœuds du haut portent la courbe ; les segments du bas restent droits.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 250 560 L 250 300 C 250 120 750 120 750 300 L 750 560 Z" />',
      idealNodes: 4,
      maxNodes: 6,
      closed: true,
      starts: [{ x: 250, y: 560 }],
      passScore: 68,
      solution: [{ closed: true, finished: true, points: [
        node(250, 560), node(250, 300, 250, 300, 250, 120, false),
        node(750, 300, 750, 120, 750, 300, false), node(750, 560),
      ] }],
    },
    {
      id: "ruban-souple",
      title: "Ruban souple",
      skill: "Deux inflexions",
      description: "Le tracé traverse deux changements de courbure sans produire de cassure.",
      instruction: "Utilisez trois nœuds. Au milieu, gardez les deux poignées sur un même axe pour préserver la continuité.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 150 480 C 260 180 370 180 480 350 C 590 520 700 520 850 220" />',
      idealNodes: 3,
      maxNodes: 5,
      closed: false,
      starts: [{ x: 150, y: 480 }],
      passScore: 68,
      solution: [{ closed: false, finished: true, points: [
        node(150, 480, 150, 480, 260, 180, false), node(480, 350, 370, 180, 590, 520),
        node(850, 220, 700, 520, 850, 220, false),
      ] }],
    },
    {
      id: "bulle-dialogue",
      title: "Bulle de dialogue",
      skill: "Courbes et pointe",
      description: "La bulle combine un contour arrondi et une petite pointe anguleuse sans perdre son rythme.",
      instruction: "Placez les nœuds aux quatre raccords de la bulle, puis trois clics sans poignée pour construire la pointe.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 300 170 C 190 170 160 260 180 360 C 200 460 280 500 390 500 L 350 590 L 500 505 L 690 505 C 805 505 835 405 820 300 C 805 200 720 170 610 170 Z" />',
      idealNodes: 8,
      maxNodes: 11,
      closed: true,
      starts: [{ x: 300, y: 170 }],
      passScore: 68,
      solution: [{ closed: true, finished: true, points: [
        node(300, 170, 300, 170, 190, 170, false), node(180, 360, 160, 260, 200, 460, false),
        node(390, 500, 280, 500, 390, 500, false), node(350, 590), node(500, 505),
        node(690, 505, 690, 505, 805, 505, false), node(820, 300, 835, 405, 805, 200, false),
        node(610, 170, 720, 170, 610, 170, false),
      ] }],
    },
    {
      id: "trefle",
      title: "Trèfle à quatre feuilles",
      skill: "Répétition radiale",
      description: "Quatre feuilles identiques reviennent au même centre et apprennent à répéter un geste autour d’un point commun.",
      instruction: "Alternez un nœud au centre et un nœud à la pointe de chaque feuille. Huit nœuds forment les quatre lobes.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 500 350 C 380 280 380 100 500 100 C 620 100 620 280 500 350 C 570 230 800 230 800 350 C 800 470 570 470 500 350 C 620 420 620 600 500 600 C 380 600 380 420 500 350 C 430 470 200 470 200 350 C 200 230 430 230 500 350 Z" />',
      idealNodes: 8,
      maxNodes: 10,
      closed: true,
      starts: [{ x: 500, y: 350 }],
      passScore: 68,
      solution: [{ closed: true, finished: true, points: [
        node(500, 350, 430, 230, 380, 280, false), node(500, 100, 380, 100, 620, 100, false),
        node(500, 350, 620, 280, 570, 230, false), node(800, 350, 800, 230, 800, 470, false),
        node(500, 350, 570, 470, 620, 420, false), node(500, 600, 620, 600, 380, 600, false),
        node(500, 350, 380, 420, 430, 470, false), node(200, 350, 200, 470, 200, 230, false),
      ] }],
    },
    {
      id: "nuage",
      title: "Nuage rythmé",
      skill: "Rythme des courbes",
      description: "Les renflements doivent conserver un rythme régulier malgré des rayons différents.",
      instruction: "Placez les nœuds dans les creux, pas au sommet de chaque bosse. Ajustez ensuite les longueurs de poignées.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 260 500 C 180 500 150 420 190 360 C 140 280 210 190 310 210 C 350 120 480 120 530 205 C 620 150 730 200 730 300 C 840 310 870 430 790 500 C 720 565 620 550 570 520 C 490 590 360 575 320 520 C 300 510 280 500 260 500 Z" />',
      idealNodes: 8,
      maxNodes: 11,
      closed: true,
      starts: [{ x: 260, y: 500 }],
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(260, 500, 280, 500, 180, 500, false),
            node(190, 360, 150, 420, 140, 280, false),
            node(310, 210, 210, 190, 350, 120, false),
            node(530, 205, 480, 120, 620, 150, false),
            node(730, 300, 730, 200, 840, 310, false),
            node(790, 500, 870, 430, 720, 565, false),
            node(570, 520, 620, 550, 490, 590, false),
            node(320, 520, 360, 575, 300, 510, false),
          ],
        },
      ],
    },
    {
      id: "anneau-double",
      title: "Anneau double",
      skill: "Plusieurs contours",
      description: "Le trou n’est pas une poignée ni un effacement : c’est un deuxième cercle fermé dessiné séparément à l’intérieur du premier.",
      instruction: "1 · Fermez le grand cercle sur son repère Départ. 2 · La Plume redevient libre. 3 · Cliquez le nouveau repère intérieur, tracez quatre nœuds, puis fermez ce second cercle.",
      viewBox: VIEWBOX,
      targetMarkup: '<path fill-rule="evenodd" d="M 500 120 C 627.025 120 730 222.975 730 350 C 730 477.025 627.025 580 500 580 C 372.975 580 270 477.025 270 350 C 270 222.975 372.975 120 500 120 Z M 500 260 C 549.706 260 590 300.294 590 350 C 590 399.706 549.706 440 500 440 C 450.294 440 410 399.706 410 350 C 410 300.294 450.294 260 500 260 Z" />',
      idealNodes: 8,
      maxNodes: 11,
      closed: true,
      starts: [{ x: 500, y: 120 }, { x: 500, y: 260 }],
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(500, 120, 372.975, 120, 627.025, 120),
            node(730, 350, 730, 222.975, 730, 477.025),
            node(500, 580, 627.025, 580, 372.975, 580),
            node(270, 350, 270, 477.025, 270, 222.975),
          ],
        },
        {
          closed: true,
          finished: true,
          points: [
            node(500, 260, 450.294, 260, 549.706, 260),
            node(590, 350, 590, 300.294, 590, 399.706),
            node(500, 440, 549.706, 440, 450.294, 440),
            node(410, 350, 410, 399.706, 410, 300.294),
          ],
        },
      ],
    },
  ];

  function gameLevel(id, title, skill, viewBox, d, nodes, closed, start, extra = {}) {
    return {
      id,
      title,
      skill,
      description: extra.description || "Forme d’origine de The Bézier Game.",
      instruction: extra.instruction || "Suivez le contour, puis fermez ou atteignez l’arrivée.",
      viewBox,
      targetMarkup: `<path d="${d}"/>`,
      idealNodes: nodes,
      maxNodes: nodes,
      closed,
      starts: [start],
      ends: closed ? [] : extra.end ? [extra.end] : [],
      passScore: 68,
      recommendedProfile: "bezier-game",
      cameraPadding: 1.2,
      ...(extra.tutorial ? { tutorial: true, demo: extra.demo || "click" } : {}),
    };
  }

  const gameLevels = [
    gameLevel("bg-angle", "Angle", "Segments", [-10, -10, 220, 220],
      "M0 0L200 0L200 200", 3, false, { x: 0, y: 0 },
      { tutorial: true, demo: "click", end: { x: 200, y: 200 }, instruction: "Trois clics : départ, coin, arrivée. Maj aligne horizontale et verticale." }),
    gameLevel("bg-house", "Maison", "Polygone", [0, 0, 300, 400],
      "M150 0L300 150L300 400L0 400L0 150Z", 5, true, { x: 150, y: 0 },
      { tutorial: true, demo: "click", instruction: "Cinq angles pour le toit et les murs. Fermez au faîte." }),
    gameLevel("bg-circle", "Cercle", "Poignées liées", [0, 0, 220, 220],
      "M0 110C0 50 50 0 110 0C170 0 220 50 220 110C220 170 170 220 110 220C50 220 0 170 0 110Z", 4, true, { x: 0, y: 110 },
      { tutorial: true, demo: "handles", instruction: "Quatre nœuds cardinaux. Cliquez-glissez pour des poignées de même rythme." }),
    gameLevel("bg-heart", "Cœur", "Cuspides", [-100, -60, 500, 360],
      "M150 60C0 -60 -100 200 150 300C400 200 300 -60 150 60Z", 2, true, { x: 150, y: 60 },
      { instruction: "Deux nœuds. Dissociez les poignées au creux et à la pointe." }),
    gameLevel("bg-car", "Voiture", "Silhouette mixte", [0, 0, 620, 241],
      "M602 163C595 128 560 69 414 69C413 70 381 18 381 18C376 7 308 1 253 1C138 1 41 101 17 163L1 163L1 188L45 188C45 217 69 241 98 241C127 241 150 217 150 188L440 188C440 217 463.5 241 493 241C522 241 545 217 545 188L619 188L619 163Z",
      15, true, { x: 602, y: 163 }),
    gameLevel("bg-airplane", "Avion", "Polygone tendu", [0, 0, 532, 190],
      "M152 0L117.5 10.3L189 97.8L98.2 127.4L14.9 85.9L0 97.8L47.6 154.8C47.6 154.8 70 190 124.3 175C124.3 175 469.6 58.5 471.8 57.7C531.3 21.4 508.3 2.1 455.4 8.8C454.7 9.5 305.1 59.2 305.1 59.2L152 0Z",
      11, true, { x: 152, y: 0 }),
    gameLevel("bg-paperclip", "Trombone", "Contour ouvert", [-10, -45, 345, 375],
      "M14 194.2C14 194.2 131.1 77.3 167.2 41.2C242.9 -34.5 322.9 47.2 248.1 122C165.6 204.6 161.1 208.7 95.7 274.1C53.7 316.2 .1 259.7 40.7 219.1C107.7 152 177.4 83.8 205 56.3C229.8 31.5 256.6 58 230.8 83.8C186.1 128.5 67.4 245.7 67.4 245.7",
      8, false, { x: 14, y: 194.2 }, { end: { x: 67.4, y: 245.7 } }),
    gameLevel("bg-tool", "Clé", "Poignées inégales", [0, 0, 300, 290],
      "M53 2C143 -9 179.6 51.8 157 115C152 129 240 191 261 212C282 233 279 255 265 269C251 283 231 287 211 266C191.3 245.3 127 161 117 162C37 177 1 158 0 55L57 111C84 105 105 87 110 60C109 59 52 2 53 2Z",
      9, true, { x: 53, y: 2 }),
    gameLevel("bg-tintin", "Tintin", "Portrait", [0, 0, 302, 387],
      "M256.5 58.6C268.2 81.4 278.6 124.8 278.6 133.1C278.6 141.4 269.1 149.2 277.2 161.3C285.5 173.8 302 191 302 203.4C302 215.8 271.7 206.9 281.3 228.2C287.5 242.7 275.8 242 275.8 242C289.6 252.4 266.8 258.6 272.4 273C277.9 287.5 273.7 304.1 242.7 304.1C184.8 304.1 188.2 304.1 188.2 345.4C188.2 386.8 40 385.4 40 346.1C40 306.8 46.9 276.5 46.9 276.5C46.9 217.2 0 251 0 113.8C0 37.2 68.3 0 117.9 0C167.6 0 248.2 34.5 252.4 4.1C266.8 4.1 274.4 35.2 256.5 58.6Z",
      14, true, { x: 256.5, y: 58.6 }),
    gameLevel("bg-cloud", "Nuage", "Courbes empilées", [0, 0, 382, 222],
      "M333 221.9C360.4 220 382 197.3 382 169.5C382 140.5 358.5 117 329.5 117C327.7 117 326 117 324.3 117.3C319 77 284.2 46 242 46C241.1 46 240.2 46 239.3 46C221 18.3 189.7 0 154 0C98.1 0 52.7 44.9 52 100.7C22.6 105 0 130.4 0 161C0 191.3 22 217.4 51 222.2C51 222.2 331.8 222 333 221.9Z",
      12, true, { x: 333, y: 221.9 }),
    gameLevel("bg-duck", "Canard", "Silhouette organique", [0, 0, 400, 256],
      "M400 58.8C374.6 58.8 344.6 52.8 335.9 42.7C327.2 32.7 315.2 0 285.1 0C255.1 0 230.4 14 230.4 53.4C230.4 92.8 245.1 140.2 255.8 162.3C196.3 103.5 114.9 99.5 0 173L57.4 255.8L334.6 255.8C334.6 180.3 310.5 146.9 285.1 98.8C315.2 98.8 331.9 78.8 331.9 78.8L362.6 78.8C390 78.6 400 58.8 400 58.8Z",
      11, true, { x: 400, y: 58.8 }),
    gameLevel("bg-cap", "Casquette", "Courbes et bords", [0, 0, 397, 225],
      "M88 184C88 184 14.5 209 8 211C1.5 213 .5 197.5 1 184C1.5 170.5 -7 46.5 112 10C103 1.5 138.5 -4.5 135 5C242 -7 278 64 303 136C303.5 136.5 371.5 172.5 372 173C394.5 187.5 396.5 225.5 361 209C325.5 192.5 311 180 311 180C260.5 189 212.5 274 139 225C93.7 194.8 88 184 88 184Z",
      10, true, { x: 88, y: 184 }),
    gameLevel("bg-clef", "Clé de sol", "Spirale", [0, 0, 221, 326],
      "M71.3 326C123.6 326 170.9 290.5 171 230.7C170.9 190.1 146.9 152.5 142.4 143.3C137.9 132.6 115.7 100.4 115.7 72C115.7 44.5 137.2 23.8 152.2 23.8C167.2 23.8 167.9 36 171.7 45.2C177 58.2 188.4 63.6 197.5 63.6C208.9 63.6 221 52.9 221 39.1C221 9.2 189.9 0 167.2 0C114.2 0 72.5 49.1 72.5 93.5C71.7 128.8 89.2 155.6 94.5 168.6C103.9 193.1 126.7 224.5 126.7 257.5C126.7 284.3 106.2 304.2 84.2 304.2C65.2 304.2 61.4 295.8 56.9 282.8C52.3 269.8 42.5 258.3 25.8 258.3C9.9 258.3 0 272.8 0 283.6C0 308.7 27.3 326 71.3 326Z",
      16, true, { x: 71.3, y: 326 }),
    gameLevel("bg-ribbon", "Ruban", "Boucles ouvertes", [-10, -50, 300, 350],
      "M274 26.5C274 100.8 6 -45.4 6 26.5C6 98.4 6 63.1 6 63.1C6 -8.8 274 137.4 274 63.1L274 99.6C274 173.9 6 27.7 6 99.6C6 171.5 6 136.2 6 136.2C6 64.3 274 210.5 274 136.2C274 136.2 274 173.3 274 173.9C274 248.2 7.2 100.8 7.2 172.7L7.2 286",
      11, false, { x: 274, y: 26.5 }, { end: { x: 7.2, y: 286 } }),
  ];

  global.BEZIER_ACADEMY_LEVELS = Object.freeze(levels);
  global.BEZIER_GAME_LEVELS = Object.freeze(gameLevels);
  global.BEZIER_LEVEL_TRACKS = Object.freeze({
    academy: Object.freeze({ id: "academy", label: "Bézier Académie", levels: global.BEZIER_ACADEMY_LEVELS }),
    "bezier-game": Object.freeze({ id: "bezier-game", label: "Bézier Game", levels: global.BEZIER_GAME_LEVELS }),
  });
  global.BEZIER_BUILTIN_LEVELS = global.BEZIER_ACADEMY_LEVELS;
  global.BEZIER_FULL_CURRICULUM = global.BEZIER_ACADEMY_LEVELS;

  const TRACK_KEY = "bezier-lab-level-track-v1";
  let currentTrack = "academy";

  function selectedTrack() {
    if (new URLSearchParams(location.search).get("testState") === "clean") return "academy";
    try {
      const stored = localStorage.getItem(TRACK_KEY);
      if (stored === "academy" || stored === "bezier-game") return stored;
    } catch { /* quota ou mode privé */ }
    return "bezier-game";
  }

  function applyTrack(id, persist) {
    const trackId = id === "academy" ? "academy" : "bezier-game";
    const chosen = global.BEZIER_LEVEL_TRACKS[trackId].levels;
    currentTrack = trackId;
    if (persist !== false) {
      try { localStorage.setItem(TRACK_KEY, trackId); } catch { /* ignore */ }
    }
    global.BEZIER_BUILTIN_LEVELS = chosen;
    global.BEZIER_FULL_CURRICULUM = chosen;
    global.BezierLab?.registerBuiltInLevels?.(chosen);
    const position = document.getElementById("level-position");
    if (position) position.textContent = position.textContent.replace(/sur \d+/, `sur ${chosen.length}`);
    const snapshot = global.BezierLab?.getState?.();
    global.syncBezierLevelTrack(trackId, snapshot?.practice?.active || snapshot?.authoring?.active);
  }

  const list = document.getElementById("level-list");
  if (list && !document.getElementById("level-track-switcher")) {
    const root = document.createElement("div");
    root.id = "level-track-switcher";
    root.className = "path-style-switcher mirror-mode-switcher";
    root.setAttribute("role", "radiogroup");
    root.setAttribute("aria-label", "Parcours");
    [["bezier-game", "Bézier Game"], ["academy", "Bézier Académie"]].forEach(([id, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "radio");
      button.dataset.levelTrack = id;
      button.textContent = label;
      button.addEventListener("click", () => global.applyBezierLevelTrack(id));
      root.append(button);
    });
    list.before(root);
  }

  global.syncBezierLevelTrack = (id, locked) => {
    const trackId = id || currentTrack;
    if (id) currentTrack = trackId;
    document.querySelectorAll("[data-level-track]").forEach((button) => {
      const on = button.dataset.levelTrack === trackId;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-checked", String(on));
      button.disabled = Boolean(locked);
      if (on) {
        const meta = document.getElementById("level-panel-meta");
        if (meta) meta.textContent = button.textContent;
      }
    });
  };

  global.applyBezierLevelTrack = (id) => {
    const snapshot = global.BezierLab?.getState?.();
    if (snapshot?.practice?.active || snapshot?.authoring?.active) return;
    applyTrack(id);
  };

  global.ensureBezierLevel = (id) => {
    if ((global.BEZIER_BUILTIN_LEVELS || []).some((level) => level.id === id)) return;
    const track = Object.values(global.BEZIER_LEVEL_TRACKS).find((item) => item.levels.some((level) => level.id === id));
    if (track) applyTrack(track.id, false);
  };

  if (global.BezierLab) applyTrack(selectedTrack(), false);
})(window);
