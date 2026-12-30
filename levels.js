(function attachBezierLevels(global) {
  "use strict";

  const node = (x, y, inX = x, inY = y, outX = x, outY = y, linked = true) => ({
    x,
    y,
    in: { x: inX, y: inY },
    out: { x: outX, y: outY },
    linked,
  });
  const VIEWBOX = [0, 0, 1000, 700];
  const blocks = Object.freeze([
    Object.freeze({ id: "segments", title: "Les segments", objective: "Cliquer, contraindre, puis fermer." }),
    Object.freeze({
      id: "courbes",
      title: "Les courbes",
      objective: "Orienter les tangentes et dissocier les pointes.",
    }),
    Object.freeze({ id: "hybrides", title: "Les formes hybrides", objective: "Raccorder les droites et les courbes." }),
    Object.freeze({
      id: "compositions",
      title: "Les compositions",
      objective: "Enchaîner les gestes et construire un trou.",
    }),
    Object.freeze({
      id: "defis",
      title: "Défis facultatifs",
      objective: "Choisir ses points avec un budget resserré.",
    }),
  ]);
  // Gestes guidés pas à pas : clic, changement de direction, première poignée,
  // contour lisse. La démo automatique, jouée une fois, accompagne aussi la
  // première fermeture, l’inflexion, la pointe et le premier trou.
  const guidedLevels = new Set(["segment-ouvert", "angle-droit", "pont-courbe", "cercle-equilibre"]);
  const autoDemos = new Set([...guidedLevels, "angles-nets", "vague-s", "coeur-debutant", "anneau-double"]);
  const path = (points, closed = true) => ({ closed, finished: true, points });
  const same = (a, b) => a.x === b.x && a.y === b.y;

  // La cible et le modèle partagent la même géométrie : aucun SVG décoratif
  // impossible à reproduire avec le budget annoncé. Un filigrane facultatif
  // (contextMarkup, overlayMarkup) reste hors cible et hors score.
  function pathData(contour) {
    const points = contour.points;
    const commands = [`M ${points[0].x} ${points[0].y}`];
    const count = contour.closed ? points.length : points.length - 1;
    for (let index = 0; index < count; index += 1) {
      const a = points[index],
        b = points[(index + 1) % points.length];
      if (contour.closed && index === count - 1 && same(a.out, a) && same(b.in, b)) continue;
      commands.push(
        same(a.out, a) && same(b.in, b)
          ? `L ${b.x} ${b.y}`
          : `C ${a.out.x} ${a.out.y} ${b.in.x} ${b.in.y} ${b.x} ${b.y}`,
      );
    }
    if (contour.closed) commands.push("Z");
    return commands.join(" ");
  }

  // Silhouettes redessinées : un record antérieur garde ses nœuds, mais son
  // tracé ne se superpose plus à la nouvelle forme.
  const redrawn = new Set([
    "angles-nets",
    "pont-courbe",
    "coeur-debutant",
    "arche",
    "capsule",
    "bulle-initiation",
    "goutte-asymetrique",
    "ruban-mouvement",
    "nuage-trois-lobes",
    "anneau-double",
    "coupe-retro",
    "coeur-cuspide",
    "trombone-academy",
    "fusee",
    "cygne-col-de-cygne",
    "cadenas-double-ajour",
  ]);

  function academyLevel(id, title, block, skill, objective, instruction, solution, extra = {}) {
    const idealNodes = solution.reduce((total, contour) => total + contour.points.length, 0);
    const role = block === "defis" ? "challenge" : "core";
    const hasHandles = solution.some((contour) =>
      contour.points.some((point) => !same(point, point.in) || !same(point, point.out)),
    );
    const introduction = block === "segments" || block === "courbes";
    const autoFinishOnArrival = new Set(["segment-ouvert", "angle-droit", "chevron-45"]).has(id);
    const guidedSteps =
      extra.guidedSteps ||
      (introduction && guidedLevels.has(id)
        ? Array.from({ length: idealNodes + (autoFinishOnArrival ? 0 : solution.length) }, (_, index) => index)
        : null);
    return {
      id,
      title,
      skill,
      description: objective,
      instruction,
      viewBox: VIEWBOX,
      targetMarkup: `<path fill-rule="evenodd" d="${solution.map(pathData).join(" ")}" />`,
      idealNodes,
      maxNodes: idealNodes + (role === "core" ? 2 : 0),
      closed: solution.every((contour) => contour.closed),
      starts: solution.map((contour) => ({ x: contour.points[0].x, y: contour.points[0].y })),
      ends: solution
        .filter((contour) => !contour.closed)
        .map((contour) => ({ x: contour.points.at(-1).x, y: contour.points.at(-1).y })),
      passScore: 68,
      solution,
      demo: hasHandles ? "handles" : "click",
      tutorial: autoDemos.has(id),
      pedagogy: {
        block,
        role,
        objective,
        prerequisites: extra.prerequisites || [],
        demoMode: autoDemos.has(id) ? "auto" : "on-demand",
        constrainAngles: Boolean(extra.constrainAngles),
        focus: extra.focus || (hasHandles ? "tangents" : "placement"),
        introduction,
        autoFinishOnArrival,
        ...(guidedSteps ? { guidedSteps: Object.freeze(guidedSteps) } : {}),
      },
      ...(redrawn.has(id) ? { revision: 2 } : {}),
      ...(extra.cameraPadding ? { cameraPadding: extra.cameraPadding } : {}),
      // Filigrane non évalué : contexte derrière la cible, détails devant.
      ...(extra.contextMarkup ? { contextMarkup: extra.contextMarkup } : {}),
      ...(extra.overlayMarkup ? { overlayMarkup: extra.overlayMarkup } : {}),
    };
  }

  const levels = [
    academyLevel(
      "segment-ouvert",
      "Segment ouvert",
      "segments",
      "Deux clics",
      "Relier deux points sans créer de poignée.",
      "Cliquez au départ, puis à l’arrivée.",
      [path([node(240, 350), node(760, 350)], false)],
    ),
    academyLevel(
      "angle-droit",
      "Angle droit",
      "segments",
      "Changer de direction",
      "Construire un coin net sans courbure parasite.",
      "Trois clics : départ, coin, arrivée.",
      [path([node(280, 230), node(720, 230), node(720, 500)], false)],
    ),
    academyLevel(
      "chevron-45",
      "Chevron à 45°",
      "segments",
      "Angles contraints",
      "Verrouiller deux diagonales avec Maj.",
      "Maintenez Maj entre les trois clics pour contraindre les deux diagonales à 45°.",
      [path([node(270, 465), node(500, 235), node(730, 465)], false)],
      { constrainAngles: true },
    ),
    academyLevel(
      "angles-nets",
      "Marque-page",
      "segments",
      "Fermer un polygone",
      "Fermer un objet à cinq sommets avec une encoche à 45°.",
      "Maintenez Maj pour les côtés et l’encoche, puis cliquez sur le départ pour fermer le marque-page.",
      [path([node(355, 112), node(645, 112), node(645, 588), node(500, 443), node(355, 588)])],
      { constrainAngles: true },
    ),
    academyLevel(
      "pont-courbe",
      "Pont",
      "courbes",
      "Premières poignées",
      "Former une arche avec une seule courbe ouverte.",
      "Tirez vers le haut à droite au départ, puis vers le bas à droite à l’arrivée pour orienter la poignée d’entrée vers le pont.",
      [path([node(180, 470, 180, 470, 330, 125, false), node(820, 470, 670, 125, 820, 470, false)], false)],
      { focus: "open-path", guidedSteps: [0, 1, 2] },
    ),
    academyLevel(
      "cercle-equilibre",
      "Cercle",
      "courbes",
      "Tangentes régulières",
      "Répartir quatre points et orienter leurs poignées.",
      "Placez les quatre points cardinaux en tirant les poignées horizontalement en haut et en bas, verticalement sur les côtés.",
      [
        path([
          node(500, 160, 395.066, 160, 604.934, 160),
          node(690, 350, 690, 245.066, 690, 454.934),
          node(500, 540, 604.934, 540, 395.066, 540),
          node(310, 350, 310, 454.934, 310, 245.066),
        ]),
      ],
      { guidedSteps: [0, 1, 4] },
    ),
    academyLevel(
      "vague-s",
      "Vague en S",
      "courbes",
      "Continuité et inflexion",
      "Changer le sens de courbure sans casser la tangente.",
      "Placez trois points en gardant les poignées du milieu sur le même axe pour inverser la courbure sans casser le raccord.",
      [
        path(
          [
            node(160, 420, 160, 420, 260, 160, false),
            node(500, 350, 390, 160, 610, 540),
            node(840, 280, 740, 540, 840, 280, false),
          ],
          false,
        ),
      ],
      { focus: "open-path" },
    ),
    academyLevel(
      "coeur-debutant",
      "Croissant de lune",
      "courbes",
      "Poignées dissociées",
      "Opposer un arc convexe et un arc concave entre deux pointes.",
      "Gardez les côtés lisses et dissociez les poignées avec Alt/Option aux deux pointes du croissant.",
      [
        path([
          node(652, 148, 456, 35, 503, 168, false),
          node(432, 350, 432, 248, 432, 452),
          node(652, 552, 503, 532, 456, 665, false),
          node(248, 350, 248, 520, 248, 180),
        ]),
      ],
      { focus: "independent-handles" },
    ),
    academyLevel(
      "arche",
      "Arche",
      "hybrides",
      "Raccords droits-courbes",
      "Joindre une voûte courbe à deux montants droits.",
      "Tirez une poignée verticale vers la voûte à chaque point du haut et rétractez celle du montant avec Alt/Option pour le garder droit.",
      [
        path([
          node(287, 595),
          node(287, 332, 287, 332, 287, 43, false),
          node(713, 332, 713, 43, 713, 332, false),
          node(713, 595),
        ]),
      ],
    ),
    academyLevel(
      "capsule",
      "Capsule",
      "hybrides",
      "Raccords tangents",
      "Enchaîner deux arrondis et deux lignes sans bosse.",
      "Placez quatre points aux raccords avec des poignées horizontales côté arrondi et rétractez celles des segments droits avec Alt/Option.",
      [
        path([
          node(305, 218, 305, 218, 129, 218, false),
          node(305, 482, 129, 482, 305, 482, false),
          node(695, 482, 695, 482, 871, 482, false),
          node(695, 218, 871, 218, 695, 218, false),
        ]),
      ],
    ),
    academyLevel(
      "bulle-initiation",
      "Bulle de dialogue",
      "hybrides",
      "Arrondis et pointe",
      "Préserver un corps arrondi autour d’une queue anguleuse.",
      "Gardez le haut et les côtés lisses, puis construisez la queue avec deux épaules et une pointe reliées par des segments droits.",
      [
        path([
          node(500, 150, 325, 150, 675, 150),
          node(787, 326, 787, 222, 787, 430),
          node(493, 504, 688, 504, 493, 504, false),
          node(355, 596),
          node(385, 490, 385, 490, 273, 468, false),
          node(213, 326, 213, 408, 213, 222, false),
        ]),
      ],
      { focus: "independent-handles" },
    ),
    academyLevel(
      "goutte-asymetrique",
      "Goutte asymétrique",
      "hybrides",
      "Poignées inégales",
      "Changer la longueur des poignées sans casser leur alignement.",
      "Gardez la pointe anguleuse et ajustez avec Alt/Option les longueurs inégales des poignées des flancs et du bas sans perdre leur alignement.",
      [
        path([
          node(646, 89, 528, 265, 574, 258, false),
          node(683, 429, 683, 311, 683, 527, false),
          node(480, 606, 598, 606, 384, 606, false),
          node(308, 445, 308, 540, 308, 281, false),
        ]),
      ],
      { focus: "independent-handles" },
    ),
    academyLevel(
      "ruban-mouvement",
      "Vague déferlante",
      "compositions",
      "Tangentes obliques et rythme",
      "Faire monter une vague, retourner sa crête et déployer son creux.",
      "Enchaînez les six points du profil ouvert en variant les longueurs avec Alt/Option et en cassant la tangente à la lèvre de la vague.",
      [
        path(
          [
            node(110, 535, 110, 535, 295, 535, false),
            node(412, 270, 330, 393, 472, 180, false),
            node(665, 130, 555, 108, 760, 149, false),
            node(826, 325, 815, 228, 715, 210, false),
            node(590, 380, 578, 267, 601, 484, false),
            node(890, 535, 739, 535, 890, 535, false),
          ],
          false,
        ),
      ],
      { focus: "open-path" },
    ),
    academyLevel(
      "nuage-trois-lobes",
      "Champignon",
      "compositions",
      "Courbes de tailles différentes",
      "Contraster un large chapeau, un dessous creux et un pied évasé.",
      "Réservez les longues poignées au chapeau et dissociez les raccords du pied pour conserver les deux creux sous le bord.",
      [
        path([
          node(465, 120, 295, 138, 655, 100, false),
          node(798, 347, 785, 268, 806, 395, false),
          node(561, 410, 698, 408, 565, 468, false),
          node(621, 562, 581, 519, 585, 607, false),
          node(382, 579, 430, 617, 411, 514, false),
          node(422, 423, 423, 468, 299, 447, false),
          node(210, 394, 226, 433, 183, 322, false),
        ]),
      ],
    ),
    academyLevel(
      "coupe-retro",
      "Bottine",
      "compositions",
      "Silhouette tendue et raccords",
      "Tendre la cheville et l’empeigne, puis raccorder le bout arrondi à une semelle à talon.",
      "Placez les dix points aux changements de direction et réglez les poignées inégales de la cheville et du bout avant de fermer par le dos de la bottine.",
      [
        path([
          node(312, 138, 342, 274, 312, 138, false),
          node(547, 115, 547, 115, 526, 211, false),
          node(578, 344, 522, 277, 634, 411),
          node(788, 432, 713, 411, 852, 450, false),
          node(853, 530, 874, 490, 840, 555, false),
          node(750, 560, 803, 560, 631, 560, false),
          node(475, 526, 584, 518, 475, 526, false),
          node(462, 610),
          node(278, 610),
          node(284, 451, 284, 451, 289, 329, false),
        ]),
      ],
    ),
    academyLevel(
      "anneau-double",
      "Anneau double",
      "compositions",
      "Deux contours et un trou",
      "Dessiner une ouverture avec un second contour fermé.",
      "Fermez le grand cercle puis, lorsque la Plume redevient libre, commencez le contour intérieur et fermez-le avec quatre points.",
      [
        path([
          node(500, 120, 372.975, 120, 627.025, 120),
          node(730, 350, 730, 222.975, 730, 477.025),
          node(500, 580, 627.025, 580, 372.975, 580),
          node(270, 350, 270, 477.025, 270, 222.975),
        ]),
        path([
          node(500, 235, 436.487, 235, 563.513, 235),
          node(615, 350, 615, 286.487, 615, 413.513),
          node(500, 465, 563.513, 465, 436.487, 465),
          node(385, 350, 385, 413.513, 385, 286.487),
        ]),
      ],
      { focus: "contours" },
    ),
    academyLevel(
      "coeur-cuspide",
      "Flamme",
      "defis",
      "Longues poignées dissociées",
      "Sculpter deux langues de feu et leur creux avec six courbes tendues.",
      "Dissociez les longues poignées des deux pointes et du creux avec Alt/Option, puis gardez une base ample sans ajouter de point.",
      [
        path([
          node(425, 67, 519, 169, 642, 184, false),
          node(706, 454, 732, 322, 688, 546, false),
          node(500, 617, 599, 617, 368, 617, false),
          node(285, 399, 268, 522, 296, 320, false),
          node(363, 201, 365, 271, 416, 239, false),
          node(433, 354, 420, 309, 516, 276, false),
        ]),
      ],
      { prerequisites: ["coeur-debutant"], focus: "independent-handles", cameraPadding: 1.24 },
    ),
    academyLevel(
      "trombone-academy",
      "Hameçon",
      "defis",
      "Retournements ouverts",
      "Enrouler un œillet, prolonger la tige et remonter vers une pointe à ardillon.",
      "Gardez l’œillet ouvert et le grand coude lisse, puis dissociez la poignée de la pointe avant le dernier segment de l’ardillon.",
      [
        path(
          [
            node(392, 220, 392, 220, 342, 220, false),
            node(314, 148, 314, 189, 314, 107),
            node(389, 75, 347, 75, 431, 75),
            node(464, 151, 464, 108, 464, 151, false),
            node(464, 419, 464, 419, 464, 515, false),
            node(623, 604, 514, 604, 732, 604),
            node(768, 298, 793, 492, 768, 298, false),
            node(676, 410),
          ],
          false,
        ),
      ],
      { prerequisites: ["ruban-mouvement", "capsule"], focus: "open-path" },
    ),
    academyLevel(
      "fusee",
      "Fusée à hublot",
      "defis",
      "Symétrie hybride",
      "Équilibrer une ogive, des ailerons élancés et un hublot centré.",
      "Dissociez les poignées de l’ogive, tenez Maj pour le bord avant à 45° de chaque aileron et fermez le hublot dans un second contour.",
      [
        path([
          node(500, 64, 437, 137, 563, 137, false),
          node(596, 376, 596, 227, 596, 376, false),
          node(735, 515),
          node(596, 485),
          node(562, 575),
          node(438, 575),
          node(404, 485),
          node(265, 515),
          node(404, 376, 404, 376, 404, 227, false),
        ]),
        path([
          node(500, 234, 469.072, 234, 530.928, 234),
          node(556, 290, 556, 259.072, 556, 320.928),
          node(500, 346, 530.928, 346, 469.072, 346),
          node(444, 290, 444, 320.928, 444, 259.072),
        ]),
      ],
      { prerequisites: ["chevron-45", "coupe-retro"], constrainAngles: true },
    ),
    academyLevel(
      "cygne-col-de-cygne",
      "Hippocampe",
      "defis",
      "Contre-courbes et espace négatif",
      "Dessiner un museau tendu, une poitrine bombée et une queue recourbée sans croisement.",
      "Comparez le dos et la poitrine puis réglez les poignées inégales de la queue pour préserver l’ouverture de son crochet.",
      [
        path([
          node(791, 237, 745, 220, 791, 237, false),
          node(765, 298, 765, 298, 702, 274, false),
          node(604, 282, 649, 244, 578, 318, false),
          node(657, 442, 681, 345, 631, 547, false),
          node(402, 640, 535, 640, 301, 640, false),
          node(244, 501, 244, 571, 244, 370, false),
          node(426, 475, 427, 352, 394, 432, false),
          node(348, 519, 326, 469, 384, 600, false),
          node(477, 377, 561, 529, 425, 283, false),
          node(389, 158, 350, 275, 389, 158, false),
          node(345, 64),
          node(455, 76, 455, 76, 572, 14, false),
          node(672, 180, 656, 87, 687, 202, false),
        ]),
      ],
      { prerequisites: ["goutte-asymetrique", "nuage-trois-lobes"], focus: "independent-handles" },
    ),
    academyLevel(
      "trefle-contour",
      "Fleur à cinq pétales",
      "defis",
      "Répétition radiale",
      "Répéter cinq pétales autour d’un centre sans aplatir leurs sommets.",
      "Alternez cinq sommets lisses et cinq creux dissociés en faisant tourner les axes des poignées autour du centre.",
      [
        path([
          node(500, 100, 430, 100, 570, 100),
          node(561.717, 265.053, 576.982, 186.523, 631.687, 226.268, false),
          node(737.764, 272.746, 716.133, 206.172, 759.395, 339.32),
          node(599.861, 382.447, 679.265, 372.697, 658.369, 437.007, false),
          node(646.946, 552.254, 703.577, 511.109, 590.315, 593.399),
          node(500, 455, 533.809, 527.505, 466.191, 527.505, false),
          node(353.054, 552.254, 409.685, 593.399, 296.423, 511.109),
          node(400.139, 382.447, 341.631, 437.007, 320.735, 372.697, false),
          node(262.236, 272.746, 240.605, 339.32, 283.867, 206.172),
          node(438.283, 265.053, 368.313, 226.268, 423.018, 186.523, false),
        ]),
      ],
      { prerequisites: ["coeur-debutant", "nuage-trois-lobes"], focus: "independent-handles" },
    ),
    academyLevel(
      "cadenas-double-ajour",
      "Cadenas à double ajour",
      "defis",
      "Trois contours et deux ouvertures",
      "Contrôler l’épaisseur d’une anse et dessiner une serrure sans trait de liaison.",
      "Fermez successivement l’extérieur à huit points, l’anse intérieure à quatre points et la serrure à quatre points, avec une longue courbe au-dessus de ses trois côtés droits.",
      [
        path([
          node(294, 595),
          node(294, 317),
          node(355, 317),
          node(355, 248, 355, 248, 355, 52, false),
          node(645, 248, 645, 52, 645, 248, false),
          node(645, 317),
          node(706, 317),
          node(706, 595),
        ]),
        path([
          node(412, 306),
          node(412, 240, 412, 240, 412, 130, false),
          node(588, 240, 588, 130, 588, 240, false),
          node(588, 306),
        ]),
        path([
          node(470, 440, 470, 440, 340, 310, false),
          node(530, 440, 660, 310, 530, 440, false),
          node(555, 525),
          node(445, 525),
        ]),
      ],
      { prerequisites: ["anneau-double", "arche"], focus: "contours" },
    ),
    academyLevel(
      "mouette-vol",
      "Mouette en vol",
      "defis",
      "Deux ailes, une cassure",
      "Réunir deux arcs ouverts en une pointe avec trois nœuds.",
      "Partez de l’aile gauche. Au creux, dissociez les poignées avec Alt/Option pour lancer la seconde aile vers le haut.",
      [
        path(
          [
            node(110, 307, 110, 307, 247, 181, false),
            node(494, 416, 404, 227, 564, 192, false),
            node(890, 222, 760, 145, 890, 222, false),
          ],
          false,
        ),
      ],
      { prerequisites: ["pont-courbe"], focus: "open-path" },
    ),
    academyLevel(
      "poire-verger",
      "Poire",
      "defis",
      "Épaules et ventre",
      "Passer d’un col étroit à une base généreuse sans angle.",
      "Tirez court au sommet et plus long à la base. Laissez chaque flanc changer de courbure entre deux nœuds.",
      [
        path([
          node(545, 105, 490, 105, 644, 105, false),
          node(651, 311, 589, 235, 713, 387),
          node(698, 529, 741, 454, 668, 582, false),
          node(492, 603, 587, 603, 367, 603, false),
          node(270, 453, 257, 564, 284, 334, false),
          node(450, 206, 422, 314, 467, 140, false),
        ]),
      ],
      { prerequisites: ["goutte-asymetrique"], focus: "independent-handles" },
    ),
    academyLevel(
      "fantome",
      "Fantôme",
      "defis",
      "Feston et voûte",
      "Opposer un dôme continu à un bord ondulé.",
      "Posez trois points lisses sur la tête, puis marquez les pointes du drap. Tirez les poignées vers le haut entre deux pointes.",
      [
        path([
          node(278, 328, 278, 328, 278, 195, false),
          node(500, 96, 366, 96, 634, 96),
          node(722, 328, 722, 195, 722, 328, false),
          node(722, 595, 722, 595, 670, 475, false),
          node(574, 595, 615, 475, 530, 475, false),
          node(426, 595, 470, 475, 378, 475, false),
          node(278, 595, 332, 475, 278, 595, false),
        ]),
      ],
      { prerequisites: ["arche"], focus: "independent-handles" },
    ),
    academyLevel(
      "raie-manta",
      "Raie manta",
      "defis",
      "Envergure et symétrie",
      "Faire tenir deux ailes et une longue queue dans un seul contour.",
      "Dessinez le front entre les deux cornes. Étirez les ailes jusqu’aux pointes et gardez deux nœuds distincts à la base de la queue.",
      [
        path([
          node(417, 90, 402, 255, 426, 137, false),
          node(458, 159, 430, 175, 486, 143, false),
          node(542, 159, 514, 143, 570, 175, false),
          node(583, 90, 574, 137, 598, 255, false),
          node(922, 184, 779, 132, 752, 243, false),
          node(526, 444, 675, 445, 516, 520, false),
          node(500, 650, 504, 586, 496, 586, false),
          node(474, 444, 484, 520, 325, 445, false),
          node(78, 184, 248, 243, 221, 132, false),
        ]),
      ],
      { prerequisites: ["coeur-cuspide"], focus: "independent-handles" },
    ),
    academyLevel(
      "cygne-lac",
      "Cygne sur le lac",
      "defis",
      "Col en S",
      "Préserver le vide entre le dos et le cou avec deux courbes en S.",
      "Partez du bec. Gardez une nuque ronde et creusez le cou sans le pincer, puis rejoignez la pointe de la queue.",
      [
        path([
          node(873, 216),
          node(751, 196, 751, 196, 628, 161, false),
          node(716, 387, 639, 306, 827, 504, false),
          node(533, 581, 686, 581, 348, 581, false),
          node(122, 365, 206, 534, 262, 472, false),
          node(529, 399, 352, 292, 643, 468, false),
          node(606, 348, 644, 415, 514, 186, false),
          node(748, 95, 628, 40, 789, 114, false),
          node(804, 162, 780, 143, 804, 162, false),
        ]),
      ],
      { prerequisites: ["ruban-mouvement"], focus: "independent-handles" },
    ),
    academyLevel(
      "chat-assis",
      "Chat assis",
      "defis",
      "Profil et queue enroulée",
      "Construire les oreilles, le dos et la queue d’un chat assis en un seul contour.",
      "Commencez à l’oreille. Alternez angles et courbes sur la tête, puis enroulez la queue en gardant de l’air entre les deux bords.",
      [
        path([
          node(313, 84, 302, 238, 313, 84, false),
          node(402, 152, 402, 152, 442, 140, false),
          node(522, 152, 489, 140, 522, 152, false),
          node(597, 80),
          node(592, 240, 592, 240, 594, 290, false),
          node(529, 341, 561, 320, 686, 417, false),
          node(648, 555, 663, 532, 768, 572, false),
          node(749, 383, 801, 447, 711, 336, false),
          node(799, 344, 767, 303, 888, 459, false),
          node(650, 624, 826, 624, 650, 624, false),
          node(305, 624, 305, 624, 282, 595, false),
          node(354, 558, 305, 567, 354, 558, false),
          node(365, 342, 365, 342, 298, 301, false),
        ]),
      ],
      { prerequisites: ["cygne-col-de-cygne"], focus: "independent-handles" },
    ),
  ];

  // La nouvelle topologie s'apprend avant la silhouette de synthèse ; ce
  // changement d'ordre ne change ni la géométrie ni l'identité des niveaux.
  const ringIndex = levels.findIndex((level) => level.id === "anneau-double");
  const [ring] = levels.splice(ringIndex, 1);
  levels.splice(
    levels.findIndex((level) => level.id === "coupe-retro"),
    0,
    ring,
  );

  levels.forEach((level, index) => {
    if (level.pedagogy.role === "core" && index > 0) level.pedagogy.prerequisites = [levels[index - 1].id];
    Object.freeze(level.pedagogy.prerequisites);
    Object.freeze(level.pedagogy);
  });
  global.BEZIER_ACADEMY_BLOCKS = blocks;
  // Les résultats restent exportables, mais ne valident pas un nouveau dessin.
  global.BEZIER_ACADEMY_LEGACY_TITLES = Object.freeze({
    feuille: "Feuille",
    "oeil-minimal": "Œil minimal",
    "losange-doux": "Losange doux",
    "ruban-souple": "Ruban souple",
    "bulle-dialogue": "Bulle de dialogue",
    trefle: "Trèfle à quatre feuilles",
    nuage: "Nuage rythmé",
    "ruban-ouvert": "Ruban ouvert",
    "petite-voiture": "Petite voiture",
    cygne: "Cygne",
    "cadenas-ajoure": "Cadenas ajouré",
    goutte: "Goutte (ancienne forme symétrique)",
  });

  function gameLevel(id, title, skill, viewBox, d, maxNodes, closed, start, extra = {}) {
    const idealNodes = extra.idealNodes ?? maxNodes;
    return {
      id,
      title,
      skill,
      description: extra.description || "Forme d’origine de The Bézier Game.",
      instruction: extra.instruction || "Suivez le contour, puis fermez ou atteignez l’arrivée.",
      viewBox,
      targetMarkup: `<path d="${d}"/>`,
      idealNodes,
      maxNodes,
      closed,
      starts: [start],
      ends: closed ? [] : extra.end ? [extra.end] : [],
      passScore: 68,
      recommendedProfile: "bezier-game",
      cameraPadding: 1.2,
      ...(extra.tutorial ? { tutorial: true, demo: extra.demo || "click" } : {}),
      ...(extra.points ? { demoPoints: extra.points } : {}),
    };
  }

  const gameLevels = [
    gameLevel(
      "bg-angle",
      "Angle",
      "Segments",
      [-10, -10, 220, 220],
      "M0 0L200 0L200 200",
      3,
      false,
      { x: 0, y: 0 },
      {
        tutorial: true,
        demo: "click",
        end: { x: 200, y: 200 },
        instruction: "Trois clics : départ, coin, arrivée.",
        points: [
          [0, 0],
          [200, 0],
          [200, 200],
        ],
      },
    ),
    gameLevel(
      "bg-house",
      "Maison",
      "Polygone",
      [0, 0, 300, 400],
      "M150 0L300 150L300 400L0 400L0 150Z",
      5,
      true,
      { x: 150, y: 0 },
      {
        tutorial: true,
        demo: "click",
        instruction: "Maintenez Maj pour les murs et les pentes à 45°, puis fermez au faîte.",
        points: [
          [150, 0],
          [300, 150],
          [300, 400],
          [0, 400],
          [0, 150],
        ],
      },
    ),
    gameLevel(
      "bg-circle",
      "Cercle",
      "Poignées liées",
      [0, 0, 220, 220],
      "M0 110C0 50 50 0 110 0C170 0 220 50 220 110C220 170 170 220 110 220C50 220 0 170 0 110Z",
      4,
      true,
      { x: 0, y: 110 },
      {
        tutorial: true,
        demo: "handles",
        instruction: "Quatre nœuds cardinaux. Cliquez-glissez pour des poignées de même rythme.",
        points: [
          [0, 110, 0, 170, 0, 50],
          [110, 0, 50, 0, 170, 0],
          [220, 110, 220, 50, 220, 170],
          [110, 220, 170, 220, 50, 220],
        ],
      },
    ),
    gameLevel(
      "bg-heart",
      "Cœur",
      "Cuspides",
      [-100, -60, 500, 360],
      "M150 60C0 -60 -100 200 150 300C400 200 300 -60 150 60Z",
      2,
      true,
      { x: 150, y: 60 },
      {
        tutorial: true,
        demo: "handles",
        instruction: "Deux nœuds. Maintenez Alt/Option pour dissocier les poignées au creux et à la pointe.",
        points: [
          [150, 60, 300, -60, 0, -60, 0],
          [150, 300, -100, 200, 400, 200, 0],
        ],
      },
    ),
    gameLevel(
      "bg-car",
      "Voiture",
      "Silhouette mixte",
      [0, 0, 620, 241],
      "M602 163C595 128 560 69 414 69C413 70 381 18 381 18C376 7 308 1 253 1C138 1 41 101 17 163L1 163L1 188L45 188C45 217 69 241 98 241C127 241 150 217 150 188L440 188C440 217 463.5 241 493 241C522 241 545 217 545 188L619 188L619 163Z",
      15,
      true,
      { x: 602, y: 163 },
      { idealNodes: 9 },
    ),
    gameLevel(
      "bg-airplane",
      "Avion",
      "Polygone tendu",
      [0, 0, 532, 190],
      "M152 0L117.5 10.3L189 97.8L98.2 127.4L14.9 85.9L0 97.8L47.6 154.8C47.6 154.8 70 190 124.3 175C124.3 175 469.6 58.5 471.8 57.7C531.3 21.4 508.3 2.1 455.4 8.8C454.7 9.5 305.1 59.2 305.1 59.2L152 0Z",
      12,
      true,
      { x: 152, y: 0 },
      { idealNodes: 10 },
    ),
    gameLevel(
      "bg-paperclip",
      "Trombone",
      "Contour ouvert",
      [-10, -45, 345, 375],
      "M14 194.2C14 194.2 131.1 77.3 167.2 41.2C242.9 -34.5 322.9 47.2 248.1 122C165.6 204.6 161.1 208.7 95.7 274.1C53.7 316.2 .1 259.7 40.7 219.1C107.7 152 177.4 83.8 205 56.3C229.8 31.5 256.6 58 230.8 83.8C186.1 128.5 67.4 245.7 67.4 245.7",
      10,
      false,
      { x: 14, y: 194.2 },
      { end: { x: 67.4, y: 245.7 }, idealNodes: 8 },
    ),
    gameLevel(
      "bg-tool",
      "Clé",
      "Poignées inégales",
      [0, 0, 300, 290],
      "M53 2C143 -9 179.6 51.8 157 115C152 129 240 191 261 212C282 233 279 255 265 269C251 283 231 287 211 266C191.3 245.3 127 161 117 162C37 177 1 158 0 55L57 111C84 105 105 87 110 60C109 59 52 2 53 2Z",
      10,
      true,
      { x: 53, y: 2 },
      { idealNodes: 8 },
    ),
    gameLevel(
      "bg-tintin",
      "Tintin",
      "Portrait",
      [0, 0, 302, 387],
      "M256.5 58.6C268.2 81.4 278.6 124.8 278.6 133.1C278.6 141.4 269.1 149.2 277.2 161.3C285.5 173.8 302 191 302 203.4C302 215.8 271.7 206.9 281.3 228.2C287.5 242.7 275.8 242 275.8 242C289.6 252.4 266.8 258.6 272.4 273C277.9 287.5 273.7 304.1 242.7 304.1C184.8 304.1 188.2 304.1 188.2 345.4C188.2 386.8 40 385.4 40 346.1C40 306.8 46.9 276.5 46.9 276.5C46.9 217.2 0 251 0 113.8C0 37.2 68.3 0 117.9 0C167.6 0 248.2 34.5 252.4 4.1C266.8 4.1 274.4 35.2 256.5 58.6Z",
      16,
      true,
      { x: 256.5, y: 58.6 },
      { idealNodes: 9 },
    ),
    gameLevel(
      "bg-cloud",
      "Nuage",
      "Courbes empilées",
      [0, 0, 382, 222],
      "M333 221.9C360.4 220 382 197.3 382 169.5C382 140.5 358.5 117 329.5 117C327.7 117 326 117 324.3 117.3C319 77 284.2 46 242 46C241.1 46 240.2 46 239.3 46C221 18.3 189.7 0 154 0C98.1 0 52.7 44.9 52 100.7C22.6 105 0 130.4 0 161C0 191.3 22 217.4 51 222.2C51 222.2 331.8 222 333 221.9Z",
      8,
      true,
      { x: 333, y: 221.9 },
      { idealNodes: 5 },
    ),
    gameLevel(
      "bg-duck",
      "Canard",
      "Silhouette organique",
      [0, 0, 400, 256],
      "M400 58.8C374.6 58.8 344.6 52.8 335.9 42.7C327.2 32.7 315.2 0 285.1 0C255.1 0 230.4 14 230.4 53.4C230.4 92.8 245.1 140.2 255.8 162.3C196.3 103.5 114.9 99.5 0 173L57.4 255.8L334.6 255.8C334.6 180.3 310.5 146.9 285.1 98.8C315.2 98.8 331.9 78.8 331.9 78.8L362.6 78.8C390 78.6 400 58.8 400 58.8Z",
      12,
      true,
      { x: 400, y: 58.8 },
      { idealNodes: 9 },
    ),
    gameLevel(
      "bg-cap",
      "Casquette",
      "Courbes et bords",
      [0, 0, 397, 225],
      "M88 184C88 184 14.5 209 8 211C1.5 213 .5 197.5 1 184C1.5 170.5 -7 46.5 112 10C103 1.5 138.5 -4.5 135 5C242 -7 278 64 303 136C303.5 136.5 371.5 172.5 372 173C394.5 187.5 396.5 225.5 361 209C325.5 192.5 311 180 311 180C260.5 189 212.5 274 139 225C93.7 194.8 88 184 88 184Z",
      11,
      true,
      { x: 88, y: 184 },
      { idealNodes: 9 },
    ),
    gameLevel(
      "bg-clef",
      "Clé de sol",
      "Spirale",
      [0, 0, 221, 326],
      "M71.3 326C123.6 326 170.9 290.5 171 230.7C170.9 190.1 146.9 152.5 142.4 143.3C137.9 132.6 115.7 100.4 115.7 72C115.7 44.5 137.2 23.8 152.2 23.8C167.2 23.8 167.9 36 171.7 45.2C177 58.2 188.4 63.6 197.5 63.6C208.9 63.6 221 52.9 221 39.1C221 9.2 189.9 0 167.2 0C114.2 0 72.5 49.1 72.5 93.5C71.7 128.8 89.2 155.6 94.5 168.6C103.9 193.1 126.7 224.5 126.7 257.5C126.7 284.3 106.2 304.2 84.2 304.2C65.2 304.2 61.4 295.8 56.9 282.8C52.3 269.8 42.5 258.3 25.8 258.3C9.9 258.3 0 272.8 0 283.6C0 308.7 27.3 326 71.3 326Z",
      12,
      true,
      { x: 71.3, y: 326 },
      { idealNodes: 6 },
    ),
    gameLevel(
      "bg-ribbon",
      "Ruban",
      "Boucles ouvertes",
      [-10, -50, 300, 350],
      "M274 26.5C274 100.8 6 -45.4 6 26.5C6 98.4 6 63.1 6 63.1C6 -8.8 274 137.4 274 63.1L274 99.6C274 173.9 6 27.7 6 99.6C6 171.5 6 136.2 6 136.2C6 64.3 274 210.5 274 136.2C274 136.2 274 173.3 274 173.9C274 248.2 7.2 100.8 7.2 172.7L7.2 286",
      17,
      false,
      { x: 274, y: 26.5 },
      { end: { x: 7.2, y: 286 }, idealNodes: 9 },
    ),
  ];

  function suiteLevel(id, title, skill, objective, instruction, solution, extra = {}) {
    const idealNodes = solution.reduce((total, contour) => total + contour.points.length, 0);
    return {
      id,
      title,
      skill,
      description: objective,
      instruction,
      viewBox: VIEWBOX,
      targetMarkup: `<path fill-rule="evenodd" d="${solution.map(pathData).join(" ")}" />`,
      idealNodes,
      maxNodes: idealNodes + (extra.slack ?? 2),
      closed: solution.every((contour) => contour.closed),
      starts: solution.map((contour) => ({ x: contour.points[0].x, y: contour.points[0].y })),
      ends: solution
        .filter((contour) => !contour.closed)
        .map((contour) => ({ x: contour.points.at(-1).x, y: contour.points.at(-1).y })),
      passScore: 68,
      solution,
      demo: "handles",
      cameraPadding: extra.cameraPadding || 1.18,
      ...(extra.overlayMarkup ? { overlayMarkup: extra.overlayMarkup } : {}),
    };
  }

  // Exercice de retouche autonome, accessible sans changer le niveau en cours.
  global.BEZIER_SAGE_EXERCISE = suiteLevel(
    "suite-sauge",
    "Un nœud de trop",
    "Feuille de sauge",
    "Conserver les points qui donnent son caractère à la feuille.",
    "Retrouvez le galbe de la feuille avec un nœud de moins.",
    [
      path([
        node(238, 416, 248, 425, 218, 384, false),
        node(335, 292, 285, 350, 444, 166),
        node(827, 176, 680, 136, 758, 226, false),
        node(525, 409, 642, 367, 411, 450),
        node(255, 445, 313, 473, 241, 438),
      ]),
    ],
  );

  const suiteLevels = [
    suiteLevel(
      "suite-feuille",
      "Feuille",
      "Deux nœuds, deux cuspides",
      "Sculpter une feuille tendue en deux ancres seulement, comme le cœur d’origine.",
      "Tirez de longues poignées asymétriques et dissociez les deux pointes avec Alt/Option.",
      [path([node(770, 150, 560, 110, 680, 380, false), node(240, 540, 510, 585, 290, 265, false)])],
      {
        overlayMarkup:
          '<path d="M 240 540 C 415 415 570 300 722 188 M 405 422 L 420 338 M 515 342 L 602 355 M 545 318 L 555 245" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.45"/>',
      },
    ),
    suiteLevel(
      "suite-tasse",
      "Tasse fumante",
      "Anse et contre-forme",
      "Construire une tasse à anse tendue puis évider l’ouverture intérieure de l’anse.",
      "Fermez d’abord la silhouette extérieure (6 nœuds), puis tracez le D intérieur de l’anse en 3 nœuds.",
      [
        path([
          node(255, 220),
          node(635, 220),
          node(635, 285, 635, 285, 805, 275, false),
          node(618, 455, 800, 465, 602, 540, false),
          node(445, 580, 545, 580, 345, 580),
          node(255, 390, 255, 505, 255, 390, false),
        ]),
        path([
          node(662, 330, 662, 330, 740, 330, false),
          node(740, 372, 740, 344, 740, 400),
          node(658, 414, 740, 414, 658, 414, false),
        ]),
      ],
      {
        overlayMarkup:
          '<path d="M 355 182 C 335 150 375 128 355 98 M 445 175 C 425 140 465 118 445 86 M 535 182 C 515 150 555 128 535 98 M 205 612 L 685 612" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.45"/>',
      },
    ),
    suiteLevel(
      "suite-lettre-s",
      "Lettre S",
      "Règle des extrema H/V",
      "Placer les ancres exactement aux extrema horizontaux et verticaux, comme en dessin de caractères.",
      "Gardez les poignées strictement horizontales en haut et en bas, verticales sur les flancs (Maj).",
      [
        path(
          [
            node(665, 175, 665, 175, 625, 120, false),
            node(500, 110, 575, 110, 395, 110, false),
            node(335, 235, 335, 155, 335, 325, false),
            node(675, 455, 675, 355, 675, 540, false),
            node(495, 590, 605, 590, 410, 590, false),
            node(325, 520, 360, 575, 325, 520, false),
          ],
          false,
        ),
      ],
      {
        overlayMarkup:
          '<path d="M 220 110 L 780 110 M 220 350 L 780 350 M 220 590 L 780 590" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="10 10" opacity="0.35"/>',
      },
    ),
    suiteLevel(
      "suite-plume",
      "Bec de plume",
      "Symétrie et trou central",
      "Tracer l’outil lui-même : deux épaules symétriques, un col droit et l’évent circulaire.",
      "Dissociez la pointe du bec avec Alt/Option, tracez le col en lignes droites, puis fermez l’évent central.",
      [
        path([
          node(500, 95, 455, 175, 545, 175, false),
          node(685, 355, 650, 250, 632, 415, false),
          node(602, 515),
          node(602, 595),
          node(398, 595),
          node(398, 515),
          node(315, 355, 368, 415, 350, 250, false),
        ]),
        path([
          node(500, 315, 477.909, 315, 522.091, 315),
          node(540, 355, 540, 332.909, 540, 377.091),
          node(500, 395, 522.091, 395, 477.909, 395),
          node(460, 355, 460, 377.091, 460, 332.909),
        ]),
      ],
      {
        overlayMarkup:
          '<path d="M 500 95 L 500 315 M 398 515 L 602 515" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.48"/>',
      },
    ),
    suiteLevel(
      "suite-guitare",
      "Guitare acoustique",
      "Double inflexion symétrique",
      "Équilibrer les deux hanches et la taille cintrée autour de la rosace.",
      "Placez les ancres aux largeurs extrêmes avec des poignées verticales, puis tracez la rosace.",
      [
        path([
          node(500, 125, 385, 125, 615, 125),
          node(645, 250, 645, 185, 645, 305, false),
          node(592, 345, 592, 315, 592, 382, false),
          node(705, 480, 705, 410, 705, 565, false),
          node(500, 605, 620, 605, 380, 605),
          node(295, 480, 295, 565, 295, 410, false),
          node(408, 345, 408, 382, 408, 315, false),
          node(355, 250, 355, 305, 355, 185, false),
        ]),
        path([
          node(500, 256, 470.177, 256, 529.823, 256),
          node(554, 310, 554, 280.177, 554, 339.823),
          node(500, 364, 529.823, 364, 470.177, 364),
          node(446, 310, 446, 339.823, 446, 280.177),
        ]),
      ],
      {
        overlayMarkup:
          '<path d="M 476 35 L 476 256 M 524 35 L 524 256 M 490 35 L 490 485 M 510 35 L 510 485 M 425 485 L 575 485 L 568 512 L 432 512 Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>',
      },
    ),
    suiteLevel(
      "suite-appareil",
      "Appareil photo",
      "Boîtier hybride et objectif",
      "Enchaîner un prisme anguleux, des flancs galbés et un objectif parfaitement circulaire.",
      "Tracez le prisme par clics nets, arrondissez les deux côtés, puis fermez l’objectif central.",
      [
        path([
          node(375, 215),
          node(415, 155),
          node(585, 155),
          node(625, 215),
          node(760, 215, 760, 215, 818, 215, false),
          node(760, 565, 818, 565, 760, 565, false),
          node(240, 565, 240, 565, 182, 565, false),
          node(240, 215, 182, 215, 240, 215, false),
        ]),
        path([
          node(500, 285, 442.01, 285, 557.99, 285),
          node(605, 390, 605, 332.01, 605, 447.99),
          node(500, 495, 557.99, 495, 442.01, 495),
          node(395, 390, 395, 447.99, 395, 332.01),
        ]),
      ],
      {
        overlayMarkup:
          '<circle cx="500" cy="390" r="64" fill="none" stroke="currentColor" stroke-width="4" opacity="0.42"/><circle cx="715" cy="285" r="18" fill="none" stroke="currentColor" stroke-width="4" opacity="0.45"/><path d="M 270 185 L 330 185" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" opacity="0.45"/>',
      },
    ),
    suiteLevel(
      "suite-colibri",
      "Colibri",
      "Tension organique en vol",
      "Alterner pointes effilées (bec, aile, queue) et grandes courbes tendues en neuf nœuds.",
      "Gardez le bec net, dissociez la pointe de l’aile et de la queue avec Alt/Option pour tendre le mouvement.",
      [
        path([
          node(855, 235),
          node(710, 274, 710, 274, 675, 322, false),
          node(615, 455, 668, 375, 525, 520, false),
          node(330, 560, 445, 540, 385, 495, false),
          node(435, 420, 405, 465, 345, 395, false),
          node(170, 175, 265, 315, 355, 185, false),
          node(515, 285, 455, 220, 555, 215, false),
          node(655, 185, 595, 175, 700, 198, false),
          node(710, 222),
        ]),
      ],
      {
        overlayMarkup:
          '<circle cx="658" cy="228" r="9" fill="currentColor" opacity="0.65"/><path d="M 268 232 C 365 288 430 330 492 355" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.42"/>',
      },
    ),
    suiteLevel(
      "suite-voilier",
      "Voilier",
      "Trois contours gonflés",
      "Assembler grand-voile, coque et foc avec des courbes tendues par le vent.",
      "Fermez successivement la grand-voile (3 nœuds), la coque (4 nœuds), puis le foc (3 nœuds).",
      [
        path([
          node(500, 105, 500, 105, 645, 230, false),
          node(740, 465, 735, 355, 635, 450, false),
          node(472, 465, 548, 455, 480, 305, false),
        ]),
        path([
          node(220, 500),
          node(795, 500, 795, 500, 755, 570, false),
          node(665, 595, 725, 595, 665, 595, false),
          node(285, 595, 285, 595, 245, 560, false),
        ]),
        path([
          node(436, 165, 436, 165, 365, 325, false),
          node(255, 465, 320, 455, 320, 455, false),
          node(420, 465, 368, 452, 412, 325, false),
        ]),
      ],
      {
        overlayMarkup:
          '<path d="M 465 95 L 465 500 M 155 628 C 245 604 335 648 430 626 C 525 604 615 648 710 626 C 780 610 830 626 865 636" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.45"/>',
      },
    ),
    suiteLevel(
      "suite-croissant-lune",
      "Lune en faucille",
      "Deux courbes, deux rayons",
      "Creuser une forme en réglant la longueur de deux paires de poignées.",
      "Partez de la corne haute. Faites le tour du dos par la gauche, puis revenez par le creux.",
      [
        path([
          node(640, 122, 440, 170, 415, 72, false),
          node(272, 350, 272, 190, 272, 510),
          node(640, 578, 415, 628, 440, 530, false),
          node(440, 350, 440, 453, 440, 247),
        ]),
      ],
      {
        overlayMarkup:
          '<circle cx="341" cy="380" r="14" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="368" cy="412" r="6" fill="currentColor"/>',
      },
    ),
    suiteLevel(
      "suite-baleine",
      "Queue de baleine",
      "Du lobe lisse à l’encoche",
      "Relier deux lobes souples par une encoche franche.",
      "Partez du V central. Étirez les tangentes aux sommets des lobes et cassez-les aux deux pointes.",
      [
        path([
          node(500, 317, 485, 284, 515, 284, false),
          node(650, 226, 588, 226, 732, 226),
          node(827, 184, 795, 222, 806, 335, false),
          node(547, 493, 594, 397, 540, 515, false),
          node(453, 493, 460, 515, 406, 397, false),
          node(173, 184, 194, 335, 205, 222, false),
          node(350, 226, 268, 226, 412, 226),
        ]),
      ],
      {
        overlayMarkup:
          '<path d="M 490 448 Q 406 318 302 280 M 510 448 Q 594 318 698 280" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
      },
    ),
  ];

  global.BEZIER_ACADEMY_LEVELS = Object.freeze(levels);
  global.BEZIER_GAME_LEVELS = Object.freeze(gameLevels);
  global.BEZIER_SUITE_LEVELS = Object.freeze(suiteLevels);
  global.BEZIER_LEVEL_TRACKS = Object.freeze({
    academy: Object.freeze({ id: "academy", label: "Bézier Academy", levels: global.BEZIER_ACADEMY_LEVELS }),
    "bezier-game": Object.freeze({ id: "bezier-game", label: "Bézier Game", levels: global.BEZIER_GAME_LEVELS }),
    suite: Object.freeze({ id: "suite", label: "Suite Bézier", levels: global.BEZIER_SUITE_LEVELS }),
  });
  global.BEZIER_BUILTIN_LEVELS = global.BEZIER_ACADEMY_LEVELS;
  global.BEZIER_FULL_CURRICULUM = global.BEZIER_ACADEMY_LEVELS;

  const TRACK_KEY = "bezier-lab-level-track-v1";
  let currentTrack = "academy";

  function selectedTrack() {
    if (new URLSearchParams(new URL(document.baseURI).search).get("testState") === "clean") return "academy";
    try {
      const stored = localStorage.getItem(TRACK_KEY);
      if (stored === "academy" || stored === "bezier-game" || stored === "suite") return stored;
    } catch {
      /* quota ou mode privé */
    }
    return "bezier-game";
  }

  function applyTrack(id, persist) {
    const trackId = id === "academy" || id === "suite" ? id : "bezier-game";
    const chosen = global.BEZIER_LEVEL_TRACKS[trackId].levels;
    currentTrack = trackId;
    if (persist !== false) {
      try {
        localStorage.setItem(TRACK_KEY, trackId);
      } catch {
        /* ignore */
      }
    }
    global.BEZIER_BUILTIN_LEVELS = chosen;
    global.BEZIER_FULL_CURRICULUM = chosen;
    global.BezierLab?.registerBuiltInLevels?.(chosen);
    const snapshot = global.BezierLab?.getState?.();
    global.syncBezierLevelTrack(trackId, snapshot?.practice?.active || snapshot?.authoring?.active);
  }

  const trackSelect = document.getElementById("level-track-select");
  trackSelect?.addEventListener("change", () => global.applyBezierLevelTrack(trackSelect.value));

  function exerciseButton(key) {
    const pear = key === "pear";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button button-secondary";
    button.textContent = pear ? "Où poser les nœuds ? · Poire" : "Un nœud de trop · Feuille de sauge";
    button.addEventListener("click", async () => {
      try {
        const api = await global.BezierFeatures.load(pear ? "pear" : "retouche");
        const picker = button.closest("[popover]");
        if (picker && !picker.matches(":popover-open")) return;
        if (picker) {
          picker.hidePopover();
          document.getElementById("stage-levels-button").focus({ preventScroll: true });
        }
        if (pear) api.open();
        else api.openSage();
      } catch {
        /* Le chargeur signale l’échec et permet de réessayer. */
      }
    });
    return button;
  }
  global.createBezierSuiteExerciseButton = exerciseButton;

  global.syncBezierLevelTrack = (id, locked) => {
    const trackId = id || currentTrack;
    if (id) currentTrack = trackId;
    if (trackSelect) {
      trackSelect.value = trackId;
      trackSelect.disabled = Boolean(locked);
    }
    const list = document.getElementById("level-list");
    for (const key of ["sage", "pear"]) {
      const entryId = `suite-${key}-entry`;
      let button = document.getElementById(entryId);
      if (!button && trackId === "suite" && list) {
        button = exerciseButton(key);
        button.id = entryId;
        list.before(button);
      }
      if (button) {
        button.hidden = trackId !== "suite";
        button.disabled = Boolean(locked);
      }
    }
    const meta = document.getElementById("level-panel-meta");
    const label = global.BEZIER_LEVEL_TRACKS[trackId]?.label;
    if (meta && label) meta.textContent = label;
  };

  global.applyBezierLevelTrack = (id) => {
    const snapshot = global.BezierLab?.getState?.();
    if (snapshot?.practice?.active || snapshot?.authoring?.active) return;
    applyTrack(id);
  };

  global.ensureBezierLevel = (id) => {
    if ((global.BEZIER_BUILTIN_LEVELS || []).some((level) => level.id === id)) return;
    const track = Object.values(global.BEZIER_LEVEL_TRACKS).find((item) =>
      item.levels.some((level) => level.id === id),
    );
    if (track) applyTrack(track.id, false);
  };

  if (global.BezierLab) applyTrack(selectedTrack(), false);
})(window);
