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
      skill: "Points d’angle",
      description: "Commencez par une forme polygonale. Aucun glissement n’est nécessaire : chaque clic crée un angle.",
      instruction: "Placez cinq points sur les sommets, puis terminez selon le comportement Plume actif.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 250 520 L 250 320 L 500 150 L 750 320 L 750 520 Z" />',
      idealNodes: 5,
      maxNodes: 5,
      closed: true,
      starts: [{ x: 250, y: 520 }],
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(250, 520),
            node(250, 320),
            node(500, 150),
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
      instruction: "Maintenez Alt/Option pendant le glissement au creux et à la pointe pour dissocier les poignées.",
      viewBox: VIEWBOX,
      targetMarkup: '<path d="M 500 575 C 450 525 250 390 250 245 C 250 115 415 105 500 235 C 585 105 750 115 750 245 C 750 390 550 525 500 575 Z" />',
      idealNodes: 4,
      maxNodes: 7,
      closed: true,
      starts: [{ x: 500, y: 575 }],
      passScore: 68,
      solution: [
        {
          closed: true,
          finished: true,
          points: [
            node(500, 575, 550, 525, 450, 525, false),
            node(250, 245, 250, 390, 250, 115),
            node(500, 235, 415, 105, 585, 105, false),
            node(750, 245, 750, 115, 750, 390),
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
      description: "Ce dernier exercice combine deux contours fermés. Le trou central est un second tracé indépendant.",
      instruction: "Tracez d’abord le cercle extérieur, puis commencez le cercle intérieur avec un second tracé.",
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

  global.BEZIER_BUILTIN_LEVELS = Object.freeze(levels);
})(window);
