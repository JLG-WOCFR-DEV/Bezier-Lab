(function attachBezierStarterLevels(global) {
  "use strict";

  // Le catalogue complet est différé ; seul le premier niveau sert au premier
  // rendu. Copie conforme du premier niveau de levels.js (vérifiée par tests.html).
  const node = (x, y) => ({
    x,
    y,
    in: { x, y },
    out: { x, y },
    linked: true,
  });
  const viewBox = [0, 0, 1000, 700];
  global.BEZIER_BUILTIN_LEVELS = Object.freeze([
    {
      id: "segment-ouvert",
      title: "Segment ouvert",
      skill: "Deux clics",
      description: "Relier deux points sans créer de poignée.",
      instruction: "Cliquez au départ, puis à l’arrivée.",
      viewBox,
      targetMarkup: '<path fill-rule="evenodd" d="M 240 350 L 760 350" />',
      idealNodes: 2,
      maxNodes: 4,
      closed: false,
      starts: [{ x: 240, y: 350 }],
      ends: [{ x: 760, y: 350 }],
      tutorial: true,
      demo: "click",
      passScore: 68,
      pedagogy: {
        block: "segments",
        role: "core",
        objective: "Relier deux points sans créer de poignée.",
        prerequisites: [],
        demoMode: "auto",
        constrainAngles: false,
        focus: "placement",
        introduction: true,
        autoFinishOnArrival: true,
        guidedSteps: [0, 1],
      },
      solution: [{ closed: false, finished: true, points: [node(240, 350), node(760, 350)] }],
    },
  ]);
})(window);
