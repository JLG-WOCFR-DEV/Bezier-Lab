(function attachBezierStarterLevels(global) {
  "use strict";

  // Le premier écran n'a besoin que du tutoriel en cours. Le catalogue complet
  // de seize exercices arrive juste après le rendu initial via levels.js.
  const node = (x, y, inX = x, inY = y, outX = x, outY = y, linked = true) => ({
    x, y, in: { x: inX, y: inY }, out: { x: outX, y: outY }, linked,
  });
  const viewBox = [0, 0, 1000, 700];
  global.BEZIER_BUILTIN_LEVELS = Object.freeze([
    {
      id: "angles-nets", title: "Angles nets", skill: "Angles contraints",
      description: "Tracez une forme polygonale : chaque clic crée un angle et Maj verrouille le tracé par pas de 45°.",
      instruction: "Maintenez Maj pour tracer les murs, les deux pentes à 45° et la base, puis fermez au départ.",
      viewBox, targetMarkup: '<path d="M 250 520 L 250 320 L 500 70 L 750 320 L 750 520 Z" />',
      idealNodes: 5, maxNodes: 5, closed: true, starts: [{ x: 250, y: 520 }], tutorial: true, demo: "click", passScore: 68,
      solution: [{ closed: true, finished: true, points: [node(250, 520), node(250, 320), node(500, 70), node(750, 320), node(750, 520)] }],
    },
  ]);
})(window);
