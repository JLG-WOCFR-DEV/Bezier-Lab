(function startBezierAcademy() {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const STORAGE_KEY = "bezier-lab-academy-v1";
  const _VIEWBOX = Object.freeze({ width: 760, height: 520 });
  const PHASES = Object.freeze(["understand", "practice", "master"]);

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  const MODULES = Object.freeze([
    Object.freeze({
      id: "mirrors",
      number: "01",
      navTitle: "Miroirs",
      navMeta: "Poignées & continuité",
      kicker: "Fondamentaux",
      title: "Miroirs et continuité",
      theoryTitle: "Miroirs et types de points",
      summary:
        "Le mode miroir détermine ce qui arrive à la poignée opposée. Il faut distinguer une simple rencontre des segments, une tangente continue et une symétrie locale.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Aucun miroir",
          text: "Chaque poignée se déplace indépendamment. Une cassure peut apparaître au nœud.",
        }),
        Object.freeze({
          title: "Miroir de l’angle",
          text: "Les deux poignées restent colinéaires, mais leurs longueurs peuvent différer : continuité tangentielle G1.",
        }),
        Object.freeze({
          title: "Angle + longueur",
          text: "L’axe et la longueur sont réfléchis. C’est une symétrie locale C1. Le peigne de courbure saute encore : C1 ne prétend pas G2.",
        }),
        Object.freeze({
          title: "Peigne / G2",
          text: "Les dents mesurent la courbure. G1 aligne les directions ; G2 exige aussi la même hauteur au nœud. Une subdivision exacte le montre ; un miroir seul, non.",
        }),
      ]),
    }),
    Object.freeze({
      id: "topology",
      number: "02",
      navTitle: "Raccords",
      navMeta: "Ouvrir, joindre, couper",
      kicker: "Topologie",
      title: "Raccorder et ouvrir les tracés",
      theoryTitle: "Chirurgie des chemins",
      summary:
        "Joindre concatène des chemins ouverts. Unite fusionne des aires (Pathfinder). Merge fusionne des régions Figma déjà peintes. Ce n’est pas une jointure de contour visuelle.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Join",
          text: "Deux extrémités ouvertes deviennent un seul chemin. Si elles sont éloignées, un segment de raccord est ajouté. Aucune aire n’est calculée.",
        }),
        Object.freeze({
          title: "Unite",
          text: "Pathfinder fusionne les aires de A et B. Les objets sont consommés. Ce n’est pas une concaténation d’extrémités.",
        }),
        Object.freeze({
          title: "Merge",
          text: "Dans Figma, Merge unit des régions déjà peintes du réseau. Ce n’est ni Join ni Unite.",
        }),
      ]),
    }),
    Object.freeze({
      id: "strokes",
      number: "03",
      navTitle: "Jointures",
      navMeta: "Alignement & onglets",
      kicker: "Apparence",
      title: "Jointures, extrémités et alignement",
      theoryTitle: "Le chemin n’est pas son contour",
      summary:
        "Les jointures, extrémités et l’alignement du trait modifient la silhouette peinte sans déplacer le chemin central. Un chemin ouvert n’a pas d’intérieur : l’alignement reste centré.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Jointures",
          text: "Onglet pour une pointe, arrondie pour adoucir, biseau pour couper l’angle.",
        }),
        Object.freeze({
          title: "Alignement",
          text: "SVG et Illustrator peignent le trait centré. Figma peut le clipper à l’intérieur ou à l’extérieur d’un contour fermé. Ce n’est pas un offset du chemin.",
        }),
        Object.freeze({
          title: "Limite d’onglet",
          text: "Illustrator/SVG utilisent un rapport de longueur ; Figma expose un seuil d’angle à partir duquel l’onglet devient un biseau.",
        }),
      ]),
    }),
    Object.freeze({
      id: "simplify",
      number: "04",
      navTitle: "Simplifier",
      navMeta: "Moins de nœuds",
      kicker: "Qualité de courbe",
      title: "Placement et économie de nœuds",
      theoryTitle: "Supprimer sans déformer",
      summary:
        "Un bon tracé utilise les nœuds nécessaires aux changements structurels, pas un point à chaque petite variation. La simplification mesure le compromis entre fidélité et éditabilité.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Nœud utile",
          text: "Il porte une extrémité, un angle, une inflexion ou une variation importante de courbure.",
        }),
        Object.freeze({
          title: "Nœud redondant",
          text: "Sa suppression produit une déviation minime et ne change pas la structure de la forme.",
        }),
        Object.freeze({
          title: "Erreur contrôlée",
          text: "La réduction doit afficher l’écart maximal, pas seulement une moyenne qui pourrait masquer une bosse locale.",
        }),
      ]),
    }),
    Object.freeze({
      id: "compound",
      number: "05",
      navTitle: "Tracés composés",
      navMeta: "Trous & remplissage",
      kicker: "Remplissage",
      title: "Trous, sens et règles de remplissage",
      theoryTitle: "Nonzero contre evenodd",
      summary:
        "Un trou dépend de la règle de remplissage, du sens des sous-chemins et de leur fermeture. Un îlot dans le trou redevient une surface ; un rayon de winding rend le calcul lisible.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Nonzero",
          text: "Les traversées orientées s’additionnent. Un sous-chemin intérieur opposé peut annuler le contour extérieur et créer un trou.",
        }),
        Object.freeze({
          title: "Even-odd",
          text: "Chaque traversée alterne intérieur et extérieur. Deux contours fermés créent un trou indépendamment de leur sens.",
        }),
        Object.freeze({
          title: "Îlot et fermeture",
          text: "Un îlot dans le trou redevient un extérieur. SVG ferme implicitement au fill ; le laboratoire exige une fermeture pour un trou éditable.",
        }),
      ]),
    }),
    Object.freeze({
      id: "intersections",
      number: "06",
      navTitle: "Auto-intersections",
      navMeta: "Branches, segment & t",
      kicker: "Diagnostic",
      title: "Localiser une auto-intersection",
      theoryTitle: "Un croisement a deux provenances",
      summary:
        "Une auto-intersection relie deux positions du même chemin. Le diagnostic doit identifier les deux segments et leur paramètre t, puis disparaître lorsque la branche est déplacée hors du croisement.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Deux branches",
          text: "Le même point géométrique appartient à deux segments distincts du chemin.",
        }),
        Object.freeze({
          title: "Segment et t",
          text: "Chaque branche conserve son index de segment et une position paramétrique comprise entre 0 et 1.",
        }),
        Object.freeze({
          title: "Diagnostic vivant",
          text: "Déplacer la branche recalcule le croisement après l’interaction et localise le point concerné.",
        }),
      ]),
    }),
    Object.freeze({
      id: "booleans",
      number: "07",
      navTitle: "Booléens",
      navMeta: "A, B et régions résultat",
      kicker: "Construction",
      title: "Combiner deux formes",
      theoryTitle: "Opérandes, opération, résultat",
      summary:
        "Union, intersection, soustraction et exclusion répondent à des questions différentes. Les formes A et B restent visibles tandis que le Worker produit des régions résultat explicites.",
      concepts: Object.freeze([
        Object.freeze({ title: "Union", text: "Conserve toute zone appartenant à A ou à B." }),
        Object.freeze({
          title: "Intersection / soustraction",
          text: "Conserve la zone commune, ou la partie de A située hors de B.",
        }),
        Object.freeze({
          title: "Exclusion",
          text: "Conserve les zones appartenant à une seule forme et peut produire plusieurs régions.",
        }),
      ]),
    }),
    Object.freeze({
      id: "offsets",
      number: "08",
      navTitle: "Offsets",
      navMeta: "Squelette, marge & retrait",
      kicker: "Marge",
      title: "Décaler une forme composée",
      theoryTitle: "Le signe transforme les frontières",
      summary:
        "Une marge positive agrandit l’extérieur et réduit les trous ; un retrait négatif fait l’inverse jusqu’à pouvoir supprimer toute la région. Le squelette source reste visible.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Marge positive",
          text: "Le contour extérieur s’éloigne de la zone et le trou se resserre.",
        }),
        Object.freeze({
          title: "Retrait négatif",
          text: "La frontière extérieure rentre tandis que les trous s’élargissent.",
        }),
        Object.freeze({
          title: "Disparition",
          text: "Quand les frontières se rencontrent, la région devient vide ; ce n’est pas une erreur de rendu.",
        }),
      ]),
    }),
    Object.freeze({
      id: "regions",
      number: "09",
      navTitle: "Régions Figma",
      navMeta: "Seau, pas fill-rule",
      kicker: "Fill par région",
      title: "Peindre une région du réseau",
      theoryTitle: "Une cellule, pas une règle globale",
      summary:
        "Figma n’expose pas fill-rule comme commande principale. On clique une région fermée du réseau. La même silhouette peut donc avoir un trou en nonzero et un trou en régions vides, avec deux interfaces différentes.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Réseau à boucles",
          text: "Plusieurs boucles partagent des arêtes et découpent des cellules : couronne, trou, lobe, chevauchement.",
        }),
        Object.freeze({
          title: "Seau",
          text: "Chaque région a son propre fill. Peindre le chevauchement ne change aucune fill-rule.",
        }),
        Object.freeze({
          title: "Pourquoi une autre UI",
          text: "evenodd vide le chevauchement (deux traversées). Le seau peut le remplir sans inverser un sous-chemin.",
        }),
      ]),
    }),
    Object.freeze({
      id: "builder",
      number: "10",
      navTitle: "Shape Builder",
      navMeta: "Cellules, pas Pathfinder",
      kicker: "Assemblage",
      title: "Sélectionner les cellules de l’arrangement",
      theoryTitle: "Un geste de cellules, pas une opération A ⊕ B",
      summary:
        "Pathfinder applique une opération globale à A et B. Shape Builder découpe d’abord l’arrangement, puis on garde, retire ou fusionne des cellules. Le résultat peut coïncider avec une intersection, mais le geste n’est pas le bouton Intersection.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Arrangement",
          text: "Deux rectangles qui se chevauchent produisent trois cellules : A seul, chevauchement, B seul.",
        }),
        Object.freeze({
          title: "Garder / retirer",
          text: "Un clic garde une cellule ; Alt-clic la retire. Rien n’est appliqué pendant le glisser.",
        }),
        Object.freeze({
          title: "Fusionner",
          text: "Glisser d’une cellule à sa voisine les unit en une seule région résultat. Ce n’est pas Unite de Pathfinder.",
        }),
      ]),
    }),
    Object.freeze({
      id: "compare",
      number: "11",
      navTitle: "Comparateur",
      navMeta: "Pathfinder, Figma, cellules",
      kicker: "Assemblage comparé",
      title: "Lire la même opération dans trois UI",
      theoryTitle: "Même silhouette, trois contrats",
      summary:
        "Unite, Minus, Intersect et Exclude existent chez Illustrator, Figma et Affinity. La géométrie peut coïncider ; le document change : Pathfinder consomme A et B, Figma crée un calque résultat, Shape Builder peint des cellules.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Pathfinder",
          text: "Une commande globale (Unite, Minus Front, Intersect, Exclude) remplace les objets sélectionnés.",
        }),
        Object.freeze({
          title: "Calque Figma",
          text: "Union, Subtract, Intersect, Exclude produisent un calque booléen ; A et B restent des enfants.",
        }),
        Object.freeze({
          title: "Affinity Geometry",
          text: "Add, Subtract, Intersect, Xor restent proches du Pathfinder : les objets sélectionnés sont consommés.",
        }),
      ]),
    }),
    Object.freeze({
      id: "readings",
      number: "12",
      navTitle: "Trois lectures",
      navMeta: "Trou, nonzero, régions",
      kicker: "Même trou",
      title: "Le même trou, trois lectures",
      theoryTitle: "Assembler, puis relire",
      summary:
        "Un anneau peut naître d’un geste Shape Builder, d’un winding nonzero opposé, ou d’une couronne Figma laissée vide au centre. La silhouette coïncide ; Join concatène des chemins, Unite fusionne des aires, Shape Builder sélectionne des cellules.",
      concepts: Object.freeze([
        Object.freeze({
          title: "Shape Builder",
          text: "Garder la couronne et retirer le trou produit l’anneau. Ce n’est pas Unite : aucune opération globale A ⊕ B.",
        }),
        Object.freeze({
          title: "nonzero",
          text: "Les sous-chemins opposés annulent le winding au centre. Le trou vient de la règle de fill, pas d’une jointure de chemins.",
        }),
        Object.freeze({
          title: "Régions Figma",
          text: "Peindre la couronne et laisser le trou vide. Merge unirait des régions déjà peintes ; ici on ne peint qu’une cellule.",
        }),
      ]),
    }),
  ]);

  const MODULE_BY_ID = new Map(MODULES.map((module) => [module.id, module]));

  const elements = {
    dialog: document.getElementById("academy-dialog"),
    openButton: document.getElementById("academy-button"),
    sessionButton: document.getElementById("academy-session-button"),
    closeButton: document.getElementById("academy-close-button"),
    resetProgressButton: document.getElementById("academy-reset-progress"),
    entryProgress: document.getElementById("academy-entry-progress"),
    overallProgress: document.getElementById("academy-overall-progress"),
    moduleList: document.getElementById("academy-module-list"),
    moduleKicker: document.getElementById("academy-module-kicker"),
    moduleTitle: document.getElementById("academy-module-title"),
    moduleIndex: document.getElementById("academy-module-index"),
    theoryKicker: document.getElementById("academy-theory-kicker"),
    theoryTitle: document.getElementById("academy-theory-title"),
    theorySummary: document.getElementById("academy-theory-summary"),
    conceptList: document.getElementById("academy-concept-list"),
    phaseButtons: Array.from(document.querySelectorAll("[data-academy-phase]")),
    toolbar: document.getElementById("academy-canvas-toolbar"),
    canvasFrame: document.getElementById("academy-canvas-frame"),
    canvas: document.getElementById("academy-canvas"),
    renderLayer: document.getElementById("academy-render-layer"),
    badge: document.getElementById("academy-canvas-badge"),
    controls: document.getElementById("academy-controls"),
    liveStatus: document.getElementById("academy-live-status"),
    liveReadout: document.getElementById("academy-live-readout"),
    challengeKicker: document.getElementById("academy-challenge-kicker"),
    challengeTitle: document.getElementById("academy-challenge-title"),
    challengeCopy: document.getElementById("academy-challenge-copy"),
    feedback: document.getElementById("academy-feedback"),
    resetModuleButton: document.getElementById("academy-reset-module"),
    primaryButton: document.getElementById("academy-primary-action"),
    nextButton: document.getElementById("academy-next-module"),
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function distance(a, b) {
    return Math.hypot((b.x || 0) - (a.x || 0), (b.y || 0) - (a.y || 0));
  }

  function round(value, precision = 1) {
    const factor = 10 ** precision;
    return Math.round(value * factor) / factor;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeVector(vector) {
    const length = Math.hypot(vector.x, vector.y) || 1;
    return { x: vector.x / length, y: vector.y / length, length };
  }

  function mirrorOpposite(anchor, moved, oppositeLength, mode) {
    if (mode === "none") return null;
    const vector = { x: moved.x - anchor.x, y: moved.y - anchor.y };
    if (mode === "angle-length") {
      return { x: anchor.x - vector.x, y: anchor.y - vector.y };
    }
    const normalized = normalizeVector(vector);
    return {
      x: anchor.x - normalized.x * oppositeLength,
      y: anchor.y - normalized.y * oppositeLength,
    };
  }

  function continuityInfo(anchor, left, right) {
    const incoming = normalizeVector({ x: anchor.x - left.x, y: anchor.y - left.y });
    const outgoing = normalizeVector({ x: right.x - anchor.x, y: right.y - anchor.y });
    const dot = clamp(incoming.x * outgoing.x + incoming.y * outgoing.y, -1, 1);
    const tangentError = (Math.acos(dot) * 180) / Math.PI;
    const lengthDifference = Math.abs(incoming.length - outgoing.length);
    const relativeDifference = lengthDifference / Math.max(1, incoming.length, outgoing.length);
    if (tangentError > 2) {
      return { id: "g0", label: "Cassure · G0", tangentError, lengthDifference, relativeDifference, g2: false };
    }
    if (relativeDifference <= 0.02) {
      return {
        id: "c1",
        label: "Symétrie locale · C1 · pas G2",
        tangentError,
        lengthDifference,
        relativeDifference,
        g2: false,
      };
    }
    return {
      id: "g1",
      label: "Tangente continue · G1 · pas G2",
      tangentError,
      lengthDifference,
      relativeDifference,
      g2: false,
    };
  }

  function academyMirrorCubics(lab) {
    const start = { x: 72, y: 370 };
    const end = { x: 688, y: 370 };
    return {
      left: [start, { x: 150, y: 215 }, lab.left, lab.anchor],
      right: [lab.anchor, lab.right, { x: 610, y: 225 }, end],
    };
  }

  function academyJunction(lab) {
    const Course = window.BezierCourseCore;
    const Geometry = window.BezierGeometryCore;
    const cubics = academyMirrorCubics(lab);
    if (Geometry?.junctionContinuity) return { cubics, ...Geometry.junctionContinuity(cubics.left, cubics.right) };
    if (Course?.junctionContinuity) return { cubics, ...Course.junctionContinuity(cubics.left, cubics.right) };
    return { cubics, g0: true, g1: false, c1: false, g2: false, leftKappa: 0, rightKappa: 0, kappaGap: Infinity };
  }

  function academyCubicPoint(points, t) {
    const [p0, p1, p2, p3] = points;
    const u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    };
  }

  function academyCombTeeth(points, scale, samples = 16) {
    const Course = window.BezierCourseCore;
    if (Course?.curvatureComb) return Course.curvatureComb(points, samples, scale);
    const Geometry = window.BezierGeometryCore;
    const teeth = [];
    for (let index = 0; index <= samples; index += 1) {
      const t = index / samples;
      const base = academyCubicPoint(points, t);
      const kappa = Geometry?.signedCurvature ? Geometry.signedCurvature(points, t) : 0;
      const d1 = Geometry?.cubicFirstDerivative ? Geometry.cubicFirstDerivative(points, t) : { x: 1, y: 0 };
      const length = Math.hypot(d1.x, d1.y) || 1;
      const normal = { x: -d1.y / length, y: d1.x / length };
      teeth.push({ base, tip: { x: base.x + normal.x * kappa * scale, y: base.y + normal.y * kappa * scale }, kappa });
    }
    return teeth;
  }

  function miterRatio(angleDegrees) {
    const radians = (clamp(Number(angleDegrees) || 0, 0.1, 179.9) * Math.PI) / 180;
    return 1 / Math.sin(radians / 2);
  }

  function pointToSegmentDistance(point, start, end) {
    const vx = end.x - start.x;
    const vy = end.y - start.y;
    const lengthSquared = vx * vx + vy * vy;
    if (!lengthSquared) return distance(point, start);
    const t = clamp(((point.x - start.x) * vx + (point.y - start.y) * vy) / lengthSquared, 0, 1);
    const projection = { x: start.x + vx * t, y: start.y + vy * t };
    return distance(point, projection);
  }

  function rdpSimplify(points, epsilon) {
    if (!Array.isArray(points) || points.length <= 2) return clone(points || []);
    let maxDistance = 0;
    let splitIndex = 0;
    const start = points[0];
    const end = points[points.length - 1];
    for (let index = 1; index < points.length - 1; index += 1) {
      const currentDistance = pointToSegmentDistance(points[index], start, end);
      if (currentDistance > maxDistance) {
        maxDistance = currentDistance;
        splitIndex = index;
      }
    }
    if (maxDistance <= epsilon) return [clone(start), clone(end)];
    const left = rdpSimplify(points.slice(0, splitIndex + 1), epsilon);
    const right = rdpSimplify(points.slice(splitIndex), epsilon);
    return left.slice(0, -1).concat(right);
  }

  function polylineDeviation(original, simplified) {
    if (!Array.isArray(original) || !Array.isArray(simplified) || simplified.length < 2) {
      return { mean: Infinity, max: Infinity, distances: [] };
    }
    const distances = original.map((point) => {
      let nearest = Infinity;
      for (let index = 0; index < simplified.length - 1; index += 1) {
        nearest = Math.min(nearest, pointToSegmentDistance(point, simplified[index], simplified[index + 1]));
      }
      return nearest;
    });
    return {
      mean: distances.reduce((sum, value) => sum + value, 0) / Math.max(1, distances.length),
      max: Math.max(...distances),
      distances,
    };
  }

  function compoundHoleVisible(rule, direction, closed = true) {
    if (!closed) return false;
    if (rule === "evenodd") return true;
    return direction === "opposite";
  }

  const COMPOUND_OUTER = Object.freeze([
    Object.freeze({ x: 145, y: 105 }),
    Object.freeze({ x: 615, y: 105 }),
    Object.freeze({ x: 615, y: 420 }),
    Object.freeze({ x: 145, y: 420 }),
  ]);
  const COMPOUND_INNER_SAME = Object.freeze([
    Object.freeze({ x: 270, y: 195 }),
    Object.freeze({ x: 490, y: 195 }),
    Object.freeze({ x: 490, y: 330 }),
    Object.freeze({ x: 270, y: 330 }),
  ]);
  const COMPOUND_INNER_OPPOSITE = Object.freeze([
    Object.freeze({ x: 270, y: 195 }),
    Object.freeze({ x: 270, y: 330 }),
    Object.freeze({ x: 490, y: 330 }),
    Object.freeze({ x: 490, y: 195 }),
  ]);
  const COMPOUND_ISLAND = Object.freeze([
    Object.freeze({ x: 330, y: 230 }),
    Object.freeze({ x: 430, y: 230 }),
    Object.freeze({ x: 430, y: 295 }),
    Object.freeze({ x: 330, y: 295 }),
  ]);

  function compoundProbePoint(probe, island = false) {
    if (probe === "outside") return { x: 80, y: 70 };
    if (probe === "island") return { x: 380, y: 262 };
    return island ? { x: 300, y: 262 } : { x: 380, y: 262 };
  }

  function compoundPolygons(direction, closed = true, island = false) {
    const polygons = [COMPOUND_OUTER];
    if (closed) polygons.push(direction === "same" ? COMPOUND_INNER_SAME : COMPOUND_INNER_OPPOSITE);
    if (island) polygons.push(COMPOUND_ISLAND);
    return polygons;
  }

  function isLeftOfEdge(a, b, point) {
    return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
  }

  function polygonWinding(points, origin) {
    let winding = 0;
    for (let index = 0; index < points.length; index += 1) {
      const a = points[index];
      const b = points[(index + 1) % points.length];
      if (a.y <= origin.y) {
        if (b.y > origin.y && isLeftOfEdge(a, b, origin) > 0) winding += 1;
      } else if (b.y <= origin.y && isLeftOfEdge(a, b, origin) < 0) {
        winding -= 1;
      }
    }
    return winding;
  }

  function polygonRayHits(points, origin) {
    const hits = [];
    for (let index = 0; index < points.length; index += 1) {
      const a = points[index];
      const b = points[(index + 1) % points.length];
      if (a.y === b.y) continue;
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      if (origin.y < minY || origin.y >= maxY) continue;
      const t = (origin.y - a.y) / (b.y - a.y);
      const x = a.x + t * (b.x - a.x);
      if (x > origin.x) hits.push({ x, y: origin.y });
    }
    return hits;
  }

  function compoundWindingReport(rule, direction, closed = true, island = false, probe = "hole") {
    const safeProbe = probe === "island" && !island ? "hole" : probe;
    const origin = compoundProbePoint(safeProbe, island);
    const polygons = compoundPolygons(direction, closed, island);
    const winding = polygons.reduce((sum, points) => sum + polygonWinding(points, origin), 0);
    const hits = polygons.flatMap((points) => polygonRayHits(points, origin));
    const filled = rule === "evenodd" ? hits.length % 2 === 1 : winding !== 0;
    return { origin, winding, crossings: hits.length, hits, filled, probe: safeProbe };
  }

  function strokeAlignEffective(closed, reference, align = "center") {
    if (!closed) return "center";
    if (reference !== "figma") return "center";
    return align === "inside" || align === "outside" ? align : "center";
  }

  const FIGMA_LOOP_OUTER = Object.freeze([
    Object.freeze({ x: 140, y: 90 }),
    Object.freeze({ x: 480, y: 90 }),
    Object.freeze({ x: 480, y: 410 }),
    Object.freeze({ x: 140, y: 410 }),
  ]);
  const FIGMA_LOOP_HOLE = Object.freeze([
    Object.freeze({ x: 220, y: 170 }),
    Object.freeze({ x: 400, y: 170 }),
    Object.freeze({ x: 400, y: 330 }),
    Object.freeze({ x: 220, y: 330 }),
  ]);
  const FIGMA_LOOP_LOBE = Object.freeze([
    Object.freeze({ x: 400, y: 150 }),
    Object.freeze({ x: 640, y: 150 }),
    Object.freeze({ x: 640, y: 370 }),
    Object.freeze({ x: 400, y: 370 }),
  ]);

  function pointInPolygon(points, origin) {
    let inside = false;
    for (let index = 0; index < points.length; index += 1) {
      const a = points[index];
      const b = points[(index + 1) % points.length];
      const intersects =
        a.y > origin.y !== b.y > origin.y && origin.x < ((b.x - a.x) * (origin.y - a.y)) / (b.y - a.y) + a.x;
      if (intersects) inside = !inside;
    }
    return inside;
  }

  function polygonPath(points) {
    return `M ${points.map((point) => `${point.x} ${point.y}`).join(" L ")} Z`;
  }

  function figmaNetworkFaces() {
    return Object.freeze([
      Object.freeze({
        id: "trou",
        label: "Trou",
        kind: "hole",
        evenoddFilled: false,
        d: polygonPath(FIGMA_LOOP_HOLE),
        contains(point) {
          return pointInPolygon(FIGMA_LOOP_HOLE, point);
        },
      }),
      Object.freeze({
        id: "chevauchement",
        label: "Chevauchement",
        kind: "overlap",
        evenoddFilled: false,
        d: "M 400 150 H 480 V 370 H 400 Z",
        contains(point) {
          return pointInPolygon(FIGMA_LOOP_OUTER, point) && pointInPolygon(FIGMA_LOOP_LOBE, point);
        },
      }),
      Object.freeze({
        id: "lobe",
        label: "Lobe",
        kind: "loop",
        evenoddFilled: true,
        d: "M 480 150 H 640 V 370 H 480 Z",
        contains(point) {
          return pointInPolygon(FIGMA_LOOP_LOBE, point) && !pointInPolygon(FIGMA_LOOP_OUTER, point);
        },
      }),
      Object.freeze({
        id: "couronne",
        label: "Couronne",
        kind: "ring",
        evenoddFilled: true,
        d: "M 140 90 H 480 V 150 H 400 V 170 H 220 V 330 H 400 V 370 H 480 V 410 H 140 Z",
        contains(point) {
          return (
            pointInPolygon(FIGMA_LOOP_OUTER, point) &&
            !pointInPolygon(FIGMA_LOOP_HOLE, point) &&
            !pointInPolygon(FIGMA_LOOP_LOBE, point)
          );
        },
      }),
    ]);
  }

  function figmaRegionAtPoint(point) {
    return figmaNetworkFaces().find((face) => face.contains(point)) || null;
  }

  function figmaPaintsMatchNonzeroHole(paints = {}) {
    return Boolean(paints.couronne) && !paints.trou;
  }

  function figmaNetworkSvgPath() {
    return `${polygonPath(FIGMA_LOOP_OUTER)} ${polygonPath(FIGMA_LOOP_HOLE)} ${polygonPath(FIGMA_LOOP_LOBE)}`;
  }

  const BUILDER_A_ONLY = Object.freeze([
    { x: 100, y: 140 },
    { x: 300, y: 140 },
    { x: 300, y: 330 },
    { x: 410, y: 330 },
    { x: 410, y: 390 },
    { x: 100, y: 390 },
  ]);
  const BUILDER_OVERLAP = Object.freeze([
    { x: 300, y: 140 },
    { x: 410, y: 140 },
    { x: 410, y: 330 },
    { x: 300, y: 330 },
  ]);
  const BUILDER_B_ONLY = Object.freeze([
    { x: 300, y: 90 },
    { x: 660, y: 90 },
    { x: 660, y: 330 },
    { x: 410, y: 330 },
    { x: 410, y: 140 },
    { x: 300, y: 140 },
  ]);

  function shapeBuilderCells() {
    return Object.freeze([
      Object.freeze({
        id: "a-only",
        label: "A seul",
        adjacent: Object.freeze(["overlap"]),
        d: polygonPath(BUILDER_A_ONLY),
        contains(point) {
          return pointInPolygon(BUILDER_A_ONLY, point);
        },
      }),
      Object.freeze({
        id: "overlap",
        label: "Chevauchement",
        adjacent: Object.freeze(["a-only", "b-only"]),
        d: polygonPath(BUILDER_OVERLAP),
        contains(point) {
          return pointInPolygon(BUILDER_OVERLAP, point);
        },
      }),
      Object.freeze({
        id: "b-only",
        label: "B seul",
        adjacent: Object.freeze(["overlap"]),
        d: polygonPath(BUILDER_B_ONLY),
        contains(point) {
          return pointInPolygon(BUILDER_B_ONLY, point);
        },
      }),
    ]);
  }

  function shapeBuilderCellAtPoint(point) {
    return shapeBuilderCells().find((cell) => cell.contains(point)) || null;
  }

  function shapeBuilderAreAdjacent(firstId, secondId) {
    const cell = shapeBuilderCells().find((item) => item.id === firstId);
    return Boolean(cell?.adjacent.includes(secondId));
  }

  function shapeBuilderMergeChain(ids = []) {
    if (ids.length < 2) return false;
    return ids.every((id, index) => index === 0 || shapeBuilderAreAdjacent(ids[index - 1], id));
  }

  function shapeBuilderNormalizeGroups(kept = [], groups = []) {
    const keptSet = new Set(kept);
    const used = new Set();
    const normalized = [];
    groups.forEach((group) => {
      const cells = group.filter((id) => keptSet.has(id) && !used.has(id));
      if (!cells.length) return;
      cells.forEach((id) => used.add(id));
      normalized.push(cells.slice());
    });
    kept.forEach((id) => {
      if (!used.has(id)) normalized.push([id]);
    });
    return normalized;
  }

  function shapeBuilderGroupEquivalent(cells = []) {
    const set = new Set(cells);
    const hasA = set.has("a-only");
    const hasB = set.has("b-only");
    const hasOverlap = set.has("overlap");
    if (hasA && hasB && hasOverlap) return "or";
    if (hasA && hasOverlap) return "a";
    if (hasB && hasOverlap) return "b";
    if (hasA && hasB) return "xor";
    if (hasOverlap) return "and";
    if (hasA) return "not";
    if (hasB) return "not-ba";
    return "empty";
  }

  function shapeBuilderPracticeReady(lab = {}) {
    const kept = lab.kept || [];
    return Boolean(lab.applied && kept.length === 1 && kept[0] === "overlap" && lab.regions?.length === 1);
  }

  function compareAssemblyReadings(operation) {
    const table = {
      or: Object.freeze({
        operation: "or",
        regions: 1,
        pathfinder: Object.freeze({ command: "Unite", consumes: true }),
        figma: Object.freeze({ command: "Union", resultLayer: true }),
        affinity: Object.freeze({ command: "Add", consumes: true }),
        builder: Object.freeze({ kept: Object.freeze(["a-only", "overlap", "b-only"]), merged: true }),
      }),
      not: Object.freeze({
        operation: "not",
        regions: 1,
        pathfinder: Object.freeze({ command: "Minus Front", consumes: true }),
        figma: Object.freeze({ command: "Subtract", resultLayer: true }),
        affinity: Object.freeze({ command: "Subtract", consumes: true }),
        builder: Object.freeze({ kept: Object.freeze(["a-only"]), merged: false }),
      }),
      and: Object.freeze({
        operation: "and",
        regions: 1,
        pathfinder: Object.freeze({ command: "Intersect", consumes: true }),
        figma: Object.freeze({ command: "Intersect", resultLayer: true }),
        affinity: Object.freeze({ command: "Intersect", consumes: true }),
        builder: Object.freeze({ kept: Object.freeze(["overlap"]), merged: false }),
      }),
      xor: Object.freeze({
        operation: "xor",
        regions: 2,
        pathfinder: Object.freeze({ command: "Exclude", consumes: true }),
        figma: Object.freeze({ command: "Exclude", resultLayer: true }),
        affinity: Object.freeze({ command: "Xor", consumes: true }),
        builder: Object.freeze({ kept: Object.freeze(["a-only", "b-only"]), merged: false }),
      }),
    };
    return table[operation] || null;
  }

  function comparePracticeReady(lab = {}) {
    return Boolean(lab.operation === "and" && lab.regions?.length === 1 && !lab.pending);
  }

  function compareMasterReady(lab = {}) {
    return Boolean(lab.operation === "xor" && lab.regions?.length === 2 && lab.identified === "figma" && !lab.pending);
  }

  function joinUniteMergeCards() {
    return Object.freeze([
      Object.freeze({
        id: "join",
        label: "Join",
        layer: "chemin",
        meaning: "Concaténer deux extrémités ouvertes. Un seul tracé, pas une aire.",
      }),
      Object.freeze({
        id: "unite",
        label: "Unite",
        layer: "aire",
        meaning: "Fusionner les aires de A et B (Pathfinder). Les objets sont consommés.",
      }),
      Object.freeze({
        id: "merge",
        label: "Merge",
        layer: "région",
        meaning: "Fusionner des régions Figma déjà peintes. Ce n’est ni Join ni Unite.",
      }),
    ]);
  }

  function joinUniteMergeCard(id) {
    return joinUniteMergeCards().find((card) => card.id === id) || joinUniteMergeCards()[0];
  }

  function holeBuilderCells() {
    return Object.freeze([
      Object.freeze({
        id: "couronne",
        label: "Couronne",
        d: `${polygonPath(FIGMA_LOOP_OUTER)} ${polygonPath(FIGMA_LOOP_HOLE)}`,
        fillRule: "evenodd",
        contains(point) {
          return pointInPolygon(FIGMA_LOOP_OUTER, point) && !pointInPolygon(FIGMA_LOOP_HOLE, point);
        },
      }),
      Object.freeze({
        id: "trou",
        label: "Trou",
        d: polygonPath(FIGMA_LOOP_HOLE),
        contains(point) {
          return pointInPolygon(FIGMA_LOOP_HOLE, point);
        },
      }),
    ]);
  }

  function holeBuilderCellAtPoint(point) {
    return holeBuilderCells().find((cell) => cell.contains(point)) || null;
  }

  function holeReadingCards() {
    return Object.freeze([
      Object.freeze({
        id: "builder",
        label: "Shape Builder",
        layer: "cellule",
        meaning: "Garder la couronne, retirer le trou, puis appliquer.",
      }),
      Object.freeze({
        id: "nonzero",
        label: "nonzero",
        layer: "aire",
        meaning: "Sous-chemins opposés : le winding du trou s’annule.",
      }),
      Object.freeze({
        id: "regions",
        label: "Régions Figma",
        layer: "région",
        meaning: "Peindre la couronne, laisser le trou vide.",
      }),
    ]);
  }

  function holeReadingCard(id) {
    return holeReadingCards().find((card) => card.id === id) || holeReadingCards()[0];
  }

  function holeAssembledRegions(kept = []) {
    const set = new Set(kept);
    if (set.has("couronne") && !set.has("trou")) {
      return Object.freeze([
        { pathData: `${polygonPath(FIGMA_LOOP_OUTER)} ${polygonPath(FIGMA_LOOP_HOLE)}`, holes: 1 },
      ]);
    }
    if (set.has("couronne") && set.has("trou")) {
      return Object.freeze([{ pathData: polygonPath(FIGMA_LOOP_OUTER), holes: 0 }]);
    }
    if (set.has("trou")) {
      return Object.freeze([{ pathData: polygonPath(FIGMA_LOOP_HOLE), holes: 0 }]);
    }
    return Object.freeze([]);
  }

  function holeBuilderReady(lab = {}) {
    const kept = new Set(lab.kept || []);
    return Boolean(
      lab.applied &&
      kept.has("couronne") &&
      !kept.has("trou") &&
      lab.regions?.length === 1 &&
      lab.regions[0].holes === 1,
    );
  }

  function holePracticeReady(lab = {}) {
    return holeBuilderReady(lab);
  }

  function holeMasterReady(lab = {}) {
    return Boolean(holeBuilderReady(lab) && lab.identified?.nonzero && lab.identified?.regions);
  }

  function shapeBuilderMasterReady(lab = {}) {
    const kept = new Set(lab.kept || []);
    const merged = shapeBuilderNormalizeGroups(lab.kept, lab.groups).some(
      (group) => group.includes("a-only") && group.includes("overlap"),
    );
    return Boolean(
      lab.applied &&
      kept.has("a-only") &&
      kept.has("overlap") &&
      !kept.has("b-only") &&
      merged &&
      lab.regions?.length === 1,
    );
  }

  function orientPathForJoin(path, endpoint, wantsEnd) {
    const points = clone(path.points);
    const selectedIsEnd = endpoint === "end";
    if (selectedIsEnd !== wantsEnd) points.reverse();
    return points;
  }

  function joinOpenPaths(pathA, endpointA, pathB, endpointB) {
    const first = orientPathForJoin(pathA, endpointA, true);
    const second = orientPathForJoin(pathB, endpointB, false);
    return {
      id: `${pathA.id}-${pathB.id}`,
      points: first.concat(second),
      closed: false,
    };
  }

  window.BezierAcademyCore = Object.freeze({
    mirrorOpposite,
    continuityInfo,
    academyMirrorCubics,
    academyJunction,
    miterRatio,
    pointToSegmentDistance,
    rdpSimplify,
    polylineDeviation,
    compoundHoleVisible,
    compoundWindingReport,
    strokeAlignEffective,
    pointInPolygon,
    figmaNetworkFaces,
    figmaRegionAtPoint,
    figmaPaintsMatchNonzeroHole,
    figmaNetworkSvgPath,
    shapeBuilderCells,
    shapeBuilderCellAtPoint,
    shapeBuilderAreAdjacent,
    shapeBuilderMergeChain,
    shapeBuilderNormalizeGroups,
    shapeBuilderGroupEquivalent,
    shapeBuilderPracticeReady,
    shapeBuilderMasterReady,
    compareAssemblyReadings,
    comparePracticeReady,
    compareMasterReady,
    joinUniteMergeCards,
    joinUniteMergeCard,
    holeBuilderCells,
    holeBuilderCellAtPoint,
    holeReadingCards,
    holeReadingCard,
    holeAssembledRegions,
    holeBuilderReady,
    holePracticeReady,
    holeMasterReady,
    joinOpenPaths,
  });

  if (!elements.dialog || !elements.canvas || !elements.renderLayer) return;

  function emptyProgress() {
    return Object.fromEntries(
      MODULES.map((module) => [
        module.id,
        {
          understand: false,
          practice: false,
          master: false,
          attempts: 0,
          lastResult: null,
        },
      ]),
    );
  }

  function loadStoredState() {
    const fallback = { moduleId: MODULES[0].id, phase: "understand", progress: emptyProgress() };
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!parsed || typeof parsed !== "object") return fallback;
      const progress = emptyProgress();
      MODULES.forEach((module) => {
        PHASES.forEach((phase) => {
          progress[module.id][phase] = Boolean(parsed.progress?.[module.id]?.[phase]);
        });
        progress[module.id].attempts = Math.max(0, Math.trunc(Number(parsed.progress?.[module.id]?.attempts) || 0));
        progress[module.id].lastResult =
          parsed.progress?.[module.id]?.lastResult && typeof parsed.progress[module.id].lastResult === "object"
            ? clone(parsed.progress[module.id].lastResult)
            : null;
      });
      return {
        moduleId: MODULE_BY_ID.has(parsed.moduleId) ? parsed.moduleId : fallback.moduleId,
        phase: PHASES.includes(parsed.phase) ? parsed.phase : fallback.phase,
        progress,
      };
    } catch (_error) {
      return fallback;
    }
  }

  const stored = loadStoredState();
  const state = {
    moduleId: stored.moduleId,
    phase: stored.phase,
    progress: stored.progress,
    lab: null,
    feedback: null,
    drag: null,
    interactionFrame: 0,
    recommendation: null,
  };

  let returnFocusElement = null;
  let academyWorker = null;
  let academyWorkerRequestToken = 0;

  const SIMPLIFY_ORIGINAL = Object.freeze([
    { x: 70, y: 360 },
    { x: 110, y: 352 },
    { x: 150, y: 330 },
    { x: 190, y: 300 },
    { x: 230, y: 250 },
    { x: 270, y: 215 },
    { x: 310, y: 205 },
    { x: 350, y: 210 },
    { x: 390, y: 245 },
    { x: 430, y: 285 },
    { x: 470, y: 310 },
    { x: 510, y: 320 },
    { x: 550, y: 305 },
    { x: 590, y: 275 },
    { x: 630, y: 250 },
    { x: 690, y: 245 },
  ]);

  let persistWarned = false;

  function saveStoredState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          moduleId: state.moduleId,
          phase: state.phase,
          progress: state.progress,
        }),
      );
      return true;
    } catch (_error) {
      if (!persistWarned) {
        persistWarned = true;
        window.BezierLab?.notify?.(
          "Progression de l’Académie non enregistrée",
          "Le stockage du navigateur est plein ou indisponible. L’état reste affiché ici, mais il peut disparaître au rechargement.",
          "error",
        );
      }
      return false;
    }
  }

  function createMirrorState(phase) {
    const mode = phase === "practice" ? "none" : phase === "master" ? "angle" : "angle";
    return {
      mode,
      anchor: { x: 380, y: 272 },
      left: { x: 258, y: 360 },
      right: { x: 535, y: 160 },
      showTangent: true,
      showComb: false,
      lastMoved: "right",
    };
  }

  function createTopologyState(phase) {
    if (phase === "master") {
      return {
        paths: [
          {
            id: "diamond",
            points: [
              { x: 220, y: 330 },
              { x: 380, y: 145 },
              { x: 540, y: 330 },
              { x: 380, y: 430 },
            ],
            closed: true,
          },
        ],
        branches: [],
        selectedEndpoints: [],
        selectedNode: null,
        lastOperation: null,
        verb: "join",
      };
    }
    return {
      paths: [
        {
          id: "a",
          points: [
            { x: 90, y: 335 },
            { x: 190, y: 190 },
            { x: 315, y: 270 },
          ],
          closed: false,
        },
        {
          id: "b",
          points: [
            { x: 445, y: 270 },
            { x: 565, y: 165 },
            { x: 675, y: 335 },
          ],
          closed: false,
        },
      ],
      branches: [],
      selectedEndpoints: [],
      selectedNode: null,
      lastOperation: null,
      verb: "join",
    };
  }

  function createStrokeState(phase) {
    if (phase === "practice") {
      return {
        reference: "svg",
        join: "miter",
        cap: "butt",
        angle: 22,
        width: 38,
        limit: 10,
        figmaThreshold: 60,
        skeleton: true,
        closed: false,
        align: "center",
      };
    }
    if (phase === "master") {
      return {
        reference: "figma",
        join: "miter",
        cap: "butt",
        angle: 48,
        width: 38,
        limit: 4,
        figmaThreshold: 30,
        skeleton: true,
        closed: false,
        align: "center",
      };
    }
    return {
      reference: "svg",
      join: "miter",
      cap: "butt",
      angle: 34,
      width: 38,
      limit: 4,
      figmaThreshold: 60,
      skeleton: true,
      closed: true,
      align: "center",
    };
  }

  function createSimplifyState(phase) {
    const epsilon = phase === "practice" ? 2 : phase === "master" ? 8 : 6;
    return {
      epsilon,
      points: rdpSimplify(SIMPLIFY_ORIGINAL, epsilon),
      candidateIndex: null,
      preview: false,
      manual: false,
    };
  }

  function createCompoundState(phase) {
    if (phase === "practice") return { rule: "nonzero", direction: "same", closed: true, island: false, probe: "hole" };
    if (phase === "master")
      return { rule: "nonzero", direction: "opposite", closed: true, island: false, probe: "hole" };
    return { rule: "nonzero", direction: "same", closed: true, island: false, probe: "hole" };
  }

  function createIntersectionState(phase) {
    return { branchY: phase === "master" ? 150 : 430 };
  }

  function createBooleanState(phase) {
    return {
      operation: phase === "master" ? "or" : phase === "practice" ? "or" : "and",
      pending: false,
      pendingToken: null,
      error: null,
      regions: null,
      resultInfo: null,
    };
  }

  function createOffsetState(phase) {
    return {
      distance: phase === "master" ? -4 : phase === "practice" ? -10 : 12,
      pending: false,
      pendingToken: null,
      error: null,
      regions: null,
    };
  }

  function emptyRegionPaints() {
    return { couronne: false, trou: false, lobe: false, chevauchement: false };
  }

  function createCompareState(phase) {
    return {
      operation: phase === "master" ? "or" : "or",
      identified: null,
      pending: false,
      pendingToken: null,
      error: null,
      regions: null,
    };
  }

  function createReadingsState(_phase) {
    return {
      kept: [],
      selected: "couronne",
      tool: "keep",
      applied: false,
      preview: false,
      regions: null,
      identified: { nonzero: false, regions: false },
      reading: "builder",
    };
  }

  function createBuilderState(phase) {
    return {
      kept: [],
      groups: [],
      selected: phase === "master" ? "a-only" : "overlap",
      tool: "keep",
      applied: false,
      preview: false,
      pending: false,
      pendingToken: null,
      error: null,
      regions: null,
    };
  }

  function createRegionState(phase) {
    if (phase === "practice") {
      return { paints: emptyRegionPaints(), selected: "couronne", tool: "paint", svgRule: "evenodd" };
    }
    if (phase === "master") {
      return {
        paints: { couronne: true, trou: false, lobe: true, chevauchement: false },
        selected: "chevauchement",
        tool: "paint",
        svgRule: "evenodd",
      };
    }
    return {
      paints: { couronne: true, trou: false, lobe: true, chevauchement: false },
      selected: "couronne",
      tool: "paint",
      svgRule: "evenodd",
    };
  }

  function academyIsOpen() {
    return document.documentElement.dataset.academy === "true";
  }

  function cancelInteractionFrame() {
    if (!state.interactionFrame) return;
    cancelAnimationFrame(state.interactionFrame);
    state.interactionFrame = 0;
  }

  function scheduleInteractionRender(moduleId, render) {
    if (state.interactionFrame) return;
    state.interactionFrame = requestAnimationFrame(() => {
      state.interactionFrame = 0;
      if (!academyIsOpen() || state.moduleId !== moduleId) return;
      if (window.BezierPerf?.measure) window.BezierPerf.measure("academy.interaction", render);
      else render();
    });
  }

  function resetLab() {
    cancelInteractionFrame();
    if (state.lab?.pending) closeAcademyWorker();
    if (state.drag?.pointerId != null) {
      try {
        elements.canvas.releasePointerCapture?.(state.drag.pointerId);
      } catch (_error) {}
    }
    state.feedback = null;
    state.drag = null;
    if (state.moduleId === "mirrors") state.lab = createMirrorState(state.phase);
    else if (state.moduleId === "topology") state.lab = createTopologyState(state.phase);
    else if (state.moduleId === "strokes") state.lab = createStrokeState(state.phase);
    else if (state.moduleId === "simplify") state.lab = createSimplifyState(state.phase);
    else if (state.moduleId === "compound") state.lab = createCompoundState(state.phase);
    else if (state.moduleId === "intersections") state.lab = createIntersectionState(state.phase);
    else if (state.moduleId === "booleans") state.lab = createBooleanState(state.phase);
    else if (state.moduleId === "regions") state.lab = createRegionState(state.phase);
    else if (state.moduleId === "builder") state.lab = createBuilderState(state.phase);
    else if (state.moduleId === "compare") state.lab = createCompareState(state.phase);
    else if (state.moduleId === "readings") state.lab = createReadingsState(state.phase);
    else state.lab = createOffsetState(state.phase);
  }

  function svgElement(tagName, attributes = {}, parent = elements.renderLayer) {
    const node = document.createElementNS(SVG_NS, tagName);
    Object.entries(attributes).forEach(([name, value]) => {
      if (name === "text") node.textContent = String(value);
      else if (value !== null && value !== undefined) node.setAttribute(name, String(value));
    });
    parent?.appendChild(node);
    return node;
  }

  function moduleDefinition() {
    return MODULE_BY_ID.get(state.moduleId) || MODULES[0];
  }

  function moduleProgress(moduleId = state.moduleId) {
    return (
      state.progress[moduleId] || { understand: false, practice: false, master: false, attempts: 0, lastResult: null }
    );
  }

  function masteredCount() {
    return MODULES.filter((module) => moduleProgress(module.id).master).length;
  }

  function renderModuleNavigation() {
    elements.moduleList.replaceChildren();
    MODULES.forEach((module) => {
      const progress = moduleProgress(module.id);
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.academyModule = module.id;
      button.className = "academy-module-button";
      if (state.moduleId === module.id) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      if (state.moduleId === module.id) button.classList.add("is-active");
      if (progress.master) button.classList.add("is-complete");
      else if (progress.understand || progress.practice) button.classList.add("is-started");
      const stateLabel = progress.master
        ? "Maîtrisé"
        : progress.understand || progress.practice
          ? "En cours"
          : "Non commencé";
      button.innerHTML = `<span class="academy-nav-number">${escapeHtml(module.number)}</span><span class="academy-nav-copy"><strong>${escapeHtml(module.navTitle)}</strong><small>${escapeHtml(module.navMeta)}</small></span><span class="academy-nav-state" aria-label="${escapeHtml(stateLabel)}">${progress.master ? "✓" : progress.understand || progress.practice ? "•" : ""}</span>`;
      button.addEventListener("click", () => selectModule(module.id));
      item.appendChild(button);
      elements.moduleList.appendChild(item);
    });
  }

  function renderProgress() {
    const mastered = masteredCount();
    if (elements.entryProgress) elements.entryProgress.textContent = `${mastered} / ${MODULES.length}`;
    if (elements.overallProgress) {
      const strong = elements.overallProgress.querySelector("strong");
      const label = elements.overallProgress.querySelector("span");
      if (strong) strong.textContent = String(mastered);
      if (label) label.textContent = `/ ${MODULES.length} maîtrisé${mastered > 1 ? "s" : ""}`;
      elements.overallProgress.dataset.complete = String(mastered === MODULES.length);
    }
  }

  function renderTheory() {
    const module = moduleDefinition();
    elements.moduleKicker.textContent = `${module.number} · ${module.kicker}`;
    elements.moduleTitle.textContent = module.title;
    elements.moduleIndex.textContent = module.number;
    elements.theoryKicker.textContent = module.kicker;
    elements.theoryTitle.textContent = module.theoryTitle;
    elements.theorySummary.textContent = module.summary;
    elements.conceptList.replaceChildren();
    module.concepts.forEach((concept, index) => {
      const article = document.createElement("article");
      article.innerHTML = `<span>${String(index + 1).padStart(2, "0")}</span><div><strong>${escapeHtml(concept.title)}</strong><p>${escapeHtml(concept.text)}</p></div>`;
      elements.conceptList.appendChild(article);
    });
  }

  function renderPhases() {
    elements.phaseButtons.forEach((button) => {
      const active = button.dataset.academyPhase === state.phase;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
      const complete = Boolean(moduleProgress()[button.dataset.academyPhase]);
      button.classList.toggle("is-complete", complete);
    });
  }

  function setReadout(status, entries) {
    elements.liveStatus.textContent = status;
    elements.liveStatus.dataset.tone =
      status.toLowerCase().includes("cassure") || status.toLowerCase().includes("rempli") ? "warning" : "neutral";
    elements.liveReadout.replaceChildren();
    entries.forEach(([term, value]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = term;
      dd.textContent = value;
      row.append(dt, dd);
      elements.liveReadout.appendChild(row);
    });
  }

  function challengeDefinition() {
    const phase = state.phase;
    if (phase === "understand") {
      const copy = {
        mirrors:
          "Déplacez les deux poignées et comparez Aucun, Angle puis Angle + longueur. Affichez le peigne : G1 aligne les dents, G2 les ferait coincider. C1 local ne prétend pas G2.",
        topology:
          "Sélectionnez les extrémités et testez Joindre, Reprendre, Fermer, Ouvrir, Inverser et Brancher. Comparez Join, Unite et Merge : concaténer un chemin n’est pas fusionner une aire ni une région.",
        strokes:
          "Fermez le contour pour comparer l’alignement centré, intérieur et extérieur. Un chemin ouvert n’a pas d’intérieur ; SVG/Ai restent centrés. L’alignement clippe la peinture, il ne décale pas le chemin.",
        simplify:
          "Faites varier la tolérance, sélectionnez un nœud et prévisualisez sa suppression. L’écart maximal reste visible en permanence.",
        compound:
          "Inversez le sous-chemin intérieur, alternez nonzero/evenodd, puis placez un îlot dans le trou. Le rayon de winding lit le calcul au clavier. Ouvrez le contour intérieur : SVG fermerait implicitement, le labo exige une fermeture.",
        intersections:
          "Déplacez la branche jaune : observez le croisement apparaître, ses deux segments et leurs paramètres t, puis disparaître.",
        booleans:
          "Comparez les quatre opérations. A et B restent dessinées ; la zone colorée R et le nombre de régions changent.",
        offsets:
          "Faites varier la distance signée. Comparez le squelette source, la marge, le retrait, le trou et l’état où toute région disparaît.",
        regions:
          "Cliquez une cellule ou utilisez la liste. Comparez le seau Figma à la lecture SVG evenodd/nonzero : ce n’est pas une fill-rule globale.",
        builder:
          "Gardez, retirez ou fusionnez les trois cellules. Pathfinder n’a pas de bouton ici : l’arrangement se sélectionne, puis Aperçu et Appliquer.",
        compare:
          "Changez d’opération. Les trois cartes relisent la même géométrie : Pathfinder consomme, Figma garde un calque, Shape Builder peint des cellules. Affinity Geometry est noté à part.",
        readings:
          "Gardez la couronne, retirez le trou, puis appliquez. Relisez le même anneau en nonzero (winding opposé) et en régions Figma (couronne peinte). Ce n’est ni Join ni Unite.",
      };
      return { kicker: "Comprendre", title: "Explorez le laboratoire", copy: copy[state.moduleId] };
    }
    if (state.moduleId === "mirrors") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Tangente continue, longueurs libres",
            copy: "Choisissez le mode qui garde les poignées colinéaires tout en autorisant deux longueurs différentes.",
          }
        : {
            kicker: "Maîtriser",
            title: "Symétrie locale, pas G2",
            copy: "Obtenez des poignées exactement opposées et de même longueur. C’est C1 local : le peigne saute encore, ce n’est pas G2.",
          };
    }
    if (state.moduleId === "topology") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Réunir deux chemins ouverts",
            copy: "Sélectionnez les deux extrémités qui se font face, puis joignez-les sans fermer le contour.",
          }
        : {
            kicker: "Maîtriser",
            title: "Ouvrir au sommet",
            copy: "Sélectionnez le nœud supérieur du losange fermé et ouvrez le contour exactement à cet endroit.",
          };
    }
    if (state.moduleId === "strokes") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Supprimer une pointe excessive",
            copy: "Conservez une jointure en onglet et l’épaisseur actuelle, mais abaissez la limite SVG/Illustrator pour que l’angle de 22° bascule en biseau.",
          }
        : {
            kicker: "Maîtriser",
            title: "Seuil Figma et extrémité",
            copy: "En référence Figma, faites biseauter l’angle de 48° avec le seuil, puis choisissez une extrémité ronde.",
          };
    }
    if (state.moduleId === "simplify") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Passer sous neuf nœuds",
            copy: "Réduisez le tracé à neuf nœuds ou moins tout en gardant une erreur maximale inférieure ou égale à 8 px.",
          }
        : {
            kicker: "Maîtriser",
            title: "Six nœuds, forme préservée",
            copy: "Atteignez six nœuds ou moins avec une erreur maximale inférieure ou égale à 18 px.",
          };
    }
    if (state.moduleId === "intersections") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Faire apparaître le croisement",
            copy: "Remontez la branche jusqu’à obtenir exactement une auto-intersection avec deux provenances segment/t.",
          }
        : {
            kicker: "Maîtriser",
            title: "Réparer sans ambiguïté",
            copy: "Déplacez la branche sous le segment horizontal jusqu’à supprimer toute auto-intersection.",
          };
    }
    if (state.moduleId === "booleans") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Isoler la zone commune",
            copy: "Choisissez l’opération qui ne conserve que les points appartenant à A et à B.",
          }
        : {
            kicker: "Maîtriser",
            title: "Produire deux régions",
            copy: "Choisissez l’opération qui retire la zone commune et restitue deux régions indépendantes.",
          };
    }
    if (state.moduleId === "offsets") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Faire disparaître la région",
            copy: "Appliquez un retrait suffisamment fort pour que les frontières se rencontrent et que le résultat devienne vide.",
          }
        : {
            kicker: "Maîtriser",
            title: "Créer une marge trouée",
            copy: "Choisissez une marge positive qui conserve une région extérieure avec son trou correctement rattaché.",
          };
    }
    if (state.moduleId === "regions") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Le même trou qu’en nonzero",
            copy: "Peignez la couronne et laissez le trou vide. C’est le même anneau qu’un nonzero à sous-chemins opposés, sans toucher à fill-rule.",
          }
        : {
            kicker: "Maîtriser",
            title: "Peindre ce qu’evenodd vide",
            copy: "Peignez le chevauchement. En evenodd cette cellule a deux traversées et reste vide ; le seau n’a pas besoin d’une autre règle.",
          };
    }
    if (state.moduleId === "builder") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Garder seulement le chevauchement",
            copy: "Cliquez la cellule centrale, puis Aperçu et Appliquer. Le résultat ressemble à Intersection, mais aucun bouton Pathfinder n’a été utilisé.",
          }
        : {
            kicker: "Maîtriser",
            title: "Fusionner A et le chevauchement",
            copy: "Gardez A seul et le chevauchement, fusionnez-les par un glisser ou le bouton, retirez B, puis appliquez. A est recomposée à partir des cellules.",
          };
    }
    if (state.moduleId === "compare") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Isoler la zone commune dans les trois UI",
            copy: "Choisissez Intersect. Pathfinder, Figma et le seau de cellules doivent tous annoncer une seule région.",
          }
        : {
            kicker: "Maîtriser",
            title: "Nommer le calque résultat",
            copy: "Choisissez Exclude (deux régions), puis désignez l’UI qui conserve A et B comme enfants d’un calque résultat.",
          };
    }
    if (state.moduleId === "readings") {
      return phase === "practice"
        ? {
            kicker: "Pratiquer",
            title: "Assembler l’anneau par cellules",
            copy: "Gardez la couronne, retirez le trou, puis Aperçu et Appliquer. Le résultat a une région et un trou. Ce n’est pas Unite.",
          }
        : {
            kicker: "Maîtriser",
            title: "Relire le même trou trois fois",
            copy: "L’anneau Shape Builder doit rester appliqué. Désignez ensuite la lecture nonzero et la lecture régions Figma.",
          };
    }
    return phase === "practice"
      ? {
          kicker: "Pratiquer",
          title: "Créer un trou avec nonzero",
          copy: "Conservez la règle nonzero et fermez les deux contours, puis inversez le sens intérieur pour annuler le winding au centre.",
        }
      : {
          kicker: "Maîtriser",
          title: "Trou indépendant du sens",
          copy: "Choisissez la règle qui conserve le trou même lorsque les deux sous-chemins ont le même sens.",
        };
  }

  function renderChallenge() {
    const definition = challengeDefinition();
    elements.challengeKicker.textContent = definition.kicker;
    elements.challengeTitle.textContent = definition.title;
    elements.challengeCopy.textContent = definition.copy;
    if (state.feedback) {
      elements.feedback.hidden = false;
      elements.feedback.dataset.tone = state.feedback.tone;
      elements.feedback.textContent = state.feedback.message;
    } else {
      elements.feedback.hidden = true;
      elements.feedback.textContent = "";
      delete elements.feedback.dataset.tone;
    }
  }

  function renderActions() {
    const progress = moduleProgress();
    elements.nextButton.hidden = !progress.master;
    if (state.phase === "understand") {
      elements.primaryButton.textContent = progress.understand ? "Passer à la pratique" : "J’ai compris · pratiquer";
    } else if (state.phase === "practice") {
      elements.primaryButton.textContent = progress.practice ? "Passer à la maîtrise" : "Valider le geste";
    } else {
      elements.primaryButton.textContent = progress.master ? "Rejouer le défi" : "Valider la maîtrise";
    }
  }

  function pathData(points, closed = false) {
    if (!points?.length) return "";
    // Le Worker reçoit des couples [x, y], les laboratoires manipulent des { x, y }.
    const pair = (point) => (Array.isArray(point) ? point : [point.x, point.y]);
    return `M ${points
      .map(
        (point, index) =>
          `${index ? "L " : ""}${pair(point)
            .map((value) => round(value, 2))
            .join(" ")}`,
      )
      .join(" ")}${closed ? " Z" : ""}`;
  }

  function applyMirrorConstraint(movedSide) {
    const lab = state.lab;
    const moved = lab[movedSide];
    const oppositeSide = movedSide === "left" ? "right" : "left";
    const opposite = lab[oppositeSide];
    const replacement = mirrorOpposite(lab.anchor, moved, distance(lab.anchor, opposite), lab.mode);
    if (replacement) lab[oppositeSide] = replacement;
    lab.lastMoved = movedSide;
  }

  function renderMirrorCanvas() {
    const lab = state.lab;
    elements.renderLayer.replaceChildren();
    const info = continuityInfo(lab.anchor, lab.left, lab.right);
    const start = { x: 72, y: 370 };
    const end = { x: 688, y: 370 };
    const d = `M ${start.x} ${start.y} C 150 215 ${round(lab.left.x, 2)} ${round(lab.left.y, 2)} ${lab.anchor.x} ${lab.anchor.y} C ${round(lab.right.x, 2)} ${round(lab.right.y, 2)} 610 225 ${end.x} ${end.y}`;
    svgElement("path", { d, class: "academy-curve" });
    svgElement("path", { d, class: "academy-curve-centerline" });
    if (lab.showComb) {
      const junction = academyJunction(lab);
      const preview = [...academyCombTeeth(junction.cubics.left, 1), ...academyCombTeeth(junction.cubics.right, 1)];
      const peak = Math.max(1e-6, ...preview.map((tooth) => Math.abs(tooth.kappa)));
      const scale = 58 / peak;
      const drawComb = (points, className) => {
        const teeth = academyCombTeeth(points, scale);
        teeth.forEach((tooth) => {
          svgElement("line", {
            x1: tooth.base.x,
            y1: tooth.base.y,
            x2: tooth.tip.x,
            y2: tooth.tip.y,
            class: className,
          });
        });
        svgElement("path", {
          d: `M ${teeth.map((tooth) => `${tooth.tip.x} ${tooth.tip.y}`).join(" L ")}`,
          class: "academy-curvature-envelope",
        });
      };
      drawComb(junction.cubics.left, "academy-curvature-tooth is-left");
      drawComb(junction.cubics.right, "academy-curvature-tooth is-right");
    }
    if (lab.showTangent) {
      const direction = normalizeVector({ x: lab.right.x - lab.anchor.x, y: lab.right.y - lab.anchor.y });
      svgElement("line", {
        x1: lab.anchor.x - direction.x * 320,
        y1: lab.anchor.y - direction.y * 320,
        x2: lab.anchor.x + direction.x * 320,
        y2: lab.anchor.y + direction.y * 320,
        class: "academy-tangent-guide",
      });
    }
    svgElement("line", {
      x1: lab.anchor.x,
      y1: lab.anchor.y,
      x2: lab.left.x,
      y2: lab.left.y,
      class: "academy-handle-line",
    });
    svgElement("line", {
      x1: lab.anchor.x,
      y1: lab.anchor.y,
      x2: lab.right.x,
      y2: lab.right.y,
      class: "academy-handle-line",
    });
    svgElement("circle", { cx: start.x, cy: start.y, r: 7, class: "academy-curve-node" });
    svgElement("circle", { cx: end.x, cy: end.y, r: 7, class: "academy-curve-node" });
    svgElement("rect", {
      x: lab.anchor.x - 8,
      y: lab.anchor.y - 8,
      width: 16,
      height: 16,
      rx: 3,
      class: `academy-anchor-node is-${info.id}`,
    });
    ["left", "right"].forEach((side) => {
      const handle = lab[side];
      const circle = svgElement("circle", {
        cx: handle.x,
        cy: handle.y,
        r: 10,
        class: "academy-handle-control",
        tabindex: "0",
      });
      circle.dataset.side = side;
      circle.setAttribute("aria-label", `Poignée ${side === "left" ? "entrante" : "sortante"}`);
    });
    const junction = academyJunction(lab);
    svgElement("text", {
      x: lab.anchor.x,
      y: lab.anchor.y + 34,
      class: "academy-svg-label",
      "text-anchor": "middle",
      text: info.label,
    });
    elements.badge.textContent =
      lab.mode === "none"
        ? "Poignées indépendantes"
        : lab.mode === "angle"
          ? "Angle réfléchi · longueurs libres"
          : "Angle et longueur réfléchis · pas G2";
    setReadout(info.label, [
      ["Mode", lab.mode === "none" ? "Aucun miroir" : lab.mode === "angle" ? "Miroir de l’angle" : "Angle + longueur"],
      ["Poignée entrante", `${round(distance(lab.anchor, lab.left))} px`],
      ["Poignée sortante", `${round(distance(lab.anchor, lab.right))} px`],
      ["Écart de tangente", `${round(info.tangentError, 2)}°`],
      ["κ gauche / droite", `${junction.leftKappa.toExponential(1)} / ${junction.rightKappa.toExponential(1)}`],
      ["Courbure G2", junction.g2 ? "Oui · peigne continu" : "Non · C1 local ne prétend pas G2"],
    ]);
  }

  function bindSegmentedRadios(selector, onSelect) {
    const buttons = Array.from(elements.controls.querySelectorAll(selector));
    buttons.forEach((button) => {
      const checked = button.getAttribute("aria-checked") === "true";
      button.tabIndex = checked ? 0 : -1;
      button.addEventListener("click", () => onSelect(button));
      button.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const enabled = buttons.filter((item) => !item.disabled);
        const current = enabled.indexOf(button);
        if (current < 0 || !enabled.length) return;
        let next = current;
        if (event.key === "Home") next = 0;
        else if (event.key === "End") next = enabled.length - 1;
        else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
          next = (current - 1 + enabled.length) % enabled.length;
        else next = (current + 1) % enabled.length;
        enabled[next].focus();
        onSelect(enabled[next]);
      });
    });
  }

  function renderMirrorControls() {
    const lab = state.lab;
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Miroir Figma</span><span class="academy-toolbar-value">${lab.mode === "none" ? "Aucun" : lab.mode === "angle" ? "Angle" : "Angle + longueur"}</span><span class="academy-toolbar-separator"></span><span>Glissez une poignée</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group"><span class="academy-control-label">Mode miroir</span><div class="academy-segmented" role="radiogroup" aria-label="Mode miroir">
        <button type="button" role="radio" data-mirror="none" aria-checked="${lab.mode === "none"}" tabindex="${lab.mode === "none" ? "0" : "-1"}" class="${lab.mode === "none" ? "is-active" : ""}">Aucun</button>
        <button type="button" role="radio" data-mirror="angle" aria-checked="${lab.mode === "angle"}" tabindex="${lab.mode === "angle" ? "0" : "-1"}" class="${lab.mode === "angle" ? "is-active" : ""}">Angle</button>
        <button type="button" role="radio" data-mirror="angle-length" aria-checked="${lab.mode === "angle-length"}" tabindex="${lab.mode === "angle-length" ? "0" : "-1"}" class="${lab.mode === "angle-length" ? "is-active" : ""}">Angle + longueur</button>
      </div></div>
      <label class="academy-switch-control"><input type="checkbox" data-mirror-tangent ${lab.showTangent ? "checked" : ""}><span>Afficher la tangente commune</span></label>
      <label class="academy-switch-control"><input type="checkbox" data-mirror-comb ${lab.showComb ? "checked" : ""}><span>Peigne de courbure</span></label>
      <div class="academy-control-note" data-academy-comb-note="${lab.showComb ? "true" : "false"}"><strong>À retenir</strong><span>Angle + longueur est une symétrie locale C1. Le peigne saute encore : C1 ne prétend pas G2.</span></div>`;
    bindSegmentedRadios("[data-mirror]", (button) => {
      lab.mode = button.dataset.mirror;
      applyMirrorConstraint(lab.lastMoved || "right");
      state.feedback = null;
      renderLab();
    });
    elements.controls.querySelector("[data-mirror-tangent]")?.addEventListener("change", (event) => {
      lab.showTangent = event.target.checked;
      renderMirrorCanvas();
    });
    elements.controls.querySelector("[data-mirror-comb]")?.addEventListener("change", (event) => {
      lab.showComb = event.target.checked;
      renderMirrorCanvas();
      const note = elements.controls.querySelector("[data-academy-comb-note]");
      if (note) note.dataset.academyCombNote = lab.showComb ? "true" : "false";
    });
  }

  function findTopologyPath(pathId) {
    return state.lab.paths.find((path) => path.id === pathId) || null;
  }

  function topologySelectionKey(pathId, endpoint) {
    return `${pathId}:${endpoint}`;
  }

  function renderTopologyCanvas() {
    const lab = state.lab;
    elements.renderLayer.replaceChildren();
    svgElement("text", {
      x: 32,
      y: 42,
      class: "academy-svg-caption",
      text: "○ extrémité ouverte   ◇ nœud sélectionnable   → sens du tracé",
    });
    lab.paths.forEach((path, pathIndex) => {
      const pathNode = svgElement("path", {
        d: pathData(path.points, path.closed),
        class: `academy-topology-path topology-path-${pathIndex + 1}`,
        "marker-end": path.closed ? null : "url(#academy-arrow)",
      });
      pathNode.dataset.pathId = path.id;
      path.points.forEach((point, index) => {
        const isEndpoint = !path.closed && (index === 0 || index === path.points.length - 1);
        const endpoint = index === 0 ? "start" : "end";
        const selectedEndpoint =
          isEndpoint &&
          lab.selectedEndpoints.some(
            (selection) =>
              topologySelectionKey(selection.pathId, selection.endpoint) === topologySelectionKey(path.id, endpoint),
          );
        const selectedNode = lab.selectedNode?.pathId === path.id && lab.selectedNode.index === index;
        const node = svgElement("circle", {
          cx: point.x,
          cy: point.y,
          r: isEndpoint ? 12 : 8,
          class: `${isEndpoint ? "academy-topology-endpoint" : "academy-topology-node"}${selectedEndpoint || selectedNode ? " is-selected" : ""}`,
          tabindex: "0",
        });
        node.dataset.pathId = path.id;
        node.dataset.nodeIndex = String(index);
        if (isEndpoint) node.dataset.endpoint = endpoint;
      });
    });
    lab.branches.forEach((branch) => {
      svgElement("path", {
        d: `M ${branch.from.x} ${branch.from.y} L ${branch.to.x} ${branch.to.y}`,
        class: "academy-topology-branch",
        "marker-end": "url(#academy-arrow)",
      });
      svgElement("circle", { cx: branch.to.x, cy: branch.to.y, r: 10, class: "academy-topology-endpoint" });
    });
    const openEnds = lab.paths.reduce((sum, path) => sum + (path.closed ? 0 : 2), 0) + lab.branches.length;
    const selectedLabel = lab.selectedEndpoints.length
      ? `${lab.selectedEndpoints.length} extrémité${lab.selectedEndpoints.length > 1 ? "s" : ""} sélectionnée${lab.selectedEndpoints.length > 1 ? "s" : ""}`
      : lab.selectedNode
        ? `Nœud ${lab.selectedNode.index + 1} sélectionné`
        : "Sélectionnez un nœud ou une extrémité";
    elements.badge.textContent = selectedLabel;
    const verb = joinUniteMergeCard(lab.verb);
    setReadout(lab.lastOperation ? `Dernière opération · ${lab.lastOperation}` : "Structure ouverte", [
      ["Chemins", String(lab.paths.length)],
      ["Extrémités ouvertes", String(openEnds)],
      ["Branches", String(lab.branches.length)],
      ["Join ≠ Unite ≠ Merge", `${verb.label} · ${verb.layer} · ${verb.meaning}`],
    ]);
  }

  function topologyAction(action) {
    const lab = state.lab;
    state.feedback = null;
    if (action === "join") {
      if (lab.selectedEndpoints.length !== 2) {
        state.feedback = {
          tone: "warning",
          message: "Sélectionnez exactement deux extrémités ouvertes avant de les joindre.",
        };
      } else {
        const [firstSelection, secondSelection] = lab.selectedEndpoints;
        const firstPath = findTopologyPath(firstSelection.pathId);
        const secondPath = findTopologyPath(secondSelection.pathId);
        if (!firstPath || !secondPath) return;
        if (firstPath.id === secondPath.id) {
          firstPath.closed = true;
          lab.lastOperation = "fermer";
        } else {
          const joined = joinOpenPaths(firstPath, firstSelection.endpoint, secondPath, secondSelection.endpoint);
          const endOf = (path, end) => clone(end === "start" ? path.points[0] : path.points.at(-1));
          lab.lastJoin = [endOf(firstPath, firstSelection.endpoint), endOf(secondPath, secondSelection.endpoint)];
          lab.paths = lab.paths.filter((path) => path.id !== firstPath.id && path.id !== secondPath.id);
          lab.paths.push(joined);
          lab.lastOperation = "joindre";
        }
        lab.selectedEndpoints = [];
        lab.selectedNode = null;
      }
    } else if (action === "close") {
      const selection = lab.selectedEndpoints[0];
      const path = selection ? findTopologyPath(selection.pathId) : lab.paths.find((candidate) => !candidate.closed);
      if (!path) state.feedback = { tone: "warning", message: "Aucun chemin ouvert n’est disponible." };
      else {
        path.closed = true;
        lab.selectedEndpoints = [];
        lab.selectedNode = null;
        lab.lastOperation = "fermer";
      }
    } else if (action === "open") {
      const selected = lab.selectedNode;
      if (!selected) {
        state.feedback = {
          tone: "warning",
          message: "Sélectionnez d’abord le nœud où le chemin doit être ouvert ou coupé.",
        };
      } else {
        const path = findTopologyPath(selected.pathId);
        if (!path) return;
        if (path.closed) {
          const index = clamp(selected.index, 0, path.points.length - 1);
          path.points = path.points.slice(index).concat(path.points.slice(0, index));
          path.closed = false;
          lab.lastOperation = "ouvrir";
        } else if (selected.index > 0 && selected.index < path.points.length - 1) {
          const first = { id: `${path.id}-1`, points: path.points.slice(0, selected.index + 1), closed: false };
          const second = { id: `${path.id}-2`, points: path.points.slice(selected.index), closed: false };
          lab.paths = lab.paths.filter((candidate) => candidate.id !== path.id).concat(first, second);
          lab.lastOperation = "couper";
        } else {
          state.feedback = { tone: "warning", message: "Choisissez un nœud intérieur pour couper ce chemin ouvert." };
        }
        lab.selectedNode = null;
      }
    } else if (action === "reverse") {
      const pathId = lab.selectedNode?.pathId || lab.selectedEndpoints[0]?.pathId || lab.paths[0]?.id;
      const path = findTopologyPath(pathId);
      if (path) {
        path.points.reverse();
        lab.lastOperation = "inverser";
        lab.selectedNode = null;
        lab.selectedEndpoints = [];
      }
    } else if (action === "resume") {
      const selected = lab.selectedEndpoints[0];
      const path = selected ? findTopologyPath(selected.pathId) : null;
      if (!path) state.feedback = { tone: "warning", message: "Sélectionnez une extrémité ouverte à prolonger." };
      else {
        const atStart = selected.endpoint === "start";
        const endpoint = atStart ? path.points[0] : path.points[path.points.length - 1];
        const neighbor = atStart ? path.points[1] : path.points[path.points.length - 2];
        const direction = normalizeVector({ x: endpoint.x - neighbor.x, y: endpoint.y - neighbor.y });
        const next = {
          x: clamp(endpoint.x + direction.x * 105, 42, 718),
          y: clamp(endpoint.y + direction.y * 105, 62, 470),
        };
        if (atStart) path.points.unshift(next);
        else path.points.push(next);
        lab.lastOperation = "reprendre";
        lab.selectedEndpoints = [];
      }
    } else if (action === "branch") {
      const selected = lab.selectedNode;
      if (!selected) state.feedback = { tone: "warning", message: "Sélectionnez un nœud avant d’y créer une branche." };
      else {
        const path = findTopologyPath(selected.pathId);
        const origin = path?.points[selected.index];
        if (origin) {
          lab.branches.push({
            from: clone(origin),
            to: { x: clamp(origin.x + 125, 60, 700), y: clamp(origin.y - 110, 65, 455) },
          });
          lab.lastOperation = "brancher";
          lab.selectedNode = null;
        }
      }
    }
    renderLab();
  }

  function renderTopologyControls() {
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Structure</span><span class="academy-toolbar-value">${state.lab.paths.length} chemin${state.lab.paths.length > 1 ? "s" : ""}</span><span class="academy-toolbar-separator"></span><span>Cliquez les nœuds dans le canevas</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group is-wide"><span class="academy-control-label">Opérations</span><div class="academy-operation-grid">
        <button type="button" data-topology-action="resume">Reprendre</button><button type="button" data-topology-action="join">Joindre</button><button type="button" data-topology-action="close">Fermer</button>
        <button type="button" data-topology-action="open">Ouvrir / couper</button><button type="button" data-topology-action="reverse">Inverser</button><button type="button" data-topology-action="branch">Brancher</button>
      </div></div>
      <div class="academy-control-group"><span class="academy-control-label">Join ≠ Unite ≠ Merge</span><div aria-label="Trois verbes d’assemblage" class="academy-compare-grid" role="list">${joinUniteMergeCards()
        .map(
          (card) =>
            `<button type="button" role="listitem" data-assembly-verb="${card.id}" class="academy-compare-card${state.lab.verb === card.id ? " is-active" : ""}" aria-pressed="${state.lab.verb === card.id}"><strong>${card.label}</strong><span>${card.layer}</span><small>${card.meaning}</small></button>`,
        )
        .join("")}</div></div>
      <div class="academy-control-note"><strong>Deux sens du mot jointure</strong><span>Joindre change la topologie du chemin. Unite fusionne des aires. Merge fusionne des régions Figma. Le module suivant traite seulement la forme visuelle du contour.</span></div>`;
    elements.controls
      .querySelectorAll("[data-topology-action]")
      .forEach((button) => button.addEventListener("click", () => topologyAction(button.dataset.topologyAction)));
    elements.controls.querySelectorAll("[data-assembly-verb]").forEach((button) =>
      button.addEventListener("click", () => {
        state.lab.verb = button.dataset.assemblyVerb;
        state.feedback = null;
        renderLab();
      }),
    );
  }

  function strokeGeometry(lab) {
    const apex = { x: 380, y: 160 };
    const armLength = 245;
    const half = (lab.angle * Math.PI) / 360;
    const left = { x: apex.x - Math.sin(half) * armLength, y: apex.y + Math.cos(half) * armLength };
    const right = { x: apex.x + Math.sin(half) * armLength, y: apex.y + Math.cos(half) * armLength };
    // Le contour fermé est un rectangle : ses angles valent 90°, quel que soit le réglage du chemin ouvert.
    const angle = lab.closed ? 90 : lab.angle;
    const ratio = miterRatio(angle);
    const effectiveJoin =
      lab.join !== "miter"
        ? lab.join
        : lab.reference === "figma"
          ? angle <= lab.figmaThreshold
            ? "bevel"
            : "miter"
          : ratio > lab.limit
            ? "bevel"
            : "miter";
    // Figma décide par l’angle seul : la limite SVG ne doit pas biseauter une pointe annoncée conservée.
    const paintLimit = effectiveJoin === "miter" ? Math.max(lab.limit, Math.ceil(ratio) + 1) : lab.limit;
    return { apex, left, right, angle, ratio, effectiveJoin, paintLimit };
  }

  function closedStrokePath() {
    return "M 200 140 H 560 V 380 H 200 Z";
  }

  function renderAlignedStroke(d, width, align, join, limit) {
    if (align === "center") {
      svgElement("path", {
        d,
        class: "academy-stroke-shadow",
        fill: "none",
        "stroke-width": width + 12,
        "stroke-linejoin": join,
        "stroke-miterlimit": limit,
      });
      svgElement("path", {
        d,
        class: "academy-stroke-sample",
        fill: "none",
        "stroke-width": width,
        "stroke-linejoin": join,
        "stroke-miterlimit": limit,
      });
      return;
    }
    if (align === "inside") {
      const clip = svgElement("clipPath", { id: "academy-stroke-align-clip" });
      svgElement("path", { d }, clip);
      svgElement("path", {
        d,
        class: "academy-stroke-sample",
        fill: "none",
        "stroke-width": width * 2,
        "stroke-linejoin": join,
        "stroke-miterlimit": limit,
        "clip-path": "url(#academy-stroke-align-clip)",
      });
      return;
    }
    const mask = svgElement("mask", { id: "academy-stroke-align-mask" });
    svgElement("rect", { x: 0, y: 0, width: 760, height: 520, fill: "white" }, mask);
    svgElement("path", { d, fill: "black" }, mask);
    svgElement("path", {
      d,
      class: "academy-stroke-sample",
      fill: "none",
      "stroke-width": width * 2,
      "stroke-linejoin": join,
      "stroke-miterlimit": limit,
      mask: "url(#academy-stroke-align-mask)",
    });
  }

  function renderStrokeCanvas() {
    const lab = state.lab;
    const geometry = strokeGeometry(lab);
    const align = strokeAlignEffective(lab.closed, lab.reference, lab.align);
    elements.renderLayer.replaceChildren();
    if (lab.closed) {
      const d = closedStrokePath();
      svgElement("path", { d, class: "academy-stroke-fill-hint" });
      renderAlignedStroke(d, lab.width, align, geometry.effectiveJoin, geometry.paintLimit);
      if (lab.skeleton) svgElement("path", { d, class: "academy-stroke-skeleton" });
      const alignLabel = align === "inside" ? "intérieur" : align === "outside" ? "extérieur" : "centré";
      svgElement("text", {
        x: 380,
        y: 72,
        class: "academy-svg-label",
        "text-anchor": "middle",
        text: `Contour fermé · trait ${alignLabel}`,
      });
      svgElement("text", {
        x: 380,
        y: 268,
        class: "academy-svg-caption",
        "text-anchor": "middle",
        text: "Le chemin central ne bouge pas",
      });
    } else {
      const d = `M ${geometry.left.x} ${geometry.left.y} L ${geometry.apex.x} ${geometry.apex.y} L ${geometry.right.x} ${geometry.right.y}`;
      svgElement("path", {
        d,
        class: "academy-stroke-shadow",
        "stroke-width": lab.width + 12,
        "stroke-linejoin": geometry.effectiveJoin,
        "stroke-linecap": lab.cap,
        "stroke-miterlimit": geometry.paintLimit,
      });
      svgElement("path", {
        d,
        class: "academy-stroke-sample",
        "stroke-width": lab.width,
        "stroke-linejoin": geometry.effectiveJoin,
        "stroke-linecap": lab.cap,
        "stroke-miterlimit": geometry.paintLimit,
      });
      if (lab.skeleton) svgElement("path", { d, class: "academy-stroke-skeleton" });
      const miterLength = lab.width * 0.5 * geometry.ratio;
      svgElement("line", {
        x1: geometry.apex.x,
        y1: geometry.apex.y,
        x2: geometry.apex.x,
        y2: geometry.apex.y - Math.min(210, miterLength),
        class: "academy-miter-measure",
      });
      svgElement("circle", {
        cx: geometry.apex.x,
        cy: geometry.apex.y - Math.min(210, miterLength),
        r: 5,
        class: "academy-miter-point",
      });
      svgElement("text", {
        x: geometry.apex.x,
        y: 52,
        class: "academy-svg-label",
        "text-anchor": "middle",
        text: `${lab.angle}° · ${geometry.effectiveJoin === "miter" ? "pointe conservée" : "biseau effectif"}`,
      });
      svgElement("text", {
        x: geometry.left.x,
        y: geometry.left.y + 40,
        class: "academy-svg-caption",
        "text-anchor": "middle",
        text: lab.cap === "butt" ? "franche" : lab.cap === "round" ? "ronde" : "carrée",
      });
    }
    const referenceLabel =
      lab.reference === "figma"
        ? `Figma · seuil ${lab.figmaThreshold}°`
        : `SVG/Illustrator · limite ${round(lab.limit, 1)}`;
    const alignBadge = !lab.closed
      ? "ouvert · centré"
      : lab.reference !== "figma"
        ? "SVG centré"
        : align === "inside"
          ? "intérieur"
          : align === "outside"
            ? "extérieur"
            : "centré";
    elements.badge.textContent = `${referenceLabel} · ${alignBadge}`;
    const alignReadout = !lab.closed
      ? "Centré · un chemin ouvert n’a pas d’intérieur"
      : lab.reference !== "figma"
        ? "Centré · SVG/Ai ne déplacent pas le trait"
        : align === "inside"
          ? "Intérieur · clip de peinture"
          : align === "outside"
            ? "Extérieur · clip de peinture"
            : "Centré sur le chemin";
    setReadout(
      lab.closed
        ? `Trait ${align === "inside" ? "intérieur" : align === "outside" ? "extérieur" : "centré"}`
        : geometry.effectiveJoin === "miter"
          ? "Onglet conservé"
          : "Biseau effectif",
      [
        ["Référence", lab.reference === "figma" ? "Figma" : "SVG / Illustrator"],
        ["Fermeture", lab.closed ? "Contour fermé" : "Chemin ouvert"],
        ["Alignement", alignReadout],
        ["Angle intérieur", `${geometry.angle}°${lab.closed ? " (rectangle)" : ""}`],
        [
          "Extrémité",
          lab.closed
            ? "Sans objet (fermé)"
            : lab.cap === "butt"
              ? "Franche"
              : lab.cap === "round"
                ? "Ronde"
                : "Carrée projetée",
        ],
      ],
    );
  }

  function renderStrokeControls() {
    const lab = state.lab;
    const align = strokeAlignEffective(lab.closed, lab.reference, lab.align);
    const alignLocked = !lab.closed || lab.reference !== "figma";
    const alignNote = !lab.closed
      ? "Un chemin ouvert n’a pas d’intérieur : l’alignement reste centré sur le chemin."
      : lab.reference !== "figma"
        ? "SVG et Illustrator peignent le trait centré. Intérieur et extérieur sont un clip de peinture, pas un offset du chemin."
        : "Figma aligne le trait par clip sur un contour fermé. Le chemin central ne bouge pas.";
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Contour</span><span class="academy-toolbar-value">${lab.width} px</span><span class="academy-toolbar-separator"></span><span>${lab.closed ? (align === "inside" ? "Aligné à l’intérieur" : align === "outside" ? "Aligné à l’extérieur" : "Centré") : lab.reference === "figma" ? "Seuil angulaire Figma" : "Limite d’onglet SVG/Illustrator"}</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group"><span class="academy-control-label">Référence</span><div class="academy-segmented"><button type="button" data-stroke-reference="svg" class="${lab.reference === "svg" ? "is-active" : ""}">SVG / Ai</button><button type="button" data-stroke-reference="figma" class="${lab.reference === "figma" ? "is-active" : ""}">Figma</button></div></div>
      <div class="academy-control-group"><span class="academy-control-label">Jointure</span><div class="academy-segmented"><button type="button" data-stroke-join="miter" class="${lab.join === "miter" ? "is-active" : ""}">Onglet</button><button type="button" data-stroke-join="round" class="${lab.join === "round" ? "is-active" : ""}">Arrondie</button><button type="button" data-stroke-join="bevel" class="${lab.join === "bevel" ? "is-active" : ""}">Biseau</button></div></div>
      <div class="academy-control-group"><span class="academy-control-label">Extrémité</span><div class="academy-segmented"><button type="button" data-stroke-cap="butt" class="${lab.cap === "butt" ? "is-active" : ""}" ${lab.closed ? "disabled" : ""}>Franche</button><button type="button" data-stroke-cap="round" class="${lab.cap === "round" ? "is-active" : ""}" ${lab.closed ? "disabled" : ""}>Ronde</button><button type="button" data-stroke-cap="square" class="${lab.cap === "square" ? "is-active" : ""}" ${lab.closed ? "disabled" : ""}>Carrée</button></div></div>
      <div class="academy-control-group"><span class="academy-control-label">Alignement</span><div aria-label="Alignement du contour" class="academy-segmented" role="group"><button type="button" data-stroke-align="center" class="${align === "center" ? "is-active" : ""}" ${alignLocked && align !== "center" ? "disabled" : ""} ${!lab.closed ? "disabled" : ""}>Centré</button><button type="button" data-stroke-align="inside" class="${align === "inside" ? "is-active" : ""}" ${alignLocked ? "disabled" : ""}>Intérieur</button><button type="button" data-stroke-align="outside" class="${align === "outside" ? "is-active" : ""}" ${alignLocked ? "disabled" : ""}>Extérieur</button></div></div>
      <label class="academy-range-control"><span>Angle <output>${lab.closed ? 90 : lab.angle}°</output></span><input type="range" min="12" max="150" step="1" value="${lab.angle}" data-stroke-range="angle" ${lab.closed ? "disabled" : ""}></label>
      <label class="academy-range-control"><span>Épaisseur <output>${lab.width} px</output></span><input type="range" min="8" max="72" step="2" value="${lab.width}" data-stroke-range="width"></label>
      ${
        lab.reference === "figma"
          ? `<label class="academy-range-control"><span>Seuil de biseau <output>${lab.figmaThreshold}°</output></span><input type="range" min="1" max="120" step="1" value="${lab.figmaThreshold}" data-stroke-range="figmaThreshold"></label>`
          : `<label class="academy-range-control"><span>Limite d’onglet <output>${round(lab.limit, 1)} ×</output></span><input type="range" min="1" max="12" step="0.5" value="${lab.limit}" data-stroke-range="limit"></label>`
      }
      <label class="academy-switch-control"><input type="checkbox" data-stroke-closed ${lab.closed ? "checked" : ""}><span>Fermer le contour</span></label>
      <label class="academy-switch-control"><input type="checkbox" data-stroke-skeleton ${lab.skeleton ? "checked" : ""}><span>Afficher le chemin central</span></label>
      <div class="academy-control-note"><strong>Alignement ≠ offset</strong><span>${alignNote}</span></div>`;
    elements.controls.querySelectorAll("[data-stroke-reference]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.reference = button.dataset.strokeReference;
        if (lab.reference !== "figma") lab.align = "center";
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-stroke-join]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.join = button.dataset.strokeJoin;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-stroke-cap]:not([disabled])").forEach((button) =>
      button.addEventListener("click", () => {
        lab.cap = button.dataset.strokeCap;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-stroke-align]:not([disabled])").forEach((button) =>
      button.addEventListener("click", () => {
        lab.align = button.dataset.strokeAlign;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-stroke-range]").forEach((input) =>
      input.addEventListener("input", () => {
        lab[input.dataset.strokeRange] = Number(input.value);
        state.feedback = null;
        renderLabKeepingControls();
      }),
    );
    elements.controls.querySelector("[data-stroke-closed]")?.addEventListener("change", (event) => {
      lab.closed = event.target.checked;
      if (!lab.closed) lab.align = "center";
      state.feedback = null;
      renderLab();
    });
    elements.controls.querySelector("[data-stroke-skeleton]")?.addEventListener("change", (event) => {
      lab.skeleton = event.target.checked;
      renderStrokeCanvas();
    });
  }

  function bestSimplifyCandidate(points) {
    if (points.length <= 2) return null;
    let best = null;
    for (let index = 1; index < points.length - 1; index += 1) {
      const candidate = points.slice(0, index).concat(points.slice(index + 1));
      const deviation = polylineDeviation(SIMPLIFY_ORIGINAL, candidate);
      if (!best || deviation.max < best.deviation.max) best = { index, deviation };
    }
    return best;
  }

  function displayedSimplifyPoints() {
    const lab = state.lab;
    if (
      lab.preview &&
      Number.isInteger(lab.candidateIndex) &&
      lab.candidateIndex > 0 &&
      lab.candidateIndex < lab.points.length - 1
    ) {
      return lab.points.slice(0, lab.candidateIndex).concat(lab.points.slice(lab.candidateIndex + 1));
    }
    return lab.points;
  }

  function renderSimplifyCanvas() {
    const lab = state.lab;
    elements.renderLayer.replaceChildren();
    const displayPoints = displayedSimplifyPoints();
    const committedDeviation = polylineDeviation(SIMPLIFY_ORIGINAL, lab.points);
    const displayDeviation = polylineDeviation(SIMPLIFY_ORIGINAL, displayPoints);
    const suggested = bestSimplifyCandidate(lab.points);
    svgElement("path", { d: pathData(SIMPLIFY_ORIGINAL), class: "academy-original-path" });
    svgElement("path", {
      d: pathData(displayPoints),
      class: `academy-simplified-path${lab.preview ? " is-preview" : ""}`,
    });
    SIMPLIFY_ORIGINAL.forEach((point) =>
      svgElement("circle", { cx: point.x, cy: point.y, r: 3, class: "academy-original-node" }),
    );
    lab.points.forEach((point, index) => {
      const node = svgElement("circle", {
        cx: point.x,
        cy: point.y,
        r: index === 0 || index === lab.points.length - 1 ? 8 : 10,
        class: `academy-simplify-node${lab.candidateIndex === index ? " is-selected" : ""}${suggested?.index === index ? " is-suggested" : ""}`,
        tabindex: "0",
      });
      node.dataset.simplifyIndex = String(index);
    });
    svgElement("text", { x: 70, y: 82, class: "academy-svg-caption", text: "Original · 16 nœuds" });
    svgElement("text", {
      x: 690,
      y: 82,
      class: "academy-svg-label",
      "text-anchor": "end",
      text: `${displayPoints.length} nœuds · max ${round(displayDeviation.max, 1)} px`,
    });
    const candidateText =
      lab.candidateIndex === null
        ? suggested
          ? `Suggestion : retirer le nœud ${suggested.index + 1}`
          : "Aucun nœud supprimable"
        : lab.preview
          ? `Prévisualisation sans le nœud ${lab.candidateIndex + 1}`
          : `Nœud ${lab.candidateIndex + 1} sélectionné`;
    elements.badge.textContent = candidateText;
    setReadout(
      lab.preview ? "Prévisualisation" : lab.manual ? "Simplification manuelle" : "Simplification automatique",
      [
        ["Nœuds conservés", String(lab.points.length)],
        ["Tolérance", `${lab.epsilon} px`],
        ["Erreur moyenne", `${round(committedDeviation.mean, 1)} px`],
        ["Erreur maximale", `${round(committedDeviation.max, 1)} px`],
        [
          "Prochaine suppression",
          suggested ? `Nœud ${suggested.index + 1} → ${round(suggested.deviation.max, 1)} px max` : "—",
        ],
      ],
    );
  }

  function simplifyAction(action) {
    const lab = state.lab;
    state.feedback = null;
    if (action === "auto") {
      lab.points = rdpSimplify(SIMPLIFY_ORIGINAL, lab.epsilon);
      lab.candidateIndex = null;
      lab.preview = false;
      lab.manual = false;
    } else if (action === "preview") {
      if (!Number.isInteger(lab.candidateIndex)) {
        const suggestion = bestSimplifyCandidate(lab.points);
        lab.candidateIndex = suggestion?.index ?? null;
      }
      if (Number.isInteger(lab.candidateIndex)) lab.preview = !lab.preview;
    } else if (action === "delete") {
      if (
        !Number.isInteger(lab.candidateIndex) ||
        lab.candidateIndex <= 0 ||
        lab.candidateIndex >= lab.points.length - 1
      ) {
        state.feedback = { tone: "warning", message: "Sélectionnez un nœud intérieur avant de le supprimer." };
      } else {
        lab.points = lab.points.slice(0, lab.candidateIndex).concat(lab.points.slice(lab.candidateIndex + 1));
        lab.candidateIndex = null;
        lab.preview = false;
        lab.manual = true;
      }
    }
    renderLab();
  }

  function renderSimplifyControls() {
    const lab = state.lab;
    const suggestion = bestSimplifyCandidate(lab.points);
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Simplification</span><span class="academy-toolbar-value">${lab.points.length} / ${SIMPLIFY_ORIGINAL.length} nœuds</span><span class="academy-toolbar-separator"></span><span>${lab.manual ? "Édition manuelle" : `Tolérance ${lab.epsilon} px`}</span>`;
    elements.controls.innerHTML = `
      <label class="academy-range-control is-grow"><span>Tolérance automatique <output>${lab.epsilon} px</output></span><input type="range" min="0" max="30" step="1" value="${lab.epsilon}" data-simplify-epsilon></label>
      <div class="academy-control-group"><span class="academy-control-label">Nœud sélectionné</span><div class="academy-inline-actions"><button type="button" data-simplify-action="preview">${lab.preview ? "Masquer l’essai" : "Tester sans ce nœud"}</button><button type="button" data-simplify-action="delete">Supprimer</button><button type="button" data-simplify-action="auto">Auto</button></div></div>
      <div class="academy-control-note"><strong>${suggestion ? `Suggestion : nœud ${suggestion.index + 1}` : "Courbe minimale"}</strong><span>${suggestion ? `Sa suppression porterait l’erreur maximale à ${round(suggestion.deviation.max, 1)} px.` : "Aucun nœud intérieur ne peut encore être retiré."}</span></div>`;
    elements.controls.querySelector("[data-simplify-epsilon]")?.addEventListener("input", (event) => {
      lab.epsilon = Number(event.target.value);
      lab.points = rdpSimplify(SIMPLIFY_ORIGINAL, lab.epsilon);
      lab.candidateIndex = null;
      lab.preview = false;
      lab.manual = false;
      state.feedback = null;
      renderLabKeepingControls();
    });
    elements.controls
      .querySelectorAll("[data-simplify-action]")
      .forEach((button) => button.addEventListener("click", () => simplifyAction(button.dataset.simplifyAction)));
  }

  function compoundPaths(lab) {
    const outer = "M 145 105 H 615 V 420 H 145 Z";
    let inner;
    if (lab.direction === "same") inner = `M 270 195 H 490 V 330 H 270${lab.closed ? " Z" : ""}`;
    else inner = `M 270 195 V 330 H 490 V 195${lab.closed ? " Z" : ""}`;
    const island = lab.island ? "M 330 230 H 430 V 295 H 330 Z" : "";
    return { outer, inner, island, combined: `${outer} ${inner}${island ? ` ${island}` : ""}` };
  }

  function renderCompoundCanvas() {
    const lab = state.lab;
    const paths = compoundPaths(lab);
    const holeVisible = compoundHoleVisible(lab.rule, lab.direction, lab.closed);
    const report = compoundWindingReport(lab.rule, lab.direction, lab.closed, lab.island, lab.probe);
    elements.renderLayer.replaceChildren();
    svgElement("path", { d: paths.combined, class: "academy-compound-fill", "fill-rule": lab.rule });
    svgElement("path", { d: paths.outer, class: "academy-compound-outline" });
    svgElement("path", { d: paths.inner, class: `academy-compound-outline is-inner${lab.closed ? "" : " is-open"}` });
    if (paths.island) svgElement("path", { d: paths.island, class: "academy-compound-outline is-island" });
    svgElement("path", { d: "M 190 105 H 330", class: "academy-direction-arrow", "marker-end": "url(#academy-arrow)" });
    const innerArrowPath = lab.direction === "same" ? "M 300 195 H 440" : "M 270 225 V 310";
    svgElement("path", {
      d: innerArrowPath,
      class: "academy-direction-arrow is-inner",
      "marker-end": "url(#academy-arrow)",
    });
    if (lab.island)
      svgElement("path", {
        d: "M 345 230 H 410",
        class: "academy-direction-arrow is-island",
        "marker-end": "url(#academy-arrow)",
      });
    svgElement("line", {
      x1: report.origin.x,
      y1: report.origin.y,
      x2: 720,
      y2: report.origin.y,
      class: "academy-winding-ray",
      "data-winding-ray": "true",
    });
    report.hits.forEach((hit) => svgElement("circle", { cx: hit.x, cy: hit.y, r: 4.5, class: "academy-winding-hit" }));
    svgElement("circle", { cx: report.origin.x, cy: report.origin.y, r: 6, class: "academy-winding-probe" });
    const title =
      report.probe === "outside"
        ? report.filled
          ? "L’extérieur serait rempli"
          : "L’extérieur reste vide"
        : report.probe === "island"
          ? report.filled
            ? "L’îlot est rempli"
            : "L’îlot est vide"
          : holeVisible
            ? "Le centre est un trou"
            : "Le centre reste rempli";
    svgElement("text", { x: 380, y: 72, class: "academy-svg-label", "text-anchor": "middle", text: title });
    const holeLabel = lab.island ? { x: 300, y: 262 } : { x: 380, y: 282 };
    svgElement("text", {
      x: holeLabel.x,
      y: holeLabel.y,
      class: "academy-compound-center-label",
      "text-anchor": "middle",
      text: holeVisible ? "VIDE" : "PLEIN",
    });
    if (lab.island) {
      const islandFilled = compoundWindingReport(lab.rule, lab.direction, lab.closed, true, "island").filled;
      svgElement("text", {
        x: 380,
        y: 268,
        class: "academy-compound-center-label is-island",
        "text-anchor": "middle",
        text: islandFilled ? "ÎLOT" : "VIDE",
      });
    }
    const winding = !lab.closed
      ? "Sous-chemin ouvert : SVG fermerait implicitement, le labo refuse le trou"
      : lab.rule === "evenodd"
        ? `${report.crossings} traversée${report.crossings > 1 ? "s" : ""} → ${report.crossings % 2 ? "impair → intérieur" : "pair → extérieur"}`
        : `Winding ${report.winding} → ${report.filled ? "intérieur" : "extérieur"}`;
    elements.badge.textContent = `${lab.rule} · ${lab.direction === "same" ? "même sens" : "sens opposé"} · ${lab.closed ? "fermé" : "ouvert"}${lab.island ? " · îlot" : ""}`;
    const probeLabel = report.probe === "outside" ? "Extérieur" : report.probe === "island" ? "Îlot" : "Trou";
    setReadout(report.filled ? "Point sondé rempli" : "Point sondé vide", [
      ["Règle", lab.rule],
      ["Sens intérieur", lab.direction === "same" ? "Même sens" : "Sens opposé"],
      ["Fermeture", lab.closed ? "Contour fermé" : "Contour ouvert · fill SVG implicite"],
      ["Point de sondage", probeLabel],
      ["Winding / traversées", `${report.winding} · ${report.crossings} croisement${report.crossings > 1 ? "s" : ""}`],
      ["Calcul", winding],
    ]);
  }

  function renderCompoundControls() {
    const lab = state.lab;
    if (!lab.island && lab.probe === "island") lab.probe = "hole";
    const report = compoundWindingReport(lab.rule, lab.direction, lab.closed, lab.island, lab.probe);
    const diagnostic = !lab.closed
      ? "SVG fermerait implicitement ce sous-chemin pour le fill. Ici, un trou éditable exige une fermeture explicite."
      : report.probe === "island"
        ? report.filled
          ? "L’îlot redevient un extérieur : winding non nul ou nombre impair de traversées."
          : "L’îlot est encore considéré comme extérieur."
        : compoundHoleVisible(lab.rule, lab.direction, lab.closed)
          ? "Le centre est correctement considéré comme extérieur."
          : "Le centre appartient encore à la surface remplie.";
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Remplissage</span><span class="academy-toolbar-value">${lab.rule}</span><span class="academy-toolbar-separator"></span><span>${lab.island ? "Îlot dans le trou" : lab.direction === "same" ? "Sous-chemins de même sens" : "Sous-chemins opposés"}</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group"><span class="academy-control-label">Règle</span><div aria-label="Règle de remplissage" class="academy-segmented" role="group"><button aria-pressed="${lab.rule === "nonzero"}" type="button" data-fill-rule="nonzero" class="${lab.rule === "nonzero" ? "is-active" : ""}">nonzero</button><button aria-pressed="${lab.rule === "evenodd"}" type="button" data-fill-rule="evenodd" class="${lab.rule === "evenodd" ? "is-active" : ""}">evenodd</button></div></div>
      <div class="academy-control-group"><span class="academy-control-label">Sens intérieur</span><div aria-label="Sens du contour intérieur" class="academy-segmented" role="group"><button aria-pressed="${lab.direction === "same"}" type="button" data-fill-direction="same" class="${lab.direction === "same" ? "is-active" : ""}">Même sens</button><button aria-pressed="${lab.direction === "opposite"}" type="button" data-fill-direction="opposite" class="${lab.direction === "opposite" ? "is-active" : ""}">Sens opposé</button></div></div>
      <div class="academy-control-group"><span class="academy-control-label">Point de sondage</span><div aria-label="Point de sondage du winding" class="academy-segmented" role="group"><button aria-pressed="${report.probe === "hole"}" type="button" data-compound-probe="hole" class="${report.probe === "hole" ? "is-active" : ""}">Trou</button><button aria-pressed="${report.probe === "island"}" type="button" data-compound-probe="island" class="${report.probe === "island" ? "is-active" : ""}" ${lab.island ? "" : "disabled"}>Îlot</button><button aria-pressed="${report.probe === "outside"}" type="button" data-compound-probe="outside" class="${report.probe === "outside" ? "is-active" : ""}">Extérieur</button></div></div>
      <label class="academy-switch-control"><input type="checkbox" data-fill-closed ${lab.closed ? "checked" : ""}><span>Fermer le sous-chemin intérieur</span></label>
      <label class="academy-switch-control"><input type="checkbox" data-compound-island ${lab.island ? "checked" : ""}><span>Îlot dans le trou</span></label>
      <div class="academy-control-note"><strong>Diagnostic</strong><span>${diagnostic}</span></div>`;
    elements.controls.querySelectorAll("[data-fill-rule]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.rule = button.dataset.fillRule;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-fill-direction]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.direction = button.dataset.fillDirection;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-compound-probe]:not([disabled])").forEach((button) =>
      button.addEventListener("click", () => {
        lab.probe = button.dataset.compoundProbe;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelector("[data-fill-closed]")?.addEventListener("change", (event) => {
      lab.closed = event.target.checked;
      state.feedback = null;
      renderLab();
    });
    elements.controls.querySelector("[data-compound-island]")?.addEventListener("change", (event) => {
      lab.island = event.target.checked;
      if (!lab.island && lab.probe === "island") lab.probe = "hole";
      state.feedback = null;
      renderLab();
    });
  }

  function intersectionLabPath(lab = state.lab) {
    return `M 120 130 L 640 390 L 120 390 L 640 ${round(lab.branchY, 2)}`;
  }

  function intersectionLabReport(lab = state.lab) {
    const Geometry = window.BezierGeometryCore;
    if (!Geometry) return [];
    return Geometry.findSelfIntersections(Geometry.flattenPathData(intersectionLabPath(lab)));
  }

  function renderIntersectionCanvas() {
    const lab = state.lab;
    const intersections = intersectionLabReport(lab);
    elements.renderLayer.replaceChildren();
    svgElement("path", { d: intersectionLabPath(lab), class: "academy-vector-source is-intersection" });
    svgElement("path", { d: `M 120 390 L 640 ${round(lab.branchY, 2)}`, class: "academy-vector-branch" });
    svgElement("circle", {
      cx: 640,
      cy: lab.branchY,
      r: 13,
      class: "academy-intersection-handle",
      tabindex: "0",
      role: "slider",
      "aria-describedby": "academy-live-readout",
      "aria-label": "Déplacer la branche",
      "aria-valuemin": "100",
      "aria-valuemax": "460",
      "aria-valuenow": round(lab.branchY, 0),
    });
    intersections.forEach((intersection, index) => {
      svgElement("circle", {
        cx: intersection.point.x,
        cy: intersection.point.y,
        r: 10,
        class: "academy-intersection-point",
      });
      svgElement("text", {
        x: intersection.point.x + 18,
        y: intersection.point.y - 14,
        class: "academy-svg-label",
        text: `X${index + 1}`,
      });
    });
    const first = intersections[0];
    elements.badge.textContent = intersections.length
      ? `${intersections.length} croisement · 2 branches`
      : "Aucun croisement";
    setReadout(
      intersections.length ? "Croisement localisé" : "Tracé simple",
      first
        ? [
            ["Position", `${round(first.point.x, 1)}, ${round(first.point.y, 1)}`],
            ["Branche 1", `segment ${first.branches[0].segment} · t ${round(first.branches[0].t, 3)}`],
            ["Branche 2", `segment ${first.branches[1].segment} · t ${round(first.branches[1].t, 3)}`],
            ["Type", first.kind === "crossing" ? "Croisement" : first.kind],
          ]
        : [
            ["Branches", "Séparées"],
            ["Diagnostic", "0 auto-intersection"],
          ],
    );
  }

  function renderIntersectionControls() {
    const lab = state.lab;
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Diagnostic</span><span class="academy-toolbar-value">segment + t</span><span class="academy-toolbar-separator"></span><span>Déplacez le point jaune ou le curseur</span>`;
    elements.controls.innerHTML = `
      <label class="academy-range-control is-grow"><span>Position verticale de la branche <output for="academy-intersection-y">${round(lab.branchY, 0)}</output></span><input aria-describedby="academy-live-readout" aria-label="Position verticale de la branche" data-intersection-y id="academy-intersection-y" max="460" min="100" step="5" type="range" value="${round(lab.branchY, 0)}"></label>
      <div class="academy-control-note"><strong>Provenance continue</strong><span>Chaque croisement expose ses deux segments et un paramètre t borné entre 0 et 1.</span></div>`;
    const range = elements.controls.querySelector("[data-intersection-y]");
    range?.addEventListener("input", (event) => {
      lab.branchY = Number(event.target.value);
      const output = event.target.closest("label")?.querySelector("output");
      if (output) output.textContent = String(round(lab.branchY, 0));
      state.feedback = null;
    });
    range?.addEventListener("change", renderLab);
  }

  function ensureAcademyWorker() {
    if (!academyWorker) academyWorker = window.BezierGeometry.createWorkerClient();
    return academyWorker;
  }

  function closeAcademyWorker() {
    academyWorker?.close?.();
    academyWorker = null;
  }

  function academyWorkerRequestIsCurrent(moduleId, lab, token) {
    return Boolean(
      document.documentElement.dataset.academy === "true" &&
      state.moduleId === moduleId &&
      state.lab === lab &&
      lab.pendingToken === token,
    );
  }

  const BOOLEAN_A = Object.freeze([
    [100, 140],
    [410, 140],
    [410, 390],
    [100, 390],
  ]);
  const BOOLEAN_B = Object.freeze([
    [300, 90],
    [660, 90],
    [660, 330],
    [300, 330],
  ]);

  async function computeBooleanLab() {
    const lab = state.lab;
    if (state.moduleId !== "booleans" || lab.pending || document.documentElement.dataset.academy !== "true") return;
    const snapshot = Object.freeze({
      token: ++academyWorkerRequestToken,
      operation: lab.operation,
    });
    const restoreFocus = document.activeElement?.matches?.("[data-academy-boolean]")
      ? `[data-academy-boolean="${snapshot.operation}"]`
      : null;
    lab.pendingToken = snapshot.token;
    lab.pending = true;
    lab.error = null;
    renderLab();
    try {
      const result = await ensureAcademyWorker().runLatest("academy-boolean", "boolean", {
        a: window.BezierGeometry.packContour(BOOLEAN_A),
        b: window.BezierGeometry.packContour(BOOLEAN_B),
        booleanOperation: snapshot.operation,
      });
      if (!academyWorkerRequestIsCurrent("booleans", lab, snapshot.token)) return;
      lab.regions = window.BezierGeometry.workerBooleanResultToRegions(result);
      lab.resultInfo = result.resultInfo || null;
    } catch (error) {
      if (error?.name !== "AbortError" && academyWorkerRequestIsCurrent("booleans", lab, snapshot.token)) {
        lab.error = error.message;
      }
    } finally {
      if (academyWorkerRequestIsCurrent("booleans", lab, snapshot.token)) {
        lab.pendingToken = null;
        lab.pending = false;
        renderLab();
        if (restoreFocus) elements.controls.querySelector(restoreFocus)?.focus({ preventScroll: true });
      }
    }
  }

  function renderBooleanCanvas() {
    const lab = state.lab;
    elements.renderLayer.replaceChildren();
    svgElement("path", { d: pathData(BOOLEAN_A, true), class: "academy-vector-operand is-a" });
    svgElement("path", { d: pathData(BOOLEAN_B, true), class: "academy-vector-operand is-b" });
    (lab.regions || []).forEach((region) =>
      svgElement("path", { d: region.pathData, class: "academy-vector-result", "fill-rule": "evenodd" }),
    );
    svgElement("text", { x: 145, y: 185, class: "academy-vector-role is-a", text: "A" });
    svgElement("text", { x: 610, y: 135, class: "academy-vector-role is-b", text: "B" });
    if (lab.regions?.length) svgElement("text", { x: 360, y: 260, class: "academy-vector-role is-result", text: "R" });
    const operationLabel = { or: "Union", and: "Intersection", not: "A − B", xor: "Exclusion" }[lab.operation];
    elements.badge.textContent = lab.pending
      ? "Calcul Worker…"
      : `${operationLabel} · ${lab.regions?.length ?? 0} région${lab.regions?.length === 1 ? "" : "s"}`;
    setReadout(lab.error ? "Calcul indisponible" : lab.pending ? "Calcul en cours" : "Résultat constructif", [
      ["Opérande A", "Rectangle gauche"],
      ["Opérande B", "Rectangle droit"],
      ["Opération", operationLabel],
      ["Régions résultat", String(lab.regions?.length ?? 0)],
    ]);
  }

  function renderBooleanControls() {
    const lab = state.lab;
    const operations = [
      ["or", "Union"],
      ["and", "Intersection"],
      ["not", "A − B"],
      ["xor", "Exclusion"],
    ];
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Rôles</span><span class="academy-toolbar-value">A + B → R</span><span class="academy-toolbar-separator"></span><span>Calcul différé dans le Worker</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group"><span class="academy-control-label">Opération</span><div aria-label="Opération booléenne" class="academy-segmented" role="group">${operations.map(([id, label]) => `<button aria-pressed="${lab.operation === id}" class="${lab.operation === id ? "is-active" : ""}" data-academy-boolean="${id}" ${lab.pending ? "disabled" : ""} type="button">${label}</button>`).join("")}</div></div>
      <div class="academy-control-note"><strong>${lab.error ? "Erreur récupérable" : lab.pending ? "Calcul en cours" : `${lab.regions?.length ?? 0} région${lab.regions?.length === 1 ? "" : "s"}`}</strong><span>${lab.error || "A et B restent visibles ; R est le résultat coloré produit par l’opération."}</span></div>`;
    elements.controls.querySelectorAll("[data-academy-boolean]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.operation = button.dataset.academyBoolean;
        lab.regions = null;
        state.feedback = null;
        computeBooleanLab();
      }),
    );
  }

  async function computeCompareLab() {
    const lab = state.lab;
    if (state.moduleId !== "compare" || lab.pending || document.documentElement.dataset.academy !== "true") return;
    const snapshot = Object.freeze({
      token: ++academyWorkerRequestToken,
      operation: lab.operation,
      identified: lab.identified,
    });
    const restoreFocus = document.activeElement?.matches?.("[data-compare-op]")
      ? `[data-compare-op="${snapshot.operation}"]`
      : document.activeElement?.matches?.("[data-compare-layer]") && snapshot.identified
        ? `[data-compare-layer="${snapshot.identified}"]`
        : null;
    lab.pendingToken = snapshot.token;
    lab.pending = true;
    lab.error = null;
    renderLab();
    try {
      const result = await ensureAcademyWorker().runLatest("academy-compare", "boolean", {
        a: window.BezierGeometry.packContour(BOOLEAN_A),
        b: window.BezierGeometry.packContour(BOOLEAN_B),
        booleanOperation: snapshot.operation,
      });
      if (!academyWorkerRequestIsCurrent("compare", lab, snapshot.token)) return;
      lab.regions = window.BezierGeometry.workerBooleanResultToRegions(result);
    } catch (error) {
      if (error?.name !== "AbortError" && academyWorkerRequestIsCurrent("compare", lab, snapshot.token)) {
        lab.error = error.message;
      }
    } finally {
      if (academyWorkerRequestIsCurrent("compare", lab, snapshot.token)) {
        lab.pendingToken = null;
        lab.pending = false;
        renderLab();
        if (restoreFocus) elements.controls.querySelector(restoreFocus)?.focus({ preventScroll: true });
      }
    }
  }

  function renderCompareCanvas() {
    const lab = state.lab;
    const reading = compareAssemblyReadings(lab.operation);
    const kept = new Set(reading?.builder.kept || []);
    elements.renderLayer.replaceChildren();
    svgElement("path", {
      d: pathData(
        BOOLEAN_A.map(([x, y]) => ({ x, y })),
        true,
      ),
      class: "academy-vector-operand is-a",
    });
    svgElement("path", {
      d: pathData(
        BOOLEAN_B.map(([x, y]) => ({ x, y })),
        true,
      ),
      class: "academy-vector-operand is-b",
    });
    (lab.regions || []).forEach((region) =>
      svgElement("path", { d: region.pathData, class: "academy-vector-result", "fill-rule": "evenodd" }),
    );
    shapeBuilderCells().forEach((cell) => {
      svgElement("path", {
        d: cell.d,
        class: `academy-builder-face academy-compare-cell${kept.has(cell.id) ? " is-kept" : ""}`,
        "aria-hidden": "true",
      });
    });
    svgElement("text", { x: 145, y: 185, class: "academy-vector-role is-a", text: "A" });
    svgElement("text", { x: 610, y: 135, class: "academy-vector-role is-b", text: "B" });
    if (lab.regions?.length) svgElement("text", { x: 360, y: 260, class: "academy-vector-role is-result", text: "R" });
    const command = reading?.pathfinder.command || "—";
    elements.badge.textContent = lab.pending
      ? "Calcul Worker…"
      : `${command} · ${lab.regions?.length ?? 0} région${lab.regions?.length === 1 ? "" : "s"}`;
    setReadout(lab.error ? "Calcul indisponible" : lab.pending ? "Calcul en cours" : "Trois lectures, une géométrie", [
      ["Pathfinder", `${reading?.pathfinder.command} · objets consommés`],
      ["Figma", `${reading?.figma.command} · calque résultat`],
      [
        "Shape Builder",
        `${(reading?.builder.kept || []).length} cellule${(reading?.builder.kept || []).length === 1 ? "" : "s"}${reading?.builder.merged ? " fusionnées" : ""}`,
      ],
      ["Affinity", `${reading?.affinity.command} · proche Pathfinder`],
    ]);
  }

  function renderCompareControls() {
    const lab = state.lab;
    const reading = compareAssemblyReadings(lab.operation);
    const operations = [
      ["or", "Unite"],
      ["not", "Minus"],
      ["and", "Intersect"],
      ["xor", "Exclude"],
    ];
    const cards = [
      ["pathfinder", "Pathfinder / Illustrator", reading?.pathfinder.command, "A et B sont remplacés par le résultat."],
      ["figma", "Booléens Figma", reading?.figma.command, "Un calque résultat ; A et B restent des enfants."],
      [
        "builder",
        "Shape Builder",
        reading?.builder.merged ? "Cellules fusionnées" : "Cellules gardées",
        `Garde ${(reading?.builder.kept || []).join(", ")}.`,
      ],
    ];
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Même A + B</span><span class="academy-toolbar-value">${reading?.pathfinder.command || "—"}</span><span class="academy-toolbar-separator"></span><span>Trois contrats de document</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group"><span class="academy-control-label">Commande</span><div aria-label="Commande d’assemblage" class="academy-segmented" role="group">${operations.map(([id, label]) => `<button type="button" data-compare-op="${id}" class="${lab.operation === id ? "is-active" : ""}" aria-pressed="${lab.operation === id}" ${lab.pending ? "disabled" : ""}>${label}</button>`).join("")}</div></div>
      <div class="academy-compare-grid" role="list">${cards.map(([id, title, command, copy]) => `<button type="button" role="listitem" data-compare-layer="${id}" class="academy-compare-card${lab.identified === id ? " is-active" : ""}" aria-pressed="${lab.identified === id}"><strong>${title}</strong><span>${command}</span><small>${copy}</small></button>`).join("")}</div>
      <div class="academy-control-note"><strong>Affinity Geometry</strong><span>${reading?.affinity.command} : Add, Subtract, Intersect, Xor. Les objets sélectionnés sont consommés, comme un Pathfinder.</span></div>`;
    elements.controls.querySelectorAll("[data-compare-op]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.operation = button.dataset.compareOp;
        lab.regions = null;
        lab.identified = null;
        state.feedback = null;
        computeCompareLab();
      }),
    );
    elements.controls.querySelectorAll("[data-compare-layer]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.identified = button.dataset.compareLayer;
        state.feedback = null;
        renderLab();
      }),
    );
  }

  const OFFSET_OUTER = Object.freeze([
    [120, 100],
    [640, 100],
    [640, 420],
    [120, 420],
  ]);
  const OFFSET_HOLE = Object.freeze([
    [200, 140],
    [200, 380],
    [560, 380],
    [560, 140],
  ]);

  async function computeOffsetLab() {
    const lab = state.lab;
    if (state.moduleId !== "offsets" || lab.pending || document.documentElement.dataset.academy !== "true") return;
    const snapshot = Object.freeze({
      token: ++academyWorkerRequestToken,
      distance: lab.distance,
    });
    const restoreFocus = document.activeElement?.matches?.("[data-academy-offset]")
      ? "[data-academy-offset]"
      : document.activeElement?.matches?.("[data-academy-offset-compute]")
        ? "[data-academy-offset-compute]"
        : null;
    lab.pendingToken = snapshot.token;
    lab.pending = true;
    lab.error = null;
    renderLab();
    try {
      const result = await ensureAcademyWorker().runLatest("academy-offset", "offset", {
        contours: [window.BezierGeometry.packContour(OFFSET_OUTER), window.BezierGeometry.packContour(OFFSET_HOLE)],
        distance: -snapshot.distance,
      });
      if (!academyWorkerRequestIsCurrent("offsets", lab, snapshot.token)) return;
      lab.regions = window.BezierGeometry.workerBooleanResultToRegions(result);
    } catch (error) {
      if (error?.name !== "AbortError" && academyWorkerRequestIsCurrent("offsets", lab, snapshot.token)) {
        lab.error = error.message;
      }
    } finally {
      if (academyWorkerRequestIsCurrent("offsets", lab, snapshot.token)) {
        lab.pendingToken = null;
        lab.pending = false;
        renderLab();
        if (restoreFocus) elements.controls.querySelector(restoreFocus)?.focus({ preventScroll: true });
      }
    }
  }

  function renderOffsetCanvas() {
    const lab = state.lab;
    const source = `${pathData(OFFSET_OUTER, true)} ${pathData(OFFSET_HOLE, true)}`;
    elements.renderLayer.replaceChildren();
    (lab.regions || []).forEach((region) =>
      svgElement("path", { d: region.pathData, class: "academy-offset-result", "fill-rule": "evenodd" }),
    );
    svgElement("path", { d: source, class: "academy-offset-skeleton", "fill-rule": "evenodd" });
    svgElement("path", { d: source, class: "academy-offset-source", "fill-rule": "evenodd" });
    const holes = (lab.regions || []).reduce((sum, region) => sum + (region.holes || 0), 0);
    elements.badge.textContent = lab.pending
      ? "Calcul Worker…"
      : `${lab.distance > 0 ? "+" : ""}${lab.distance} · ${lab.regions?.length ?? 0} région${lab.regions?.length === 1 ? "" : "s"}`;
    setReadout(
      lab.error
        ? "Calcul indisponible"
        : lab.pending
          ? "Calcul en cours"
          : lab.regions?.length
            ? "Marge calculée"
            : "Région disparue",
      [
        ["Distance signée", `${lab.distance > 0 ? "+" : ""}${lab.distance}`],
        ["Extérieur", "anti-horaire"],
        ["Trous résultat", String(holes)],
        ["Régions", String(lab.regions?.length ?? 0)],
      ],
    );
  }

  function renderOffsetControls() {
    const lab = state.lab;
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Squelette</span><span class="academy-toolbar-value">source pointillée</span><span class="academy-toolbar-separator"></span><span>+ marge · − retrait</span>`;
    elements.controls.innerHTML = `
      <label class="academy-range-control is-grow"><span>Distance signée <output for="academy-offset-distance">${lab.distance > 0 ? "+" : ""}${lab.distance}</output></span><input aria-describedby="academy-live-readout" aria-label="Distance signée de l’offset" data-academy-offset id="academy-offset-distance" max="60" min="-60" step="2" type="range" value="${lab.distance}"></label>
      <button aria-describedby="academy-live-readout" class="academy-compute-button" data-academy-offset-compute ${lab.pending ? "disabled" : ""} type="button">${lab.pending ? "Calcul…" : "Actualiser l’offset"}</button>
      <div class="academy-control-note"><strong>${lab.regions?.length ? "Topologie conservée" : lab.pending ? "Calcul en cours" : "État vide possible"}</strong><span>${lab.error || "Le squelette reste fixe ; les frontières résultat changent avec le signe et peuvent disparaître."}</span></div>`;
    const range = elements.controls.querySelector("[data-academy-offset]");
    range?.addEventListener("input", (event) => {
      lab.distance = Number(event.target.value);
      const output = event.target.closest("label")?.querySelector("output");
      if (output) output.textContent = `${lab.distance > 0 ? "+" : ""}${lab.distance}`;
      lab.regions = null;
      state.feedback = null;
    });
    range?.addEventListener("change", computeOffsetLab);
    elements.controls.querySelector("[data-academy-offset-compute]")?.addEventListener("click", computeOffsetLab);
  }

  function applyRegionTool(regionId) {
    const lab = state.lab;
    if (!figmaNetworkFaces().some((face) => face.id === regionId)) return;
    lab.selected = regionId;
    lab.paints[regionId] = lab.tool !== "erase";
    state.feedback = null;
    renderLab();
  }

  function renderRegionCanvas() {
    const lab = state.lab;
    const faces = figmaNetworkFaces();
    elements.renderLayer.replaceChildren();
    svgElement("path", { d: figmaNetworkSvgPath(), class: "academy-region-svg-ghost", "fill-rule": lab.svgRule });
    faces.forEach((face) => {
      const painted = Boolean(lab.paints[face.id]);
      const selected = lab.selected === face.id;
      svgElement("path", {
        d: face.d,
        class: `academy-region-face${painted ? " is-painted" : ""}${selected ? " is-selected" : ""}`,
        "data-region-id": face.id,
        tabindex: "0",
        role: "button",
        "aria-pressed": String(painted),
        "aria-label": `${face.label} : ${painted ? "peinte" : "vide"}`,
      });
    });
    svgElement("path", { d: polygonPath(FIGMA_LOOP_OUTER), class: "academy-region-wire" });
    svgElement("path", { d: polygonPath(FIGMA_LOOP_HOLE), class: "academy-region-wire is-hole" });
    svgElement("path", { d: polygonPath(FIGMA_LOOP_LOBE), class: "academy-region-wire is-lobe" });
    const selected = faces.find((face) => face.id === lab.selected);
    const paintedCount = faces.filter((face) => lab.paints[face.id]).length;
    elements.badge.textContent = `${paintedCount} / ${faces.length} régions peintes · seau Figma`;
    setReadout(selected ? `${selected.label} · ${lab.paints[selected.id] ? "peinte" : "vide"}` : "Aucune région", [
      ["Modèle", "Fill par région · pas une fill-rule"],
      ["Région", selected ? selected.label : "—"],
      [
        "Lecture SVG",
        `${lab.svgRule} · ${selected ? (selected.evenoddFilled ? "evenodd la remplirait" : "evenodd la vide") : "—"}`,
      ],
      [
        "Trou nonzero",
        figmaPaintsMatchNonzeroHole(lab.paints) ? "Couronne pleine, trou vide" : "Pas encore l’anneau nonzero",
      ],
      ["Chevauchement", lab.paints.chevauchement ? "Peint par le seau" : "Vide (evenodd aussi)"],
    ]);
  }

  function renderRegionControls() {
    const lab = state.lab;
    const faces = figmaNetworkFaces();
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Seau</span><span class="academy-toolbar-value">${lab.tool === "erase" ? "Gomme" : "Peindre"}</span><span class="academy-toolbar-separator"></span><span>Réseau à trois boucles</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group"><span class="academy-control-label">Outil</span><div aria-label="Outil de peinture de région" class="academy-segmented" role="group"><button type="button" data-region-tool="paint" class="${lab.tool === "paint" ? "is-active" : ""}" aria-pressed="${lab.tool === "paint"}">Seau</button><button type="button" data-region-tool="erase" class="${lab.tool === "erase" ? "is-active" : ""}" aria-pressed="${lab.tool === "erase"}">Gomme</button></div></div>
      <div class="academy-control-group"><span class="academy-control-label">Régions</span><div aria-label="Liste des régions du réseau" class="academy-region-list" role="list">${faces.map((face) => `<button type="button" role="listitem" data-region-id="${face.id}" class="${lab.selected === face.id ? "is-active" : ""} ${lab.paints[face.id] ? "is-painted" : ""}" aria-pressed="${lab.paints[face.id]}">${face.label}</button>`).join("")}</div></div>
      <div class="academy-control-group"><span class="academy-control-label">Lecture SVG (comparaison)</span><div aria-label="Règle SVG de comparaison" class="academy-segmented" role="group"><button type="button" data-region-svg="evenodd" class="${lab.svgRule === "evenodd" ? "is-active" : ""}">evenodd</button><button type="button" data-region-svg="nonzero" class="${lab.svgRule === "nonzero" ? "is-active" : ""}">nonzero</button></div></div>
      <div class="academy-control-note"><strong>Pas une fill-rule</strong><span>Le fantôme SVG applique une règle globale. Le seau peint chaque cellule. Ce n’est pas un Shape Builder : les arêtes ne bougent pas.</span></div>`;
    elements.controls.querySelectorAll("[data-region-tool]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.tool = button.dataset.regionTool;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-region-id]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.selected = button.dataset.regionId;
        if (lab.tool === "erase") lab.paints[lab.selected] = false;
        else lab.paints[lab.selected] = true;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-region-svg]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.svgRule = button.dataset.regionSvg;
        state.feedback = null;
        renderLab();
      }),
    );
  }

  function invalidateBuilderResult() {
    const lab = state.lab;
    if (lab.pending) return false;
    lab.applied = false;
    lab.preview = false;
    lab.regions = null;
    lab.error = null;
    return true;
  }

  function applyBuilderTool(cellId, options = {}) {
    const lab = state.lab;
    if (lab.pending || !shapeBuilderCells().some((cell) => cell.id === cellId)) return;
    lab.selected = cellId;
    if (options.remove || lab.tool === "remove") {
      lab.kept = (lab.kept || []).filter((id) => id !== cellId);
      lab.groups = (lab.groups || [])
        .map((group) => group.filter((id) => id !== cellId))
        .filter((group) => group.length);
    } else if (!(lab.kept || []).includes(cellId)) {
      lab.kept = [...(lab.kept || []), cellId];
    }
    invalidateBuilderResult();
    state.feedback = null;
    renderLab();
  }

  function mergeBuilderCells(ids) {
    if (state.lab.pending) return false;
    const unique = [];
    ids.forEach((id) => {
      if (id && !unique.includes(id)) unique.push(id);
    });
    if (!shapeBuilderMergeChain(unique)) return false;
    const lab = state.lab;
    // Prolonger une fusion : tout groupe touché rejoint la nouvelle région au lieu d’être scindé.
    (lab.groups || [])
      .filter((group) => group.some((id) => unique.includes(id)))
      .flat()
      .forEach((id) => {
        if (!unique.includes(id)) unique.push(id);
      });
    unique.forEach((id) => {
      if (!lab.kept.includes(id)) lab.kept.push(id);
    });
    lab.groups = (lab.groups || [])
      .map((group) => group.filter((id) => !unique.includes(id)))
      .filter((group) => group.length);
    lab.groups.push(unique.slice());
    lab.selected = unique[unique.length - 1];
    invalidateBuilderResult();
    state.feedback = null;
    renderLab();
    return true;
  }

  async function computeBuilderResult(apply) {
    const lab = state.lab;
    if (
      state.moduleId !== "builder" ||
      lab.pending ||
      state.drag?.type === "builder" ||
      document.documentElement.dataset.academy !== "true"
    )
      return;
    const snapshot = Object.freeze({
      token: ++academyWorkerRequestToken,
      apply: Boolean(apply),
      kept: Object.freeze([...(lab.kept || [])]),
      groups: Object.freeze((lab.groups || []).map((group) => Object.freeze([...group]))),
    });
    const restoreFocus = document.activeElement?.matches?.("[data-builder-preview], [data-builder-apply]")
      ? snapshot.apply
        ? "[data-builder-apply]"
        : "[data-builder-preview]"
      : null;
    if (!snapshot.kept.length) {
      lab.regions = [];
      lab.preview = !snapshot.apply;
      lab.applied = snapshot.apply;
      renderLab();
      return;
    }
    lab.pendingToken = snapshot.token;
    lab.pending = true;
    lab.error = null;
    renderLab();
    try {
      const groups = shapeBuilderNormalizeGroups(snapshot.kept, snapshot.groups);
      const regions = [];
      for (const group of groups) {
        if (!academyWorkerRequestIsCurrent("builder", lab, snapshot.token)) return;
        const equivalent = shapeBuilderGroupEquivalent(group);
        if (equivalent === "empty") continue;
        if (equivalent === "a") {
          regions.push({
            pathData: pathData(
              BOOLEAN_A.map(([x, y]) => ({ x, y })),
              true,
            ),
            holes: 0,
          });
          continue;
        }
        if (equivalent === "b") {
          regions.push({
            pathData: pathData(
              BOOLEAN_B.map(([x, y]) => ({ x, y })),
              true,
            ),
            holes: 0,
          });
          continue;
        }
        const swapped = equivalent === "not-ba";
        const result = await ensureAcademyWorker().runLatest("academy-builder", "boolean", {
          a: window.BezierGeometry.packContour(swapped ? BOOLEAN_B : BOOLEAN_A),
          b: window.BezierGeometry.packContour(swapped ? BOOLEAN_A : BOOLEAN_B),
          booleanOperation: swapped ? "not" : equivalent,
        });
        if (!academyWorkerRequestIsCurrent("builder", lab, snapshot.token)) return;
        regions.push(...window.BezierGeometry.workerBooleanResultToRegions(result));
      }
      if (!academyWorkerRequestIsCurrent("builder", lab, snapshot.token)) return;
      lab.regions = regions;
      lab.preview = !snapshot.apply;
      lab.applied = snapshot.apply;
    } catch (error) {
      if (error?.name !== "AbortError" && academyWorkerRequestIsCurrent("builder", lab, snapshot.token)) {
        lab.error = error.message;
      }
    } finally {
      if (academyWorkerRequestIsCurrent("builder", lab, snapshot.token)) {
        lab.pendingToken = null;
        lab.pending = false;
        renderLab();
        if (restoreFocus) elements.controls.querySelector(restoreFocus)?.focus({ preventScroll: true });
      }
    }
  }

  function renderBuilderCanvas() {
    const lab = state.lab;
    const cells = shapeBuilderCells();
    const dragCells = state.drag?.type === "builder" ? state.drag.cells : [];
    elements.renderLayer.replaceChildren();
    svgElement("path", {
      d: pathData(
        BOOLEAN_A.map(([x, y]) => ({ x, y })),
        true,
      ),
      class: "academy-vector-operand is-a",
    });
    svgElement("path", {
      d: pathData(
        BOOLEAN_B.map(([x, y]) => ({ x, y })),
        true,
      ),
      class: "academy-vector-operand is-b",
    });
    (lab.regions || []).forEach((region) =>
      svgElement("path", {
        d: region.pathData,
        class: `academy-vector-result${lab.preview && !lab.applied ? " is-preview" : ""}`,
        "fill-rule": "evenodd",
      }),
    );
    cells.forEach((cell) => {
      const kept = (lab.kept || []).includes(cell.id);
      svgElement("path", {
        d: cell.d,
        class: `academy-builder-face${kept ? " is-kept" : ""}${lab.selected === cell.id ? " is-selected" : ""}${dragCells.includes(cell.id) ? " is-merging" : ""}`,
        "data-builder-id": cell.id,
        tabindex: lab.pending ? "-1" : "0",
        role: "button",
        "aria-disabled": String(Boolean(lab.pending)),
        "aria-pressed": String(kept),
        "aria-label": `${cell.label} : ${kept ? "gardée" : "retirée"}`,
      });
    });
    svgElement("text", { x: 145, y: 185, class: "academy-vector-role is-a", text: "A" });
    svgElement("text", { x: 610, y: 135, class: "academy-vector-role is-b", text: "B" });
    const groups = shapeBuilderNormalizeGroups(lab.kept, lab.groups);
    const status = lab.pending ? "Calcul Worker…" : lab.applied ? "Appliqué" : lab.preview ? "Aperçu" : "Sélection";
    elements.badge.textContent = `${status} · ${(lab.kept || []).length} cellule${(lab.kept || []).length === 1 ? "" : "s"} · ${lab.regions?.length ?? 0} région${lab.regions?.length === 1 ? "" : "s"}`;
    const selected = cells.find((cell) => cell.id === lab.selected);
    setReadout(
      lab.error
        ? "Calcul indisponible"
        : selected
          ? `${selected.label} · ${(lab.kept || []).includes(selected.id) ? "gardée" : "retirée"}`
          : "Aucune cellule",
      [
        ["Modèle", "Shape Builder · pas Pathfinder"],
        ["Cellule", selected ? selected.label : "—"],
        ["Groupes fusionnés", String(groups.filter((group) => group.length > 1).length)],
        ["Régions résultat", lab.regions ? String(lab.regions.length) : lab.pending ? "…" : "Aperçu puis Appliquer"],
      ],
    );
  }

  function renderBuilderControls() {
    const lab = state.lab;
    const cells = shapeBuilderCells();
    const mergeTarget = (lab.kept || []).find((id) => id !== lab.selected && shapeBuilderAreAdjacent(lab.selected, id));
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Geste</span><span class="academy-toolbar-value">${lab.tool === "remove" ? "Retirer" : "Garder"}</span><span class="academy-toolbar-separator"></span><span>Aucun apply pendant le glisser</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group"><span class="academy-control-label">Outil</span><div aria-label="Outil Shape Builder" class="academy-segmented" role="group"><button type="button" data-builder-tool="keep" class="${lab.tool === "keep" ? "is-active" : ""}" aria-pressed="${lab.tool === "keep"}">Garder</button><button type="button" data-builder-tool="remove" class="${lab.tool === "remove" ? "is-active" : ""}" aria-pressed="${lab.tool === "remove"}">Retirer</button></div></div>
      <div class="academy-control-group"><span class="academy-control-label">Cellules</span><div aria-label="Cellules de l’arrangement" class="academy-region-list" role="list">${cells.map((cell) => `<button type="button" role="listitem" data-builder-id="${cell.id}" class="${lab.selected === cell.id ? "is-active" : ""} ${(lab.kept || []).includes(cell.id) ? "is-painted" : ""}" aria-pressed="${(lab.kept || []).includes(cell.id)}">${cell.label}</button>`).join("")}</div></div>
      <div class="academy-builder-actions"><button type="button" data-builder-merge ${mergeTarget ? "" : "disabled"}>Fusionner avec la voisine</button><button type="button" data-builder-preview ${lab.pending || !(lab.kept || []).length ? "disabled" : ""}>Aperçu</button><button type="button" data-builder-apply ${lab.pending || !(lab.kept || []).length ? "disabled" : ""}>Appliquer</button></div>
      <div class="academy-control-note"><strong>${lab.error ? "Erreur récupérable" : lab.applied ? "Résultat appliqué" : lab.preview ? "Aperçu seulement" : "Pas Pathfinder"}</strong><span>${lab.error || "Clic pour garder, Alt-clic pour retirer, glisser pour fusionner. Appliquer n’écrit rien pendant le drag."}</span></div>`;
    elements.controls.querySelectorAll("[data-builder-tool]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.tool = button.dataset.builderTool;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-builder-id]").forEach((button) =>
      button.addEventListener("click", (event) => {
        applyBuilderTool(button.dataset.builderId, { remove: event.altKey });
      }),
    );
    elements.controls.querySelector("[data-builder-merge]")?.addEventListener("click", () => {
      if (mergeTarget) mergeBuilderCells([lab.selected, mergeTarget]);
    });
    elements.controls
      .querySelector("[data-builder-preview]")
      ?.addEventListener("click", () => computeBuilderResult(false));
    elements.controls
      .querySelector("[data-builder-apply]")
      ?.addEventListener("click", () => computeBuilderResult(true));
  }

  function invalidateReadingsResult() {
    const lab = state.lab;
    lab.applied = false;
    lab.preview = false;
    lab.regions = null;
  }

  function applyReadingsTool(cellId, options = {}) {
    const lab = state.lab;
    if (!holeBuilderCells().some((cell) => cell.id === cellId)) return;
    lab.selected = cellId;
    if (options.remove || lab.tool === "remove") lab.kept = (lab.kept || []).filter((id) => id !== cellId);
    else if (!(lab.kept || []).includes(cellId)) lab.kept = [...(lab.kept || []), cellId];
    invalidateReadingsResult();
    state.feedback = null;
    renderLab();
  }

  function applyReadingsResult(apply) {
    const lab = state.lab;
    lab.regions = holeAssembledRegions(lab.kept);
    lab.preview = !apply;
    lab.applied = Boolean(apply);
    state.feedback = null;
    renderLab();
  }

  function renderReadingsCanvas() {
    const lab = state.lab;
    const cells = holeBuilderCells();
    const reading = holeReadingCard(lab.reading);
    elements.renderLayer.replaceChildren();
    if (lab.reading === "nonzero") {
      svgElement("path", {
        d: `${polygonPath(FIGMA_LOOP_OUTER)} ${polygonPath(FIGMA_LOOP_HOLE)}`,
        class: "academy-region-svg-ghost",
        "fill-rule": "nonzero",
      });
    } else if (lab.reading === "regions") {
      cells.forEach((cell) => {
        svgElement("path", {
          d: cell.d,
          class: `academy-region-face${cell.id === "couronne" ? " is-painted" : ""}`,
          "fill-rule": cell.fillRule || "nonzero",
          "aria-hidden": "true",
        });
      });
    }
    (lab.regions || []).forEach((region) =>
      svgElement("path", {
        d: region.pathData,
        class: `academy-vector-result${lab.preview && !lab.applied ? " is-preview" : ""}`,
        "fill-rule": "evenodd",
      }),
    );
    cells.forEach((cell) => {
      const kept = (lab.kept || []).includes(cell.id);
      svgElement("path", {
        d: cell.d,
        class: `academy-builder-face${kept ? " is-kept" : ""}${lab.selected === cell.id ? " is-selected" : ""}`,
        "data-reading-id": cell.id,
        "fill-rule": cell.fillRule || "nonzero",
        tabindex: "0",
        role: "button",
        "aria-pressed": String(kept),
        "aria-label": `${cell.label} : ${kept ? "gardée" : "retirée"}`,
      });
    });
    svgElement("path", { d: polygonPath(FIGMA_LOOP_OUTER), class: "academy-region-wire" });
    svgElement("path", { d: polygonPath(FIGMA_LOOP_HOLE), class: "academy-region-wire is-hole" });
    const status = lab.applied ? "Appliqué" : lab.preview ? "Aperçu" : "Sélection";
    const holes = (lab.regions || []).reduce((sum, region) => sum + (region.holes || 0), 0);
    elements.badge.textContent = `${status} · ${lab.regions?.length ?? 0} région${lab.regions?.length === 1 ? "" : "s"} · ${holes} trou${holes === 1 ? "" : "s"}`;
    setReadout(holeBuilderReady(lab) ? "Même trou · trois lectures" : `${reading.label} · ${reading.layer}`, [
      [
        "Shape Builder",
        (lab.kept || []).includes("couronne") && !(lab.kept || []).includes("trou") && lab.applied
          ? "Couronne gardée, trou retiré"
          : "Garder la couronne, retirer le trou",
      ],
      ["nonzero", lab.identified?.nonzero ? "Winding opposé relue" : "Sous-chemins opposés"],
      ["Régions Figma", lab.identified?.regions ? "Couronne peinte, trou vide" : "Peindre la couronne seulement"],
      ["Pas Join / Unite", "Join concatène un chemin. Unite fusionne des aires. Ici on sélectionne des cellules."],
    ]);
  }

  function renderReadingsControls() {
    const lab = state.lab;
    const cells = holeBuilderCells();
    const canCompute = Boolean((lab.kept || []).length);
    elements.toolbar.innerHTML = `<span class="academy-toolbar-label">Geste</span><span class="academy-toolbar-value">${lab.tool === "remove" ? "Retirer" : "Garder"}</span><span class="academy-toolbar-separator"></span><span>Aperçu puis Appliquer</span>`;
    elements.controls.innerHTML = `
      <div class="academy-control-group"><span class="academy-control-label">Outil</span><div aria-label="Outil Shape Builder" class="academy-segmented" role="group"><button type="button" data-reading-tool="keep" class="${lab.tool === "keep" ? "is-active" : ""}" aria-pressed="${lab.tool === "keep"}">Garder</button><button type="button" data-reading-tool="remove" class="${lab.tool === "remove" ? "is-active" : ""}" aria-pressed="${lab.tool === "remove"}">Retirer</button></div></div>
      <div class="academy-control-group"><span class="academy-control-label">Cellules</span><div aria-label="Cellules de l’anneau" class="academy-region-list" role="list">${cells.map((cell) => `<button type="button" role="listitem" data-reading-id="${cell.id}" class="${lab.selected === cell.id ? "is-active" : ""} ${(lab.kept || []).includes(cell.id) ? "is-painted" : ""}" aria-pressed="${(lab.kept || []).includes(cell.id)}">${cell.label}</button>`).join("")}</div></div>
      <div class="academy-builder-actions"><button type="button" data-reading-preview ${canCompute ? "" : "disabled"}>Aperçu</button><button type="button" data-reading-apply ${canCompute ? "" : "disabled"}>Appliquer</button></div>
      <div class="academy-control-group"><span class="academy-control-label">Trois lectures</span><div aria-label="Lectures du même trou" class="academy-compare-grid" role="list">${holeReadingCards()
        .map((card) => {
          const pressed = card.id === "builder" ? holeBuilderReady(lab) : Boolean(lab.identified?.[card.id]);
          const active = lab.reading === card.id;
          return `<button type="button" role="listitem" data-hole-reading="${card.id}" class="academy-compare-card${active ? " is-active" : ""}${pressed ? " is-identified" : ""}" aria-pressed="${pressed}"><strong>${card.label}</strong><span>${card.layer}</span><small>${card.meaning}</small></button>`;
        })
        .join("")}</div></div>
      <div class="academy-control-note"><strong>Même anneau</strong><span>Shape Builder assemble des cellules. nonzero juge un winding. Le seau Figma peint une région. Ce n’est ni Join ni Unite.</span></div>`;
    elements.controls.querySelectorAll("[data-reading-tool]").forEach((button) =>
      button.addEventListener("click", () => {
        lab.tool = button.dataset.readingTool;
        state.feedback = null;
        renderLab();
      }),
    );
    elements.controls.querySelectorAll("[data-reading-id]").forEach((button) =>
      button.addEventListener("click", (event) => {
        applyReadingsTool(button.dataset.readingId, { remove: event.altKey });
      }),
    );
    elements.controls
      .querySelector("[data-reading-preview]")
      ?.addEventListener("click", () => applyReadingsResult(false));
    elements.controls.querySelector("[data-reading-apply]")?.addEventListener("click", () => applyReadingsResult(true));
    elements.controls.querySelectorAll("[data-hole-reading]").forEach((button) =>
      button.addEventListener("click", () => {
        const id = button.dataset.holeReading;
        lab.reading = id;
        if (id === "nonzero" || id === "regions") lab.identified[id] = true;
        state.feedback = null;
        renderLab();
      }),
    );
  }

  /** Reporte textes et attributs de `fresh` dans `live` sans détruire le curseur tenu par l’apprenant. */
  function patchControls(live, fresh) {
    if (live.nodeType !== fresh.nodeType || live.nodeName !== fresh.nodeName) {
      live.replaceWith(fresh.cloneNode(true));
      return;
    }
    if (live.nodeType === Node.TEXT_NODE) {
      if (live.data !== fresh.data) live.data = fresh.data;
      return;
    }
    if (live.nodeType === Node.ELEMENT_NODE) {
      for (const { name } of Array.from(live.attributes)) if (!fresh.hasAttribute(name)) live.removeAttribute(name);
      for (const { name, value } of fresh.attributes)
        if (live.getAttribute(name) !== value) live.setAttribute(name, value);
      if (live.matches("input[type=range]") && live !== document.activeElement) live.value = fresh.value;
    }
    const next = Array.from(fresh.childNodes);
    Array.from(live.childNodes).forEach((child, index) => {
      if (next[index]) patchControls(child, next[index]);
      else child.remove();
    });
    for (const extra of next.slice(live.childNodes.length)) live.append(extra.cloneNode(true));
  }

  function renderLabKeepingControls() {
    const live = elements.controls;
    elements.controls = live.cloneNode(false);
    let fresh;
    try {
      renderLab();
    } finally {
      fresh = elements.controls;
      elements.controls = live;
    }
    patchControls(live, fresh);
  }

  function renderLab() {
    if (!state.lab) resetLab();
    elements.canvas.dataset.module = state.moduleId;
    elements.canvasFrame.dataset.module = state.moduleId;
    elements.canvasFrame.setAttribute("aria-busy", String(Boolean(state.lab.pending)));
    elements.controls.setAttribute("aria-busy", String(Boolean(state.lab.pending)));
    if (state.moduleId === "mirrors") {
      renderMirrorCanvas();
      renderMirrorControls();
    } else if (state.moduleId === "topology") {
      renderTopologyCanvas();
      renderTopologyControls();
    } else if (state.moduleId === "strokes") {
      renderStrokeCanvas();
      renderStrokeControls();
    } else if (state.moduleId === "simplify") {
      renderSimplifyCanvas();
      renderSimplifyControls();
    } else if (state.moduleId === "compound") {
      renderCompoundCanvas();
      renderCompoundControls();
    } else if (state.moduleId === "intersections") {
      renderIntersectionCanvas();
      renderIntersectionControls();
    } else if (state.moduleId === "booleans") {
      renderBooleanCanvas();
      renderBooleanControls();
      if (
        document.documentElement.dataset.academy === "true" &&
        !state.lab.pending &&
        state.lab.regions === null &&
        !state.lab.error
      )
        queueMicrotask(computeBooleanLab);
    } else if (state.moduleId === "regions") {
      renderRegionCanvas();
      renderRegionControls();
    } else if (state.moduleId === "builder") {
      renderBuilderCanvas();
      renderBuilderControls();
    } else if (state.moduleId === "compare") {
      renderCompareCanvas();
      renderCompareControls();
      if (
        document.documentElement.dataset.academy === "true" &&
        !state.lab.pending &&
        state.lab.regions === null &&
        !state.lab.error
      )
        queueMicrotask(computeCompareLab);
    } else if (state.moduleId === "readings") {
      renderReadingsCanvas();
      renderReadingsControls();
    } else {
      renderOffsetCanvas();
      renderOffsetControls();
      if (
        document.documentElement.dataset.academy === "true" &&
        !state.lab.pending &&
        state.lab.regions === null &&
        !state.lab.error
      )
        queueMicrotask(computeOffsetLab);
    }
    if (state.lab.pending) {
      elements.controls.querySelectorAll("button, input, select, textarea").forEach((control) => {
        control.disabled = true;
      });
    }
    renderChallenge();
    renderActions();
  }

  function renderAll() {
    renderProgress();
    renderModuleNavigation();
    renderTheory();
    renderPhases();
    renderLab();
    document.documentElement.dataset.academyModule = state.moduleId;
    document.documentElement.dataset.academyPhase = state.phase;
  }

  function selectModule(moduleId, phase = null) {
    if (!MODULE_BY_ID.has(moduleId)) return;
    state.moduleId = moduleId;
    if (PHASES.includes(phase)) state.phase = phase;
    state.feedback = null;
    resetLab();
    saveStoredState();
    renderAll();
  }

  function setPhase(phase) {
    if (!PHASES.includes(phase)) return;
    state.phase = phase;
    state.feedback = null;
    resetLab();
    saveStoredState();
    renderAll();
  }

  function validateCurrent() {
    const lab = state.lab;
    if (state.moduleId === "mirrors") {
      const info = continuityInfo(lab.anchor, lab.left, lab.right);
      if (state.phase === "practice") {
        const unequal = Math.abs(distance(lab.anchor, lab.left) - distance(lab.anchor, lab.right)) >= 12;
        return lab.mode === "angle" && info.tangentError <= 2 && unequal
          ? { success: true, message: "Correct : l’axe est continu, mais chaque côté conserve sa propre longueur." }
          : {
              success: false,
              message:
                "Utilisez Miroir de l’angle. Les poignées doivent rester colinéaires tout en conservant des longueurs différentes.",
            };
      }
      return lab.mode === "angle-length" && info.id === "c1"
        ? {
            success: true,
            message:
              "Maîtrisé : angle et longueur sont réfléchis. C1 local, pas G2 : le peigne de courbure saute encore.",
          }
        : {
            success: false,
            message:
              "Choisissez Angle + longueur et vérifiez que les deux poignées sont exactement opposées et égales.",
          };
    }
    if (state.moduleId === "topology") {
      if (state.phase === "practice") {
        const facing = [
          { x: 315, y: 270 },
          { x: 445, y: 270 },
        ];
        const valid =
          lab.paths.length === 1 &&
          lab.paths[0].closed === false &&
          lab.lastOperation === "joindre" &&
          facing.every((target) => (lab.lastJoin || []).some((end) => distance(end, target) < 2));
        return valid
          ? {
              success: true,
              message: "Correct : les deux chemins forment maintenant un seul tracé ouvert avec un segment de raccord.",
            }
          : {
              success: false,
              message:
                "Sélectionnez les deux extrémités centrales, puis utilisez Joindre. Le résultat doit rester ouvert.",
            };
      }
      const path = lab.paths[0];
      const first = path?.points?.[0];
      const valid =
        lab.paths.length === 1 &&
        path &&
        !path.closed &&
        lab.lastOperation === "ouvrir" &&
        first &&
        distance(first, { x: 380, y: 145 }) < 2;
      return valid
        ? { success: true, message: "Maîtrisé : le contour a été ouvert exactement au sommet sélectionné." }
        : { success: false, message: "Sélectionnez le nœud supérieur du losange, puis utilisez Ouvrir / couper." };
    }
    if (state.moduleId === "strokes") {
      const geometry = strokeGeometry(lab);
      if (state.phase === "practice") {
        const valid =
          lab.reference === "svg" &&
          lab.join === "miter" &&
          geometry.effectiveJoin === "bevel" &&
          lab.limit < geometry.ratio;
        return valid
          ? {
              success: true,
              message:
                "Correct : le type reste Onglet, mais la limite force un biseau avant que la pointe ne devienne excessive.",
            }
          : {
              success: false,
              message: `Conservez Onglet en référence SVG/Ai et placez la limite sous le rapport actuel de ${round(geometry.ratio, 2)} ×.`,
            };
      }
      const valid =
        lab.reference === "figma" &&
        lab.join === "miter" &&
        !lab.closed &&
        lab.angle === 48 &&
        geometry.effectiveJoin === "bevel" &&
        lab.cap === "round";
      return valid
        ? { success: true, message: "Maîtrisé : le seuil Figma biseaute l’angle de 48° et les extrémités sont rondes." }
        : {
            success: false,
            message:
              "Gardez l’angle de 48° et Onglet en référence Figma, montez le seuil à 48° ou plus et choisissez l’extrémité ronde.",
          };
    }
    if (state.moduleId === "simplify") {
      const deviation = polylineDeviation(SIMPLIFY_ORIGINAL, lab.points);
      const nodeLimit = state.phase === "practice" ? 9 : 6;
      const errorLimit = state.phase === "practice" ? 8 : 18;
      const valid = lab.points.length <= nodeLimit && deviation.max <= errorLimit;
      return valid
        ? {
            success: true,
            message: `Correct : ${lab.points.length} nœuds et ${round(deviation.max, 1)} px d’erreur maximale.`,
          }
        : {
            success: false,
            message: `Objectif : ${nodeLimit} nœuds ou moins et ${errorLimit} px maximum. État actuel : ${lab.points.length} nœuds, ${round(deviation.max, 1)} px.`,
          };
    }
    if (state.moduleId === "intersections") {
      const intersections = intersectionLabReport(lab);
      if (state.phase === "practice") {
        const valid =
          intersections.length === 1 &&
          intersections[0].branches.length === 2 &&
          intersections[0].branches.every(
            (branch) => Number.isInteger(branch.segment) && branch.t >= 0 && branch.t <= 1,
          );
        return valid
          ? {
              success: true,
              message: `Correct : croisement localisé sur les segments ${intersections[0].branches[0].segment} et ${intersections[0].branches[1].segment}, avec deux valeurs de t bornées.`,
            }
          : {
              success: false,
              message:
                "Remontez la branche jusqu’à faire apparaître un croisement ; le diagnostic doit afficher deux segments et deux valeurs de t.",
            };
      }
      return intersections.length === 0
        ? {
            success: true,
            message: "Maîtrisé : la branche a été déplacée hors du croisement et le diagnostic est redevenu vide.",
          }
        : {
            success: false,
            message: "Descendez la branche sous le segment horizontal jusqu’à supprimer le croisement.",
          };
    }
    if (state.moduleId === "booleans") {
      if (lab.pending || lab.error || !Array.isArray(lab.regions))
        return { success: false, message: "Attendez la fin du calcul Worker avant de valider." };
      if (state.phase === "practice") {
        return lab.operation === "and" && lab.regions.length === 1
          ? { success: true, message: "Correct : l’intersection conserve uniquement la zone commune à A et B." }
          : {
              success: false,
              message: "Choisissez Intersection et vérifiez qu’une seule région résultat est produite.",
            };
      }
      return lab.operation === "xor" && lab.regions.length === 2
        ? {
            success: true,
            message: "Maîtrisé : l’exclusion retire la zone commune et restitue deux régions indépendantes.",
          }
        : { success: false, message: "Choisissez Exclusion et attendez le résultat composé de deux régions." };
    }
    if (state.moduleId === "offsets") {
      if (lab.pending || lab.error || !Array.isArray(lab.regions))
        return { success: false, message: "Actualisez l’offset et attendez la fin du calcul Worker." };
      if (state.phase === "practice") {
        return lab.distance < 0 && lab.regions.length === 0
          ? {
              success: true,
              message: "Correct : le retrait a rapproché les frontières jusqu’à faire disparaître la région.",
            }
          : { success: false, message: "Déplacez le curseur vers un retrait plus fort jusqu’à obtenir 0 région." };
      }
      const holes = lab.regions.reduce((sum, region) => sum + (region.holes || 0), 0);
      return lab.distance > 0 && lab.regions.length === 1 && holes === 1
        ? {
            success: true,
            message: "Maîtrisé : la marge positive agrandit l’extérieur tout en conservant le trou attaché.",
          }
        : { success: false, message: "Choisissez une valeur positive et vérifiez le résultat : 1 région et 1 trou." };
    }
    if (state.moduleId === "regions") {
      if (state.phase === "practice") {
        return figmaPaintsMatchNonzeroHole(lab.paints)
          ? {
              success: true,
              message: "Correct : la couronne est peinte et le trou est vide, comme un nonzero à sous-chemins opposés.",
            }
          : {
              success: false,
              message:
                "Peignez la couronne et laissez le trou vide. N’utilisez pas les boutons nonzero/evenodd : ils ne sont pas le modèle d’édition.",
            };
      }
      return lab.paints.chevauchement
        ? {
            success: true,
            message: "Maîtrisé : le chevauchement est peint alors qu’evenodd le compterait comme extérieur.",
          }
        : {
            success: false,
            message:
              "Peignez la région de chevauchement. La lecture SVG evenodd la laisse vide ; le seau n’a pas besoin d’une autre règle.",
          };
    }
    if (state.moduleId === "builder") {
      if (lab.pending) return { success: false, message: "Attendez la fin du calcul Worker avant de valider." };
      if (state.phase === "practice") {
        return shapeBuilderPracticeReady(lab)
          ? {
              success: true,
              message:
                "Correct : seule la cellule de chevauchement a été gardée, puis appliquée. Ce n’est pas le bouton Intersection.",
            }
          : {
              success: false,
              message:
                "Gardez uniquement le chevauchement, puis Aperçu et Appliquer. Ne choisissez pas une opération Pathfinder.",
            };
      }
      return shapeBuilderMasterReady(lab)
        ? {
            success: true,
            message: "Maîtrisé : A seul et le chevauchement sont fusionnés en une région. B est retiré.",
          }
        : { success: false, message: "Gardez A seul et le chevauchement, fusionnez-les, retirez B, puis appliquez." };
    }
    if (state.moduleId === "compare") {
      if (lab.pending || lab.error || !Array.isArray(lab.regions))
        return { success: false, message: "Attendez la fin du calcul Worker avant de valider." };
      if (state.phase === "practice") {
        return comparePracticeReady(lab)
          ? {
              success: true,
              message: "Correct : Intersect produit une région dans les trois lectures, y compris le seau de cellules.",
            }
          : { success: false, message: "Choisissez Intersect et vérifiez qu’une seule région est annoncée partout." };
      }
      return compareMasterReady(lab)
        ? {
            success: true,
            message: "Maîtrisé : Exclude donne deux régions, et seul Figma conserve un calque résultat.",
          }
        : {
            success: false,
            message: "Choisissez Exclude, puis désignez la carte Figma : c’est elle qui garde A et B comme enfants.",
          };
    }
    if (state.moduleId === "readings") {
      if (state.phase === "practice") {
        return holePracticeReady(lab)
          ? {
              success: true,
              message:
                "Correct : la couronne est gardée, le trou est retiré, une région trouée est appliquée. Ce n’est pas Unite.",
            }
          : {
              success: false,
              message:
                "Gardez la couronne, retirez le trou, puis appliquez. Le résultat doit annoncer 1 région et 1 trou.",
            };
      }
      return holeMasterReady(lab)
        ? { success: true, message: "Maîtrisé : le même trou est lu en Shape Builder, en nonzero et en régions Figma." }
        : { success: false, message: "Gardez l’anneau appliqué, puis désignez les cartes nonzero et Régions Figma." };
    }
    const holeVisible = compoundHoleVisible(lab.rule, lab.direction, lab.closed);
    if (state.phase === "practice") {
      const valid = lab.rule === "nonzero" && lab.direction === "opposite" && lab.closed && holeVisible;
      return valid
        ? { success: true, message: "Correct : avec nonzero, les sens opposés annulent le winding au centre." }
        : { success: false, message: "Conservez nonzero, fermez le contour intérieur et inversez son sens." };
    }
    const valid = lab.rule === "evenodd" && lab.closed && holeVisible;
    return valid
      ? {
          success: true,
          message: "Maîtrisé : evenodd crée le trou selon le nombre de traversées, indépendamment du sens.",
        }
      : { success: false, message: "Choisissez evenodd et gardez les deux sous-chemins fermés." };
  }

  function handlePrimaryAction() {
    const progress = moduleProgress();
    if (state.phase === "understand") {
      progress.understand = true;
      saveStoredState();
      setPhase("practice");
      return;
    }
    if (state.phase === "practice" && progress.practice) {
      setPhase("master");
      return;
    }
    if (state.phase === "master" && progress.master) {
      resetLab();
      state.feedback = {
        tone: "info",
        message: "Le module reste marqué comme maîtrisé. Vous pouvez rejouer le défi librement.",
      };
      renderAll();
      return;
    }
    const result = validateCurrent();
    progress.attempts = (Number(progress.attempts) || 0) + 1;
    progress.lastResult = { phase: state.phase, success: result.success, at: new Date().toISOString() };
    state.recommendation = result.success
      ? null
      : {
          kind: "academy",
          id: state.moduleId,
          phase: state.phase,
          title: moduleDefinition().title,
          reason: result.message,
          attempts: progress.attempts,
        };
    state.feedback = { tone: result.success ? "success" : "warning", message: result.message };
    if (result.success) {
      progress[state.phase] = true;
      if (state.phase === "master") progress.understand = progress.practice = true;
      saveStoredState();
    }
    saveStoredState();
    window.dispatchEvent(
      new CustomEvent("bezier-academy-result", {
        detail: clone({
          moduleId: state.moduleId,
          phase: state.phase,
          success: result.success,
          attempts: progress.attempts,
          recommendation: state.recommendation,
        }),
      }),
    );
    renderAll();
  }

  function nextModule() {
    const index = MODULES.findIndex((module) => module.id === state.moduleId);
    const next = MODULES[(index + 1) % MODULES.length];
    selectModule(next.id, "understand");
  }

  function resetProgress() {
    const accepted = window.confirm(`Réinitialiser les ${MODULES.length} modules de l’Académie vectorielle ?`);
    if (!accepted) return;
    state.progress = emptyProgress();
    state.phase = "understand";
    state.recommendation = null;
    resetLab();
    saveStoredState();
    renderAll();
  }

  function openAcademy(moduleId = null) {
    const workshopDialog = document.getElementById("workshop-dialog");
    const practiceCoach = document.getElementById("practice-coach");
    if (workshopDialog?.open || document.documentElement.dataset.authoring === "true") {
      window.BezierLab?.notify?.(
        "Atelier en cours",
        "Enregistrez ou annulez le niveau avant d’ouvrir l’Académie.",
        "info",
      );
      return;
    }
    if (practiceCoach && !practiceCoach.hidden) {
      window.BezierLab?.notify?.(
        "Pratique guidée active",
        "Quittez la pratique Figma, Illustrator, Affinity ou Bézier Game avant d’ouvrir l’Académie.",
        "info",
      );
      return;
    }
    ["tutorial-dialog", "shortcuts-dialog", "course-dialog", "learning-dialog"].forEach((id) => {
      const dialog = document.getElementById(id);
      if (dialog?.open) dialog.close();
    });
    if (MODULE_BY_ID.has(moduleId)) state.moduleId = moduleId;
    document.documentElement.dataset.academy = "true";
    resetLab();
    renderAll();
    if (!elements.dialog.open) {
      returnFocusElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      elements.dialog.showModal();
    }
    elements.canvas.focus({ preventScroll: true });
  }

  function closeAcademy() {
    cancelInteractionFrame();
    state.drag = null;
    if (elements.dialog.open) elements.dialog.close();
    closeAcademyWorker();
    delete document.documentElement.dataset.academy;
    const target = returnFocusElement;
    returnFocusElement = null;
    requestAnimationFrame(() => target?.focus?.({ preventScroll: true }));
  }

  function canvasPoint(event) {
    const point = new DOMPoint(event.clientX, event.clientY);
    const matrix = elements.canvas.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    const transformed = point.matrixTransform(matrix.inverse());
    return { x: transformed.x, y: transformed.y };
  }

  /** Sélection d’un nœud des laboratoires Raccords et Simplifier, au pointeur comme au clavier. */
  function selectCanvasNode(target) {
    if (state.moduleId === "topology") {
      const endpoint = target.closest?.(".academy-topology-endpoint[data-endpoint]");
      const node = target.closest?.(".academy-topology-node, .academy-topology-endpoint");
      if (endpoint) {
        const selection = { pathId: endpoint.dataset.pathId, endpoint: endpoint.dataset.endpoint };
        const key = topologySelectionKey(selection.pathId, selection.endpoint);
        const existingIndex = state.lab.selectedEndpoints.findIndex(
          (item) => topologySelectionKey(item.pathId, item.endpoint) === key,
        );
        if (existingIndex >= 0) state.lab.selectedEndpoints.splice(existingIndex, 1);
        else {
          if (state.lab.selectedEndpoints.length >= 2) state.lab.selectedEndpoints.shift();
          state.lab.selectedEndpoints.push(selection);
        }
        state.lab.selectedNode = null;
        state.feedback = null;
        renderLab();
      } else if (node) {
        state.lab.selectedNode = { pathId: node.dataset.pathId, index: Number(node.dataset.nodeIndex) };
        state.lab.selectedEndpoints = [];
        state.feedback = null;
        renderLab();
      }
      return;
    }
    if (state.moduleId === "simplify") {
      const node = target.closest?.(".academy-simplify-node");
      if (!node) return;
      const index = Number(node.dataset.simplifyIndex);
      if (index <= 0 || index >= state.lab.points.length - 1) {
        state.feedback = {
          tone: "warning",
          message: "Les deux extrémités structurent ce tracé ouvert et ne sont pas supprimables dans cet exercice.",
        };
      } else {
        state.lab.candidateIndex = index;
        state.lab.preview = false;
        state.feedback = null;
      }
      renderLab();
      return;
    }
  }

  function handleCanvasPointerDown(event) {
    if (state.lab?.pending) return;
    if (state.moduleId === "mirrors") {
      const handle = event.target.closest?.(".academy-handle-control");
      if (!handle) return;
      event.preventDefault();
      state.drag = { type: "mirror", side: handle.dataset.side, pointerId: event.pointerId };
      elements.canvas.setPointerCapture?.(event.pointerId);
      return;
    }
    if (state.moduleId === "intersections") {
      const handle = event.target.closest?.(".academy-intersection-handle");
      if (!handle) return;
      event.preventDefault();
      state.drag = { type: "intersection", pointerId: event.pointerId };
      elements.canvas.setPointerCapture?.(event.pointerId);
      return;
    }
    if (state.moduleId === "topology" || state.moduleId === "simplify") {
      selectCanvasNode(event.target);
      return;
    }
    if (state.moduleId === "regions") {
      const face = event.target.closest?.("[data-region-id]");
      if (face) {
        applyRegionTool(face.dataset.regionId);
        return;
      }
      const hit = figmaRegionAtPoint(canvasPoint(event));
      if (hit) applyRegionTool(hit.id);
      return;
    }
    if (state.moduleId === "readings") {
      const fromNode = event.target.closest?.("[data-reading-id]");
      const hit = fromNode
        ? holeBuilderCells().find((cell) => cell.id === fromNode.dataset.readingId)
        : holeBuilderCellAtPoint(canvasPoint(event));
      if (hit) applyReadingsTool(hit.id, { remove: event.altKey });
      return;
    }
    if (state.moduleId === "builder") {
      const fromNode = event.target.closest?.("[data-builder-id]");
      const hit = fromNode
        ? shapeBuilderCells().find((cell) => cell.id === fromNode.dataset.builderId)
        : shapeBuilderCellAtPoint(canvasPoint(event));
      if (!hit) return;
      event.preventDefault();
      state.drag = {
        type: "builder",
        pointerId: event.pointerId,
        cells: [hit.id],
        remove: Boolean(event.altKey),
        startX: event.clientX,
        startY: event.clientY,
      };
      elements.canvas.setPointerCapture?.(event.pointerId);
      renderBuilderCanvas();
    }
  }

  function scheduleMirrorInteractionRender() {
    scheduleInteractionRender("mirrors", () => {
      renderMirrorCanvas();
      renderChallenge();
    });
  }

  function flushMirrorInteractionRender() {
    cancelInteractionFrame();
    if (!academyIsOpen() || state.moduleId !== "mirrors") return;
    renderMirrorCanvas();
    renderChallenge();
  }

  function moveMirrorHandle(side, target) {
    state.lab[side] = { x: clamp(target.x, 70, 690), y: clamp(target.y, 70, 450) };
    applyMirrorConstraint(side);
    state.feedback = null;
  }

  function handleCanvasPointerMove(event) {
    if (!state.drag || state.drag.pointerId !== event.pointerId) return;
    const coalesced = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : null;
    const pointerEvent = coalesced?.length ? coalesced[coalesced.length - 1] : event;
    const current = canvasPoint(pointerEvent);
    if (state.drag.type === "intersection") {
      state.lab.branchY = clamp(current.y, 100, 460);
      state.feedback = null;
      scheduleInteractionRender("intersections", () => {
        renderIntersectionCanvas();
        renderChallenge();
      });
      return;
    }
    if (state.drag.type === "builder") {
      const hit = shapeBuilderCellAtPoint(current);
      const last = state.drag.cells[state.drag.cells.length - 1];
      if (hit && hit.id !== last && shapeBuilderAreAdjacent(last, hit.id) && !state.drag.cells.includes(hit.id)) {
        state.drag.cells.push(hit.id);
        scheduleInteractionRender("builder", () => {
          renderBuilderCanvas();
        });
      }
      return;
    }
    if (state.drag.type !== "mirror") return;
    moveMirrorHandle(state.drag.side, current);
    scheduleMirrorInteractionRender();
  }

  function handleCanvasPointerUp(event) {
    if (!state.drag || state.drag.pointerId !== event.pointerId) return;
    const dragType = state.drag.type;
    const builderCells = state.drag.cells || [];
    const builderRemove = Boolean(state.drag.remove);
    state.drag = null;
    elements.canvas.releasePointerCapture?.(event.pointerId);
    if (dragType === "mirror") flushMirrorInteractionRender();
    else cancelInteractionFrame();
    if (dragType === "builder") {
      if (builderCells.length >= 2) mergeBuilderCells(builderCells);
      else if (builderCells[0]) applyBuilderTool(builderCells[0], { remove: builderRemove });
      return;
    }
    renderLab();
  }

  function hasProtectedKeyboardOwner(event) {
    const candidates = [
      ...(typeof event.composedPath === "function" ? event.composedPath() : []),
      event.target,
      document.activeElement,
    ];
    return candidates.some(
      (candidate) =>
        candidate instanceof Element &&
        Boolean(
          candidate.closest(
            "button, a[href], input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='slider'], [role='radio'], [role='tab']",
          ),
        ),
    );
  }

  function handleKeyboard(event) {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const protectedOwner = hasProtectedKeyboardOwner(event);
    if (!elements.dialog.open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeAcademy();
      return;
    }
    if (state.lab?.pending) return;
    if (
      event.target?.classList?.contains("academy-intersection-handle") &&
      ["ArrowUp", "ArrowDown"].includes(event.key)
    ) {
      event.preventDefault();
      state.lab.branchY = clamp(state.lab.branchY + (event.key === "ArrowUp" ? -10 : 10), 100, 460);
      state.feedback = null;
      renderLab();
      elements.canvas.querySelector(".academy-intersection-handle")?.focus();
      return;
    }
    if (
      (event.key === "Enter" || event.key === " ") &&
      event.target?.matches?.(".academy-topology-node, .academy-topology-endpoint, .academy-simplify-node")
    ) {
      event.preventDefault();
      // Même geste que le clic ; le rendu recrée le nœud, on y ramène le focus.
      const position = Array.from(elements.canvas.querySelectorAll("[tabindex='0']")).indexOf(event.target);
      selectCanvasNode(event.target);
      elements.canvas.querySelectorAll("[tabindex='0']")[position]?.focus({ preventScroll: true });
      return;
    }
    if (event.target?.matches?.(".academy-handle-control") && event.key.startsWith("Arrow")) {
      event.preventDefault();
      const side = event.target.dataset.side;
      const step = event.shiftKey ? 20 : 5;
      const handle = state.lab[side];
      moveMirrorHandle(side, {
        x: handle.x + (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0),
        y: handle.y + (event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0),
      });
      renderLab();
      elements.canvas.querySelector(`.academy-handle-control[data-side="${side}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (event.target?.dataset?.regionId && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      applyRegionTool(event.target.dataset.regionId);
      return;
    }
    if (event.target?.dataset?.builderId && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      applyBuilderTool(event.target.dataset.builderId, { remove: event.altKey });
      return;
    }
    if (event.target?.dataset?.readingId && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      applyReadingsTool(event.target.dataset.readingId, { remove: event.altKey });
      return;
    }
    if (protectedOwner) return;
    if (/^[0-9]$/.test(event.key)) {
      const index = event.key === "0" ? 9 : Number(event.key) - 1;
      if (MODULES[index]) {
        event.preventDefault();
        selectModule(MODULES[index].id);
      }
      return;
    }
    if (event.code === "Minus" || event.key === "-" || event.key === "_") {
      if (MODULES[10]) {
        event.preventDefault();
        selectModule(MODULES[10].id);
      }
      return;
    }
    if (event.code === "Equal" || event.key === "=" || event.key === "+") {
      if (MODULES[11]) {
        event.preventDefault();
        selectModule(MODULES[11].id);
      }
      return;
    }
    if (event.key.toLowerCase() === "r" && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      resetLab();
      state.feedback = null;
      renderAll();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      handlePrimaryAction();
      return;
    }
  }

  function bindEvents() {
    elements.openButton?.addEventListener("click", () => openAcademy());
    elements.sessionButton?.addEventListener("click", () => openAcademy());
    elements.closeButton?.addEventListener("click", closeAcademy);
    elements.resetProgressButton?.addEventListener("click", resetProgress);
    elements.resetModuleButton?.addEventListener("click", () => {
      resetLab();
      state.feedback = null;
      renderAll();
    });
    elements.primaryButton?.addEventListener("click", handlePrimaryAction);
    elements.nextButton?.addEventListener("click", nextModule);
    elements.phaseButtons.forEach((button) =>
      button.addEventListener("click", () => setPhase(button.dataset.academyPhase)),
    );
    elements.canvas.addEventListener("pointerdown", handleCanvasPointerDown);
    elements.canvas.addEventListener("pointermove", handleCanvasPointerMove);
    elements.canvas.addEventListener("pointerup", handleCanvasPointerUp);
    elements.canvas.addEventListener("pointercancel", handleCanvasPointerUp);
    elements.dialog.addEventListener("close", () => {
      cancelInteractionFrame();
      state.drag = null;
      delete document.documentElement.dataset.academy;
      closeAcademyWorker();
      if (returnFocusElement) {
        const target = returnFocusElement;
        returnFocusElement = null;
        requestAnimationFrame(() => target?.focus?.({ preventScroll: true }));
      }
    });
    elements.dialog.addEventListener("click", (event) => {
      if (event.target === elements.dialog) closeAcademy();
    });
    document.addEventListener("keydown", handleKeyboard);
  }

  window.BezierAcademy = Object.freeze({
    open: openAcademy,
    close: closeAcademy,
    selectModule,
    setPhase,
    resetCurrent: () => {
      resetLab();
      renderAll();
    },
    getState: () =>
      clone({
        moduleId: state.moduleId,
        phase: state.phase,
        progress: state.progress,
        lab: state.lab,
        recommendation: state.recommendation,
      }),
    validate: validateCurrent,
  });

  resetLab();
  renderProgress();
  renderModuleNavigation();
  bindEvents();
})();
