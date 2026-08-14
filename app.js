(function startBezierLab() {
  "use strict";

  const Core = window.BezierCore;
  const StateCodecs = window.BezierStateCodecs;
  const EditorHistory = window.BezierEditorHistory;
  const builtInLevels = Array.from(window.BEZIER_BUILTIN_LEVELS || []);
  const Perf = window.BezierPerf || null;
  const PersistentStorage = window.BezierStorage || null;
  const GeometryCore = window.BezierGeometryCore || null;
  if (!Core || !StateCodecs || !EditorHistory || builtInLevels.length === 0) {
    throw new Error("Bézier Lab n’a pas pu charger son moteur, son état ou ses niveaux.");
  }
  const debugRequested = new URLSearchParams(window.location.search).get("debug") === "1";
  const APP_VERSION = "2.3.16";
  let lastRuntimeError = null;

  const {
    SVG_NS,
    buildCompoundPath,
    buildSubpath,
    clamp,
    compareSampleSets,
    createSpatialIndex,
    clone,
    constrainPoint,
    countNodes,
    insertNodeAtT,
    elevateQuadraticSegments,
    distance,
    makeId,
    percentile,
    point,
    reflectHandle,
    round,
    sanitizeLevelDefinition,
    sanitizeSolution,
    sanitizeSvg,
    parseLevelPack,
    createLevelPack,
    scoreDescriptor,
    scoreFromSamples,
  } = Core;

  const CAMERA_LIMITS = Object.freeze({ min: 0.5, max: 16, step: 1.25 });
  const SIDECAR_MAX_WIDTH = 720;
  const VALIDATION = Object.freeze({
    toleranceRatio: 0.0105,
    hardRatio: 0.018,
    segmentSamples: 72,
    finalSamples: 560,
  });
  const MASTERY_SCORE = 85;
  const VECTOR_SCORE_CALIBRATION = Object.freeze({
    version: 1,
    mode: "shadow",
    tolerance: 0.35,
    maxIouDelta: 0.025,
    contourWeight: 0.64,
    silhouetteWeight: 0.26,
    efficiencyWeight: 0.1,
  });
  const ADAPTIVE_SKILLS = Object.freeze({
    placement: Object.freeze({ label: "placement des nœuds", levelIds: Object.freeze(["angles-nets", "goutte"]) }),
    tangents: Object.freeze({ label: "tangentes et poignées", levelIds: Object.freeze(["cercle-equilibre", "goutte", "nuage"]) }),
    "independent-handles": Object.freeze({ label: "poignées dissociées", levelIds: Object.freeze(["coeur-cuspide", "feuille"]) }),
    efficiency: Object.freeze({ label: "économie de nœuds", levelIds: Object.freeze(["feuille", "angles-nets"]) }),
    "open-path": Object.freeze({ label: "courbes ouvertes", levelIds: Object.freeze(["vague-s"]) }),
    contours: Object.freeze({ label: "contours multiples", levelIds: Object.freeze(["anneau-double"]) }),
  });

  const PEN_PROFILES = Object.freeze({
    figma: Object.freeze({
      id: "figma",
      label: "Figma",
      shortLabel: "Figma",
      mark: "F",
      subtitle: "Réseau vectoriel",
      title: "Fermer sur un nœud, pas seulement au départ",
      summary: "Le tracé appartient à un réseau vectoriel sans direction imposée. Échap le laisse ouvert ; un clic sur un nœud déjà présent crée une région fermée, y compris au milieu du réseau.",
      openBehavior: "Échap désélectionne et laisse ouvert",
      closeBehavior: "Clic sur n’importe quel nœud existant",
      handleBehavior: "Aucun · angle · angle + longueur",
      create: "Cliquez pour un angle, ou cliquez-glissez pour créer les deux poignées selon le miroir sélectionné.",
      open: "Appuyez sur Échap. Le réseau reste ouvert et peut être repris depuis l’une de ses extrémités.",
      close: "Revenez sur n’importe quel nœud déjà posé. La branche rejoint ce nœud et forme une région fermée.",
      handles: "Choisissez Aucun, Angle ou Angle + longueur. Alt/Option libère temporairement la poignée déplacée.",
      fidelity: "Ce profil reproduit la logique documentée des réseaux vectoriels Figma et ses trois modes de mise en miroir. Il représente une branche à la fois : l’édition simultanée de réseaux multi-branches et le Shape Builder restent hors périmètre. Une région fermée peut être peinte ou vidée après aperçu, sans muter le tracé.",
      steps: Object.freeze([
        "Sélectionnez Figma puis choisissez un mode de miroir dans Propriétés.",
        "Cliquez-glissez pour poser un point courbe ; observez la poignée opposée.",
        "Appuyez sur Échap pour laisser la branche ouverte, puis cliquez une extrémité pour la reprendre.",
        "Sur un nouveau tracé, cliquez un nœud antérieur pour fermer une région à cet endroit.",
      ]),
    }),
    illustrator: Object.freeze({
      id: "illustrator",
      label: "Illustrator",
      shortLabel: "Ai",
      mark: "Ai",
      subtitle: "Chemin orienté",
      title: "Construire un chemin du premier au dernier nœud",
      summary: "Le chemin possède un début et une fin. Il se ferme sur le premier nœud par clic ou glissement ; Ctrl/Cmd-clic hors du chemin le laisse ouvert. Comme l’aperçu élastique est affiché dans Bézier Lab, Échap termine aussi le chemin.",
      openBehavior: "Ctrl/Cmd-clic · Échap avec aperçu · Entrée",
      closeBehavior: "Clic ou glisser sur le premier nœud",
      handleBehavior: "Angle lié, longueurs indépendantes",
      create: "Cliquez pour un angle ou cliquez-glissez pour un point lisse. Maj contraint la direction à 45°.",
      open: "Ctrl/Cmd-cliquez hors du chemin. Échap termine également le chemin lorsque l’aperçu élastique est visible — c’est le cas dans Bézier Lab. Entrée reste un raccourci pédagogique supplémentaire.",
      close: "Cliquez le premier nœud pour fermer sans modifier ses poignées, ou glissez dessus pour régler la tangente du segment de fermeture.",
      handles: "Les poignées restent colinéaires, mais peuvent avoir des longueurs différentes. Ctrl/Cmd-glisser crée cette asymétrie ; Alt/Option casse la liaison.",
      fidelity: "Le profil reprend les gestes documentés d’Illustrator : fermeture par clic ou glisser sur le premier point, sortie par Ctrl/Cmd-clic, fin par Échap lorsque l’aperçu élastique est actif, et longueurs de poignées inégales avec Ctrl/Cmd. Bézier Lab affiche toujours cet aperçu ; Entrée est conservée comme raccourci pédagogique supplémentaire.",
      steps: Object.freeze([
        "Posez le premier point, puis cliquez-glissez le suivant pour créer une courbe.",
        "Maintenez Ctrl/Cmd pendant un glisser pour conserver l’angle mais changer la longueur opposée.",
        "Cliquez le dernier nœud actif pour supprimer sa poignée sortante avant un segment droit ; Échap termine le chemin tant que l’aperçu élastique est visible.",
        "Fermez sur le premier nœud : cliquez pour une fermeture simple, glissez pour ajuster sa poignée entrante.",
      ]),
    }),
    affinity: Object.freeze({
      id: "affinity",
      label: "Affinity",
      shortLabel: "Af",
      mark: "Af",
      subtitle: "Sharp · Smooth · Smart",
      title: "Trois types de nœuds, une courbe orientée",
      summary: "Affinity construit une courbe orientée. Sharp, Smooth et Smart sont des types de nœuds visibles. Smart propose un lissage (angle et longueur) : c’est une assistance, pas une magie.",
      openBehavior: "Échap · Entrée · Ctrl/Cmd-clic",
      closeBehavior: "Clic ou glisser sur le premier nœud",
      handleBehavior: "Sharp · Smooth · Smart",
      create: "Cliquez pour un Sharp, ou cliquez-glissez pour un Smooth. Smart n’invente une poignée que si vous glissez, ou si vous convertissez un nœud déjà courbe.",
      open: "Échap, Entrée ou Ctrl/Cmd-clic hors du chemin terminent la courbe sans la fermer. Close Curve reste une commande séparée dans Affinity ; ici, la fermeture se fait sur le premier nœud.",
      close: "Revenez sur le premier nœud : cliquez pour fermer, ou glissez pour régler la poignée entrante.",
      handles: "Sharp laisse les poignées indépendantes. Smooth les aligne (angle lié, longueurs libres). Smart propose le même axe et la même longueur : assistance documentée, pas un lissage propriétaire.",
      fidelity: "Le profil reprend les types de nœuds documentés d’Affinity Designer (Sharp, Smooth, Smart) et la fermeture sur le point initial. Smart Mode de la Plume, qui ajuste automatiquement une courbe au clic, n’est pas reproduit : Bézier Lab n’invente aucun lissage non documenté. Smart égalise seulement l’angle et la longueur d’une poignée déjà posée.",
      steps: Object.freeze([
        "Sélectionnez Affinity, puis Sharp, et cliquez sans glisser : le nœud n’a pas de poignées.",
        "Passez en Smooth et cliquez-glissez : les poignées restent colinéaires.",
        "Sélectionnez un nœud courbe et choisissez Smart : l’assistance égalise l’angle et la longueur.",
        "Fermez sur le premier nœud, ou terminez ouvert par Échap.",
      ]),
    }),
    "bezier-game": Object.freeze({
      id: "bezier-game",
      label: "Bézier Game",
      shortLabel: "Jeu",
      mark: "B",
      subtitle: "Départ et fin guidés",
      title: "Atteindre le repère pour terminer le niveau",
      summary: "Le niveau impose un départ, une arrivée et un budget de nœuds. Les extrémités sont magnétiques ; le dernier geste ferme ou termine le contour puis lance immédiatement la validation.",
      openBehavior: "Arrivée imposée et magnétique",
      closeBehavior: "Retour magnétique au repère de départ",
      handleBehavior: "Poignées liées, Alt/Option pour séparer",
      create: "Commencez dans le repère pulsant. Le premier point est aligné exactement sur la position attendue.",
      open: "Pour une forme ouverte, atteignez le repère Fin avec le nombre de nœuds attendu : le tracé s’y aimante et se termine automatiquement.",
      close: "Pour une forme fermée, revenez près du repère Départ. Un clic ferme ; un glisser règle explicitement la poignée entrante du premier point.",
      handles: "Le jeu utilise une convention proche d’Illustrator : poignées liées par défaut, Maj pour les angles et Alt/Option pour les dissocier.",
      fidelity: "Les sources publiques confirment les repères de départ/arrivée, le budget de nœuds et une fin de niveau quand les extrémités attendues sont reliées. Elles ne prouvent pas une optimisation silencieuse des poignées : ce mode n’en invente donc aucune. Le magnétisme déplace uniquement l’ancre finale ; tout ajustement de poignée reste visible et contrôlé par votre glisser.",
      steps: Object.freeze([
        "Posez le premier nœud dans le repère Départ pulsant ; un clic hors de la zone est refusé.",
        "Construisez le contour sans dépasser le budget indiqué en bas du canevas.",
        "Approchez le dernier nœud du repère Fin — ou du Départ pour une forme fermée.",
        "Relâchez : l’ancre s’aimante, la forme se termine et la validation localisée démarre automatiquement.",
      ]),
    }),
  });

  const PEN_PROFILE_IDS = new Set(Object.keys(PEN_PROFILES));
  const MIRROR_MODE_IDS = new Set(["none", "angle", "angle-length"]);
  const AFFINITY_NODE_KINDS = Object.freeze({
    sharp: "none",
    smooth: "angle",
    smart: "angle-length",
  });
  const AFFINITY_KIND_IDS = new Set(Object.keys(AFFINITY_NODE_KINDS));
  const GUIDED = Object.freeze({ startRadiusPx: 34, endRadiusPx: 34, magnetRadiusPx: 48 });
  const HINT_LEVELS = Object.freeze([
    Object.freeze({ id: 0, label: "Aucune", button: "Aide progressive", description: "Aucune aide géométrique" }),
    Object.freeze({ id: 1, label: "Nœuds", button: "Aide : nœuds", description: "Afficher uniquement les zones d’ancrage expertes" }),
    Object.freeze({ id: 2, label: "Tangentes", button: "Aide : tangentes", description: "Ajouter les directions de tangente sans révéler leur longueur" }),
    Object.freeze({ id: 3, label: "Exacte", button: "Solution exacte", description: "Afficher les nœuds et les poignées exactes" }),
  ]);
  const UI_DENSITIES = new Set(["compact", "auto", "comfortable"]);
  const PERFORMANCE_MODES = new Set(["precise", "auto", "economy"]);

  const PRACTICE_SEQUENCES = Object.freeze({
    figma: Object.freeze({
      levelId: "vague-s",
      title: "Réseau vectoriel Figma",
      steps: Object.freeze([
        Object.freeze({
          id: "curve",
          title: "Créer une branche courbe",
          instruction: "Posez au moins deux nœuds et cliquez-glissez sur l’un d’eux. La branche doit contenir une vraie poignée de Bézier.",
          key: "Glisser",
          gesture: "Deux nœuds, dont un point courbe",
        }),
        Object.freeze({
          id: "open",
          title: "Laisser le réseau ouvert",
          instruction: "Appuyez sur Échap. Figma désélectionne la branche sans relier ses extrémités.",
          key: "Échap",
          gesture: "Terminer sans fermer",
        }),
        Object.freeze({
          id: "resume",
          title: "Reprendre une extrémité",
          instruction: "Avec la Plume, cliquez l’une des deux extrémités du tracé ouvert pour continuer depuis ce point.",
          key: "Clic",
          gesture: "Cliquer une extrémité ouverte",
        }),
        Object.freeze({
          id: "network-close",
          title: "Fermer sur un nœud intérieur",
          instruction: "Ajoutez deux nœuds, puis cliquez un nœud antérieur qui n’est pas le premier. Figma crée une boucle tout en conservant la branche initiale.",
          key: "Clic",
          gesture: "Fermer sur un nœud intérieur",
        }),
      ]),
    }),
    illustrator: Object.freeze({
      levelId: "coeur-cuspide",
      title: "Chemin orienté Illustrator",
      steps: Object.freeze([
        Object.freeze({
          id: "curve",
          title: "Créer un segment courbe",
          instruction: "Posez deux nœuds et cliquez-glissez sur au moins l’un d’eux pour créer des poignées liées.",
          key: "Glisser",
          gesture: "Deux nœuds avec une courbe",
        }),
        Object.freeze({
          id: "unequal",
          title: "Conserver l’axe, changer la longueur",
          instruction: "Ajoutez un nœud en maintenant Ctrl/Cmd pendant le glisser. Les poignées restent colinéaires mais deviennent inégales.",
          key: "Ctrl/Cmd",
          gesture: "Ctrl/Cmd + glisser",
        }),
        Object.freeze({
          id: "break",
          title: "Casser la tangente",
          instruction: "Maintenez Alt/Option et déplacez une poignée. La poignée opposée ne doit plus suivre.",
          key: "Alt/⌥",
          gesture: "Alt/Option + glisser une poignée",
        }),
        Object.freeze({
          id: "close-drag",
          title: "Fermer en réglant la tangente",
          instruction: "Revenez sur le premier nœud et glissez avant de relâcher. Le dernier segment se ferme et la poignée entrante du premier point est ajustée.",
          key: "Glisser",
          gesture: "Glisser sur le premier nœud",
        }),
      ]),
    }),
    affinity: Object.freeze({
      levelId: "coeur-cuspide",
      title: "Nœuds Affinity",
      steps: Object.freeze([
        Object.freeze({
          id: "affinity-sharp",
          title: "Poser un Sharp",
          instruction: "Choisissez Sharp, puis cliquez sans glisser. Le nœud n’a pas de poignées : Smart n’invente pas de courbe au clic.",
          key: "Clic",
          gesture: "Nœud Sharp sans poignées",
        }),
        Object.freeze({
          id: "affinity-smooth",
          title: "Créer un Smooth",
          instruction: "Passez en Smooth, puis cliquez-glissez. Les poignées restent colinéaires ; les longueurs peuvent différer.",
          key: "Glisser",
          gesture: "Smooth : angle lié",
        }),
        Object.freeze({
          id: "affinity-smart",
          title: "Proposer un Smart",
          instruction: "Sélectionnez un nœud courbe et choisissez Smart. L’assistance égalise l’angle et la longueur. Ce n’est pas une magie.",
          key: "Smart",
          gesture: "Assistance angle + longueur",
        }),
        Object.freeze({
          id: "affinity-close",
          title: "Fermer sur le premier nœud",
          instruction: "Revenez sur le premier nœud et cliquez ou glissez pour fermer, comme une courbe Affinity.",
          key: "Fermer",
          gesture: "Fermer sur le départ",
        }),
      ]),
    }),
    "bezier-game": Object.freeze({
      levelId: "cercle-equilibre",
      title: "Fin guidée du Bézier Game",
      steps: Object.freeze([
        Object.freeze({
          id: "guided-start",
          title: "Commencer au repère",
          instruction: "Posez le premier nœud dans le cercle Départ. Un clic en dehors de cette zone est refusé.",
          key: "Départ",
          gesture: "Cliquer dans le repère pulsant",
        }),
        Object.freeze({
          id: "curve",
          title: "Créer la première tangente",
          instruction: "Sans relâcher trop vite, glissez pour donner une poignée au premier ou au prochain nœud.",
          key: "Glisser",
          gesture: "Créer une vraie poignée",
        }),
        Object.freeze({
          id: "budget-ready",
          title: "Utiliser le budget attendu",
          instruction: "Continuez jusqu’au nombre de nœuds indiqué. La fermeture magnétique reste verrouillée tant que le contour est incomplet.",
          key: "Nœuds",
          gesture: "Atteindre le nombre idéal",
        }),
        Object.freeze({
          id: "guided-finish",
          title: "Revenir au repère de départ",
          instruction: "Approchez le pointeur du cercle Départ et relâchez. Le dernier geste s’aimante et termine automatiquement le contour.",
          key: "Fin",
          gesture: "Fermer dans la zone magnétique",
        }),
      ]),
    }),
  });

  const STORAGE = Object.freeze({
    progress: "bezier-lab-progress-v1",
    settings: "bezier-lab-settings-v1",
    customLevels: "bezier-lab-custom-levels-v1",
  });

  const $ = {
    root: document.documentElement,
    stage: document.getElementById("game-stage"),
    stageFrame: document.getElementById("stage-frame"),
    penCursorHud: document.getElementById("pen-cursor-hud"),
    penCursorIcon: document.getElementById("pen-cursor-icon"),
    penCursorLabel: document.getElementById("pen-cursor-label"),
    brandCluster: document.querySelector(".brand-cluster"),
    commandIsland: document.querySelector(".command-island"),
    bottomCommandDock: document.querySelector(".bottom-command-dock"),
    targetZoneLayer: document.getElementById("target-zone-layer"),
    targetLayer: document.getElementById("target-layer"),
    targetStartLayer: document.getElementById("target-start-layer"),
    comparisonReplayLayer: document.getElementById("comparison-replay-layer"),
    comparisonReplaySolution: document.getElementById("comparison-replay-solution"),
    comparisonReplayUser: document.getElementById("comparison-replay-user"),
    userPath: document.getElementById("user-path"),
    previewPath: document.getElementById("preview-path"),
    validationProbePath: document.getElementById("validation-probe-path"),
    handlesLayer: document.getElementById("handles-layer"),
    anchorsLayer: document.getElementById("anchors-layer"),
    diagnosticLayer: document.getElementById("diagnostic-layer"),
    healthLayer: document.getElementById("health-layer"),
    validationMarkerLayer: document.getElementById("feedback-marker-layer"),
    emptyState: document.getElementById("empty-state"),
    validationFeedback: document.getElementById("stage-feedback"),
    validationFeedbackTitle: document.getElementById("stage-feedback-title"),
    validationFeedbackMessage: document.getElementById("stage-feedback-message"),
    stageResultSheet: document.getElementById("stage-result-sheet"),
    stageResultScore: document.getElementById("stage-result-score"),
    stageResultKicker: document.getElementById("stage-result-kicker"),
    stageResultTitle: document.getElementById("stage-result-title"),
    stageResultSummary: document.getElementById("stage-result-summary"),
    stageResultCoach: document.getElementById("stage-result-coach"),
    stageResultReplay: document.getElementById("stage-result-replay"),
    stageResultPractice: document.getElementById("stage-result-practice"),
    stageResultCorrect: document.getElementById("stage-result-correct"),
    stageResultNext: document.getElementById("stage-result-next"),
    stageNodeCounter: document.getElementById("stage-node-counter"),
    practiceCoach: document.getElementById("practice-coach"),
    practiceProfileMark: document.getElementById("practice-profile-mark"),
    practiceProfileName: document.getElementById("practice-profile-name"),
    practiceTitle: document.getElementById("practice-title"),
    practiceStepCount: document.getElementById("practice-step-count"),
    practiceProgressBar: document.getElementById("practice-progress-bar"),
    practiceInstruction: document.getElementById("practice-instruction"),
    practiceGestureKey: document.getElementById("practice-gesture-key"),
    practiceGestureLabel: document.getElementById("practice-gesture-label"),
    practiceNudge: document.getElementById("practice-nudge"),
    practiceCloseButton: document.getElementById("practice-close-button"),
    practiceRestartButton: document.getElementById("practice-restart-button"),
    practiceFinishButton: document.getElementById("practice-finish-button"),
    levelPosition: document.getElementById("level-position"),
    levelTitle: document.getElementById("level-title"),
    levelSkill: document.getElementById("level-skill"),
    levelDescription: document.getElementById("level-description"),
    levelInstruction: document.getElementById("level-instruction"),
    levelList: document.getElementById("level-list"),
    stageLevelPopover: document.getElementById("stage-level-popover"),
    stageLevelList: document.getElementById("stage-level-list"),
    nodesUsed: document.getElementById("nodes-used"),
    nodesMax: document.getElementById("nodes-max"),
    nodesIdeal: document.getElementById("nodes-ideal"),
    budgetFill: document.getElementById("budget-fill"),
    budgetTrack: document.querySelector(".budget-track"),
    budgetStatus: document.getElementById("budget-status"),
    stageStatus: document.getElementById("stage-status"),
    contextHelp: document.getElementById("context-help"),
    checkButton: document.getElementById("check-button"),
    checkButtonLabel: document.querySelector("#check-button > span"),
    showSolutionButton: document.getElementById("show-solution-button"),
    hintButtonLabel: document.getElementById("hint-button-label"),
    hintLevelButtons: Array.from(document.querySelectorAll("#hint-level-switcher [data-hint-level]")),
    undoButton: document.getElementById("undo-button"),
    redoButton: document.getElementById("redo-button"),
    clearButton: document.getElementById("clear-button"),
    restartLevelButton: document.getElementById("restart-level-button"),
    resetProgressButton: document.getElementById("reset-progress-button"),
    exportResultsButton: document.getElementById("export-results-button"),
    workshopButton: document.getElementById("workshop-button"),
    workshopSessionButton: document.getElementById("workshop-session-button"),
    importButton: document.getElementById("import-button"),
    fileInput: document.getElementById("svg-file-input"),
    levelPackFileInput: document.getElementById("level-pack-file-input"),
    importPackButton: document.getElementById("import-pack-button"),
    exportLevelsButton: document.getElementById("export-levels-button"),
    customLevelSection: document.getElementById("custom-level-section"),
    customLevelState: document.getElementById("custom-level-state"),
    customLevelNote: document.getElementById("custom-level-note"),
    editCustomLevelButton: document.getElementById("edit-custom-level-button"),
    exportCurrentLevelButton: document.getElementById("export-current-level-button"),
    deleteCustomLevelButton: document.getElementById("delete-custom-level-button"),
    authorBar: document.getElementById("author-bar"),
    authorTitle: document.getElementById("author-title"),
    authorStatus: document.getElementById("author-status"),
    authorNodeCount: document.getElementById("author-node-count"),
    authorContourCount: document.getElementById("author-contour-count"),
    authorCancelButton: document.getElementById("author-cancel-button"),
    authorSaveButton: document.getElementById("author-save-button"),
    themeButton: document.getElementById("theme-button"),
    shortcutsButton: document.getElementById("shortcuts-button"),
    tutorialButton: document.getElementById("tutorial-button"),
    profileTutorialButton: document.getElementById("profile-tutorial-button"),
    profilePracticeButton: document.getElementById("profile-practice-button"),
    profileContextChip: document.getElementById("profile-context-chip"),
    profileContextLabel: document.getElementById("profile-context-label"),
    profileContextMark: document.querySelector(".profile-context-mark"),
    stageProfileLabel: document.getElementById("stage-profile-label"),
    breakButtonText: document.querySelector("#break-button > span:last-child"),
    penProfileButtons: Array.from(document.querySelectorAll(".pen-profile-choice[data-pen-profile]")),
    profileBehaviorMark: document.getElementById("profile-behavior-mark"),
    profileBehaviorName: document.getElementById("profile-behavior-name"),
    profileBehaviorSubtitle: document.getElementById("profile-behavior-subtitle"),
    profileBehaviorSummary: document.getElementById("profile-behavior-summary"),
    profileOpenBehavior: document.getElementById("profile-open-behavior"),
    profileCloseBehavior: document.getElementById("profile-close-behavior"),
    profileHandleBehavior: document.getElementById("profile-handle-behavior"),
    figmaMirroringTemplate: document.getElementById("figma-mirroring-template"),
    figmaMirroring: document.getElementById("figma-mirroring"),
    affinityNodesTemplate: document.getElementById("affinity-nodes-template"),
    affinityNodes: document.getElementById("affinity-nodes"),
    affinityNodeButtons: Array.from(document.querySelectorAll("[data-affinity-node]")),
    affinityNodeStatus: document.getElementById("affinity-node-status"),
    figmaRegionPaint: document.getElementById("figma-region-paint"),
    figmaRegionPreview: document.getElementById("figma-region-preview"),
    figmaRegionApply: document.getElementById("figma-region-apply"),
    figmaRegionStatus: document.getElementById("figma-region-status"),
    mirrorModeButtons: Array.from(document.querySelectorAll("[data-mirror-mode]")),
    tutorialDialog: document.getElementById("tutorial-dialog"),
    tutorialProfileButtons: Array.from(document.querySelectorAll("[data-tutorial-profile]")),
    tutorialDiagram: document.getElementById("tutorial-diagram"),
    tutorialProfileKicker: document.getElementById("tutorial-profile-kicker"),
    tutorialProfileTitle: document.getElementById("tutorial-profile-title"),
    tutorialProfileSummary: document.getElementById("tutorial-profile-summary"),
    tutorialCreateCopy: document.getElementById("tutorial-create-copy"),
    tutorialOpenCopy: document.getElementById("tutorial-open-copy"),
    tutorialCloseCopy: document.getElementById("tutorial-close-copy"),
    tutorialHandlesCopy: document.getElementById("tutorial-handles-copy"),
    tutorialSteps: document.getElementById("tutorial-steps"),
    tutorialStepCount: document.getElementById("tutorial-step-count"),
    tutorialFidelityNote: document.querySelector("#tutorial-fidelity-note p"),
    tutorialUseProfileButton: document.getElementById("tutorial-use-profile-button"),
    tutorialPracticeButton: document.getElementById("tutorial-practice-button"),
    layoutButtons: Array.from(document.querySelectorAll("[data-layout-choice]")),
    snapButton: document.getElementById("snap-button"),
    breakButton: document.getElementById("break-button"),
    zoomOutButton: document.getElementById("zoom-out-button"),
    zoomInButton: document.getElementById("zoom-in-button"),
    zoomFitButton: document.getElementById("zoom-fit-button"),
    zoomReadout: document.getElementById("zoom-readout"),
    focusStageButton: document.getElementById("focus-stage-button"),
    leftPanelToggle: document.getElementById("left-panel-toggle"),
    rightPanelToggle: document.getElementById("right-panel-toggle"),
    leftPanelClose: document.getElementById("left-panel-close"),
    rightPanelClose: document.getElementById("right-panel-close"),
    levelPanel: document.querySelector(".level-panel"),
    inspectorPanel: document.querySelector(".inspector-panel"),
    targetToggle: document.getElementById("target-toggle"),
    handlesToggle: document.getElementById("handles-toggle"),
    diagnosticToggle: document.getElementById("diagnostic-toggle"),
    healthToggle: document.getElementById("health-toggle"),
    healthContent: document.getElementById("path-health-content"),
    healthSummary: document.getElementById("path-health-summary"),
    healthList: document.getElementById("path-health-list"),
    healthArea: document.getElementById("health-area"),
    healthPerimeter: document.getElementById("health-perimeter"),
    healthOrientation: document.getElementById("health-orientation"),
    healthRegions: document.getElementById("health-regions"),
    healthPreview: document.getElementById("path-health-preview"),
    healthPreviewCopy: document.getElementById("path-health-preview-copy"),
    healthApply: document.getElementById("path-health-apply"),
    healthCancel: document.getElementById("path-health-cancel"),
    uiDensityButtons: Array.from(document.querySelectorAll("#ui-density-switcher [data-ui-density]")),
    performanceModeButtons: Array.from(document.querySelectorAll("#performance-mode-switcher [data-performance-mode]")),
    performanceModeStatus: document.getElementById("performance-mode-status"),
    scorePlaceholder: document.getElementById("score-placeholder"),
    scoreContent: document.getElementById("score-content"),
    scoreValue: document.getElementById("score-value"),
    scoreRingValue: document.getElementById("score-ring-value"),
    scoreVerdict: document.getElementById("score-verdict"),
    metricContour: document.getElementById("metric-contour"),
    metricContourBar: document.getElementById("metric-contour-bar"),
    metricSilhouette: document.getElementById("metric-silhouette"),
    metricSilhouetteBar: document.getElementById("metric-silhouette-bar"),
    metricEfficiency: document.getElementById("metric-efficiency"),
    metricEfficiencyBar: document.getElementById("metric-efficiency-bar"),
    metricMeanError: document.getElementById("metric-mean-error"),
    metricP95Error: document.getElementById("metric-p95-error"),
    metricNodes: document.getElementById("metric-nodes"),
    correctionPlan: document.getElementById("correction-plan"),
    correctionPlanCount: document.getElementById("correction-plan-count"),
    correctionPlanList: document.getElementById("correction-plan-list"),
    correctionPlanEmpty: document.getElementById("correction-plan-empty"),
    bestScore: document.getElementById("best-score"),
    attemptCount: document.getElementById("attempt-count"),
    resultDialog: document.getElementById("result-dialog"),
    resultIcon: document.getElementById("result-icon"),
    resultKicker: document.getElementById("result-kicker"),
    resultTitle: document.getElementById("result-title"),
    resultSummary: document.getElementById("result-summary"),
    resultLocation: document.getElementById("result-location"),
    dialogScore: document.getElementById("dialog-score"),
    resultStars: document.getElementById("result-stars"),
    dialogContour: document.getElementById("dialog-contour"),
    dialogSilhouette: document.getElementById("dialog-silhouette"),
    dialogNodes: document.getElementById("dialog-nodes"),
    dialogContinueButton: document.getElementById("dialog-continue-button"),
    focusErrorButton: document.getElementById("focus-error-button"),
    nextLevelButton: document.getElementById("next-level-button"),
    shortcutsDialog: document.getElementById("shortcuts-dialog"),
    workshopDialog: document.getElementById("workshop-dialog"),
    workshopForm: document.getElementById("workshop-form"),
    workshopSteps: Array.from(document.querySelectorAll("[data-workshop-step]")),
    workshopHeading: document.getElementById("workshop-heading"),
    workshopSubtitle: document.getElementById("workshop-subtitle"),
    workshopCloseButton: document.getElementById("workshop-close-button"),
    workshopCancelButton: document.getElementById("workshop-cancel-button"),
    workshopPickSvgButton: document.getElementById("workshop-pick-svg-button"),
    workshopEmptyPickButton: document.getElementById("workshop-empty-pick-button"),
    workshopPreview: document.getElementById("workshop-preview"),
    workshopPreviewFrame: document.getElementById("workshop-preview-frame"),
    workshopTargetLayer: document.getElementById("workshop-target-layer"),
    workshopConstructiveLayer: document.getElementById("workshop-constructive-layer"),
    workshopMarkerLayer: document.getElementById("workshop-marker-layer"),
    workshopEmpty: document.getElementById("workshop-empty"),
    workshopContourList: document.getElementById("workshop-contour-list"),
    workshopContourHelp: document.getElementById("workshop-contour-help"),
    workshopMarkerModeButtons: Array.from(document.querySelectorAll("[data-workshop-marker-mode]")),
    workshopEndModeButton: document.getElementById("workshop-end-mode-button"),
    workshopReverseButton: document.getElementById("workshop-reverse-button"),
    workshopResetMarkersButton: document.getElementById("workshop-reset-markers-button"),
    workshopMarkerInstruction: document.getElementById("workshop-marker-instruction"),
    workshopMarkerCoordinates: document.getElementById("workshop-marker-coordinates"),
    workshopDiagnostics: document.getElementById("workshop-diagnostics"),
    workshopGeometryCount: document.getElementById("workshop-geometry-count"),
    workshopConstructiveSlot: document.getElementById("workshop-constructive-slot"),
    workshopConstructiveTemplate: document.getElementById("workshop-constructive-template"),
    workshopConstructiveCard: document.getElementById("workshop-constructive-card"),
    workshopConstructiveSelect: document.getElementById("workshop-constructive-select"),
    workshopOperandA: document.getElementById("workshop-operand-a"),
    workshopOperandB: document.getElementById("workshop-operand-b"),
    workshopSwapOperands: document.getElementById("workshop-swap-operands"),
    workshopOperandOrder: document.getElementById("workshop-operand-order"),
    workshopOperationButtons: Array.from(document.querySelectorAll("[data-workshop-operation]")),
    workshopConstructiveStatus: document.getElementById("workshop-constructive-status"),
    workshopConstructivePreview: document.getElementById("workshop-constructive-preview"),
    workshopConstructiveApply: document.getElementById("workshop-constructive-apply"),
    workshopConstructiveCancel: document.getElementById("workshop-constructive-cancel"),
    workshopConstructiveUndo: document.getElementById("workshop-constructive-undo"),
    workshopOffsetCard: document.getElementById("workshop-offset-card"),
    workshopOffsetOperand: document.getElementById("workshop-offset-operand"),
    workshopOffsetDistance: document.getElementById("workshop-offset-distance"),
    workshopOffsetOutput: document.getElementById("workshop-offset-output"),
    workshopOffsetSafety: document.getElementById("workshop-offset-safety"),
    workshopOffsetStatus: document.getElementById("workshop-offset-status"),
    workshopOffsetPreview: document.getElementById("workshop-offset-preview"),
    workshopOffsetApply: document.getElementById("workshop-offset-apply"),
    workshopOffsetCancel: document.getElementById("workshop-offset-cancel"),
    workshopOffsetUndo: document.getElementById("workshop-offset-undo"),
    workshopTitle: document.getElementById("workshop-title"),
    workshopSkill: document.getElementById("workshop-skill"),
    workshopDescription: document.getElementById("workshop-description"),
    workshopInstruction: document.getElementById("workshop-instruction"),
    workshopClosed: document.getElementById("workshop-closed"),
    workshopIdeal: document.getElementById("workshop-ideal"),
    workshopMax: document.getElementById("workshop-max"),
    workshopPassScore: document.getElementById("workshop-pass-score"),
    workshopTolerance: document.getElementById("workshop-tolerance"),
    workshopToleranceOutput: document.getElementById("workshop-tolerance-output"),
    workshopProfile: document.getElementById("workshop-profile"),
    workshopSolutionState: document.getElementById("workshop-solution-state"),
    workshopSolutionNote: document.getElementById("workshop-solution-note"),
    workshopRecordButton: document.getElementById("workshop-record-button"),
    workshopSaveButton: document.getElementById("workshop-save-button"),
    workshopDeleteButton: document.getElementById("workshop-delete-button"),
    toastRegion: document.getElementById("toast-region"),
    toolButtons: Array.from(document.querySelectorAll("[data-mode]")),
  };

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      console.warn(`Lecture impossible pour ${key}`, error);
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn(`Écriture impossible pour ${key}`, error);
      return false;
    }
  }

  // Large custom SVG levels are loaded asynchronously from IndexedDB after
  // the editor has painted. storage.js migrates the legacy localStorage key.
  const savedCustomLevels = [];
  const isolatedTestState = new URLSearchParams(window.location.search).get("testState") === "clean";
  const savedProgress = StateCodecs.decodeProgress(isolatedTestState ? null : readStorage(STORAGE.progress, null));
  const savedSettings = StateCodecs.decodeSettings(isolatedTestState ? null : readStorage(STORAGE.settings, null), {
    viewportWidth: window.innerWidth,
    defaultLevelId: builtInLevels[0].id,
  });
  const savedProfileId = savedSettings.penProfile;
  const editorHistory = EditorHistory.create({ limit: 100, clone });
  const geometryCache = GeometryCore?.createGeometryRevisionCache?.({ maxEntries: 128 }) || null;

  const state = {
    levels: builtInLevels.concat(savedCustomLevels),
    customLevels: savedCustomLevels,
    levelIndex: 0,
    paths: [],
    activePathIndex: null,
    selected: null,
    mode: "pen",
    hoverPoint: null,
    hoverTarget: null,
    pointerClient: null,
    pointerType: null,
    drag: null,
    showSolution: false,
    hintLevel: 0,
    maxHintLevelUsed: 0,
    correctionPlan: [],
    lastScore: null,
    lastDiagnostic: null,
    vectorShadowReports: [],
    healthPreview: null,
    pendingImport: null,
    workshop: null,
    authoring: null,
    regionPaintPreview: false,
    tutorialProfile: PEN_PROFILE_IDS.has(savedProfileId) ? savedProfileId : "bezier-game",
    practice: null,
    progress: savedProgress,
    settings: savedSettings,
    modifiers: {
      snap: false,
      breakHandles: false,
    },
    hintUsed: false,
    targetSamples: [],
    targetSpatialIndex: null,
    targetFillRaster: null,
    targetBounds: null,
    autoPerformance: { effective: "precise", slowVotes: 0, fastVotes: 0 },
    validationTimer: null,
    validationReport: null,
    finishState: null,
    finishPulseTimer: null,
    coaching: { levelId: null, key: null, count: 0, message: "" },
    replay: { active: false },
    compactViewport: window.innerWidth <= SIDECAR_MAX_WIDTH,
    compactToolsOpen: false,
    compactPanel: null,
    resizeTimer: null,
    camera: {
      homeViewBox: clone(builtInLevels[0].viewBox),
      center: point(
        builtInLevels[0].viewBox[0] + builtInLevels[0].viewBox[2] / 2,
        builtInLevels[0].viewBox[1] + builtInLevels[0].viewBox[3] / 2,
      ),
      zoom: 1,
      spaceHeld: false,
      panned: false,
    },
  };

  const renderRuntime = {
    anchors: new Map(),
    handles: new Map(),
    dragFrame: 0,
    hoverFrame: 0,
    cameraFrame: 0,
    pendingDragPoint: null,
    renderedPathData: "",
    healthPathData: null,
    healthExpectedClosed: null,
    healthReport: null,
  };

  function perfMeasure(name, callback) {
    return Perf?.measure ? Perf.measure(name, callback) : callback();
  }

  function currentLevel() {
    return state.levels[state.levelIndex];
  }

  function progressFor(levelId) {
    return state.progress.levels[levelId] || { bestScore: null, attempts: 0, completed: false };
  }

  function saveProgress() {
    state.progress = StateCodecs.decodeProgress(state.progress);
    writeStorage(STORAGE.progress, state.progress);
  }

  function saveSettings() {
    state.settings = StateCodecs.decodeSettings(state.settings, {
      viewportWidth: window.innerWidth,
      defaultLevelId: builtInLevels[0].id,
    });
    writeStorage(STORAGE.settings, state.settings);
  }

  function currentPenProfileId() {
    return PEN_PROFILE_IDS.has(state.settings.penProfile) ? state.settings.penProfile : "bezier-game";
  }

  function currentPenProfileDefinition() {
    return PEN_PROFILES[currentPenProfileId()];
  }

  function stageUnitsForPixels(pixels) {
    return Number(pixels) / Math.max(0.0001, stageScale());
  }

  function pointMirrorMode(pathPoint) {
    if (MIRROR_MODE_IDS.has(pathPoint?.mirror)) return pathPoint.mirror;
    return pathPoint?.linked === false ? "none" : "angle";
  }

  function setPointMirrorMode(pathPoint, mode) {
    const safeMode = MIRROR_MODE_IDS.has(mode) ? mode : "angle";
    pathPoint.mirror = safeMode;
    pathPoint.linked = safeMode !== "none";
    return safeMode;
  }

  function affinityKindFromMirror(mode) {
    if (mode === "none") return "sharp";
    if (mode === "angle-length") return "smart";
    return "smooth";
  }

  function mirrorFromAffinityKind(kind) {
    return AFFINITY_NODE_KINDS[kind] || "angle";
  }

  function currentAffinityNodeKind() {
    return AFFINITY_KIND_IDS.has(state.settings.affinityNodeKind)
      ? state.settings.affinityNodeKind
      : "sharp";
  }

  function profileMirrorMode(profileId = currentPenProfileId()) {
    if (profileId === "figma") return state.settings.figmaMirrorMode;
    if (profileId === "affinity") return mirrorFromAffinityKind(currentAffinityNodeKind());
    return "angle";
  }

  function profileUsesMirrorModes(profileId = currentPenProfileId()) {
    return profileId === "figma" || profileId === "affinity";
  }

  function profileIsOrientedPath(profileId = currentPenProfileId()) {
    return profileId === "illustrator" || profileId === "affinity";
  }

  function affinitySmartAssistCopy() {
    return window.BezierCourseCore?.smartAssistCopy?.()
      || "Smart est une assistance Affinity : il propose un lissage. Ce n’est pas une magie, ni une contrainte que Figma ou Illustrator exposent sous ce nom.";
  }

  function contourIndexForNextPath() {
    return state.paths.filter((pathItem) => pathItem.finished && pathItem.points.length >= 2).length;
  }

  function solutionPathForContour(index = contourIndexForNextPath()) {
    const solution = currentLevel()?.solution;
    if (!Array.isArray(solution) || solution.length === 0) return null;
    return solution[Math.min(index, solution.length - 1)] || null;
  }

  function guidedStartPoint(index = contourIndexForNextPath()) {
    const level = currentLevel();
    const explicit = Array.isArray(level?.starts) ? level.starts[index] : null;
    if (explicit && Number.isFinite(explicit.x) && Number.isFinite(explicit.y)) return point(explicit.x, explicit.y);
    const solution = solutionPathForContour(index);
    const first = solution?.points?.[0];
    return first ? point(first.x, first.y) : null;
  }

  function guidedEndPoint(index = contourIndexForNextPath()) {
    const level = currentLevel();
    if (level?.closed) return guidedStartPoint(index);
    const explicit = Array.isArray(level?.ends) ? level.ends[index] : null;
    if (explicit && Number.isFinite(explicit.x) && Number.isFinite(explicit.y)) return point(explicit.x, explicit.y);
    const solution = solutionPathForContour(index);
    const last = solution?.points?.[solution.points.length - 1];
    return last ? point(last.x, last.y) : null;
  }

  function expectedNodesForContour(index = contourIndexForNextPath()) {
    const solution = solutionPathForContour(index);
    if (Array.isArray(solution?.points) && solution.points.length > 0) return solution.points.length;
    const contours = Math.max(1, Number(currentLevel()?.targetContours) || currentLevel()?.starts?.length || 1);
    return Math.max(2, Math.round((Number(currentLevel()?.idealNodes) || 2) / contours));
  }

  function isNearStagePoint(candidate, target, radiusPx) {
    if (!candidate || !target) return false;
    return distance(candidate, target) <= stageUnitsForPixels(radiusPx);
  }

  function showGuidedGateFeedback(candidate, target, { title, message, zone = "au repère" } = {}) {
    if (!candidate || !target) return;
    const pixelDistance = distance(candidate, target) * stageScale();
    const report = {
      valid: false,
      label: "point",
      zone,
      direction: "doit rejoindre le repère",
      maxPixels: pixelDistance,
      worst: { userPoint: point(candidate.x, candidate.y), targetPoint: point(target.x, target.y) },
    };
    showValidationReport(report, {
      title: title || "Placez le point dans le repère",
      message: message || "Le profil Bézier Game impose le départ et l’arrivée du niveau.",
      tone: "info",
      duration: 3600,
    });
  }

  function practiceSequence(profileId = currentPenProfileId()) {
    return PRACTICE_SEQUENCES[profileId] || PRACTICE_SEQUENCES["bezier-game"];
  }

  function currentPracticeStep() {
    if (!state.practice?.active || state.practice.completed) return null;
    return practiceSequence(state.practice.profileId).steps[state.practice.stepIndex] || null;
  }

  function capturePracticeSession() {
    const history = editorHistory.exportStacks();
    return clone({
      levelId: currentLevel().id,
      geometry: snapshot(),
      undo: history.undo,
      redo: history.redo,
      showSolution: state.showSolution,
      hintLevel: state.hintLevel,
      maxHintLevelUsed: state.maxHintLevelUsed,
      correctionPlan: state.correctionPlan,
      lastScore: state.lastScore,
      lastDiagnostic: state.lastDiagnostic,
      hintUsed: state.hintUsed,
      validationReport: state.validationReport,
      finishState: state.finishState,
      camera: state.camera,
      mode: state.mode,
      profileId: currentPenProfileId(),
      lastLevelId: state.settings.lastLevelId,
    });
  }

  function setPracticeNudge(message = "", tone = "warning") {
    if (!$.practiceNudge) return;
    $.practiceNudge.hidden = !message;
    $.practiceNudge.textContent = message;
    $.practiceNudge.dataset.tone = tone;
  }

  function positionPracticeCoach() {
    if (!state.practice?.active || !$.practiceCoach || $.practiceCoach.hidden) return;
    const frameRect = $.stageFrame.getBoundingClientRect();
    if (frameRect.width <= 0 || frameRect.height <= 0) return;

    const leftPanel = visibleRelativeRect($.levelPanel, frameRect);
    const rightPanel = visibleRelativeRect($.inspectorPanel, frameRect);
    const command = visibleRelativeRect($.commandIsland, frameRect);
    const brand = visibleRelativeRect($.brandCluster, frameRect);
    const status = visibleRelativeRect($.stageStatus, frameRect);
    const dock = visibleRelativeRect($.bottomCommandDock, frameRect);
    const topControls = [command, brand, status].filter(Boolean);

    let leftSafe = leftPanel ? leftPanel.right + 12 : 12;
    let rightSafe = rightPanel ? rightPanel.left - 12 : frameRect.width - 12;
    const topSafe = Math.max(12, ...topControls.map((rect) => rect.bottom + 12));
    const bottomSafe = dock ? dock.top - 12 : frameRect.height - 12;
    let width = Math.min(360, Math.max(260, rightSafe - leftSafe));

    $.practiceCoach.style.width = `${round(width, 1)}px`;
    const coachHeight = $.practiceCoach.offsetHeight || 190;
    let left = leftSafe;
    let top = topSafe;

    if (rightSafe - leftSafe < 270 || window.innerWidth <= 820) {
      width = Math.min(340, Math.max(240, frameRect.width - 16));
      left = (frameRect.width - width) / 2;
      top = Math.max(topSafe, bottomSafe - coachHeight);
      $.practiceCoach.style.width = `${round(width, 1)}px`;
    } else if (top + coachHeight > bottomSafe) {
      top = Math.max(12, bottomSafe - coachHeight);
    }

    left = clamp(left, 8, Math.max(8, frameRect.width - width - 8));
    top = clamp(top, 8, Math.max(8, frameRect.height - coachHeight - 8));
    $.practiceCoach.style.left = `${round(left, 1)}px`;
    $.practiceCoach.style.top = `${round(top, 1)}px`;
  }

  function renderPracticeCoach() {
    if (!$.practiceCoach) return;
    const active = Boolean(state.practice?.active);
    $.practiceCoach.hidden = !active;
    $.root.dataset.practice = String(active);
    if (!active) return;

    const profile = PEN_PROFILES[state.practice.profileId];
    const sequence = practiceSequence(state.practice.profileId);
    const completed = Boolean(state.practice.completed);
    const step = completed ? null : sequence.steps[state.practice.stepIndex];
    const total = sequence.steps.length;
    const progress = completed ? 1 : (state.practice.stepIndex + 1) / total;

    $.practiceCoach.classList.toggle("is-course-complete", completed);
    $.practiceCoach.classList.remove("is-step-complete");
    if ($.practiceProfileMark) $.practiceProfileMark.textContent = profile.mark;
    if ($.practiceProfileName) $.practiceProfileName.textContent = profile.label;
    if ($.practiceProgressBar) {
      $.practiceProgressBar.style.setProperty("--practice-progress", `${round(progress * 100, 1)}%`);
      $.practiceProgressBar.style.width = `${round(progress * 100, 1)}%`;
    }

    if (completed) {
      if ($.practiceTitle) $.practiceTitle.textContent = "Séquence terminée";
      if ($.practiceStepCount) $.practiceStepCount.textContent = `${total} gestes sur ${total}`;
      if ($.practiceInstruction) $.practiceInstruction.textContent = `Vous avez reproduit les gestes distinctifs du profil ${profile.label}. Revenez au niveau pour les appliquer sur une forme notée.`;
      if ($.practiceGestureKey) $.practiceGestureKey.textContent = "✓";
      if ($.practiceGestureLabel) $.practiceGestureLabel.textContent = "Tous les gestes ont été reconnus";
      if ($.practiceFinishButton) $.practiceFinishButton.hidden = false;
      setPracticeNudge("Pratique réussie. Le tracé d’exercice ne modifie pas vos scores.", "success");
    } else if (step) {
      if ($.practiceTitle) $.practiceTitle.textContent = step.title;
      if ($.practiceStepCount) $.practiceStepCount.textContent = `Étape ${state.practice.stepIndex + 1} sur ${total}`;
      if ($.practiceInstruction) $.practiceInstruction.textContent = step.instruction;
      if ($.practiceGestureKey) $.practiceGestureKey.textContent = step.key;
      if ($.practiceGestureLabel) $.practiceGestureLabel.textContent = step.gesture;
      if ($.practiceFinishButton) $.practiceFinishButton.hidden = true;
      if (!state.practice.nudge) setPracticeNudge();
    }

    window.requestAnimationFrame(positionPracticeCoach);
  }

  function practiceAccepts(stepId, type, detail) {
    switch (stepId) {
      case "curve":
        if (type !== "anchor-created" || !detail.hasCurve) return false;
        return state.practice?.profileId === "bezier-game" || detail.pathPointCount >= 2;
      case "open":
        return type === "path-finished-open" && detail.profileId === "figma" && detail.reason === "escape";
      case "resume":
        return type === "path-resumed" && detail.profileId === "figma";
      case "network-close":
        return type === "path-closed" && detail.profileId === "figma" && detail.closeIndex > 0;
      case "unequal":
        return type === "anchor-created" && detail.profileId === "illustrator" && detail.usedCommand && detail.unequalLinked;
      case "break":
        return (type === "anchor-created" || type === "handle-adjusted") && detail.profileId === "illustrator" && detail.broken;
      case "close-drag":
        return type === "path-closed" && detail.profileId === "illustrator" && detail.dragged && detail.closeIndex === 0;
      case "guided-start":
        return type === "guided-start" && detail.profileId === "bezier-game";
      case "budget-ready":
        return type === "node-count" && detail.profileId === "bezier-game" && detail.count >= detail.expected;
      case "guided-finish":
        return type === "path-closed" && detail.profileId === "bezier-game";
      case "affinity-sharp":
        return type === "anchor-created" && detail.profileId === "affinity" && !detail.hasCurve;
      case "affinity-smooth":
        return type === "anchor-created" && detail.profileId === "affinity" && detail.hasCurve && detail.mirrorMode === "angle";
      case "affinity-smart":
        return detail.profileId === "affinity"
          && (detail.nodeKind === "smart" || detail.mirrorMode === "angle-length")
          && (type === "node-kind-changed" || type === "anchor-created" || type === "handle-adjusted")
          && Boolean(detail.hasCurve || detail.appliedAssist);
      case "affinity-close":
        return type === "path-closed" && detail.profileId === "affinity" && detail.closeIndex === 0;
      default:
        return false;
    }
  }

  function practiceMismatchHint(stepId, type, detail) {
    if (stepId === "network-close" && type === "path-closed" && detail.closeIndex === 0) {
      return "Cette fermeture rejoint le premier nœud. Pour montrer la logique Figma, recommencez puis fermez sur un nœud intérieur.";
    }
    if (stepId === "unequal" && type === "anchor-created" && detail.hasCurve && !detail.usedCommand) {
      return "La courbe est créée, mais les deux poignées restent de même longueur. Maintenez Ctrl/Cmd pendant le glisser du prochain nœud.";
    }
    if (stepId === "break" && type === "handle-adjusted" && !detail.broken) {
      return "La poignée opposée suit encore. Maintenez Alt/Option pendant le déplacement pour casser la liaison.";
    }
    if (stepId === "close-drag" && type === "path-closed" && !detail.dragged) {
      return "Le chemin est fermé par un clic simple. Recommencez la pratique et glissez sur le premier nœud pour régler sa poignée entrante.";
    }
    return "Le geste n’est pas encore celui attendu. Suivez l’indication affichée dans la fiche.";
  }

  function notifyPractice(type, detail = {}) {
    if (!state.practice?.active || state.practice.completed) return false;
    const step = currentPracticeStep();
    if (!step) return false;
    const payload = { ...detail, profileId: detail.profileId || currentPenProfileId() };

    if (!practiceAccepts(step.id, type, payload)) {
      const relevant = new Set(["anchor-created", "handle-adjusted", "path-finished-open", "path-resumed", "path-closed"]);
      const isPreparatoryAnchor = step.id === "curve" && type === "anchor-created" && (payload.pathPointCount || 0) < 2;
      const isBudgetBuildingAnchor = step.id === "budget-ready" && type === "anchor-created";
      if (relevant.has(type) && !isPreparatoryAnchor && !isBudgetBuildingAnchor) {
        state.practice.nudge = practiceMismatchHint(step.id, type, payload);
        setPracticeNudge(state.practice.nudge, "warning");
        window.requestAnimationFrame(positionPracticeCoach);
      }
      return false;
    }

    state.practice.nudge = "Geste reconnu. Passez à l’étape suivante.";
    state.practice.completedSteps.push(step.id);
    if (state.practice.stepIndex >= practiceSequence(state.practice.profileId).steps.length - 1) {
      state.practice.completed = true;
    } else {
      state.practice.stepIndex += 1;
    }
    renderPracticeCoach();
    setPracticeNudge(state.practice.completed
      ? "Séquence complète. Vous pouvez revenir à votre niveau."
      : "Geste reconnu. Passez à l’étape suivante.", "success");
    return true;
  }

  function startPractice(profileId = currentPenProfileId()) {
    const safeProfileId = PEN_PROFILE_IDS.has(profileId) ? profileId : currentPenProfileId();
    if (state.practice?.active) exitPractice({ announce: false });
    const saved = capturePracticeSession();
    const sequence = practiceSequence(safeProfileId);
    state.practice = {
      active: true,
      profileId: safeProfileId,
      stepIndex: 0,
      completedSteps: [],
      completed: false,
      nudge: "",
      saved,
    };
    $.root.dataset.practice = "true";
    setPenProfile(safeProfileId, { announce: false });
    loadLevel(getLevelIndexById(sequence.levelId));
    setMode("pen");
    hideValidationFeedback({ clearMarker: true, clearReport: true });
    renderPracticeCoach();
    showToast("Pratique guidée", `Quatre gestes ${PEN_PROFILES[safeProfileId].label} à reproduire. Vos scores ne seront pas modifiés.`, "info");
  }

  function restartPractice() {
    if (!state.practice?.active) return;
    const sequence = practiceSequence(state.practice.profileId);
    state.practice.stepIndex = 0;
    state.practice.completedSteps = [];
    state.practice.completed = false;
    state.practice.nudge = "";
    loadLevel(getLevelIndexById(sequence.levelId));
    setMode("pen");
    renderPracticeCoach();
  }

  function exitPractice({ announce = true } = {}) {
    if (!state.practice?.active) return;
    const practice = state.practice;
    const saved = practice.saved;
    const wasCompleted = practice.completed;
    state.practice = null;
    $.root.dataset.practice = "false";
    if ($.practiceCoach) $.practiceCoach.hidden = true;

    setPenProfile(saved.profileId, { announce: false });
    loadLevel(getLevelIndexById(saved.levelId));
    state.paths = clone(saved.geometry?.paths || []);
    state.activePathIndex = Number.isInteger(saved.geometry?.activePathIndex) ? saved.geometry.activePathIndex : null;
    state.selected = saved.geometry?.selected ? clone(saved.geometry.selected) : null;
    editorHistory.importStacks(saved);
    state.hintLevel = Number.isFinite(saved.hintLevel) ? clamp(Math.round(saved.hintLevel), 0, HINT_LEVELS.length - 1) : (saved.showSolution ? 3 : 0);
    state.showSolution = state.hintLevel > 0;
    state.maxHintLevelUsed = Number.isFinite(saved.maxHintLevelUsed) ? clamp(Math.round(saved.maxHintLevelUsed), 0, HINT_LEVELS.length - 1) : state.hintLevel;
    state.correctionPlan = Array.isArray(saved.correctionPlan) ? clone(saved.correctionPlan) : [];
    state.lastScore = saved.lastScore ? clone(saved.lastScore) : null;
    state.lastDiagnostic = saved.lastDiagnostic ? clone(saved.lastDiagnostic) : null;
    state.hintUsed = Boolean(saved.hintUsed);
    state.validationReport = saved.validationReport ? clone(saved.validationReport) : null;
    state.finishState = saved.finishState ? clone(saved.finishState) : null;
    state.camera = saved.camera ? clone(saved.camera) : state.camera;
    state.mode = saved.mode || "pen";
    state.settings.lastLevelId = saved.lastLevelId || saved.levelId;
    saveSettings();
    updatePenProfileUi();
    setMode(state.mode);
    applyCameraViewBox();
    updateSolutionButton();
    updateScorePanel();
    if (state.lastDiagnostic && state.settings.diagnosticVisible) {
      renderDiagnostic(state.lastDiagnostic.userSamples, state.lastDiagnostic.distances, state.lastDiagnostic.diagonal);
    }
    renderScene();
    if (announce) showToast(wasCompleted ? "Pratique terminée" : "Pratique quittée", "Votre niveau précédent a été restauré sans modification.", wasCompleted ? "success" : "info");
  }

  function pointerTargetFromEvent(event) {
    const anchor = event.target.closest?.(".anchor-hit");
    if (anchor) {
      return {
        kind: "anchor",
        pathIndex: Number(anchor.dataset.pathIndex),
        pointIndex: Number(anchor.dataset.pointIndex),
      };
    }
    const handle = event.target.closest?.(".handle-hit");
    if (handle) {
      return {
        kind: "handle",
        pathIndex: Number(handle.dataset.pathIndex),
        pointIndex: Number(handle.dataset.pointIndex),
        handleType: handle.dataset.handleType,
      };
    }
    return null;
  }

  function penActionForContext(event = {}) {
    if (state.drag || state.camera.spaceHeld) return null;
    const target = state.hoverTarget;
    const profileId = currentPenProfileId();

    if (state.mode === "edit") {
      if (target?.kind === "anchor") return { icon: "↕", label: "Déplacer le nœud", tone: "default" };
      if (target?.kind === "handle") return { icon: "↗", label: "Ajuster la poignée", tone: "default" };
      return { icon: "+", label: "Cliquer le trait pour insérer", tone: "default" };
    }

    if (target?.kind === "handle") {
      return { icon: "↗", label: modifierBreak(event) ? "Poignée libre" : "Ajuster la poignée", tone: "default" };
    }

    if (target?.kind === "anchor") {
      const pathItem = state.paths[target.pathIndex];
      const pointIndex = target.pointIndex;
      const lastIndex = (pathItem?.points?.length || 1) - 1;
      if (!pathItem) return null;

      if (state.activePathIndex === null && pathItem.finished && !pathItem.closed && (pointIndex === 0 || pointIndex === lastIndex)) {
        return { icon: "↗", label: "Reprendre cette extrémité", tone: "success" };
      }

      if (state.activePathIndex === target.pathIndex && pathItem.points.length >= 2) {
        if (profileId === "figma" && pointIndex < lastIndex) {
          return { icon: "○", label: pointIndex === 0 ? "Fermer au départ" : "Fermer sur ce nœud", tone: "success" };
        }
        if (pointIndex === 0 && profileId !== "figma") {
          if (profileId === "bezier-game") {
            const expected = expectedNodesForContour(contourIndexForNextPath());
            const missing = Math.max(0, expected - pathItem.points.length);
            if (missing > 0) return { icon: "!", label: `${missing} nœud${missing > 1 ? "s" : ""} manquant${missing > 1 ? "s" : ""}`, tone: "warning" };
            return { icon: "✓", label: "Fermer et valider", tone: "success" };
          }
          return { icon: "○", label: "Cliquer ou glisser pour fermer", tone: "success" };
        }
        if (profileIsOrientedPath(profileId) && pointIndex === lastIndex && distance(pathItem.points[pointIndex].out, pathItem.points[pointIndex]) > 0.8) {
          return { icon: "⌁", label: profileId === "affinity" ? "Repartir en Sharp" : "Repartir en angle", tone: "default" };
        }
      }
      return { icon: "•", label: "Point existant", tone: "default", compact: true };
    }

    if (profileIsOrientedPath(profileId) && state.activePathIndex !== null && modifierCommand(event)) {
      return { icon: "⌘", label: profileId === "affinity" ? "Clic : finir ouvert" : "Clic : finir · glisser : poignées inégales", tone: "default" };
    }

    if (profileId === "bezier-game" && state.hoverPoint) {
      const contourIndex = contourIndexForNextPath();
      const activePath = state.activePathIndex === null ? null : state.paths[state.activePathIndex];
      if (!activePath) {
        const start = guidedStartPoint(contourIndex);
        if (start && isNearStagePoint(state.hoverPoint, start, GUIDED.startRadiusPx)) return { icon: "●", label: "Placer le départ", tone: "success" };
        return { icon: "!", label: "Départ imposé", tone: "warning" };
      }
      const end = guidedEndPoint(contourIndex);
      const expected = expectedNodesForContour(contourIndex);
      if (end && isNearStagePoint(state.hoverPoint, end, GUIDED.magnetRadiusPx)) {
        const missing = Math.max(0, expected - activePath.points.length);
        if (missing > 0) return { icon: "!", label: `${missing} nœud${missing > 1 ? "s" : ""} avant la fin`, tone: "warning" };
        return { icon: "✓", label: currentLevel().closed ? "Fermer automatiquement" : "Terminer automatiquement", tone: "success" };
      }
    }

    return state.activePathIndex === null
      ? { icon: "+", label: "Commencer un tracé", tone: "default" }
      : { icon: "+", label: "Ajouter un nœud", tone: "default" };
  }

  function hidePenCursorHud() {
    if (!$.penCursorHud) return;
    $.penCursorHud.hidden = true;
    $.stage.removeAttribute("data-pen-action");
  }

  function updatePenCursorHud(event = null) {
    if (!$.penCursorHud || state.pointerType === "touch" || !state.pointerClient || state.drag) {
      hidePenCursorHud();
      return;
    }
    const action = penActionForContext(event || {});
    if (!action) {
      hidePenCursorHud();
      return;
    }

    $.penCursorHud.hidden = false;
    $.penCursorHud.dataset.tone = action.tone || "default";
    $.penCursorHud.dataset.compact = String(Boolean(action.compact));
    if ($.penCursorIcon) $.penCursorIcon.textContent = action.icon;
    if ($.penCursorLabel) $.penCursorLabel.textContent = action.label;
    $.stage.dataset.penAction = action.label;

    const frameRect = $.stageFrame.getBoundingClientRect();
    const client = event ? point(event.clientX, event.clientY) : state.pointerClient;
    let x = client.x - frameRect.left + 16;
    let y = client.y - frameRect.top + 16;
    const width = $.penCursorHud.offsetWidth || 120;
    const height = $.penCursorHud.offsetHeight || 28;
    if (x + width > frameRect.width - 8) x = client.x - frameRect.left - width - 14;
    if (y + height > frameRect.height - 8) y = client.y - frameRect.top - height - 14;
    x = clamp(x, 8, Math.max(8, frameRect.width - width - 8));
    y = clamp(y, 8, Math.max(8, frameRect.height - height - 8));
    $.penCursorHud.style.setProperty("--cursor-x", `${round(x, 1)}px`);
    $.penCursorHud.style.setProperty("--cursor-y", `${round(y, 1)}px`);
  }

  function profileContextHelp() {
    const profileId = currentPenProfileId();
    if (state.authoring?.active) return '<kbd>Plume</kbd> tracez la solution · <kbd>Entrée</kbd> termine ouvert · fermez sur le premier nœud';
    if (state.mode === "edit") {
      const mirror = profileId === "figma"
        ? " · miroir dans Propriétés"
        : (profileId === "affinity" ? " · Sharp / Smooth / Smart" : "");
      return `<kbd>Glisser</kbd> déplacer · <kbd>Clic trait</kbd> insérer · <kbd>Alt</kbd> dissocier · <kbd>Suppr.</kbd> retirer un nœud${mirror}`;
    }
    if (profileId === "figma") {
      return '<kbd>Clic</kbd> angle · <kbd>Glisser</kbd> courbe · <kbd>Échap</kbd> laisser ouvert · cliquez un nœud pour fermer';
    }
    if (profileId === "illustrator") {
      return '<kbd>Clic</kbd> angle · <kbd>Glisser</kbd> courbe · <kbd>Alt</kbd> casser · <kbd>Échap</kbd> finir avec aperçu';
    }
    if (profileId === "affinity") {
      return '<kbd>Sharp</kbd> clic · <kbd>Smooth</kbd> glisser · <kbd>Smart</kbd> assistance · <kbd>Échap</kbd> laisser ouvert';
    }
    return '<kbd>Repère</kbd> départ/fin · <kbd>Glisser</kbd> ajuste la fermeture · <kbd>Maj</kbd> 45° · validation automatique';
  }

  function updateContextHelp() {
    if ($.contextHelp) $.contextHelp.innerHTML = profileContextHelp();
  }

  function profileLevelInstruction(level = currentLevel()) {
    const profileId = currentPenProfileId();
    const base = level?.instruction || "Placez vos nœuds aux changements de direction, puis ajustez les poignées.";
    if (profileId === "figma") {
      return level?.closed
        ? `${base} En profil Figma, terminez en cliquant un nœud déjà présent ; Échap conserve le réseau ouvert.`
        : `${base} Appuyez sur Échap pour laisser le réseau ouvert, puis reprenez-le depuis l’une de ses extrémités.`;
    }
    if (profileId === "illustrator") {
      return level?.closed
        ? `${base} Revenez sur le premier nœud : cliquez pour fermer, ou glissez pour régler la tangente de fermeture.`
        : `${base} Terminez par Ctrl/Cmd-clic hors du chemin, par Échap avec l’aperçu élastique visible, ou par Entrée dans ce simulateur.`;
    }
    if (profileId === "affinity") {
      return level?.closed
        ? `${base} En profil Affinity, fermez sur le premier nœud. Sharp, Smooth et Smart se choisissent dans Propriétés ; Smart n’invente pas de courbe au clic.`
        : `${base} Terminez ouvert par Échap, Entrée ou Ctrl/Cmd-clic. Smart propose un lissage seulement si une poignée existe déjà.`;
    }
    return level?.closed
      ? `${base} Commencez dans le repère Départ, puis revenez dans ce même repère : la fermeture s’aimante et la validation démarre.`
      : `${base} Commencez au repère Départ et atteignez le repère Fin : le dernier nœud s’y aimante et le niveau se termine automatiquement.`;
  }

  function updateLevelInstruction() {
    if (!$.levelInstruction) return;
    $.levelInstruction.textContent = state.authoring?.active
      ? "Tracez la solution experte contour par contour. Le nombre de nœuds utilisé deviendra le budget idéal du niveau."
      : profileLevelInstruction();
  }

  function tutorialDiagramMarkup(profileId) {
    if (profileId === "figma") {
      return `<svg viewBox="0 0 360 220" role="img" aria-label="Réseau Figma fermé sur un nœud intérieur">
        <path class="tutorial-path-muted" d="M38 164 C84 112 112 112 156 124"></path>
        <path class="tutorial-path" d="M156 124 C207 50 292 72 306 134 C274 180 206 190 156 124 Z"></path>
        <g class="tutorial-handles"><path d="M156 124 190 76M156 124 114 157"></path><circle cx="190" cy="76" r="5"></circle><circle cx="114" cy="157" r="5"></circle></g>
        <g class="tutorial-nodes"><circle cx="38" cy="164" r="6"></circle><circle class="is-focus" cx="156" cy="124" r="8"></circle><circle cx="306" cy="134" r="6"></circle></g>
        <text x="145" y="206">fermeture sur un nœud existant</text>
      </svg>`;
    }
    if (profileId === "illustrator") {
      return `<svg viewBox="0 0 360 220" role="img" aria-label="Chemin Illustrator fermé sur son premier nœud">
        <path class="tutorial-path" d="M72 158 C52 82 126 36 184 88 C246 22 320 92 280 160 C218 194 128 194 72 158 Z"></path>
        <g class="tutorial-handles"><path d="M72 158 42 112M72 158 118 184"></path><circle cx="42" cy="112" r="5"></circle><circle cx="118" cy="184" r="5"></circle></g>
        <g class="tutorial-nodes"><circle class="is-focus" cx="72" cy="158" r="8"></circle><circle cx="184" cy="88" r="6"></circle><circle cx="280" cy="160" r="6"></circle></g>
        <path class="tutorial-gesture" d="M28 84c24 6 39 24 43 53"></path><text x="19" y="67">clic ou glisser</text>
      </svg>`;
    }
    if (profileId === "affinity") {
      return `<svg viewBox="0 0 360 220" role="img" aria-label="Courbe Affinity avec Sharp, Smooth et Smart">
        <path class="tutorial-path" d="M64 168 C48 96 118 40 176 92 C238 28 318 88 286 158 C228 196 122 204 64 168 Z"></path>
        <g class="tutorial-handles"><path d="M176 92 214 48M176 92 138 136"></path><circle cx="214" cy="48" r="5"></circle><circle cx="138" cy="136" r="5"></circle></g>
        <g class="tutorial-nodes"><circle cx="64" cy="168" r="6"></circle><circle class="is-focus" cx="176" cy="92" r="8"></circle><circle cx="286" cy="158" r="6"></circle></g>
        <text x="28" y="208">Sharp</text><text x="156" y="208">Smooth / Smart</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 360 220" role="img" aria-label="Parcours guidé du Bézier Game">
      <circle class="tutorial-target-ring" cx="70" cy="160" r="24"></circle><circle class="tutorial-target-ring is-end" cx="288" cy="74" r="24"></circle>
      <path class="tutorial-path-muted" d="M70 160 C110 48 218 190 288 74"></path>
      <path class="tutorial-path" d="M70 160 C112 52 220 186 288 74"></path>
      <g class="tutorial-handles"><path d="M70 160 94 96M288 74 260 126"></path><circle cx="94" cy="96" r="5"></circle><circle cx="260" cy="126" r="5"></circle></g>
      <g class="tutorial-nodes"><circle class="is-focus" cx="70" cy="160" r="8"></circle><circle class="is-success" cx="288" cy="74" r="8"></circle></g>
      <text x="43" y="205">Départ</text><text x="272" y="35">Fin</text>
    </svg>`;
  }

  function renderTutorialProfile(profileId) {
    const safeId = PEN_PROFILE_IDS.has(profileId) ? profileId : currentPenProfileId();
    const profile = PEN_PROFILES[safeId];
    state.tutorialProfile = safeId;
    $.tutorialProfileButtons.forEach((button) => {
      const active = button.dataset.tutorialProfile === safeId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    if ($.tutorialDiagram) $.tutorialDiagram.innerHTML = tutorialDiagramMarkup(safeId);
    if ($.tutorialProfileKicker) $.tutorialProfileKicker.textContent = profile.label;
    if ($.tutorialProfileTitle) $.tutorialProfileTitle.textContent = profile.title;
    if ($.tutorialProfileSummary) $.tutorialProfileSummary.textContent = profile.summary;
    if ($.tutorialCreateCopy) $.tutorialCreateCopy.textContent = profile.create;
    if ($.tutorialOpenCopy) $.tutorialOpenCopy.textContent = profile.open;
    if ($.tutorialCloseCopy) $.tutorialCloseCopy.textContent = profile.close;
    if ($.tutorialHandlesCopy) $.tutorialHandlesCopy.textContent = profile.handles;
    if ($.tutorialSteps) {
      $.tutorialSteps.replaceChildren();
      profile.steps.forEach((step, index) => {
        const item = document.createElement("li");
        const number = document.createElement("span");
        const copy = document.createElement("p");
        number.textContent = String(index + 1).padStart(2, "0");
        copy.textContent = step;
        item.append(number, copy);
        $.tutorialSteps.appendChild(item);
      });
    }
    if ($.tutorialStepCount) $.tutorialStepCount.textContent = `${profile.steps.length} étapes`;
    if ($.tutorialFidelityNote) $.tutorialFidelityNote.textContent = profile.fidelity;
    if ($.tutorialUseProfileButton) $.tutorialUseProfileButton.textContent = `Utiliser ${profile.label}`;
    if ($.tutorialPracticeButton) {
      const label = $.tutorialPracticeButton.querySelector("span");
      if (label) label.textContent = `Pratiquer ${profile.label}`;
      $.tutorialPracticeButton.setAttribute("aria-label", `Lancer la pratique guidée ${profile.label}`);
    }
  }

  function openTutorial(profileId = currentPenProfileId()) {
    renderTutorialProfile(profileId);
    openDialogWithFocus($.tutorialDialog, "#tutorial-title");
  }

  function openDialogWithFocus(dialog, targetSelector) {
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector(targetSelector)?.focus({ preventScroll: true });
  }

  function handleTutorialTabKey(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const buttons = $.tutorialProfileButtons;
    const currentIndex = Math.max(0, buttons.indexOf(event.currentTarget));
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? buttons.length - 1
        : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
    const next = buttons[nextIndex];
    renderTutorialProfile(next.dataset.tutorialProfile);
    next.focus();
  }

  let figmaMirroringEventsBound = false;
  let affinityNodeEventsBound = false;

  function bindFigmaMirroringEvents() {
    if (figmaMirroringEventsBound || !$.figmaMirroring) return;
    figmaMirroringEventsBound = true;
    $.mirrorModeButtons.forEach((button) => button.addEventListener("click", () => setFigmaMirrorMode(button.dataset.mirrorMode)));
    $.figmaRegionPreview?.addEventListener("click", () => toggleFigmaRegionPreview());
    $.figmaRegionApply?.addEventListener("click", () => applyFigmaRegionPaint());
  }

  function bindAffinityNodeEvents() {
    if (affinityNodeEventsBound || !$.affinityNodes) return;
    affinityNodeEventsBound = true;
    $.affinityNodeButtons.forEach((button) => button.addEventListener("click", () => setAffinityNodeKind(button.dataset.affinityNode)));
  }

  function hydrateFigmaMirroring() {
    if (!$.figmaMirroring) {
      const fragment = $.figmaMirroringTemplate?.content?.cloneNode(true);
      if (!fragment || !$.figmaMirroringTemplate) throw new Error("Interface Figma différée indisponible.");
      $.figmaMirroringTemplate.after(fragment);
      Object.assign($, {
        figmaMirroring: document.getElementById("figma-mirroring"),
        figmaRegionPaint: document.getElementById("figma-region-paint"),
        figmaRegionPreview: document.getElementById("figma-region-preview"),
        figmaRegionApply: document.getElementById("figma-region-apply"),
        figmaRegionStatus: document.getElementById("figma-region-status"),
        mirrorModeButtons: Array.from(document.querySelectorAll("[data-mirror-mode]")),
      });
    }
    bindFigmaMirroringEvents();
  }

  function hydrateAffinityNodes() {
    if (!$.affinityNodes) {
      const fragment = $.affinityNodesTemplate?.content?.cloneNode(true);
      if (!fragment || !$.affinityNodesTemplate) throw new Error("Interface Affinity différée indisponible.");
      $.affinityNodesTemplate.after(fragment);
      Object.assign($, {
        affinityNodes: document.getElementById("affinity-nodes"),
        affinityNodeButtons: Array.from(document.querySelectorAll("[data-affinity-node]")),
        affinityNodeStatus: document.getElementById("affinity-node-status"),
      });
    }
    bindAffinityNodeEvents();
  }

  function hydratePenProfileControls(profileId = currentPenProfileId()) {
    if (profileId === "figma") hydrateFigmaMirroring();
    if (profileId === "affinity") hydrateAffinityNodes();
  }

  function updatePenProfileUi() {
    const profileId = currentPenProfileId();
    hydratePenProfileControls(profileId);
    const profile = PEN_PROFILES[profileId];
    $.root.dataset.penProfile = profileId;
    $.penProfileButtons.forEach((button) => {
      const active = button.dataset.penProfile === profileId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
      button.disabled = Boolean(state.practice?.active || state.authoring?.active);
    });
    if ($.profilePracticeButton) $.profilePracticeButton.disabled = Boolean(state.practice?.active || state.authoring?.active);
    if ($.profileContextLabel) $.profileContextLabel.textContent = profile.label;
    if ($.profileContextMark) $.profileContextMark.textContent = profile.mark;
    updateStageLevelLabel();
    if ($.profileBehaviorMark) $.profileBehaviorMark.textContent = profile.mark;
    if ($.profileBehaviorName) $.profileBehaviorName.textContent = profile.label;
    if ($.profileBehaviorSubtitle) $.profileBehaviorSubtitle.textContent = profile.subtitle;
    if ($.profileBehaviorSummary) $.profileBehaviorSummary.textContent = profile.summary;
    if ($.profileOpenBehavior) $.profileOpenBehavior.textContent = profile.openBehavior;
    if ($.profileCloseBehavior) $.profileCloseBehavior.textContent = profile.closeBehavior;
    if ($.profileHandleBehavior) $.profileHandleBehavior.textContent = profile.handleBehavior;
    if ($.figmaMirroring) $.figmaMirroring.hidden = profileId !== "figma";
    if ($.affinityNodes) $.affinityNodes.hidden = profileId !== "affinity";

    let mirrorMode = state.settings.figmaMirrorMode;
    const selectedPoint = state.selected
      ? state.paths[state.selected.pathIndex]?.points?.[state.selected.pointIndex]
      : null;
    if (profileId === "figma" && selectedPoint) mirrorMode = pointMirrorMode(selectedPoint);
    $.mirrorModeButtons.forEach((button) => {
      const active = button.dataset.mirrorMode === mirrorMode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
    });
    let nodeKind = currentAffinityNodeKind();
    if (profileId === "affinity" && selectedPoint) nodeKind = affinityKindFromMirror(pointMirrorMode(selectedPoint));
    $.affinityNodeButtons.forEach((button) => {
      const active = button.dataset.affinityNode === nodeKind;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
    });
    if ($.affinityNodeStatus) {
      $.affinityNodeStatus.textContent = nodeKind === "smart"
        ? affinitySmartAssistCopy()
        : (nodeKind === "sharp"
          ? "Sharp : poignées indépendantes. Un clic sans glisser ne crée aucune courbe."
          : "Smooth : poignées colinéaires, longueurs libres. C’est G1, pas G2.");
    }
    if ($.breakButtonText) {
      $.breakButtonText.textContent = profileId === "figma"
        ? "Miroir temporairement libre"
        : (profileId === "affinity" ? "Convertir en Sharp" : "Poignées dissociées");
    }
    if ($.profileContextChip) $.profileContextChip.title = `${profile.label} — ouvrir le tutoriel comparatif`;
    if ($.profilePracticeButton) {
      const label = $.profilePracticeButton.querySelector("span");
      if (label) label.textContent = `Pratiquer ${profile.label}`;
    }
    updateContextHelp();
    updateLevelInstruction();
    updateFigmaRegionPaintUi();
    saveSettings();
  }

  function setPenProfile(profileId, { announce = true } = {}) {
    if (!PEN_PROFILE_IDS.has(profileId)) return;
    const changed = state.settings.penProfile !== profileId;
    state.settings.penProfile = profileId;
    state.tutorialProfile = profileId;
    setModifier("breakHandles", false);
    updatePenProfileUi();
    renderScene();
    if (changed && announce) {
      const profile = PEN_PROFILES[profileId];
      showToast(`Plume ${profile.label}`, profile.summary, "info");
    }
    window.requestAnimationFrame(() => $.stage.focus({ preventScroll: true }));
  }

  function setFigmaMirrorMode(mode, { announce = true } = {}) {
    if (!MIRROR_MODE_IDS.has(mode)) return;
    state.settings.figmaMirrorMode = mode;
    const selected = state.selected;
    const pathPoint = selected ? state.paths[selected.pathIndex]?.points?.[selected.pointIndex] : null;
    const before = pathPoint ? snapshot() : null;
    if (pathPoint) {
      setPointMirrorMode(pathPoint, mode);
      const outLength = distance(pathPoint.out, pathPoint);
      const inLength = distance(pathPoint.in, pathPoint);
      const referenceType = outLength > 0.8 ? "out" : (inLength > 0.8 ? "in" : null);
      if (referenceType && mode !== "none") {
        const oppositeType = referenceType === "out" ? "in" : "out";
        const targetLength = mode === "angle-length"
          ? distance(pathPoint[referenceType], pathPoint)
          : distance(pathPoint[oppositeType], pathPoint);
        pathPoint[oppositeType] = reflectHandle(pathPoint, pathPoint[referenceType], targetLength);
      }
      invalidateScore();
      if (before) commitTransaction(before);
    }
    updatePenProfileUi();
    renderScene();
    if (announce) {
      const labels = { none: "Aucun miroir", angle: "Miroir de l’angle", "angle-length": "Miroir de l’angle et de la longueur" };
      showToast("Poignées Figma", labels[mode], "info");
    }
  }

  function setAffinityNodeKind(kind, { announce = true } = {}) {
    if (!AFFINITY_KIND_IDS.has(kind)) return;
    state.settings.affinityNodeKind = kind;
    const mode = mirrorFromAffinityKind(kind);
    const selected = state.selected;
    const pathPoint = selected ? state.paths[selected.pathIndex]?.points?.[selected.pointIndex] : null;
    const before = pathPoint ? snapshot() : null;
    let appliedAssist = false;
    let hasCurve = false;
    if (pathPoint) {
      const outLength = distance(pathPoint.out, pathPoint);
      const inLength = distance(pathPoint.in, pathPoint);
      hasCurve = Math.max(outLength, inLength) > 0.8;
      setPointMirrorMode(pathPoint, mode);
      const referenceType = outLength > 0.8 ? "out" : (inLength > 0.8 ? "in" : null);
      if (referenceType && mode !== "none") {
        const oppositeType = referenceType === "out" ? "in" : "out";
        const targetLength = mode === "angle-length"
          ? distance(pathPoint[referenceType], pathPoint)
          : distance(pathPoint[oppositeType], pathPoint);
        pathPoint[oppositeType] = reflectHandle(pathPoint, pathPoint[referenceType], targetLength);
        appliedAssist = kind === "smart";
      }
      invalidateScore();
      if (before) commitTransaction(before);
    }
    updatePenProfileUi();
    renderScene();
    notifyPractice("node-kind-changed", {
      profileId: "affinity",
      nodeKind: kind,
      mirrorMode: mode,
      hasCurve,
      appliedAssist,
    });
    if (announce) {
      if (kind === "smart") {
        showToast("Smart Affinity", hasCurve
          ? affinitySmartAssistCopy()
          : "Smart propose un lissage seulement si une poignée existe. Un clic sans glisser n’invente pas de courbe.", "info");
      } else {
        const labels = { sharp: "Sharp : poignées indépendantes", smooth: "Smooth : angle lié, longueurs libres" };
        showToast("Nœud Affinity", labels[kind], "info");
      }
    }
  }

  function figmaRegionEditable() {
    if (currentPenProfileId() !== "figma") return { ok: false, reason: "Choisissez le profil Figma." };
    if (state.paths.length > 1) return { ok: false, reason: "Une seule branche reste éditable. Ce n’est pas un Shape Builder." };
    const path = Number.isInteger(state.activePathIndex)
      ? state.paths[state.activePathIndex]
      : state.paths[0];
    if (!path?.closed || !path.points?.length) return { ok: false, reason: "Fermez un contour pour peindre ou vider sa région." };
    return { ok: true, path, filled: path.regionFilled !== false };
  }

  function applyUserPathRegionClass() {
    if (!$.userPath) return;
    const status = currentPenProfileId() === "figma" ? figmaRegionEditable() : { ok: false };
    $.userPath.classList.toggle("is-region-empty", Boolean(status.ok && !status.filled));
    $.userPath.classList.toggle("is-region-preview", Boolean(status.ok && state.regionPaintPreview));
  }

  function updateFigmaRegionPaintUi() {
    const panel = $.figmaRegionPaint;
    if (!panel) return;
    const figma = currentPenProfileId() === "figma";
    panel.hidden = !figma;
    if (!figma) {
      state.regionPaintPreview = false;
      applyUserPathRegionClass();
      return;
    }
    const status = figmaRegionEditable();
    if ($.figmaRegionPreview) {
      $.figmaRegionPreview.disabled = !status.ok;
      $.figmaRegionPreview.setAttribute("aria-pressed", String(Boolean(state.regionPaintPreview)));
    }
    if ($.figmaRegionApply) $.figmaRegionApply.disabled = !status.ok;
    if ($.figmaRegionStatus) {
      if (!status.ok) $.figmaRegionStatus.textContent = status.reason;
      else if (state.regionPaintPreview) {
        $.figmaRegionStatus.textContent = status.filled
          ? "Aperçu : vider la région. Appliquer enregistre l’historique. Le tracé ne change pas."
          : "Aperçu : peindre la région. Appliquer enregistre l’historique. Le tracé ne change pas.";
      } else {
        $.figmaRegionStatus.textContent = status.filled
          ? "Région peinte. Aperçu puis Appliquer pour la vider."
          : "Région vide. Aperçu puis Appliquer pour la peindre.";
      }
    }
    applyUserPathRegionClass();
  }

  function toggleFigmaRegionPreview() {
    const status = figmaRegionEditable();
    if (!status.ok) return false;
    state.regionPaintPreview = !state.regionPaintPreview;
    updateFigmaRegionPaintUi();
    return state.regionPaintPreview;
  }

  function applyFigmaRegionPaint() {
    const status = figmaRegionEditable();
    if (!status.ok) return false;
    const before = snapshot();
    status.path.regionFilled = !status.filled;
    state.regionPaintPreview = false;
    commitTransaction(before);
    invalidateScore();
    renderScene();
    showToast(
      "Région Figma",
      status.path.regionFilled !== false ? "Région peinte. Le tracé est inchangé." : "Région vidée. Le tracé est inchangé.",
      "info",
    );
    return status.path.regionFilled !== false;
  }


  async function saveCustomLevels() {
    if (!PersistentStorage?.saveCustomLevels) {
      return writeStorage(STORAGE.customLevels, state.customLevels);
    }
    try {
      const result = await PersistentStorage.saveCustomLevels(state.customLevels);
      if (result?.backend === "indexeddb") {
        try { localStorage.removeItem(STORAGE.customLevels); } catch (_error) {}
      }
      return result?.persisted !== false && (result?.count || 0) === state.customLevels.length;
    } catch (error) {
      console.warn("IndexedDB indisponible, repli vers localStorage", error);
      return writeStorage(STORAGE.customLevels, state.customLevels);
    }
  }

  async function hydrateCustomLevels() {
    if (!PersistentStorage?.loadCustomLevels) return;
    try {
      const stored = await PersistentStorage.loadCustomLevels();
      const decoded = StateCodecs.decodeCustomLevels(stored, sanitizeLevelDefinition);
      const hydrated = decoded.levels;
      for (const error of decoded.errors) console.warn(`Niveau IndexedDB ${error.index} ignoré`, error.message);
      const currentId = currentLevel()?.id || builtInLevels[0].id;
      const requestedId = state.settings.lastLevelId;
      const changed = JSON.stringify(hydrated.map((level) => [level.id, level.updatedAt])) !==
        JSON.stringify(state.customLevels.map((level) => [level.id, level.updatedAt]));
      state.customLevels = hydrated;
      state.levels = builtInLevels.concat(hydrated);
      const requestedIndex = state.levels.findIndex((level) => level.id === requestedId);
      const currentIndex = state.levels.findIndex((level) => level.id === currentId);
      const nextIndex = requestedIndex >= 0 ? requestedIndex : Math.max(0, currentIndex);
      if (changed || nextIndex !== state.levelIndex) {
        if (countNodes(state.paths) === 0 && state.levels[nextIndex]?.id !== currentId) loadLevel(nextIndex);
        else {
          state.levelIndex = nextIndex;
          renderLevelList();
          updateCustomLevelSection();
        }
      }
      document.dispatchEvent(new CustomEvent("bezier:storage-ready", { detail: { levels: hydrated.length } }));
    } catch (error) {
      console.warn("Hydratation IndexedDB impossible", error);
    }
  }

  function createSvg(tag, attributes = {}) {
    const element = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attributes)) {
      if (value == null) continue;
      element.setAttribute(name, String(value));
    }
    return element;
  }

  function targetBoundsFromLayer() {
    try {
      const box = $.targetLayer.getBBox();
      if (Number.isFinite(box.x) && Number.isFinite(box.y) && box.width > 0 && box.height > 0) {
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      }
    } catch (_error) {
      // getBBox can fail briefly while a level is being inserted.
    }
    const [x, y, width, height] = currentLevel().viewBox;
    return { x, y, width, height };
  }

  function stageAspectRatio() {
    const rect = $.stage.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return rect.width / rect.height;
    const [, , width, height] = currentLevel().viewBox;
    return width / Math.max(1, height);
  }

  function stageSafeInsets() {
    const stageRect = $.stage.getBoundingClientRect();
    const insets = { top: 18, right: 18, bottom: 18, left: 18 };
    if (stageRect.width <= 0 || stageRect.height <= 0) return insets;

    const reserveTopBelow = (element, gap = 14) => {
      if (!element || element.hidden) return;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      insets.top = Math.max(insets.top, rect.bottom - stageRect.top + gap);
    };
    const reserveBottomAbove = (element, gap = 14) => {
      if (!element || element.hidden) return;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      insets.bottom = Math.max(insets.bottom, stageRect.bottom - rect.top + gap);
    };
    const reserveLeftOf = (element, gap = 16) => {
      if (!element || element.hidden) return;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      insets.left = Math.max(insets.left, rect.right - stageRect.left + gap);
    };
    const reserveRightOf = (element, gap = 16) => {
      if (!element || element.hidden) return;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      insets.right = Math.max(insets.right, stageRect.right - rect.left + gap);
    };

    reserveTopBelow($.commandIsland, 12);
    reserveTopBelow($.stageStatus, 14);
    reserveBottomAbove($.bottomCommandDock, 14);

    if (stageRect.width >= 760) {
      if (state.settings.leftPanelOpen) reserveLeftOf($.levelPanel);
      if (state.settings.rightPanelOpen) reserveRightOf($.inspectorPanel);
    }

    const maxHorizontal = Math.max(18, stageRect.width * 0.38);
    const maxVertical = Math.max(18, stageRect.height * 0.34);
    insets.left = Math.min(insets.left, maxHorizontal);
    insets.right = Math.min(insets.right, maxHorizontal);
    insets.top = Math.min(insets.top, maxVertical);
    insets.bottom = Math.min(insets.bottom, maxVertical);
    return insets;
  }

  function homeViewBoxForBounds(bounds) {
    const stageRect = $.stage.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) {
      const padX = Math.max(28, bounds.width * 0.12);
      const padY = Math.max(28, bounds.height * 0.18);
      let width = bounds.width + padX * 2;
      let height = bounds.height + padY * 2;
      const aspect = Math.max(0.25, stageAspectRatio());
      if (width / height > aspect) height = width / aspect;
      else width = height * aspect;
      const centerX = bounds.x + bounds.width / 2;
      const centerY = bounds.y + bounds.height / 2;
      return [centerX - width / 2, centerY - height / 2, width, height];
    }

    const insets = stageSafeInsets();
    const safeWidth = Math.max(120, stageRect.width - insets.left - insets.right);
    const safeHeight = Math.max(120, stageRect.height - insets.top - insets.bottom);
    const padX = Math.max(22, bounds.width * 0.085);
    const padY = Math.max(22, bounds.height * 0.105);
    const contentWidth = bounds.width + padX * 2;
    const contentHeight = bounds.height + padY * 2;
    const scale = Math.max(0.0001, Math.min(safeWidth / contentWidth, safeHeight / contentHeight));
    const width = stageRect.width / scale;
    const height = stageRect.height / scale;
    const safeCenterX = insets.left + safeWidth / 2;
    const safeCenterY = insets.top + safeHeight / 2;
    const targetCenterX = bounds.x + bounds.width / 2;
    const targetCenterY = bounds.y + bounds.height / 2;
    const x = targetCenterX - safeCenterX / scale;
    const y = targetCenterY - safeCenterY / scale;
    return [x, y, width, height];
  }

  function applyCameraViewBox() {
    const [homeX, homeY, homeWidth, homeHeight] = state.camera.homeViewBox;
    const zoom = clamp(state.camera.zoom, CAMERA_LIMITS.min, CAMERA_LIMITS.max);
    state.camera.zoom = zoom;
    const width = homeWidth / zoom;
    const height = homeHeight / zoom;
    const center = state.camera.center || point(homeX + homeWidth / 2, homeY + homeHeight / 2);
    const viewBox = [center.x - width / 2, center.y - height / 2, width, height];
    $.stage.setAttribute("viewBox", viewBox.map((value) => round(value, 3)).join(" "));
    $.stage.querySelectorAll(".stage-background,.stage-grid").forEach((element) => {
      element.setAttribute("x", String(viewBox[0]));
      element.setAttribute("y", String(viewBox[1]));
      element.setAttribute("width", String(viewBox[2]));
      element.setAttribute("height", String(viewBox[3]));
    });
    $.stage.dataset.zoom = String(round(zoom, 3));
    if ($.zoomReadout) $.zoomReadout.textContent = `${Math.round(zoom * 100)} %`;
    if ($.zoomOutButton) $.zoomOutButton.disabled = zoom <= CAMERA_LIMITS.min + 0.001;
    if ($.zoomInButton) $.zoomInButton.disabled = zoom >= CAMERA_LIMITS.max - 0.001;
    if (state.validationReport && $.validationFeedback && !$.validationFeedback.hidden) {
      window.requestAnimationFrame(() => positionValidationFeedback(state.validationReport));
    }
  }

  function refreshCameraGeometry() {
    state.targetBounds = targetBoundsFromLayer();
    state.camera.homeViewBox = homeViewBoxForBounds(state.targetBounds);
    const targetDiagonal = Math.hypot(state.targetBounds.width, state.targetBounds.height);
    const toleranceScale = clamp(Number(currentLevel()?.toleranceScale) || 1, 0.5, 2);
    $.stage.style.setProperty("--target-zone-width", String(round(targetDiagonal * VALIDATION.toleranceRatio * 2.1 * toleranceScale, 3)));
  }

  function refreshCameraLayout({ preserveView = true } = {}) {
    const shouldPreserve = preserveView && (
      state.camera.panned || Math.abs((Number(state.camera.zoom) || 1) - 1) > 0.001
    );
    refreshCameraGeometry();
    if (!shouldPreserve) {
      const [x, y, width, height] = state.camera.homeViewBox;
      state.camera.center = point(x + width / 2, y + height / 2);
      state.camera.zoom = 1;
      state.camera.panned = false;
    }
    applyCameraViewBox();
  }

  function fitCameraToTarget({ announce = false } = {}) {
    refreshCameraGeometry();
    const [x, y, width, height] = state.camera.homeViewBox;
    state.camera.center = point(x + width / 2, y + height / 2);
    state.camera.zoom = 1;
    state.camera.panned = false;
    applyCameraViewBox();
    if (announce) showToast("Forme ajustée", "La cible occupe de nouveau toute la zone de travail.", "info");
  }

  function resetCameraZoom({ announce = false } = {}) {
    const [x, y, width, height] = state.camera.homeViewBox;
    state.camera.center = point(x + width / 2, y + height / 2);
    state.camera.zoom = 1;
    state.camera.panned = false;
    applyCameraViewBox();
    if (announce) showToast("Zoom réinitialisé", "Affichage revenu à 100 %.", "info");
  }

  function setZoom(nextZoom, { anchor = null, announce = false } = {}) {
    const previousZoom = state.camera.zoom;
    const zoom = clamp(nextZoom, CAMERA_LIMITS.min, CAMERA_LIMITS.max);
    if (Math.abs(zoom - previousZoom) < 0.0001) return;

    if (anchor) {
      const ratio = previousZoom / zoom;
      state.camera.center = point(
        anchor.x - (anchor.x - state.camera.center.x) * ratio,
        anchor.y - (anchor.y - state.camera.center.y) * ratio,
      );
    }
    state.camera.zoom = zoom;
    state.camera.panned = state.camera.panned || Math.abs(zoom - 1) > 0.001;
    applyCameraViewBox();
    if (announce) showToast("Zoom", `Affichage à ${Math.round(zoom * 100)} %.`, "info");
  }

  function zoomBy(factor, anchor = null) {
    setZoom(state.camera.zoom * factor, { anchor });
  }

  function stageScale() {
    const matrix = $.stage.getScreenCTM();
    if (!matrix) return 1;
    const scaleX = Math.hypot(matrix.a, matrix.b);
    const scaleY = Math.hypot(matrix.c, matrix.d);
    return Math.max(0.0001, (scaleX + scaleY) / 2);
  }

  function isCompactViewport() {
    return window.innerWidth <= SIDECAR_MAX_WIDTH;
  }

  function syncPanelAccessibility() {
    const focused = state.settings.focusMode !== false;
    const compact = isCompactViewport();
    const leftHidden = compact ? state.compactPanel !== "left" : focused || !state.settings.leftPanelOpen;
    const rightHidden = compact ? state.compactPanel !== "right" : focused || !state.settings.rightPanelOpen;
    if ($.levelPanel) {
      $.levelPanel.inert = leftHidden;
      $.levelPanel.hidden = leftHidden;
      $.levelPanel.setAttribute("aria-hidden", String(leftHidden));
    }
    if ($.inspectorPanel) {
      $.inspectorPanel.inert = rightHidden;
      $.inspectorPanel.hidden = rightHidden;
      $.inspectorPanel.setAttribute("aria-hidden", String(rightHidden));
    }
  }

  function applyFocusMode({ refit = false } = {}) {
    const active = state.settings.focusMode !== false;
    const compact = isCompactViewport();
    state.compactViewport = compact;
    if (!compact) {
      state.compactToolsOpen = false;
      state.compactPanel = null;
    }
    $.root.dataset.focus = String(active);
    $.root.dataset.compactTools = compact && state.compactToolsOpen ? "open" : "closed";
    $.root.dataset.compactPanel = compact && state.compactPanel ? state.compactPanel : "closed";
    $.focusStageButton?.setAttribute("aria-expanded", String(compact && state.compactToolsOpen));
    $.focusStageButton?.setAttribute("aria-pressed", String(compact ? state.compactToolsOpen : active));
    $.focusStageButton?.setAttribute("aria-label", compact
      ? `${state.compactToolsOpen ? "Masquer" : "Afficher"} les outils`
      : active ? "Afficher les outils" : "Activer le mode Focus");
    $.focusStageButton?.setAttribute("title", compact
      ? `${state.compactToolsOpen ? "Masquer" : "Afficher"} les outils (F)`
      : active ? "Afficher les outils (F)" : "Activer le mode Focus (F)");
    const label = $.focusStageButton?.querySelector(".focus-button-label");
    if (label) label.textContent = compact ? "Outils" : active ? "Outils" : "Focus";
    syncPanelAccessibility();
    if (refit) window.requestAnimationFrame(() => fitCameraToTarget());
  }

  function toggleStageFocus() {
    if (isCompactViewport()) {
      state.compactToolsOpen = !state.compactToolsOpen;
      if (state.compactToolsOpen) state.compactPanel = null;
      applyFocusMode({ refit: true });
      return;
    }
    state.settings.focusMode = state.settings.focusMode === false;
    applyFocusMode({ refit: true });
    saveSettings();
  }

  function scheduleCameraRefit() {
    window.clearTimeout(state.resizeTimer);
    state.resizeTimer = window.setTimeout(() => {
      state.resizeTimer = null;
      const compact = isCompactViewport();
      if (compact !== state.compactViewport) state.compactToolsOpen = false;
      applyUiDensity({ refit: false });
      applyFocusMode({ refit: false });
      refreshCameraLayout({ preserveView: true });
      positionPracticeCoach();
      updatePenCursorHud();
    }, 120);
  }

  function snapshot() {
    return clone({
      paths: state.paths,
      activePathIndex: state.activePathIndex,
      selected: state.selected,
    });
  }

  function commitTransaction(before) {
    const after = snapshot();
    if (editorHistory.commit(before, after)) updateHistoryButtons();
  }

  function restoreSnapshot(value) {
    state.paths = clone(value.paths || []);
    state.activePathIndex = Number.isInteger(value.activePathIndex) ? value.activePathIndex : null;
    state.selected = value.selected ? clone(value.selected) : null;
    state.drag = null;
    invalidateScore();
    renderScene();
  }

  function undo() {
    if (!editorHistory.canUndo || state.drag) return;
    const previous = editorHistory.undo(snapshot());
    restoreSnapshot(previous);
    updateHistoryButtons();
  }

  function redo() {
    if (!editorHistory.canRedo || state.drag) return;
    const next = editorHistory.redo(snapshot());
    restoreSnapshot(next);
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    $.undoButton.disabled = !editorHistory.canUndo;
    $.redoButton.disabled = !editorHistory.canRedo;
  }

  function applyTheme() {
    $.root.dataset.theme = state.settings.theme;
    saveSettings();
  }

  function toggleTheme() {
    state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
    applyTheme();
  }

  function applyLayout({ announce = false } = {}) {
    const layout = new Set(["figma", "photoshop"]).has(state.settings.layout)
      ? state.settings.layout
      : "figma";
    state.settings.layout = layout;
    $.root.dataset.layout = layout;
    $.layoutButtons.forEach((button) => {
      const active = button.dataset.layoutChoice === layout;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    saveSettings();

    if (announce) {
      const label = layout === "photoshop" ? "Photoshop" : "Figma";
      const description = layout === "photoshop"
        ? "La barre d’outils passe en colonne à gauche du plan de travail."
        : "Les outils sont regroupés dans un dock flottant sous la zone de dessin.";
      showToast(`Disposition ${label}`, description, "info");
    }
  }

  function setLayout(layout) {
    if (!new Set(["figma", "photoshop"]).has(layout) || state.settings.layout === layout) return;
    state.settings.layout = layout;
    applyLayout({ announce: true });
    window.requestAnimationFrame(() => $.stage.focus({ preventScroll: true }));
  }

  function effectiveUiDensity(density = state.settings.uiDensity) {
    if (density === "compact") return "compact";
    if (density === "comfortable") return "comfortable";
    if (window.innerWidth >= 2400) return "comfortable";
    if (window.innerWidth <= 1180 || window.innerHeight <= 720) return "compact";
    return "standard";
  }

  function applyUiDensity({ announce = false, refit = false } = {}) {
    const density = UI_DENSITIES.has(state.settings.uiDensity) ? state.settings.uiDensity : "auto";
    const effective = effectiveUiDensity(density);
    state.settings.uiDensity = density;
    $.root.dataset.uiDensity = density;
    $.root.dataset.uiDensityEffective = effective;
    $.uiDensityButtons.forEach((button) => {
      const active = button.dataset.uiDensity === density;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
    });
    saveSettings();

    if (announce) {
      const labels = { compact: "Compacte", auto: "Automatique", comfortable: "Confort" };
      const effectiveLabel = { compact: "compacte", standard: "standard", comfortable: "agrandie" }[effective];
      showToast("Taille de l’interface", `${labels[density]} — densité ${effectiveLabel} sur cet écran.`, "info");
    }
    if (refit) window.requestAnimationFrame(() => fitCameraToTarget());
  }

  function setUiDensity(density) {
    if (!UI_DENSITIES.has(density)) return;
    state.settings.uiDensity = density;
    applyUiDensity({ announce: true, refit: true });
  }

  function effectivePerformanceMode(mode = state.settings.performanceMode) {
    if (mode === "precise" || mode === "economy") return mode;
    return Perf?.quality?.() || state.autoPerformance.effective || "precise";
  }

  function applyPerformanceMode({ announce = false } = {}) {
    const selected = PERFORMANCE_MODES.has(state.settings.performanceMode) ? state.settings.performanceMode : "auto";
    state.settings.performanceMode = selected;
    Perf?.setMode?.(selected);
    const effective = effectivePerformanceMode(selected);
    state.autoPerformance.effective = effective;
    $.root.dataset.performanceMode = selected;
    $.root.dataset.performanceEffective = effective;
    $.performanceModeButtons.forEach((button) => {
      const active = button.dataset.performanceMode === selected;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
    });
    const frameP95 = Perf?.getSnapshot?.().frames?.p95 || 0;
    if ($.performanceModeStatus) {
      const selectedLabel = { precise: "Précis", auto: "Auto", economy: "Économie" }[selected];
      const effectiveLabel = effective === "economy" ? "économie" : "précis";
      $.performanceModeStatus.textContent = selected === "auto"
        ? `${selectedLabel} · ${effectiveLabel}${frameP95 ? ` · p95 ${round(frameP95, 1)} ms` : ""}`
        : `${selectedLabel} · validation finale toujours complète`;
    }
    saveSettings();
    if (announce) {
      const message = selected === "auto"
        ? `Le mode automatique utilise actuellement le profil ${effective === "economy" ? "économie" : "précis"}.`
        : selected === "economy"
          ? "Le rendu interactif et les diagnostics locaux sont allégés. Le score final conserve sa précision maximale."
          : "Le rendu interactif utilise la densité maximale de repères et d’échantillons.";
      showToast("Performance", message, "info");
    }
  }

  function setPerformanceMode(mode) {
    if (!PERFORMANCE_MODES.has(mode)) return;
    state.settings.performanceMode = mode;
    if (mode === "auto") state.autoPerformance.effective = Perf?.recommendMode?.() || "precise";
    applyPerformanceMode({ announce: true });
  }

  function updateAutomaticPerformance(snapshot = Perf?.getSnapshot?.()) {
    if (state.settings.performanceMode !== "auto" || !snapshot?.frames?.count) return;
    const next = snapshot.effective === "economy" ? "economy" : "precise";
    state.autoPerformance.effective = next;
    $.root.dataset.performanceEffective = next;
    if ($.performanceModeStatus) {
      const dragP95 = snapshot.measures?.["render.drag"]?.p95 || 0;
      const detail = dragP95
        ? ` · glisser p95 ${round(dragP95, 1)} ms`
        : ` · frame p95 ${round(snapshot.frames.p95, 1)} ms`;
      $.performanceModeStatus.textContent = `Auto · ${next === "economy" ? "économie" : "précis"}${detail}`;
    }
  }

  function localSampleCount(preciseCount, economyCount) {
    return effectivePerformanceMode() === "economy" ? economyCount : preciseCount;
  }

  function applyPanelState({ announce = false, refit = false } = {}) {
    const compact = isCompactViewport();
    const leftOpen = compact ? state.compactPanel === "left" : Boolean(state.settings.leftPanelOpen);
    const rightOpen = compact ? state.compactPanel === "right" : Boolean(state.settings.rightPanelOpen);
    $.root.dataset.leftPanel = leftOpen ? "open" : "closed";
    $.root.dataset.rightPanel = rightOpen ? "open" : "closed";
    $.root.dataset.compactPanel = compact && state.compactPanel ? state.compactPanel : "closed";
    $.leftPanelToggle?.setAttribute("aria-pressed", String(leftOpen));
    $.rightPanelToggle?.setAttribute("aria-pressed", String(rightOpen));
    syncPanelAccessibility();
    if (!compact) saveSettings();

    if (announce) {
      const visible = [leftOpen ? "niveaux" : null, rightOpen ? "propriétés" : null].filter(Boolean);
      showToast("Panneaux", visible.length ? `Affichés : ${visible.join(" et ")}.` : "Canevas dégagé.", "info");
    }
    if (refit) window.requestAnimationFrame(() => fitCameraToTarget());
  }

  function setPanelState(side, open, { announce = false } = {}) {
    if (isCompactViewport()) {
      state.compactPanel = open ? side : null;
      state.compactToolsOpen = false;
      applyFocusMode({ refit: false });
      applyPanelState({ announce, refit: true });
      return;
    }
    if (side === "left") state.settings.leftPanelOpen = Boolean(open);
    if (side === "right") state.settings.rightPanelOpen = Boolean(open);
    applyPanelState({ announce, refit: true });
    window.requestAnimationFrame(() => $.stage.focus({ preventScroll: true }));
  }

  function togglePanel(side) {
    const open = isCompactViewport()
      ? state.compactPanel === side
      : side === "left" ? state.settings.leftPanelOpen : state.settings.rightPanelOpen;
    setPanelState(side, !open);
  }

  function showToast(title, message, type = "info") {
    const key = `${type}:${title}:${message}`;
    $.toastRegion.querySelectorAll(".toast").forEach((item) => {
      if (item.dataset.toastKey === key) item.remove();
    });
    while ($.toastRegion.children.length >= 3) $.toastRegion.firstElementChild?.remove();

    const toast = document.createElement("div");
    toast.className = `toast is-${type}`;
    toast.dataset.toastKey = key;
    toast.innerHTML = `
      <span class="toast-dot" aria-hidden="true"></span>
      <div><strong></strong><p></p></div>
    `;
    toast.querySelector("strong").textContent = title;
    toast.querySelector("p").textContent = message;
    $.toastRegion.appendChild(toast);
    window.setTimeout(() => {
      if (!toast.isConnected) return;
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 180);
    }, 3600);
  }

  function setMode(mode) {
    if (!new Set(["pen", "edit"]).has(mode)) return;
    state.mode = mode;
    $.toolButtons.forEach((button) => {
      const active = button.dataset.mode === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    $.stage.classList.toggle("is-pen-mode", mode === "pen");
    $.stage.classList.toggle("is-edit-mode", mode === "edit");
    updateContextHelp();
    updatePenProfileUi();
    renderScene();
    $.stage.focus({ preventScroll: true });
  }

  function setModifier(name, enabled) {
    state.modifiers[name] = Boolean(enabled);
    if (name === "snap") {
      $.snapButton.setAttribute("aria-pressed", String(state.modifiers.snap));
    } else {
      $.breakButton.setAttribute("aria-pressed", String(state.modifiers.breakHandles));
    }
  }

  function getLevelIndexById(id) {
    const index = state.levels.findIndex((level) => level.id === id);
    return index >= 0 ? index : 0;
  }

  function updateSolutionButton() {
    const level = currentLevel();
    const available = Array.isArray(level.solution) && level.solution.length > 0;
    const hintLevel = available ? clamp(Math.round(Number(state.hintLevel) || 0), 0, HINT_LEVELS.length - 1) : 0;
    const hint = HINT_LEVELS[hintLevel];
    state.hintLevel = hintLevel;
    state.showSolution = hintLevel > 0;
    $.showSolutionButton.disabled = Boolean(state.authoring?.active) || !available;
    $.showSolutionButton.setAttribute("aria-pressed", String(available && hintLevel > 0));
    $.showSolutionButton.dataset.hintLevel = String(hintLevel);
    const accessible = available
      ? `Aide progressive : ${hint.label}. ${hint.description}. Appuyez pour passer au niveau suivant.`
      : "Aucune solution experte enregistrée pour ce niveau";
    if ($.hintButtonLabel) $.hintButtonLabel.textContent = hint.button;
    else {
      const label = $.showSolutionButton.querySelector("span");
      if (label) label.textContent = hint.button;
    }
    $.showSolutionButton.setAttribute("aria-label", accessible);
    $.showSolutionButton.title = accessible;

    $.hintLevelButtons.forEach((button) => {
      const buttonLevel = Number(button.dataset.hintLevel);
      const active = available && buttonLevel === hintLevel;
      button.disabled = !available || Boolean(state.authoring?.active);
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
    });
  }

  function setHintLevel(level, { announce = false } = {}) {
    const available = Array.isArray(currentLevel()?.solution) && currentLevel().solution.length > 0;
    const safeLevel = available ? clamp(Math.round(Number(level) || 0), 0, HINT_LEVELS.length - 1) : 0;
    state.hintLevel = safeLevel;
    state.showSolution = safeLevel > 0;
    if (safeLevel > 0) {
      state.hintUsed = true;
      state.maxHintLevelUsed = Math.max(state.maxHintLevelUsed || 0, safeLevel);
    }
    updateSolutionButton();
    renderTargetHelpers();
    if (announce) {
      const hint = HINT_LEVELS[safeLevel];
      showToast(
        safeLevel === 0 ? "Aide masquée" : `Aide ${safeLevel} sur 3`,
        hint.description,
        safeLevel === 0 ? "info" : "success",
      );
    }
  }

  function loadLevel(index) {
    const safeIndex = clamp(Number(index) || 0, 0, state.levels.length - 1);
    state.levelIndex = safeIndex;
    state.settings.lastLevelId = currentLevel().id;
    saveSettings();

    state.paths = [];
    state.activePathIndex = null;
    state.selected = null;
    state.drag = null;
    state.hoverPoint = null;
    state.hoverTarget = null;
    hidePenCursorHud();
    editorHistory.clear();
    state.showSolution = false;
    state.hintLevel = 0;
    state.maxHintLevelUsed = 0;
    state.correctionPlan = [];
    state.lastScore = null;
    state.lastDiagnostic = null;
    state.healthPreview = null;
    renderRuntime.healthPathData = null;
    renderRuntime.healthReport = null;
    $.diagnosticLayer.replaceChildren();
    $.healthLayer?.replaceChildren();
    state.hintUsed = false;
    state.targetSamples = [];
    state.targetSpatialIndex = null;
    state.targetFillRaster = null;
    state.validationReport = null;
    state.coaching = { levelId: currentLevel().id, key: null, count: 0, message: "" };
    clearFinishState();
    hideStageResult();
    closeStageLevelPopover();
    hideValidationFeedback({ clearMarker: true, clearReport: true });

    const level = currentLevel();
    $.stage.classList.toggle("is-open-level", !level.closed);
    $.targetLayer.classList.toggle("is-open", !level.closed);
    $.targetZoneLayer.classList.toggle("is-open", !level.closed);
    $.targetLayer.innerHTML = level.targetMarkup;
    $.targetZoneLayer.innerHTML = level.targetMarkup;
    $.targetLayer.querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon").forEach((element) => {
      if (element.dataset.targetFillSource === "true") {
        element.classList.remove("target-geometry", "target-zone-geometry");
        element.classList.add("target-fill-source");
        return;
      }
      element.classList.remove("target-zone-geometry");
      element.classList.add("target-geometry");
      element.setAttribute("vector-effect", "non-scaling-stroke");
    });
    $.targetZoneLayer.querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon").forEach((element) => {
      if (element.dataset.targetFillSource === "true") {
        element.classList.remove("target-geometry", "target-zone-geometry");
        element.classList.add("target-fill-source");
        return;
      }
      element.classList.remove("target-geometry");
      element.classList.add("target-zone-geometry");
      element.removeAttribute("vector-effect");
    });
    fitCameraToTarget();
    state.targetSamples = sampleGeometryElements(getTargetElements(), 1200);
    state.targetSpatialIndex = createSpatialIndex(state.targetSamples);
    state.targetFillRaster = buildTargetFillRaster(getTargetFillElements());

    $.levelPosition.textContent = state.authoring?.active
      ? "Atelier · Solution experte"
      : state.practice?.active
        ? `Pratique · ${PEN_PROFILES[state.practice.profileId].label}`
        : `Niveau ${safeIndex + 1} sur ${state.levels.length}`;
    $.levelTitle.textContent = level.title;
    updateStageLevelLabel();
    $.levelSkill.textContent = level.skill || "SVG personnalisé";
    $.levelDescription.textContent = level.description || "Reproduisez le contour avec le moins de nœuds possible.";
    updateLevelInstruction();
    $.nodesMax.textContent = level.maxNodes;
    $.nodesIdeal.textContent = level.idealNodes;

    updateSolutionButton();

    renderLevelList();
    renderTargetHelpers();
    renderScene();
    updateHistoryButtons();
    updateScorePanel();
    updateCustomLevelSection();
    updateAuthoringUi();
    window.requestAnimationFrame(() => {
      fitCameraToTarget();
      state.targetSamples = sampleGeometryElements(getTargetElements(), 1200);
      state.targetSpatialIndex = createSpatialIndex(state.targetSamples);
      if (state.practice?.active) {
        renderPracticeCoach();
        positionPracticeCoach();
      }
    });
  }

  function restartLevel() {
    const levelIndex = state.levelIndex;
    loadLevel(levelIndex);
    showToast("Niveau recommencé", "Le tracé et l’historique ont été effacés.", "info");
  }

  function clearStage({ announce = true } = {}) {
    if (countNodes(state.paths) === 0) return;
    const before = snapshot();
    state.paths = [];
    state.activePathIndex = null;
    state.selected = null;
    invalidateScore();
    commitTransaction(before);
    renderScene();
    if (announce) showToast("Tracé effacé", "Vous pouvez annuler cette action avec Ctrl/Cmd + Z.", "info");
  }

  function renderLevelList() {
    $.levelList.replaceChildren();
    state.levels.forEach((level, index) => {
      const progress = progressFor(level.id);
      const item = document.createElement("li");
      item.className = "level-item";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "level-button";
      button.classList.toggle("is-active", index === state.levelIndex);
      button.classList.toggle("is-complete", Boolean(progress.completed));
      button.classList.toggle("is-mastered", Boolean(progress.mastered));
      button.dataset.levelIndex = String(index);
      if (index === state.levelIndex) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      button.disabled = Boolean(state.practice?.active || state.authoring?.active);

      const indexSpan = document.createElement("span");
      indexSpan.className = "level-index";
      indexSpan.textContent = progress.mastered ? "M" : progress.completed ? "✓" : String(index + 1).padStart(2, "0");

      const nameSpan = document.createElement("span");
      nameSpan.className = "level-name";
      nameSpan.textContent = level.title;

      const scoreSpan = document.createElement("span");
      scoreSpan.className = "level-score";
      if (level.custom) {
        scoreSpan.className = "custom-chip";
        scoreSpan.textContent = "SVG";
      } else {
        scoreSpan.textContent = Number.isFinite(progress.bestScore) ? String(progress.bestScore) : "—";
      }

      button.append(indexSpan, nameSpan, scoreSpan);
      button.setAttribute(
        "aria-label",
        `${level.title}${progress.mastered ? ", maîtrisé sans aide" : progress.completed ? ", validé" : ""}${Number.isFinite(progress.bestScore) ? `, meilleur score ${progress.bestScore}` : ""}`,
      );
      button.addEventListener("click", () => loadLevel(index));
      item.appendChild(button);
      $.levelList.appendChild(item);
    });
    renderStageLevelList();
  }

  function updateStageLevelLabel() {
    if (!$.stageProfileLabel || !state.levels.length) return;
    const level = currentLevel();
    if (state.authoring?.active) {
      $.stageProfileLabel.textContent = "Atelier · Solution";
    } else if (state.practice?.active) {
      $.stageProfileLabel.textContent = `Pratique · ${PEN_PROFILES[state.practice.profileId].shortLabel}`;
    } else {
      $.stageProfileLabel.textContent = `${state.levelIndex + 1}/${state.levels.length} · ${level.title}`;
    }
    $.stageStatus?.setAttribute("aria-label", `Choisir un niveau. Niveau ${state.levelIndex + 1} sur ${state.levels.length} : ${level.title}`);
  }

  function renderStageLevelList() {
    if (!$.stageLevelList) return;
    $.stageLevelList.replaceChildren();
    state.levels.forEach((level, index) => {
      const progress = progressFor(level.id);
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "stage-level-option";
      button.classList.toggle("is-active", index === state.levelIndex);
      button.classList.toggle("is-mastered", Boolean(progress.mastered));
      if (index === state.levelIndex) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      button.dataset.levelIndex = String(index);
      button.disabled = Boolean(state.practice?.active || state.authoring?.active);

      const marker = document.createElement("span");
      marker.className = "stage-level-option-index";
      marker.textContent = progress.mastered ? "M" : progress.completed ? "✓" : String(index + 1).padStart(2, "0");
      const name = document.createElement("strong");
      name.textContent = level.title;
      const score = document.createElement("span");
      score.className = "stage-level-option-score";
      score.textContent = level.custom ? "SVG" : Number.isFinite(progress.bestScore) ? String(progress.bestScore) : "—";
      button.append(marker, name, score);
      button.setAttribute(
        "aria-label",
        `${level.title}${progress.mastered ? ", maîtrisé sans aide" : progress.completed ? ", validé" : ""}${Number.isFinite(progress.bestScore) ? `, meilleur score ${progress.bestScore}` : ""}`,
      );
      button.addEventListener("click", () => loadLevel(index));
      item.appendChild(button);
      $.stageLevelList.appendChild(item);
    });
  }

  function closeStageLevelPopover({ restoreFocus = false } = {}) {
    if (!$.stageLevelPopover || !$.stageStatus) return;
    $.stageLevelPopover.hidden = true;
    $.stageStatus.setAttribute("aria-expanded", "false");
    if (restoreFocus) $.stageStatus.focus({ preventScroll: true });
  }

  function toggleStageLevelPopover() {
    if (!$.stageLevelPopover || state.practice?.active || state.authoring?.active) return;
    const opening = $.stageLevelPopover.hidden;
    if (!opening) {
      closeStageLevelPopover();
      return;
    }
    renderStageLevelList();
    $.stageLevelPopover.hidden = false;
    $.stageStatus.setAttribute("aria-expanded", "true");
    const current = $.stageLevelList.querySelector("[aria-current='step']");
    current?.focus({ preventScroll: true });
  }

  function renderTargetHelpers() {
    $.targetStartLayer.replaceChildren();
    const level = currentLevel();
    const guided = currentPenProfileId() === "bezier-game";
    const totalContours = expectedContourCount(level);
    const completedContours = finishedPaths().length;
    const activePath = state.activePathIndex === null ? null : state.paths[state.activePathIndex];

    if (state.settings.targetVisible && guided && completedContours < totalContours) {
      const contourIndex = Math.min(completedContours, totalContours - 1);
      const start = guidedStartPoint(contourIndex);
      const expectedNodes = expectedNodesForContour(contourIndex);
      const canFinish = Boolean(activePath && activePath.points.length >= expectedNodes);
      if (start) {
        const closingTarget = Boolean(level.closed && canFinish);
        const halo = createSvg("circle", {
          cx: start.x,
          cy: start.y,
          r: 25,
          class: `guided-marker-halo ${closingTarget ? "is-ready" : ""}`.trim(),
        });
        const marker = createSvg("circle", {
          cx: start.x,
          cy: start.y,
          r: 14,
          class: `target-start-marker is-guided guided-marker-pulse ${closingTarget ? "is-active-target" : ""}`.trim(),
        });
        const label = createSvg("text", {
          x: start.x + 20,
          y: start.y - 18,
          class: "target-start-label guided-marker-label",
        });
        label.textContent = closingTarget ? "Fermer ici" : "Départ";
        $.targetStartLayer.append(halo, marker, label);
      }

      if (!level.closed) {
        const end = guidedEndPoint(contourIndex);
        if (end && (!start || distance(end, start) >= 0.5)) {
          const endReady = Boolean(canFinish);
          const halo = createSvg("circle", {
            cx: end.x,
            cy: end.y,
            r: 25,
            class: `guided-marker-halo is-end ${endReady ? "is-ready" : ""}`.trim(),
          });
          const marker = createSvg("circle", {
            cx: end.x,
            cy: end.y,
            r: 14,
            class: `target-end-marker is-guided guided-marker-pulse ${endReady ? "is-active-target" : ""}`.trim(),
          });
          const label = createSvg("text", {
            x: end.x + 20,
            y: end.y - 18,
            class: "target-end-label guided-marker-label",
          });
          label.textContent = endReady ? "Fin — relâchez ici" : "Fin";
          $.targetStartLayer.append(halo, marker, label);
        }
      }
    } else if (state.settings.targetVisible && Array.isArray(level.starts)) {
      level.starts.forEach((start, index) => {
        const marker = createSvg("circle", {
          cx: start.x,
          cy: start.y,
          r: 11,
          class: "target-start-marker",
        });
        const label = createSvg("text", {
          x: start.x + 16,
          y: start.y - 14,
          class: "target-start-label",
        });
        label.textContent = `D${index + 1}`;
        $.targetStartLayer.append(marker, label);
        const end = !level.closed && Array.isArray(level.ends) ? level.ends[index] : null;
        if (end) {
          const endMarker = createSvg("circle", { cx: end.x, cy: end.y, r: 11, class: "target-end-marker" });
          const endLabel = createSvg("text", { x: end.x + 16, y: end.y - 14, class: "target-end-label" });
          endLabel.textContent = `F${index + 1}`;
          $.targetStartLayer.append(endMarker, endLabel);
        }
      });
    }

    const hintLevel = clamp(Math.round(Number(state.hintLevel) || 0), 0, 3);
    if (hintLevel > 0 && Array.isArray(level.solution)) {
      if (hintLevel >= 3) {
        const ghost = createSvg("path", {
          d: buildCompoundPath(level.solution),
          class: "solution-ghost-path",
        });
        $.targetStartLayer.appendChild(ghost);
      }

      const directionLength = stageUnitsForPixels(34);
      for (const pathItem of level.solution) {
        for (const solutionPoint of pathItem.points) {
          const halo = createSvg("circle", {
            cx: solutionPoint.x,
            cy: solutionPoint.y,
            r: stageUnitsForPixels(hintLevel === 1 ? 14 : 11),
            class: `solution-node-halo hint-level-${hintLevel}`,
          });
          $.targetStartLayer.appendChild(halo);

          if (hintLevel >= 2) {
            for (const handleType of ["in", "out"]) {
              const handle = solutionPoint[handleType];
              const handleDistance = handle ? distance(handle, solutionPoint) : 0;
              if (!handle || handleDistance < 1) continue;
              const scale = hintLevel >= 3 ? 1 : directionLength / Math.max(0.001, handleDistance);
              const end = hintLevel >= 3
                ? handle
                : point(
                  solutionPoint.x + (handle.x - solutionPoint.x) * scale,
                  solutionPoint.y + (handle.y - solutionPoint.y) * scale,
                );
              const line = createSvg("line", {
                x1: solutionPoint.x,
                y1: solutionPoint.y,
                x2: end.x,
                y2: end.y,
                class: hintLevel >= 3 ? "solution-handle" : "solution-handle-direction",
              });
              $.targetStartLayer.appendChild(line);
              if (hintLevel >= 3) {
                $.targetStartLayer.appendChild(createSvg("circle", {
                  cx: end.x,
                  cy: end.y,
                  r: stageUnitsForPixels(3.5),
                  class: "solution-handle-dot",
                }));
              }
            }
          }
          const circle = createSvg("circle", {
            cx: solutionPoint.x,
            cy: solutionPoint.y,
            r: stageUnitsForPixels(hintLevel === 1 ? 5.5 : 4.5),
            class: `solution-node hint-level-${hintLevel}`,
          });
          $.targetStartLayer.appendChild(circle);
        }
      }
    }
  }

  function renderBudget() {
    const level = currentLevel();
    const used = countNodes(state.paths);
    const authoring = Boolean(state.authoring?.active);
    const remaining = authoring ? 0 : Math.max(0, level.maxNodes - used);
    const ratio = authoring ? clamp(used / Math.max(1, level.idealNodes || used || 1), 0, 1) : (level.maxNodes > 0 ? clamp(used / level.maxNodes, 0, 1) : 0);
    $.nodesUsed.textContent = used;
    $.nodesMax.textContent = authoring ? "—" : level.maxNodes;
    $.budgetFill.style.width = `${ratio * 100}%`;
    $.budgetStatus.textContent = authoring ? "solution en cours" : (remaining === 0 ? "budget atteint" : `${remaining} disponible${remaining > 1 ? "s" : ""}`);
    if ($.stageNodeCounter) {
      $.stageNodeCounter.textContent = authoring
        ? `${used} nœud${used > 1 ? "s" : ""} dans la solution`
        : remaining === 0
          ? "Budget de nœuds atteint"
          : `${remaining} nœud${remaining > 1 ? "s" : ""} restant${remaining > 1 ? "s" : ""}`;
    }
    $.budgetTrack.classList.toggle("is-warning", ratio >= 0.75 && ratio < 1);
    $.budgetTrack.classList.toggle("is-full", ratio >= 1);
  }

  function renderStatus() {
    const used = countNodes(state.paths);
    if (state.authoring?.active) {
      const ready = authoringReady();
      $.stageStatus.className = `stage-status ${ready ? "is-complete" : "is-active"}`;
      $.stageStatus.querySelector("span:last-child").textContent = ready
        ? "Solution experte complète — enregistrez-la dans la barre inférieure"
        : "Solution experte — tracez tous les contours de la cible";
      return;
    }
    const activePath = Number.isInteger(state.activePathIndex) ? state.paths[state.activePathIndex] : null;
    const profileId = currentPenProfileId();
    let message = profileId === "bezier-game"
      ? "Placez le premier point dans le repère de départ"
      : "Cliquez pour placer le premier point";
    let statusClass = "";

    if (activePath) {
      statusClass = "is-active";
      if (activePath.points.length === 1) {
        message = "Ajoutez un second point — glissez pour créer une courbe";
      } else if (profileId === "figma") {
        message = "Cliquez un nœud existant pour fermer · Échap pour laisser ouvert";
      } else if (profileId === "illustrator") {
        message = currentLevel().closed
          ? "Cliquez ou glissez sur le premier nœud pour fermer · Échap pour terminer ouvert"
          : "Échap ou Ctrl/Cmd-clic hors du chemin pour laisser ouvert";
      } else if (profileId === "affinity") {
        message = currentLevel().closed
          ? "Sharp / Smooth / Smart dans Propriétés · fermez sur le premier nœud"
          : "Échap, Entrée ou Ctrl/Cmd-clic pour laisser ouvert";
      } else if (currentLevel().closed) {
        message = "Revenez dans le repère de départ pour fermer et valider";
      } else {
        message = "Atteignez le repère de fin pour terminer et valider";
      }
    } else if (used > 0) {
      if (state.lastScore) {
        statusClass = state.lastScore.passed ? "is-complete" : "is-active";
        message = state.lastScore.mastered
          ? `${state.lastScore.final}/100 — maîtrise confirmée`
          : state.lastScore.passed
            ? `${state.lastScore.final}/100 — niveau validé`
          : `${state.lastScore.final}/100 — corrigez la zone prioritaire`;
      } else if (state.finishState?.valid) {
        statusClass = "is-complete";
        message = "Forme réussie — ouvrez le score pour terminer le niveau";
      } else {
        statusClass = state.lastScore?.passed ? "is-complete" : "is-active";
        if (state.validationReport && !state.validationReport.valid) {
          message = `Écart ${state.validationReport.zone} — corrigez la zone rouge`;
        } else {
          message = currentLevel().closed
            ? "Contour terminé — ajoutez-en un autre ou vérifiez le tracé"
            : "Contour ouvert terminé — vous pouvez vérifier le tracé";
        }
      }
    }

    $.stageStatus.className = `stage-status ${statusClass}`.trim();
    $.stageStatus.querySelector("span:last-child").textContent = message;
  }

  function setSvgAttributes(element, attributes) {
    for (const [name, value] of Object.entries(attributes)) {
      if (value == null) element.removeAttribute(name);
      else if (element.getAttribute(name) !== String(value)) element.setAttribute(name, String(value));
    }
  }

  function renderPathGeometry({ changedPathIndex = null, invalidateAll = false } = {}) {
    if (invalidateAll) geometryCache?.clear();
    else if (Number.isInteger(changedPathIndex)) geometryCache?.invalidate(changedPathIndex);
    const pathData = geometryCache
      ? state.paths.map((pathItem, pathIndex) => geometryCache.get(pathIndex, () => buildSubpath(pathItem))).filter(Boolean).join(" ")
      : buildCompoundPath(state.paths);
    if (pathData !== renderRuntime.renderedPathData) {
      $.userPath.setAttribute("d", pathData);
      renderRuntime.renderedPathData = pathData;
    }
    applyUserPathRegionClass();
  }

  function ensureAnchorGroup(key) {
    let entry = renderRuntime.anchors.get(key);
    if (entry) return entry;
    const group = createSvg("g", { "data-render-key": key });
    const hit = createSvg("circle", { class: "anchor-hit" });
    const visible = createSvg("circle", { class: "anchor-point" });
    group.append(hit, visible);
    $.anchorsLayer.appendChild(group);
    entry = { group, hit, visible };
    renderRuntime.anchors.set(key, entry);
    return entry;
  }

  function ensureHandleGroup(key) {
    let entry = renderRuntime.handles.get(key);
    if (entry) return entry;
    const group = createSvg("g", { "data-render-key": key });
    const line = createSvg("line", { class: "handle-line" });
    const hit = createSvg("circle", { class: "handle-hit" });
    const visible = createSvg("circle", { class: "handle-point" });
    group.append(line, hit, visible);
    $.handlesLayer.appendChild(group);
    entry = { group, line, hit, visible };
    renderRuntime.handles.set(key, entry);
    return entry;
  }

  function removeRetainedEntry(map, key) {
    const entry = map.get(key);
    if (!entry) return;
    entry.group.remove();
    map.delete(key);
  }

  function updateRetainedPoint(pathIndex, pointIndex, seenAnchors = null, seenHandles = null) {
    const pathItem = state.paths[pathIndex];
    const pathPoint = pathItem?.points?.[pointIndex];
    if (!pathPoint) return;
    const profileId = currentPenProfileId();
    const lastIndex = pathItem.points.length - 1;
    const active = state.mode === "pen" && state.activePathIndex === pathIndex && pathItem.points.length >= 2;
    const guidedReady = profileId !== "bezier-game" || pathItem.points.length >= expectedNodesForContour(contourIndexForNextPath());
    const isSelected = state.selected?.pathIndex === pathIndex && state.selected?.pointIndex === pointIndex;
    const isHoveredAction = state.hoverTarget?.kind === "anchor" && state.hoverTarget.pathIndex === pathIndex && state.hoverTarget.pointIndex === pointIndex;
    const isFirst = pointIndex === 0;
    const isNetworkCloseable = active && profileId === "figma" && pointIndex < lastIndex;
    const isCloseable = active && (isNetworkCloseable || (isFirst && profileId !== "figma" && guidedReady));

    const anchorKey = `a:${pathIndex}:${pointIndex}`;
    seenAnchors?.add(anchorKey);
    const anchorEntry = ensureAnchorGroup(anchorKey);
    setSvgAttributes(anchorEntry.hit, {
      cx: pathPoint.x,
      cy: pathPoint.y,
      r: 15,
      "data-kind": "anchor",
      "data-path-index": pathIndex,
      "data-point-index": pointIndex,
    });
    setSvgAttributes(anchorEntry.visible, { cx: pathPoint.x, cy: pathPoint.y, r: 7 });
    anchorEntry.visible.setAttribute("class", [
      "anchor-point",
      isSelected ? "is-selected" : "",
      isFirst ? "is-first" : "",
      isCloseable ? "is-closeable" : "",
      isNetworkCloseable ? "is-network-closeable" : "",
      isHoveredAction ? "is-hover-action" : "",
      isHoveredAction && profileId === "bezier-game" && isCloseable ? "is-guided-action" : "",
    ].filter(Boolean).join(" "));

    for (const handleType of ["in", "out"]) {
      const handleKey = `h:${pathIndex}:${pointIndex}:${handleType}`;
      const handle = pathPoint[handleType];
      if (!handle || distance(handle, pathPoint) < 0.8) {
        removeRetainedEntry(renderRuntime.handles, handleKey);
        continue;
      }
      seenHandles?.add(handleKey);
      const entry = ensureHandleGroup(handleKey);
      setSvgAttributes(entry.line, { x1: pathPoint.x, y1: pathPoint.y, x2: handle.x, y2: handle.y });
      setSvgAttributes(entry.hit, {
        cx: handle.x,
        cy: handle.y,
        r: 13,
        "data-kind": "handle",
        "data-path-index": pathIndex,
        "data-point-index": pointIndex,
        "data-handle-type": handleType,
      });
      setSvgAttributes(entry.visible, { cx: handle.x, cy: handle.y, r: 5.5 });
    }
  }

  function renderHandlesAndAnchors() {
    const seenAnchors = new Set();
    const seenHandles = new Set();
    state.paths.forEach((pathItem, pathIndex) => {
      pathItem.points.forEach((_pathPoint, pointIndex) => {
        updateRetainedPoint(pathIndex, pointIndex, seenAnchors, seenHandles);
      });
    });
    for (const key of Array.from(renderRuntime.anchors.keys())) {
      if (!seenAnchors.has(key)) removeRetainedEntry(renderRuntime.anchors, key);
    }
    for (const key of Array.from(renderRuntime.handles.keys())) {
      if (!seenHandles.has(key)) removeRetainedEntry(renderRuntime.handles, key);
    }
  }

  function scheduleHoverRender() {
    if (renderRuntime.hoverFrame) return;
    renderRuntime.hoverFrame = window.requestAnimationFrame(() => {
      renderRuntime.hoverFrame = 0;
      perfMeasure("render.hover", () => {
        renderHandlesAndAnchors();
        renderPreview();
      });
    });
  }

  function scheduleCameraRender() {
    if (renderRuntime.cameraFrame) return;
    renderRuntime.cameraFrame = window.requestAnimationFrame(() => {
      renderRuntime.cameraFrame = 0;
      perfMeasure("render.camera", applyCameraViewBox);
    });
  }

  function cancelInteractiveFrames() {
    if (renderRuntime.hoverFrame) window.cancelAnimationFrame(renderRuntime.hoverFrame);
    if (renderRuntime.cameraFrame) window.cancelAnimationFrame(renderRuntime.cameraFrame);
    renderRuntime.hoverFrame = 0;
    renderRuntime.cameraFrame = 0;
  }

  function scheduleDragRender(pathIndex, pointIndex) {
    renderRuntime.pendingDragPoint = { pathIndex, pointIndex };
    if (renderRuntime.dragFrame) return;
    renderRuntime.dragFrame = window.requestAnimationFrame(() => {
      renderRuntime.dragFrame = 0;
      const pending = renderRuntime.pendingDragPoint;
      renderRuntime.pendingDragPoint = null;
      if (!pending) return;
      perfMeasure("render.drag", () => {
        renderPathGeometry({ changedPathIndex: pending.pathIndex });
        updateRetainedPoint(pending.pathIndex, pending.pointIndex);
      });
    });
  }

  function flushDragRender() {
    if (!renderRuntime.dragFrame) return;
    window.cancelAnimationFrame(renderRuntime.dragFrame);
    renderRuntime.dragFrame = 0;
    const pending = renderRuntime.pendingDragPoint;
    renderRuntime.pendingDragPoint = null;
    if (pending) {
      renderPathGeometry({ changedPathIndex: pending.pathIndex });
      updateRetainedPoint(pending.pathIndex, pending.pointIndex);
    }
  }

  function currentPathHealth() {
    if (!GeometryCore?.diagnoseContours || !GeometryCore?.flattenPathData) return null;
    const pathData = buildCompoundPath(state.paths);
    const expectedClosed = Boolean(currentLevel()?.closed);
    if (!pathData) {
      renderRuntime.healthPathData = "";
      renderRuntime.healthReport = null;
      return null;
    }
    if (renderRuntime.healthPathData === pathData && renderRuntime.healthExpectedClosed === expectedClosed) {
      return renderRuntime.healthReport;
    }
    renderRuntime.healthPathData = pathData;
    renderRuntime.healthExpectedClosed = expectedClosed;
    renderRuntime.healthReport = perfMeasure("geometry.health", () => GeometryCore.diagnoseContours(
      GeometryCore.flattenPathData(pathData, { tolerance: .35 }),
      { expectedClosed },
    ));
    return renderRuntime.healthReport;
  }

  function collapsedControl(control, anchor) {
    return !control || distance(control, anchor) <= .01;
  }

  function strictlyBetween(previous, current, next, epsilon = 1e-8) {
    const cross = (current.x - previous.x) * (next.y - previous.y) - (current.y - previous.y) * (next.x - previous.x);
    const scale = Math.max(1, distance(previous, next));
    if (Math.abs(cross) > epsilon * scale) return false;
    const dot = (current.x - previous.x) * (current.x - next.x) + (current.y - previous.y) * (current.y - next.y);
    return dot <= epsilon * scale;
  }

  function reverseEditorContour(pathIndex) {
    const pathItem = state.paths[pathIndex];
    if (!pathItem?.closed || pathItem.points.length < 3 || (pathItem.closeIndex || 0) !== 0) return false;
    const before = snapshot();
    const count = pathItem.points.length;
    pathItem.points = pathItem.points.slice().reverse().map((pathPoint) => {
      const reversed = clone(pathPoint);
      reversed.in = clone(pathPoint.out || pathPoint);
      reversed.out = clone(pathPoint.in || pathPoint);
      return reversed;
    });
    if (state.selected?.pathIndex === pathIndex) state.selected.pointIndex = count - 1 - state.selected.pointIndex;
    pathItem.closeIndex = 0;
    state.healthPreview = null;
    invalidateScore();
    commitTransaction(before);
    renderRuntime.healthPathData = null;
    renderScene();
    return true;
  }

  function removeSafeVertices(pathIndex, actionId) {
    const pathItem = state.paths[pathIndex];
    if (!pathItem?.points?.length) return 0;
    const minimum = pathItem.closed ? 3 : 2;
    const removable = [];
    const points = pathItem.points;
    for (let index = 0; index < points.length && points.length - removable.length > minimum; index += 1) {
      if (!pathItem.closed && (index === 0 || index === points.length - 1)) continue;
      const previous = points[(index - 1 + points.length) % points.length];
      const current = points[index];
      const next = points[(index + 1) % points.length];
      const repeated = distance(previous, current) <= 1e-8;
      const redundant = collapsedControl(previous.out, previous) && collapsedControl(current.in, current)
        && collapsedControl(current.out, current) && collapsedControl(next.in, next)
        && strictlyBetween(previous, current, next);
      if ((actionId === "remove-repeated" && repeated) || (actionId === "remove-redundant" && redundant)) removable.push(index);
    }
    if (!removable.length) return 0;
    const before = snapshot();
    removable.slice().sort((a, b) => b - a).forEach((index) => pathItem.points.splice(index, 1));
    state.selected = null;
    state.healthPreview = null;
    invalidateScore();
    commitTransaction(before);
    renderRuntime.healthPathData = null;
    renderScene();
    return removable.length;
  }

  function beginHealthPreview(issue) {
    const supported = new Set(["reverse-contour", "remove-repeated", "remove-redundant"]);
    if (!supported.has(issue?.action?.id)) return false;
    state.healthPreview = { actionId: issue.action.id, path: issue.path, issueId: issue.id };
    renderPathHealth();
    $.healthApply?.focus({ preventScroll: true });
    return true;
  }

  function cancelHealthPreview() {
    state.healthPreview = null;
    renderPathHealth();
    $.healthList?.querySelector("button")?.focus({ preventScroll: true });
  }

  function applyHealthPreview() {
    const preview = state.healthPreview;
    if (!preview) return;
    const applied = preview.actionId === "reverse-contour"
      ? reverseEditorContour(preview.path)
      : removeSafeVertices(preview.path, preview.actionId) > 0;
    if (!applied) {
      state.healthPreview = null;
      renderPathHealth();
      showToast("Action non applicable", "Le contour a changé ou cette correction ne préserverait pas exactement sa géométrie.", "warning");
    } else {
      showToast("Correction appliquée", "La modification reste annulable avec l’historique.", "success");
    }
  }

  function handleHealthIssue(issue) {
    if (issue.action?.id === "focus-intersection") {
      focusSelfIntersection(issue.intersection || 0, null, { announce: true });
      return;
    }
    if (beginHealthPreview(issue)) return;
    const pathItem = state.paths[issue.path];
    const anchor = pathItem?.points?.[0];
    if (anchor) {
      state.selected = { kind: "anchor", pathIndex: issue.path, pointIndex: 0 };
      state.camera.center = point(anchor.x, anchor.y);
      state.camera.zoom = Math.max(state.camera.zoom, 2.25);
      state.camera.panned = true;
      applyCameraViewBox();
      renderHandlesAndAnchors();
      $.stage.focus({ preventScroll: true });
    }
  }

  function renderHealthOverlay(report) {
    if (!$.healthLayer) return;
    $.healthLayer.replaceChildren();
    if (!state.settings.healthVisible || !report) return;
    report.intersections.forEach((intersection, index) => {
      const ring = createSvg("circle", { cx: intersection.point.x, cy: intersection.point.y, r: 13, class: "health-intersection-ring" });
      const marker = createSvg("circle", { cx: intersection.point.x, cy: intersection.point.y, r: 4.5, class: "health-intersection", "data-health-intersection": index });
      $.healthLayer.append(ring, marker);
    });
    if (state.healthPreview) {
      const pathItem = state.paths[state.healthPreview.path];
      const pathData = buildSubpath(pathItem);
      if (pathData) $.healthLayer.appendChild(createSvg("path", { d: pathData, class: "health-preview-path", "fill-rule": "evenodd" }));
    }
  }

  function renderPathHealth() {
    if (!$.healthContent || !$.healthList) return;
    const visible = Boolean(state.settings.healthVisible);
    $.healthContent.hidden = !visible;
    $.healthToggle.checked = visible;
    if (!visible) {
      renderHealthOverlay(null);
      return;
    }
    let report = null;
    try {
      report = currentPathHealth();
    } catch (error) {
      $.healthSummary.textContent = `Diagnostic indisponible : ${error.message}`;
    }
    $.healthList.replaceChildren();
    if (!report) {
      $.healthSummary.textContent = "Tracez un contour pour lancer le diagnostic.";
      [$.healthArea, $.healthPerimeter, $.healthOrientation, $.healthRegions].forEach((element) => { element.textContent = "—"; });
      renderHealthOverlay(null);
      return;
    }
    const { summary } = report;
    $.healthSummary.textContent = summary.errors
      ? `${summary.errors} erreur${summary.errors > 1 ? "s" : ""}, ${summary.warnings} avertissement${summary.warnings > 1 ? "s" : ""}.`
      : summary.warnings
        ? `${summary.warnings} avertissement${summary.warnings > 1 ? "s" : ""}, aucune erreur bloquante.`
        : "Contour sain, aucune erreur bloquante.";
    $.healthArea.textContent = Number(summary.signedArea.toFixed(2)).toLocaleString("fr-FR");
    $.healthPerimeter.textContent = Number(summary.perimeter.toFixed(2)).toLocaleString("fr-FR");
    $.healthOrientation.textContent = { counterClockwise: "Anti-horaire", clockwise: "Horaire", compound: "Composée", none: "Ouverte" }[summary.orientation] || summary.orientation;
    $.healthRegions.textContent = `${summary.regions} · ${summary.holes} trou${summary.holes > 1 ? "s" : ""}`;
    report.issues.slice(0, 10).forEach((issue) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = `path-health-issue is-${issue.severity}`;
      button.dataset.healthIssue = issue.id;
      button.innerHTML = `<strong></strong><small></small>`;
      button.querySelector("strong").textContent = issue.message;
      button.querySelector("small").textContent = `${issue.recommendation} · ${issue.action.label}`;
      button.addEventListener("click", () => handleHealthIssue(issue));
      item.appendChild(button);
      $.healthList.appendChild(item);
    });
    if ($.healthPreview) {
      $.healthPreview.hidden = !state.healthPreview;
      $.healthPreviewCopy.textContent = state.healthPreview?.actionId === "reverse-contour"
        ? "Aperçu : le sens du contour sera inversé sans déplacer ses points."
        : "Aperçu : seuls les sommets dont la suppression conserve strictement le contour seront retirés.";
    }
    renderHealthOverlay(report);
  }

  function renderScene() {
    cancelInteractiveFrames();
    flushDragRender();
    perfMeasure("render.full", () => {
      renderPathGeometry({ invalidateAll: true });
      renderHandlesAndAnchors();
      renderPreview();
      renderBudget();
      renderStatus();
      renderTargetHelpers();

      const used = countNodes(state.paths);
      $.emptyState.classList.toggle("is-hidden", used > 0);
      $.clearButton.disabled = used === 0;
      const hasFinishedPath = state.paths.some((pathItem) => pathItem.points.length >= 2 && pathItem.finished);
      $.checkButton.disabled = Boolean(state.practice?.active || state.authoring?.active) || !hasFinishedPath || state.activePathIndex !== null;
      const finishReady = Boolean(state.finishState?.valid && !$.checkButton.disabled);
      $.checkButton.classList.toggle("is-ready-success", finishReady);
      if ($.checkButtonLabel) $.checkButtonLabel.textContent = finishReady ? "Voir le score" : "Vérifier";
      $.targetLayer.classList.toggle("is-hidden", !state.settings.targetVisible);
      $.targetZoneLayer.classList.toggle("is-hidden", !state.settings.targetVisible);
      $.targetStartLayer.style.display = state.settings.targetVisible ? "" : "none";
      $.handlesLayer.classList.toggle("is-hidden", !state.settings.handlesVisible);
      $.diagnosticLayer.classList.toggle("is-hidden", !state.settings.diagnosticVisible);
      renderPathHealth();
      updateHistoryButtons();
      updateCustomLevelSection();
      updateAuthoringUi();
      updateFigmaRegionPaintUi();
    });
  }

  function createSyntheticBenchmarkPath(nodeCount) {
    const [originX, originY, width, height] = currentLevel().viewBox;
    const center = point(originX + width / 2, originY + height / 2);
    const radiusX = Math.max(80, width * 0.34);
    const radiusY = Math.max(80, height * 0.34);
    const points = [];
    for (let index = 0; index < nodeCount; index += 1) {
      const angle = (index / nodeCount) * Math.PI * 2;
      const x = center.x + Math.cos(angle) * radiusX;
      const y = center.y + Math.sin(angle) * radiusY;
      const tangentX = -Math.sin(angle) * radiusX * (Math.PI * 2 / nodeCount) / 3;
      const tangentY = Math.cos(angle) * radiusY * (Math.PI * 2 / nodeCount) / 3;
      points.push({
        x,
        y,
        in: point(x - tangentX, y - tangentY),
        out: point(x + tangentX, y + tangentY),
        linked: true,
        mirrorMode: "angle-length",
      });
    }
    return { points, closed: true, finished: true };
  }

  function runPerformanceBenchmark(options = {}) {
    const nodeCount = clamp(Math.round(Number(options.nodes) || 200), 10, 500);
    const iterations = clamp(Math.round(Number(options.iterations) || 80), 10, 300);
    const comparisonIterations = clamp(Math.round(Number(options.comparisons) || 20), 3, 100);
    const backup = {
      paths: state.paths,
      activePathIndex: state.activePathIndex,
      selected: state.selected,
      lastScore: state.lastScore,
      lastDiagnostic: state.lastDiagnostic,
      correctionPlan: state.correctionPlan,
      finishState: state.finishState,
    };
    const renderDurations = [];
    const comparisonDurations = [];
    let stressedDomNodes = 0;
    let stressedSvgNodes = 0;
    try {
      state.paths = [createSyntheticBenchmarkPath(nodeCount)];
      state.activePathIndex = null;
      state.selected = { pathIndex: 0, pointIndex: 0 };
      state.lastScore = null;
      state.lastDiagnostic = null;
      state.correctionPlan = [];
      state.finishState = null;
      renderRuntime.renderedPathData = "";
      renderScene();
      stressedDomNodes = document.getElementsByTagName("*").length;
      stressedSvgNodes = document.querySelectorAll("svg *").length;

      for (let iteration = 0; iteration < iterations; iteration += 1) {
        const pointIndex = iteration % nodeCount;
        const pathPoint = state.paths[0].points[pointIndex];
        const offset = Math.sin(iteration * 0.37) * 0.6;
        pathPoint.out.x += offset;
        pathPoint.out.y -= offset;
        const started = performance.now();
        renderPathGeometry({ changedPathIndex: 0 });
        updateRetainedPoint(0, pointIndex);
        renderDurations.push(performance.now() - started);
      }

      const targetSamples = Array.from({ length: 1200 }, (_unused, index) => {
        const angle = index / 1200 * Math.PI * 2;
        return point(Math.cos(angle) * 420, Math.sin(angle) * 300);
      });
      const userSamples = Array.from({ length: 560 }, (_unused, index) => {
        const angle = index / 560 * Math.PI * 2;
        return point(Math.cos(angle) * 422 + Math.sin(index) * 0.8, Math.sin(angle) * 298);
      });
      const targetIndex = createSpatialIndex(targetSamples);
      for (let warmup = 0; warmup < 3; warmup += 1) {
        compareSampleSets(userSamples, targetSamples, { targetIndex });
      }
      for (let iteration = 0; iteration < comparisonIterations; iteration += 1) {
        const started = performance.now();
        compareSampleSets(userSamples, targetSamples, { targetIndex });
        comparisonDurations.push(performance.now() - started);
      }
    } finally {
      state.paths = backup.paths;
      state.activePathIndex = backup.activePathIndex;
      state.selected = backup.selected;
      state.lastScore = backup.lastScore;
      state.lastDiagnostic = backup.lastDiagnostic;
      state.correctionPlan = backup.correctionPlan;
      state.finishState = backup.finishState;
      renderRuntime.renderedPathData = "";
      renderScene();
    }

    const result = {
      nodes: nodeCount,
      iterations,
      comparisonIterations,
      retainedRender: {
        mean: numericMean(renderDurations),
        p95: percentile(renderDurations, 0.95),
        max: Math.max(...renderDurations),
      },
      geometryComparison: {
        mean: numericMean(comparisonDurations),
        p95: percentile(comparisonDurations, 0.95),
        max: Math.max(...comparisonDurations),
      },
      domNodes: stressedDomNodes,
      svgNodes: stressedSvgNodes,
      restoredDomNodes: document.getElementsByTagName("*").length,
      restoredSvgNodes: document.querySelectorAll("svg *").length,
      measuredAt: new Date().toISOString(),
    };
    Perf?.record?.("benchmark.render.p95", result.retainedRender.p95, { nodes: nodeCount });
    Perf?.record?.("benchmark.compare.p95", result.geometryComparison.p95, { nodes: nodeCount });
    return result;
  }

  function renderPreview() {
    $.previewPath.setAttribute("d", "");
    $.previewPath.classList.remove("is-magnetic", "is-closing", "is-network-closing", "is-guided-finishing");
    if (state.mode !== "pen" || state.drag || !state.hoverPoint || state.activePathIndex === null) return;
    const activePath = state.paths[state.activePathIndex];
    if (!activePath || activePath.points.length === 0 || activePath.finished) return;

    const profileId = currentPenProfileId();
    const last = activePath.points[activePath.points.length - 1];
    let endpoint = point(state.hoverPoint.x, state.hoverPoint.y);
    let endpointIn = endpoint;
    let previewClass = "";
    let magnetic = false;

    const hoveredAnchor = state.hoverTarget?.kind === "anchor" && state.hoverTarget.pathIndex === state.activePathIndex
      ? activePath.points[state.hoverTarget.pointIndex]
      : null;
    if (hoveredAnchor) {
      const hoveredIndex = state.hoverTarget.pointIndex;
      const lastIndex = activePath.points.length - 1;
      if (profileId === "figma" && hoveredIndex < lastIndex) {
        endpoint = point(hoveredAnchor.x, hoveredAnchor.y);
        endpointIn = hoveredAnchor.in || hoveredAnchor;
        previewClass = "is-network-closing";
      } else if (profileId !== "figma" && hoveredIndex === 0 && activePath.points.length >= 2) {
        const guidedReady = profileId !== "bezier-game" || activePath.points.length >= expectedNodesForContour(contourIndexForNextPath());
        if (guidedReady) {
          endpoint = point(hoveredAnchor.x, hoveredAnchor.y);
          endpointIn = hoveredAnchor.in || hoveredAnchor;
          previewClass = profileId === "bezier-game" ? "is-guided-finishing" : "is-closing";
          magnetic = profileId === "bezier-game";
        }
      }
    }

    if (!previewClass && profileId === "bezier-game") {
      const contourIndex = contourIndexForNextPath();
      const expectedEnd = guidedEndPoint(contourIndex);
      const enoughNodes = activePath.points.length >= expectedNodesForContour(contourIndex);
      if (expectedEnd && enoughNodes && isNearStagePoint(endpoint, expectedEnd, GUIDED.magnetRadiusPx)) {
        endpoint = point(expectedEnd.x, expectedEnd.y);
        if (currentLevel().closed && activePath.points[0]) endpointIn = activePath.points[0].in || activePath.points[0];
        else endpointIn = endpoint;
        previewClass = "is-guided-finishing";
        magnetic = true;
      }
    }

    const previousOut = last.out || last;
    const hasOut = distance(previousOut, last) > 0.8;
    const hasIn = distance(endpointIn, endpoint) > 0.8;
    const data = hasOut || hasIn
      ? `M ${last.x} ${last.y} C ${previousOut.x} ${previousOut.y} ${endpointIn.x} ${endpointIn.y} ${endpoint.x} ${endpoint.y}`
      : `M ${last.x} ${last.y} L ${endpoint.x} ${endpoint.y}`;
    $.previewPath.setAttribute("d", data);
    if (previewClass) $.previewPath.classList.add(previewClass);
    $.previewPath.classList.toggle("is-magnetic", magnetic);
  }

  function eventToStagePoint(event) {
    const matrix = $.stage.getScreenCTM();
    if (!matrix) return point(0, 0);
    const svgPoint = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return point(svgPoint.x, svgPoint.y);
  }

  function handlePanPointerDown(event) {
    const wantsPan = event.button === 1 || (event.button === 0 && state.camera.spaceHeld);
    if (!wantsPan || state.drag) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = $.stage.getBoundingClientRect();
    const viewBox = $.stage.viewBox.baseVal;
    state.drag = {
      kind: "pan",
      pointerId: event.pointerId,
      startClient: point(event.clientX, event.clientY),
      startCenter: clone(state.camera.center),
      unitsPerPixelX: viewBox.width / Math.max(1, rect.width),
      unitsPerPixelY: viewBox.height / Math.max(1, rect.height),
    };
    $.stage.classList.add("is-panning");
    try {
      $.stage.setPointerCapture(event.pointerId);
    } catch (_error) {}
  }

  function handleWheelZoom(event) {
    event.preventDefault();
    const anchor = eventToStagePoint(event);
    const factor = Math.exp(-event.deltaY * 0.00135);
    setZoom(state.camera.zoom * factor, { anchor });
  }

  function setSpacePanning(enabled) {
    state.camera.spaceHeld = Boolean(enabled);
    $.stage.classList.toggle("is-pan-ready", state.camera.spaceHeld && !state.drag);
  }

  function modifierSnap(event) {
    return Boolean(event.shiftKey || state.modifiers.snap);
  }

  function modifierBreak(event) {
    return Boolean(event.altKey || state.modifiers.breakHandles);
  }

  function modifierCommand(event) {
    return Boolean(event.ctrlKey || event.metaKey);
  }

  function constrainAnchorPlacement(candidate, activePath, event) {
    if (!modifierSnap(event) || !activePath?.points?.length) return candidate;
    const previous = activePath.points[activePath.points.length - 1];
    return constrainPoint(previous, candidate, 45);
  }

  function beginPathIfNeeded() {
    if (state.activePathIndex !== null) return state.activePathIndex;
    state.paths.push({ points: [], closed: false, finished: false, closeIndex: 0 });
    state.activePathIndex = state.paths.length - 1;
    return state.activePathIndex;
  }

  function clearFinishState() {
    window.clearTimeout(state.finishPulseTimer);
    state.finishPulseTimer = null;
    state.finishState = null;
    $.stageFrame.classList.remove("is-finish-success");
    $.checkButton.classList.remove("is-ready-success");
    if ($.checkButtonLabel) $.checkButtonLabel.textContent = "Vérifier";
  }

  function invalidateScore() {
    state.lastScore = null;
    state.lastDiagnostic = null;
    state.correctionPlan = [];
    clearFinishState();
    $.diagnosticLayer.replaceChildren();
    hideValidationFeedback({ clearMarker: true, clearReport: true });
    hideStageResult();
    updateScorePanel();
  }

  function createAnchor(event) {
    if (event.button !== 0 || state.mode !== "pen" || state.drag) return;
    event.preventDefault();
    const level = currentLevel();
    const profileId = currentPenProfileId();
    const nodeLimit = state.authoring?.active ? 200 : level.maxNodes;
    if (countNodes(state.paths) >= nodeLimit) {
      showToast("Budget atteint", state.authoring?.active ? "La solution experte est limitée à 200 nœuds." : `Ce niveau autorise au maximum ${level.maxNodes} nœuds.`, "warning");
      return;
    }

    const startingNewPath = state.activePathIndex === null;
    const contourIndex = contourIndexForNextPath();
    const rawAnchor = eventToStagePoint(event);
    let anchor = point(rawAnchor.x, rawAnchor.y);
    let guidedAutoFinish = false;
    let guidedMagnet = null;

    if (profileId === "bezier-game" && startingNewPath) {
      const expectedStart = guidedStartPoint(contourIndex);
      if (expectedStart && !isNearStagePoint(anchor, expectedStart, GUIDED.startRadiusPx)) {
        showGuidedGateFeedback(anchor, expectedStart, {
          title: "Commencez dans le repère",
          message: "Le profil Bézier Game impose le point de départ du contour. Le cercle pulsant indique où poser le premier nœud.",
          zone: "au départ",
        });
        return;
      }
      if (expectedStart) {
        anchor = point(expectedStart.x, expectedStart.y);
        guidedMagnet = "start";
        notifyPractice("guided-start", { profileId, contourIndex });
      }
    }

    const before = snapshot();
    const pathIndex = beginPathIfNeeded();
    const activePath = state.paths[pathIndex];

    if (profileId === "bezier-game" && !level.closed && activePath.points.length > 0) {
      const expectedEnd = guidedEndPoint(contourIndex);
      const expectedNodes = expectedNodesForContour(contourIndex);
      const enoughNodes = activePath.points.length + 1 >= expectedNodes;
      if (expectedEnd && enoughNodes && isNearStagePoint(rawAnchor, expectedEnd, GUIDED.magnetRadiusPx)) {
        anchor = point(expectedEnd.x, expectedEnd.y);
        guidedAutoFinish = true;
        guidedMagnet = "end";
      }
    }

    if (!guidedMagnet) anchor = constrainAnchorPlacement(anchor, activePath, event);

    const mirrorMode = profileMirrorMode(profileId);
    const newPoint = {
      x: anchor.x,
      y: anchor.y,
      in: point(anchor.x, anchor.y),
      out: point(anchor.x, anchor.y),
      linked: mirrorMode !== "none",
      mirror: mirrorMode,
    };
    activePath.points.push(newPoint);
    const pointIndex = activePath.points.length - 1;
    state.selected = { pathIndex, pointIndex };
    state.drag = {
      kind: "create",
      pointerId: event.pointerId,
      pathIndex,
      pointIndex,
      contourIndex,
      anchor: point(anchor.x, anchor.y),
      before,
      moved: false,
      broken: false,
      fixedIn: null,
      angleOnlyLength: null,
      profileId,
      mirrorMode,
      usedCommand: false,
      usedBreak: false,
      autoFinish: guidedAutoFinish,
      guidedMagnet,
    };
    invalidateScore();
    try {
      $.stage.setPointerCapture(event.pointerId);
    } catch (_error) {
      // Pointer capture is an enhancement; global pointer events still handle most cases.
    }
    renderScene();
  }

  function reverseOpenPathDirection(pathItem) {
    pathItem.points = pathItem.points
      .slice()
      .reverse()
      .map((pathPoint) => ({
        ...pathPoint,
        in: clone(pathPoint.out),
        out: clone(pathPoint.in),
      }));
  }

  function resumeOpenPath(pathIndex, pointIndex) {
    if (state.activePathIndex !== null) return false;
    const pathItem = state.paths[pathIndex];
    if (!pathItem || pathItem.closed || !pathItem.finished || pathItem.points.length < 2) return false;
    const lastIndex = pathItem.points.length - 1;
    if (pointIndex !== 0 && pointIndex !== lastIndex) return false;
    const before = snapshot();
    if (pointIndex === 0) reverseOpenPathDirection(pathItem);
    pathItem.finished = false;
    state.activePathIndex = pathIndex;
    state.selected = { pathIndex, pointIndex: pathItem.points.length - 1 };
    invalidateScore();
    commitTransaction(before);
    renderScene();
    notifyPractice("path-resumed", {
      profileId: currentPenProfileId(),
      pathIndex,
      pointIndex: pathItem.points.length - 1,
    });
    showToast("Tracé repris", "La Plume continue depuis l’extrémité sélectionnée.", "info");
    return true;
  }

  function completePathClosure(
    pathIndex,
    before,
    { closeIndex = 0, gestureMoved = false, profileId = currentPenProfileId() } = {},
  ) {
    const pathItem = state.paths[pathIndex];
    if (!pathItem || pathItem.points.length < 2) return false;
    const safeCloseIndex = clamp(Number(closeIndex) || 0, 0, Math.max(0, pathItem.points.length - 2));
    const pointCount = pathItem.points.length;
    pathItem.closed = true;
    pathItem.finished = true;
    pathItem.closeIndex = safeCloseIndex;
    state.activePathIndex = null;
    state.selected = { pathIndex, pointIndex: safeCloseIndex };
    invalidateScore();
    commitTransaction(before);
    renderScene();
    notifyPractice("path-closed", {
      profileId,
      pathIndex,
      closeIndex: safeCloseIndex,
      dragged: Boolean(gestureMoved),
      points: pointCount,
    });
    window.requestAnimationFrame(() => handleFinishedPath(pathIndex));
    return true;
  }

  function beginCloseGesture(event, pathIndex) {
    const pathItem = state.paths[pathIndex];
    const first = pathItem?.points?.[0];
    if (!first || pathItem.points.length < 2) return false;
    const before = snapshot();
    state.selected = { pathIndex, pointIndex: 0 };
    state.drag = {
      kind: "close",
      pointerId: event.pointerId,
      pathIndex,
      pointIndex: 0,
      anchor: point(first.x, first.y),
      before,
      moved: false,
      broken: false,
      usedBreak: false,
      originalIn: clone(first.in),
      originalOut: clone(first.out),
      fixedOut: clone(first.out),
      outLength: distance(first.out, first),
      profileId: currentPenProfileId(),
      closeIndex: 0,
    };
    invalidateScore();
    try {
      $.stage.setPointerCapture(event.pointerId);
    } catch (_error) {}
    renderScene();
    return true;
  }


  function handleAnchorPointerDown(event) {
    hidePenCursorHud();
    const hit = event.target.closest?.(".anchor-hit");
    if (!hit || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const pathIndex = Number(hit.dataset.pathIndex);
    const pointIndex = Number(hit.dataset.pointIndex);
    const pathItem = state.paths[pathIndex];
    const pathPoint = pathItem?.points?.[pointIndex];
    if (!pathItem || !pathPoint) return;
    const profileId = currentPenProfileId();
    const lastIndex = pathItem.points.length - 1;

    if (state.mode === "pen" && state.activePathIndex === null && !pathItem.closed && pathItem.finished) {
      if (resumeOpenPath(pathIndex, pointIndex)) return;
    }

    if (
      state.mode === "pen" &&
      state.activePathIndex === pathIndex &&
      pathItem.points.length >= 2 &&
      pointIndex < lastIndex
    ) {
      if (profileId === "figma") {
        completePathClosure(pathIndex, snapshot(), {
          closeIndex: pointIndex,
          profileId,
        });
        return;
      }
      if (pointIndex === 0) {
        if (profileId === "bezier-game") {
          const expectedNodes = expectedNodesForContour(contourIndexForNextPath());
          if (pathItem.points.length < expectedNodes) {
            const missing = expectedNodes - pathItem.points.length;
            showToast(
              "Fermeture trop tôt",
              `Ajoutez encore ${missing} nœud${missing > 1 ? "s" : ""} avant de revenir au repère de départ.`,
              "warning",
            );
            showGuidedGateFeedback(pathItem.points[lastIndex], pathItem.points[0], {
              title: "Le contour n’est pas encore complet",
              message: `Le niveau attend ${expectedNodes} nœuds pour ce contour avant la fermeture magnétique.`,
              zone: "à la fermeture",
            });
            return;
          }
        }
        beginCloseGesture(event, pathIndex);
        return;
      }
    }

    if (
      state.mode === "pen" &&
      profileIsOrientedPath(profileId) &&
      state.activePathIndex === pathIndex &&
      pointIndex === lastIndex
    ) {
      const outLength = distance(pathPoint.out, pathPoint);
      if (outLength > 0.8) {
        const before = snapshot();
        pathPoint.out = point(pathPoint.x, pathPoint.y);
        setPointMirrorMode(pathPoint, "none");
        state.selected = { pathIndex, pointIndex };
        invalidateScore();
        commitTransaction(before);
        renderScene();
        validatePointNeighborhood(pathIndex, pointIndex);
        showToast("Poignée sortante supprimée", profileId === "affinity"
          ? "Le prochain segment partira en ligne droite. Le nœud est devenu Sharp."
          : "Le prochain segment partira en ligne droite, comme après un clic sur le dernier nœud dans Illustrator.", "info");
        return;
      }
    }

    if (state.mode !== "edit") {
      state.selected = { pathIndex, pointIndex };
      updatePenProfileUi();
      renderScene();
      showToast("Point sélectionné", "Passez à l’outil Sélection (V) pour le déplacer.", "info");
      return;
    }

    state.selected = { pathIndex, pointIndex };
    state.drag = {
      kind: "anchor",
      pointerId: event.pointerId,
      pathIndex,
      pointIndex,
      last: eventToStagePoint(event),
      before: snapshot(),
      moved: false,
    };
    invalidateScore();
    try {
      $.stage.setPointerCapture(event.pointerId);
    } catch (_error) {}
    updatePenProfileUi();
    renderScene();
  }

  function handleHandlePointerDown(event) {
    hidePenCursorHud();
    const hit = event.target.closest?.(".handle-hit");
    if (!hit || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const pathIndex = Number(hit.dataset.pathIndex);
    const pointIndex = Number(hit.dataset.pointIndex);
    const handleType = hit.dataset.handleType;
    const pathPoint = state.paths[pathIndex]?.points?.[pointIndex];
    if (!pathPoint || !new Set(["in", "out"]).has(handleType)) return;

    state.selected = { pathIndex, pointIndex };
    const oppositeType = handleType === "in" ? "out" : "in";
    state.drag = {
      kind: "handle",
      pointerId: event.pointerId,
      pathIndex,
      pointIndex,
      handleType,
      oppositeType,
      profileId: currentPenProfileId(),
      mirrorMode: pointMirrorMode(pathPoint),
      oppositeLength: distance(pathPoint[oppositeType], pathPoint),
      fixedOpposite: clone(pathPoint[oppositeType]),
      broken: false,
      usedBreak: false,
      before: snapshot(),
      moved: false,
    };
    invalidateScore();
    try {
      $.stage.setPointerCapture(event.pointerId);
    } catch (_error) {}
    updatePenProfileUi();
    renderScene();
  }

  function latestPointerEvent(event) {
    const coalesced = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : null;
    return coalesced?.length ? coalesced[coalesced.length - 1] : event;
  }

  function samePointerTarget(first, second) {
    if (first === second) return true;
    if (!first || !second) return false;
    return first.kind === second.kind &&
      first.pathIndex === second.pathIndex &&
      first.pointIndex === second.pointIndex &&
      first.handleType === second.handleType;
  }

  function handlePointerMove(event) {
    const pointerEvent = latestPointerEvent(event);
    state.pointerClient = point(pointerEvent.clientX, pointerEvent.clientY);
    state.pointerType = pointerEvent.pointerType || event.pointerType || "mouse";
    const nextHoverTarget = pointerTargetFromEvent(event);
    const hoverTargetChanged = !samePointerTarget(nextHoverTarget, state.hoverTarget);
    state.hoverTarget = nextHoverTarget;

    if (state.drag?.kind === "pan") {
      if (event.pointerId !== state.drag.pointerId) return;
      event.preventDefault();
      const drag = state.drag;
      state.camera.center = point(
        drag.startCenter.x - (pointerEvent.clientX - drag.startClient.x) * drag.unitsPerPixelX,
        drag.startCenter.y - (pointerEvent.clientY - drag.startClient.y) * drag.unitsPerPixelY,
      );
      state.camera.panned = true;
      scheduleCameraRender();
      return;
    }

    const candidate = eventToStagePoint(pointerEvent);
    if (!state.drag) {
      state.hoverPoint = candidate;
      if (hoverTargetChanged || state.mode === "pen") scheduleHoverRender();
      updatePenCursorHud(pointerEvent);
      return;
    }
    hidePenCursorHud();
    if (event.pointerId !== state.drag.pointerId) return;
    event.preventDefault();

    const drag = state.drag;
    const pathPoint = state.paths[drag.pathIndex]?.points?.[drag.pointIndex];
    if (!pathPoint) return;

    if (drag.kind === "create") {
      let handlePosition = candidate;
      if (modifierSnap(pointerEvent)) handlePosition = constrainPoint(drag.anchor, candidate, 45);
      if (distance(handlePosition, drag.anchor) > stageUnitsForPixels(3)) drag.moved = true;

      const profileId = drag.profileId || currentPenProfileId();
      const breaking = modifierBreak(pointerEvent) || drag.broken;
      if (modifierBreak(pointerEvent)) drag.usedBreak = true;
      if (breaking) {
        if (!drag.broken) {
          drag.fixedIn = clone(pathPoint.in);
          drag.broken = true;
        }
        pathPoint.out = point(handlePosition.x, handlePosition.y);
        pathPoint.in = drag.fixedIn || point(drag.anchor.x, drag.anchor.y);
        setPointMirrorMode(pathPoint, "none");
      } else if (profileUsesMirrorModes(profileId) && drag.mirrorMode === "none") {
        pathPoint.out = point(handlePosition.x, handlePosition.y);
        pathPoint.in = point(drag.anchor.x, drag.anchor.y);
        setPointMirrorMode(pathPoint, "none");
      } else if (profileId === "illustrator" && modifierCommand(pointerEvent)) {
        drag.usedCommand = true;
        if (!Number.isFinite(drag.angleOnlyLength)) {
          drag.angleOnlyLength = Math.max(
            distance(pathPoint.in, drag.anchor),
            distance(handlePosition, drag.anchor),
          );
        }
        pathPoint.out = point(handlePosition.x, handlePosition.y);
        pathPoint.in = reflectHandle(drag.anchor, handlePosition, drag.angleOnlyLength);
        setPointMirrorMode(pathPoint, "angle");
      } else {
        const handleLength = distance(drag.anchor, handlePosition);
        pathPoint.out = point(handlePosition.x, handlePosition.y);
        pathPoint.in = reflectHandle(drag.anchor, handlePosition, handleLength);
        setPointMirrorMode(pathPoint, profileUsesMirrorModes(profileId) ? drag.mirrorMode : "angle");
      }
    } else if (drag.kind === "close") {
      let handlePosition = candidate;
      if (modifierSnap(pointerEvent)) handlePosition = constrainPoint(drag.anchor, candidate, 45);
      if (distance(handlePosition, drag.anchor) > stageUnitsForPixels(3)) drag.moved = true;

      if (drag.moved) {
        pathPoint.in = point(handlePosition.x, handlePosition.y);
        const breaking = modifierBreak(pointerEvent) || drag.broken;
        if (modifierBreak(pointerEvent)) drag.usedBreak = true;
        if (breaking) {
          drag.broken = true;
          pathPoint.out = clone(drag.fixedOut);
          setPointMirrorMode(pathPoint, "none");
        } else {
          const closingLength = distance(handlePosition, drag.anchor);
          const oppositeLength = drag.outLength > 0.8 ? drag.outLength : closingLength;
          pathPoint.out = reflectHandle(drag.anchor, handlePosition, oppositeLength);
          setPointMirrorMode(pathPoint, "angle");
        }
      }
    } else if (drag.kind === "anchor") {
      const dx = candidate.x - drag.last.x;
      const dy = candidate.y - drag.last.y;
      if (Math.hypot(dx, dy) > 0.1) drag.moved = true;
      pathPoint.x += dx;
      pathPoint.y += dy;
      pathPoint.in.x += dx;
      pathPoint.in.y += dy;
      pathPoint.out.x += dx;
      pathPoint.out.y += dy;
      drag.last = candidate;
    } else if (drag.kind === "handle") {
      let handlePosition = candidate;
      if (modifierSnap(pointerEvent)) handlePosition = constrainPoint(pathPoint, candidate, 45);
      if (distance(handlePosition, pathPoint[drag.handleType]) > 0.1) drag.moved = true;

      const breaking = modifierBreak(pointerEvent) || drag.broken;
      if (modifierBreak(pointerEvent)) drag.usedBreak = true;
      pathPoint[drag.handleType] = point(handlePosition.x, handlePosition.y);
      if (breaking) {
        if (!drag.broken) {
          drag.fixedOpposite = clone(pathPoint[drag.oppositeType]);
          drag.broken = true;
        }
        pathPoint[drag.oppositeType] = clone(drag.fixedOpposite);
        setPointMirrorMode(pathPoint, "none");
      } else if (profileUsesMirrorModes(drag.profileId)) {
        const mode = MIRROR_MODE_IDS.has(drag.mirrorMode) ? drag.mirrorMode : pointMirrorMode(pathPoint);
        if (mode === "none") {
          pathPoint[drag.oppositeType] = clone(drag.fixedOpposite);
          setPointMirrorMode(pathPoint, "none");
        } else {
          const oppositeLength = mode === "angle-length"
            ? distance(handlePosition, pathPoint)
            : drag.oppositeLength;
          pathPoint[drag.oppositeType] = reflectHandle(pathPoint, handlePosition, oppositeLength);
          setPointMirrorMode(pathPoint, mode);
        }
      } else if (pathPoint.linked !== false) {
        pathPoint[drag.oppositeType] = reflectHandle(pathPoint, handlePosition, drag.oppositeLength);
        setPointMirrorMode(pathPoint, "angle");
      } else {
        pathPoint[drag.oppositeType] = clone(drag.fixedOpposite);
        setPointMirrorMode(pathPoint, "none");
      }
    }

    scheduleDragRender(drag.pathIndex, drag.pointIndex);
  }

  function endPointerDrag(event) {
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const drag = state.drag;

    if (drag.kind === "pan") {
      state.drag = null;
      $.stage.classList.remove("is-panning");
      $.stage.classList.toggle("is-pan-ready", state.camera.spaceHeld);
      try {
        $.stage.releasePointerCapture(event.pointerId);
      } catch (_error) {}
      return;
    }

    if (drag.kind === "create" && drag.commandClickCandidate && !drag.moved) {
      state.drag = null;
      try {
        $.stage.releasePointerCapture(event.pointerId);
      } catch (_error) {}
      restoreSnapshot(drag.before);
      finishActivePath({ reason: "command-click" });
      return;
    }

    const pathItem = state.paths[drag.pathIndex];
    const pathPoint = pathItem?.points?.[drag.pointIndex];
    if (drag.kind === "create" && pathPoint && !drag.moved) {
      pathPoint.in = point(pathPoint.x, pathPoint.y);
      pathPoint.out = point(pathPoint.x, pathPoint.y);
      setPointMirrorMode(pathPoint, profileUsesMirrorModes(drag.profileId) ? drag.mirrorMode : "angle");
    }
    if (drag.kind === "close" && pathPoint && !drag.moved) {
      pathPoint.in = clone(drag.originalIn);
      pathPoint.out = clone(drag.originalOut);
      pathPoint.linked = distance(pathPoint.in, pathPoint) > 0.8 && distance(pathPoint.out, pathPoint) > 0.8;
      pathPoint.mirror = pathPoint.linked ? "angle" : "none";
    }

    state.drag = null;
    try {
      $.stage.releasePointerCapture(event.pointerId);
    } catch (_error) {}

    if (drag.kind === "close") {
      completePathClosure(drag.pathIndex, drag.before, {
        closeIndex: drag.closeIndex || 0,
        gestureMoved: drag.moved,
        profileId: drag.profileId,
      });
      return;
    }

    if (drag.kind === "create" && drag.autoFinish && pathItem) {
      pathItem.finished = true;
      pathItem.closed = false;
      delete pathItem.closeIndex;
      state.activePathIndex = null;
    }

    commitTransaction(drag.before);
    updatePenProfileUi();
    renderScene();

    if (drag.kind === "create") {
      const createdPoint = state.paths[drag.pathIndex]?.points?.[drag.pointIndex];
      if (createdPoint) {
        const incomingLength = distance(createdPoint.in, createdPoint);
        const outgoingLength = distance(createdPoint.out, createdPoint);
        const hasCurve = Math.max(incomingLength, outgoingLength) > stageUnitsForPixels(3);
        const linked = pointMirrorMode(createdPoint) !== "none";
        const unequalLinked = linked && hasCurve && Math.abs(incomingLength - outgoingLength) > stageUnitsForPixels(2);
        notifyPractice("anchor-created", {
          profileId: drag.profileId,
          pathIndex: drag.pathIndex,
          pointIndex: drag.pointIndex,
          pathPointCount: state.paths[drag.pathIndex]?.points?.length || 0,
          hasCurve,
          usedCommand: Boolean(drag.usedCommand),
          usedBreak: Boolean(drag.usedBreak),
          broken: Boolean(drag.broken || pointMirrorMode(createdPoint) === "none"),
          unequalLinked,
          guidedMagnet: drag.guidedMagnet,
          autoFinish: Boolean(drag.autoFinish),
          incomingLength,
          outgoingLength,
          mirrorMode: pointMirrorMode(createdPoint),
          nodeKind: affinityKindFromMirror(pointMirrorMode(createdPoint)),
        });
        if (drag.profileId === "bezier-game") {
          notifyPractice("node-count", {
            profileId: drag.profileId,
            count: state.paths[drag.pathIndex]?.points?.length || 0,
            expected: expectedNodesForContour(drag.contourIndex),
          });
        }
      }
      if (drag.pointIndex === 0) validateAnchorPoint(drag.pathIndex, drag.pointIndex);
      else validateSegment(drag.pathIndex, drag.pointIndex);
      if (drag.autoFinish) window.requestAnimationFrame(() => handleFinishedPath(drag.pathIndex));
    } else if (drag.kind === "handle") {
      const adjustedPoint = state.paths[drag.pathIndex]?.points?.[drag.pointIndex];
      if (adjustedPoint) {
        notifyPractice("handle-adjusted", {
          profileId: drag.profileId,
          pathIndex: drag.pathIndex,
          pointIndex: drag.pointIndex,
          broken: Boolean(drag.broken || drag.usedBreak || pointMirrorMode(adjustedPoint) === "none"),
          incomingLength: distance(adjustedPoint.in, adjustedPoint),
          outgoingLength: distance(adjustedPoint.out, adjustedPoint),
          mirrorMode: pointMirrorMode(adjustedPoint),
          nodeKind: affinityKindFromMirror(pointMirrorMode(adjustedPoint)),
          hasCurve: Math.max(distance(adjustedPoint.in, adjustedPoint), distance(adjustedPoint.out, adjustedPoint)) > 0.8,
        });
      }
      validatePointNeighborhood(drag.pathIndex, drag.pointIndex);
    } else if (drag.kind === "anchor") {
      validatePointNeighborhood(drag.pathIndex, drag.pointIndex);
    }
  }

  function handleStagePointerDown(event) {
    hidePenCursorHud();
    if (state.camera.spaceHeld || event.button === 1) return;
    if (event.target.closest?.(".anchor-hit,.handle-hit")) return;
    if (state.mode === "edit") {
      if (tryInsertNodeAtPointer(event)) return;
      state.selected = null;
      updatePenProfileUi();
      renderScene();
      return;
    }

    if (state.activePathIndex === null && tryInsertNodeAtPointer(event)) return;

    const profileId = currentPenProfileId();
    if (
      profileIsOrientedPath(profileId) &&
      state.activePathIndex !== null &&
      modifierCommand(event) &&
      event.button === 0
    ) {
      // Illustrator assigns two meanings to Ctrl/Cmd here: a click away ends the
      // path, while a drag creates a point with unequal but collinear handles.
      // Create provisionally, then resolve the gesture on pointerup.
      event.preventDefault();
      createAnchor(event);
      if (state.drag?.kind === "create") state.drag.commandClickCandidate = true;
      return;
    }

    if (profileId === "bezier-game" && state.activePathIndex !== null && currentLevel().closed) {
      const pathIndex = state.activePathIndex;
      const pathItem = state.paths[pathIndex];
      const contourIndex = contourIndexForNextPath();
      const expectedEnd = guidedEndPoint(contourIndex);
      const expectedNodes = expectedNodesForContour(contourIndex);
      const candidate = eventToStagePoint(event);
      if (
        pathItem?.points?.length >= expectedNodes &&
        expectedEnd &&
        isNearStagePoint(candidate, expectedEnd, GUIDED.magnetRadiusPx)
      ) {
        event.preventDefault();
        beginCloseGesture(event, pathIndex);
        return;
      }
    }

    createAnchor(event);
  }

  function finishActivePath({ reason = "keyboard" } = {}) {
    if (state.activePathIndex === null) return false;
    const before = snapshot();
    const profileId = currentPenProfileId();
    const level = currentLevel();
    const pathIndex = state.activePathIndex;
    const pathItem = state.paths[pathIndex];

    if (!pathItem || pathItem.points.length < 2) {
      state.paths.splice(pathIndex, 1);
      state.activePathIndex = null;
      state.selected = null;
      commitTransaction(before);
      renderScene();
      return false;
    }

    if (profileId === "figma" && reason !== "escape") {
      showToast("Réseau toujours actif", "Dans le profil Figma, appuyez sur Échap pour laisser la branche ouverte, ou cliquez un nœud existant pour la fermer.", "info");
      return false;
    }

    if (profileIsOrientedPath(profileId) && !new Set(["command-click", "enter", "escape"]).has(reason)) {
      showToast(
        "Chemin toujours actif",
        profileId === "affinity"
          ? "Dans le profil Affinity, terminez ouvert par Échap, Entrée ou Ctrl/Cmd-clic hors du chemin."
          : "Dans le profil Illustrator, terminez ouvert par Ctrl/Cmd-clic hors du chemin, par Échap avec l’aperçu élastique visible, ou par Entrée dans ce simulateur.",
        "info",
      );
      return false;
    }

    if (profileId === "bezier-game") {
      const contourIndex = contourIndexForNextPath();
      const expectedNodes = expectedNodesForContour(contourIndex);
      if (pathItem.points.length < expectedNodes) {
        const missing = expectedNodes - pathItem.points.length;
        showToast("Contour incomplet", `Le niveau attend encore ${missing} nœud${missing > 1 ? "s" : ""}.`, "warning");
        return false;
      }

      if (level.closed) {
        const expectedEnd = guidedEndPoint(contourIndex) || pathItem.points[0];
        const last = pathItem.points[pathItem.points.length - 1];
        showGuidedGateFeedback(last, expectedEnd, {
          title: "Revenez au repère de fermeture",
          message: "Le profil Bézier Game termine une silhouette fermée uniquement lorsque vous revenez dans le cercle de départ. Cliquez pour fermer, ou glissez pour régler la poignée entrante.",
          zone: "à la fermeture",
        });
        return false;
      }

      const expectedEnd = guidedEndPoint(contourIndex);
      const last = pathItem.points[pathItem.points.length - 1];
      if (expectedEnd && !isNearStagePoint(last, expectedEnd, GUIDED.magnetRadiusPx)) {
        showGuidedGateFeedback(last, expectedEnd, {
          title: "Atteignez le repère final",
          message: "Le contour ouvert se termine automatiquement seulement lorsque son dernier nœud rejoint le repère d’arrivée.",
          zone: "à l’arrivée",
        });
        return false;
      }
      if (expectedEnd) {
        const dx = expectedEnd.x - last.x;
        const dy = expectedEnd.y - last.y;
        last.x += dx;
        last.y += dy;
        last.in.x += dx;
        last.in.y += dy;
        last.out.x += dx;
        last.out.y += dy;
      }
    }

    pathItem.finished = true;
    pathItem.closed = false;
    delete pathItem.closeIndex;
    state.activePathIndex = null;
    invalidateScore();
    commitTransaction(before);
    renderScene();
    notifyPractice("path-finished-open", {
      profileId,
      reason,
      pathIndex,
      points: pathItem.points.length,
    });
    if (level.closed) {
      const profileLabel = currentPenProfileDefinition().label;
      showToast("Contour laissé ouvert", `${profileLabel} a terminé le tracé sans fermer la silhouette. Vous pouvez reprendre une extrémité avec la Plume.`, "warning");
    } else {
      if (profileId === "figma" && reason === "escape") {
        showToast("Tracé ouvert", "Échap a désélectionné le réseau sans relier ses extrémités.", "info");
      } else if (profileId === "illustrator" && reason === "command-click") {
        showToast("Tracé ouvert", "Ctrl/Cmd-clic a terminé le chemin à son extrémité actuelle.", "info");
      } else if (profileId === "illustrator" && reason === "enter") {
        showToast("Tracé ouvert", "Entrée a terminé le chemin à son extrémité actuelle dans ce simulateur.", "info");
      } else if (profileId === "illustrator" && reason === "escape") {
        showToast("Tracé ouvert", "Échap a terminé le chemin, comme dans Illustrator lorsque l’aperçu élastique est actif.", "info");
      } else if (profileId === "affinity") {
        showToast("Tracé ouvert", "La courbe Affinity reste ouverte. Reprenez une extrémité, ou fermez sur le premier nœud.", "info");
      }
      window.requestAnimationFrame(() => handleFinishedPath(pathIndex));
    }
    return true;
  }

  function nudgeSelectedPoint(event) {
    const selected = state.selected;
    if (!selected || state.drag || state.practice?.active || state.authoring?.active) return false;
    const pathPoint = state.paths[selected.pathIndex]?.points?.[selected.pointIndex];
    if (!pathPoint) return false;
    const step = stageUnitsForPixels(event.shiftKey ? 10 : 1);
    const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
    const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
    if (!dx && !dy) return false;
    const before = snapshot();
    pathPoint.x += dx;
    pathPoint.y += dy;
    if (pathPoint.in) {
      pathPoint.in.x += dx;
      pathPoint.in.y += dy;
    }
    if (pathPoint.out) {
      pathPoint.out.x += dx;
      pathPoint.out.y += dy;
    }
    invalidateScore();
    commitTransaction(before);
    renderScene();
    return true;
  }

  function deleteSelectedPoint() {
    const selected = state.selected;
    if (!selected) return;
    const pathItem = state.paths[selected.pathIndex];
    if (!pathItem?.points?.[selected.pointIndex]) return;

    const before = snapshot();
    pathItem.points.splice(selected.pointIndex, 1);
    if (pathItem.points.length === 0) {
      state.paths.splice(selected.pathIndex, 1);
      if (state.activePathIndex === selected.pathIndex) state.activePathIndex = null;
      else if (state.activePathIndex > selected.pathIndex) state.activePathIndex -= 1;
    } else if (pathItem.points.length < 2) {
      pathItem.closed = false;
      pathItem.finished = false;
      state.activePathIndex = selected.pathIndex;
    }
    state.selected = null;
    invalidateScore();
    commitTransaction(before);
    renderScene();
  }

  function toggleSelectedPointType(pathIndex, pointIndex) {
    const pathItem = state.paths[pathIndex];
    const pathPoint = pathItem?.points?.[pointIndex];
    if (!pathPoint) return;
    const before = snapshot();
    const hasHandles = distance(pathPoint.in, pathPoint) > 1 || distance(pathPoint.out, pathPoint) > 1;

    if (hasHandles) {
      pathPoint.in = point(pathPoint.x, pathPoint.y);
      pathPoint.out = point(pathPoint.x, pathPoint.y);
      setPointMirrorMode(pathPoint, profileMirrorMode());
    } else {
      const previous = pathItem.points[(pointIndex - 1 + pathItem.points.length) % pathItem.points.length];
      const next = pathItem.points[(pointIndex + 1) % pathItem.points.length];
      const direction = previous && next
        ? point(next.x - previous.x, next.y - previous.y)
        : point(1, 0);
      const length = Math.hypot(direction.x, direction.y) || 1;
      const handleLength = Math.min(90, Math.max(35, length * 0.18));
      const ux = direction.x / length;
      const uy = direction.y / length;
      pathPoint.in = point(pathPoint.x - ux * handleLength, pathPoint.y - uy * handleLength);
      pathPoint.out = point(pathPoint.x + ux * handleLength, pathPoint.y + uy * handleLength);
      setPointMirrorMode(pathPoint, profileMirrorMode());
    }

    state.selected = { pathIndex, pointIndex };
    invalidateScore();
    commitTransaction(before);
    renderScene();
    validatePointNeighborhood(pathIndex, pointIndex);
  }

  function getTargetElements() {
    return Array.from($.targetLayer.querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon"))
      .filter((element) => element.dataset.targetFillSource !== "true");
  }

  function getTargetFillElements() {
    const fillSources = Array.from($.targetLayer.querySelectorAll('[data-target-fill-source="true"]'));
    if (fillSources.length) {
      const ordinary = getTargetElements().filter((element) => {
        const parentHasCompoundSource = Boolean(element.parentElement?.querySelector(':scope > [data-target-fill-source="true"]'));
        return !parentHasCompoundSource;
      });
      return fillSources.concat(ordinary);
    }
    return getTargetElements();
  }

  function localPointToStage(element, localPoint) {
    const elementMatrix = element.getScreenCTM();
    const stageMatrix = $.stage.getScreenCTM();
    if (!elementMatrix || !stageMatrix) return point(localPoint.x, localPoint.y);
    const screenPoint = new DOMPoint(localPoint.x, localPoint.y).matrixTransform(elementMatrix);
    const stagePoint = screenPoint.matrixTransform(stageMatrix.inverse());
    return point(stagePoint.x, stagePoint.y);
  }

  function stagePointToLocal(element, stagePoint) {
    const elementMatrix = element.getScreenCTM();
    const stageMatrix = $.stage.getScreenCTM();
    if (!elementMatrix || !stageMatrix) return new DOMPoint(stagePoint.x, stagePoint.y);
    const screenPoint = new DOMPoint(stagePoint.x, stagePoint.y).matrixTransform(stageMatrix);
    return screenPoint.matrixTransform(elementMatrix.inverse());
  }

  function sampleGeometryElements(elements, totalSamples = 360) {
    const valid = elements
      .map((element) => {
        try {
          return { element, length: element.getTotalLength() };
        } catch (_error) {
          return null;
        }
      })
      .filter((entry) => entry && Number.isFinite(entry.length) && entry.length > 0);

    const totalLength = valid.reduce((sum, entry) => sum + entry.length, 0);
    if (totalLength <= 0) return [];
    const samples = [];

    valid.forEach((entry) => {
      const count = Math.max(8, Math.round((entry.length / totalLength) * totalSamples));
      for (let index = 0; index < count; index += 1) {
        const local = entry.element.getPointAtLength((index / Math.max(1, count - 1)) * entry.length);
        samples.push(localPointToStage(entry.element, local));
      }
    });
    return samples;
  }

  function sampleUserPath(totalSamples = 360) {
    const data = $.userPath.getAttribute("d") || "";
    if (!data) return [];
    try {
      const length = $.userPath.getTotalLength();
      if (!Number.isFinite(length) || length <= 0) return [];
      const samples = [];
      for (let index = 0; index < totalSamples; index += 1) {
        const local = $.userPath.getPointAtLength((index / Math.max(1, totalSamples - 1)) * length);
        samples.push(point(local.x, local.y));
      }
      return samples;
    } catch (_error) {
      return [];
    }
  }

  function targetDiagonal() {
    const bounds = state.targetBounds || targetBoundsFromLayer();
    return Math.max(1, Math.hypot(bounds.width, bounds.height));
  }

  function validationTolerance() {
    return targetDiagonal() * VALIDATION.toleranceRatio * clamp(Number(currentLevel()?.toleranceScale) || 1, 0.5, 2);
  }

  function _nearestDetail(sample, candidates) {
    let nearest = null;
    let minimumSquared = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
      const dx = sample.x - candidate.x;
      const dy = sample.y - candidate.y;
      const squared = dx * dx + dy * dy;
      if (squared < minimumSquared) {
        minimumSquared = squared;
        nearest = candidate;
      }
    }
    return { nearest, distance: Math.sqrt(minimumSquared) };
  }

  function describeZone(stagePoint) {
    const bounds = state.targetBounds || targetBoundsFromLayer();
    const nx = clamp((stagePoint.x - bounds.x) / Math.max(1, bounds.width), 0, 1);
    const ny = clamp((stagePoint.y - bounds.y) / Math.max(1, bounds.height), 0, 1);
    const horizontal = nx < 0.3 ? "gauche" : nx > 0.7 ? "droite" : "centre";
    const vertical = ny < 0.28 ? "haut" : ny > 0.72 ? "bas" : "milieu";

    if (vertical === "haut" && horizontal === "centre") return "au sommet";
    if (vertical === "bas" && horizontal === "centre") return "à la base";
    if (vertical === "milieu" && horizontal === "gauche") return "sur le côté gauche";
    if (vertical === "milieu" && horizontal === "droite") return "sur le côté droit";
    if (vertical === "milieu") return "au centre";
    return `en ${vertical} à ${horizontal}`;
  }

  function targetContainsPoint(stagePoint) {
    if (!currentLevel().closed) return null;
    return getTargetFillElements().some((element) => isPointInsideGeometry(element, stagePoint));
  }

  function directionForUserPoint(stagePoint) {
    const inside = targetContainsPoint(stagePoint);
    if (inside === true) return "rentre trop à l’intérieur";
    if (inside === false) return "déborde à l’extérieur";
    return "s’écarte de la cible";
  }

  function compareGeometry(userSamples, targetSamples) {
    return perfMeasure("geometry.compare", () => compareSampleSets(userSamples, targetSamples, {
      targetIndex: state.targetSpatialIndex,
    }));
  }

  function numericMean(values) {
    if (!values?.length) return 0;
    let sum = 0;
    for (const value of values) sum += value;
    return sum / values.length;
  }

  function maximumIndex(values) {
    let index = -1;
    let maximum = Number.NEGATIVE_INFINITY;
    for (let candidate = 0; candidate < (values?.length || 0); candidate += 1) {
      if (values[candidate] > maximum) {
        maximum = values[candidate];
        index = candidate;
      }
    }
    return index;
  }

  function analyzeSamples(samples, { bidirectional = false, label = "segment", comparison = null } = {}) {
    const targetSamples = state.targetSamples.length
      ? state.targetSamples
      : sampleGeometryElements(getTargetElements(), 1200);
    const tolerance = validationTolerance();
    const hardLimit = targetDiagonal() * VALIDATION.hardRatio * clamp(Number(currentLevel()?.toleranceScale) || 1, 0.5, 2);

    if (!samples.length || !targetSamples.length) {
      return {
        valid: false,
        label,
        zone: "dans la zone de dessin",
        direction: "ne peut pas être comparé",
        meanDistance: Number.POSITIVE_INFINITY,
        p95Distance: Number.POSITIVE_INFINITY,
        maxDistance: Number.POSITIVE_INFINITY,
        maxPixels: Number.POSITIVE_INFINITY,
        tolerance,
        hardLimit,
        worst: null,
      };
    }

    const compared = comparison || compareGeometry(samples, targetSamples);
    const forwardP95 = percentile(compared.forwardDistances, 0.95);
    const reverseP95 = bidirectional ? percentile(compared.reverseDistances, 0.95) : -1;
    const useReverse = bidirectional && reverseP95 > forwardP95;
    const distances = useReverse ? compared.reverseDistances : compared.forwardDistances;
    const nearestIndices = useReverse ? compared.reverseNearest : compared.forwardNearest;
    const worstIndex = maximumIndex(distances);
    const maxDistance = worstIndex >= 0 ? distances[worstIndex] : 0;
    let worst = null;

    if (worstIndex >= 0 && useReverse) {
      const targetPoint = targetSamples[worstIndex];
      const userPoint = samples[nearestIndices[worstIndex]] || samples[0];
      worst = {
        distance: maxDistance,
        userPoint,
        targetPoint,
        direction: "laisse une partie de la cible non couverte",
        zonePoint: targetPoint,
        missing: true,
      };
    } else if (worstIndex >= 0) {
      const userPoint = samples[worstIndex];
      const targetPoint = targetSamples[nearestIndices[worstIndex]] || targetSamples[0];
      worst = {
        distance: maxDistance,
        userPoint,
        targetPoint,
        direction: directionForUserPoint(userPoint),
        zonePoint: userPoint,
        missing: false,
      };
    }

    const p95Distance = useReverse ? reverseP95 : forwardP95;
    const meanDistance = numericMean(distances);
    const valid = p95Distance <= tolerance && maxDistance <= hardLimit;
    const zone = describeZone(worst?.zonePoint || samples[samples.length - 1]);
    return {
      valid,
      label,
      zone,
      direction: worst?.direction || "s’écarte de la cible",
      meanDistance,
      p95Distance,
      maxDistance,
      maxPixels: maxDistance * stageScale(),
      tolerance,
      hardLimit,
      worst,
    };
  }

  function continuousClosestOnTarget(stageSample) {
    if (!GeometryCore?.closestPointOnPathData) return null;
    let best = null;
    for (const element of getTargetElements()) {
      if (element.localName?.toLowerCase() !== "path") continue;
      const pathData = element.getAttribute("d") || "";
      if (!pathData) continue;
      try {
        const localSample = stagePointToLocal(element, stageSample);
        const local = GeometryCore.closestPointOnPathData(pathData, localSample, { tolerance: .35 });
        if (!local) continue;
        const targetPoint = localPointToStage(element, local.point);
        const candidateDistance = distance(stageSample, targetPoint);
        if (!best || candidateDistance < best.distance) {
          best = {
            distance: candidateDistance,
            point: targetPoint,
            location: { path: local.path, segment: local.segment, t: local.t },
            correction: { x: targetPoint.x - stageSample.x, y: targetPoint.y - stageSample.y },
          };
        }
      } catch (_error) {
        // La comparaison échantillonnée reste le fallback pour cet élément.
      }
    }
    return best;
  }

  function continuousClosestOnUser(stageSample) {
    if (!GeometryCore?.closestPointOnPathData) return null;
    const pathData = buildCompoundPath(state.paths);
    if (!pathData) return null;
    try {
      const result = GeometryCore.closestPointOnPathData(pathData, stageSample, { tolerance: .35 });
      if (!result) return null;
      return {
        distance: result.distance,
        point: result.point,
        location: { path: result.path, segment: result.segment, t: result.t },
        correction: result.correction,
      };
    } catch (_error) {
      return null;
    }
  }

  function mapFlattenLocation(location) {
    if (!location || !Number.isInteger(location.path) || !Number.isInteger(location.segment)) return null;
    let subpathIndex = -1;
    for (let pathIndex = 0; pathIndex < state.paths.length; pathIndex += 1) {
      const pathItem = state.paths[pathIndex];
      const data = buildSubpath(pathItem);
      if (!data) continue;
      const subpathCount = (data.match(/M /g) || []).length;
      if (Number(pathItem.closeIndex) > 0 && pathItem.closed) {
        if (location.path > subpathIndex && location.path <= subpathIndex + subpathCount) return null;
        subpathIndex += subpathCount;
        continue;
      }
      subpathIndex += 1;
      if (location.path !== subpathIndex) continue;
      const segmentCount = pathItem.closed ? pathItem.points.length : Math.max(0, pathItem.points.length - 1);
      if (location.segment < 0 || location.segment >= segmentCount) return null;
      return { pathIndex, segmentIndex: location.segment };
    }
    return null;
  }

  function tryInsertNodeAtPointer(event) {
    if (event.button !== 0 || state.drag || state.activePathIndex !== null) return false;
    const stagePoint = eventToStagePoint(event);
    const hit = continuousClosestOnUser(stagePoint);
    if (!hit || !Number.isFinite(hit.distance)) return false;
    const threshold = 14 / Math.max(0.25, Number(state.camera?.zoom) || 1);
    if (hit.distance > threshold) return false;
    const parameter = hit.location?.t;
    if (!Number.isFinite(parameter) || parameter <= 0.02 || parameter >= 0.98) return false;
    const mapped = mapFlattenLocation(hit.location);
    if (!mapped) {
      if (state.paths.some((item) => item.closed && Number(item.closeIndex) > 0)) {
        showToast("Insertion indisponible", "Ce réseau Figma à fermeture intérieure n’est pas encore subdivisé nœud par nœud.", "info");
        return true;
      }
      return false;
    }
    return insertNodeOnSegment(mapped.pathIndex, mapped.segmentIndex, parameter, { announce: true });
  }

  function insertNodeOnSegment(pathIndex, segmentIndex, t, { announce = false } = {}) {
    const pathItem = state.paths[pathIndex];
    if (!pathItem) return false;
    const level = currentLevel();
    const nodeLimit = state.authoring?.active ? 200 : level.maxNodes;
    if (countNodes(state.paths) >= nodeLimit) {
      if (announce) showToast("Budget atteint", state.authoring?.active ? "La solution experte est limitée à 200 nœuds." : `Ce niveau autorise au maximum ${level.maxNodes} nœuds.`, "warning");
      return false;
    }
    let result = null;
    try {
      result = insertNodeAtT(pathItem, segmentIndex, t);
    } catch (error) {
      if (announce) showToast("Insertion impossible", error instanceof Error ? error.message : "Le segment n’a pas pu être subdivisé.", "warning");
      return false;
    }
    const before = snapshot();
    state.paths[pathIndex] = result.path;
    state.selected = { pathIndex, pointIndex: result.insertedIndex };
    invalidateScore();
    commitTransaction(before);
    renderScene();
    if (announce) showToast("Nœud inséré", `t = ${result.t.toFixed(2)} — la courbe reste la même.`, "success");
    return true;
  }

  function elevateQuadraticOnPath(pathIndex, { announce = false } = {}) {
    const pathItem = state.paths[pathIndex];
    if (!pathItem) return false;
    let result = null;
    try {
      result = elevateQuadraticSegments(pathItem);
    } catch (error) {
      if (announce) showToast("Élévation impossible", error instanceof Error ? error.message : "Aucun segment quadratique à élever.", "warning");
      return false;
    }
    const before = snapshot();
    state.paths[pathIndex] = result.path;
    invalidateScore();
    commitTransaction(before);
    renderScene();
    if (announce) showToast("Quadratique élevée", `${result.elevated} segment${result.elevated > 1 ? "s" : ""} réécrit${result.elevated > 1 ? "s" : ""} en cubique — la courbe reste la même.`, "success");
    return true;
  }

  function refineCorrectionCandidate(candidate) {
    const refined = candidate.source === "user"
      ? continuousClosestOnTarget(candidate.userPoint)
      : continuousClosestOnUser(candidate.targetPoint);
    if (!refined) return candidate;
    if (candidate.source === "user") {
      return { ...candidate, distance: refined.distance, targetPoint: refined.point, targetLocation: refined.location, correction: refined.correction };
    }
    return {
      ...candidate,
      distance: refined.distance,
      userPoint: refined.point,
      userLocation: refined.location,
      correction: { x: refined.point.x - candidate.targetPoint.x, y: refined.point.y - candidate.targetPoint.y },
    };
  }

  function buildCorrectionPlan(userSamples, targetSamples, { limit = 3, comparison = null } = {}) {
    if (!Array.isArray(userSamples) || userSamples.length < 2 || !Array.isArray(targetSamples) || targetSamples.length < 2) return [];
    const tolerance = validationTolerance();
    const diagonal = targetDiagonal();
    const threshold = Math.max(tolerance * 0.72, diagonal * 0.0035);
    const hardLimit = diagonal * VALIDATION.hardRatio * clamp(Number(currentLevel()?.toleranceScale) || 1, 0.5, 2);
    const compared = comparison || compareGeometry(userSamples, targetSamples);
    const candidates = [];

    userSamples.forEach((sample, sampleIndex) => {
      const sampleDistance = compared.forwardDistances[sampleIndex];
      const targetIndex = compared.forwardNearest[sampleIndex];
      const nearest = targetSamples[targetIndex];
      if (!nearest || sampleDistance < threshold) return;
      candidates.push({
        source: "user",
        sampleIndex,
        distance: sampleDistance,
        userPoint: point(sample.x, sample.y),
        targetPoint: point(nearest.x, nearest.y),
        zonePoint: point(sample.x, sample.y),
        direction: directionForUserPoint(sample),
        missing: false,
      });
    });

    targetSamples.forEach((sample, sampleIndex) => {
      const sampleDistance = compared.reverseDistances[sampleIndex];
      const userIndex = compared.reverseNearest[sampleIndex];
      const nearest = userSamples[userIndex];
      if (!nearest || sampleDistance < threshold * 1.08) return;
      candidates.push({
        source: "target",
        sampleIndex,
        distance: sampleDistance,
        userPoint: point(nearest.x, nearest.y),
        targetPoint: point(sample.x, sample.y),
        zonePoint: point(sample.x, sample.y),
        direction: "laisse une partie de la cible non couverte",
        missing: true,
      });
    });

    candidates.sort((a, b) => b.distance - a.distance);
    const selected = [];
    const separation = Math.max(diagonal * 0.12, tolerance * 5.5);

    for (const approximateCandidate of candidates) {
      const candidate = refineCorrectionCandidate(approximateCandidate);
      if (candidate.distance < threshold) continue;
      const zone = describeZone(candidate.zonePoint);
      const tooClose = selected.some((item) => {
        const spatiallyClose = distance(item.zonePoint, candidate.zonePoint) < separation;
        const sameIssue = item.zone === zone && item.direction === candidate.direction;
        return spatiallyClose || sameIssue;
      });
      if (tooClose) continue;

      const ratio = candidate.distance / Math.max(1, diagonal);
      const severity = candidate.distance > hardLimit * 1.35
        ? "critical"
        : candidate.distance > tolerance
          ? "warning"
          : "minor";
      selected.push({
        id: `correction-${selected.length + 1}`,
        rank: selected.length + 1,
        source: candidate.source,
        sampleIndex: candidate.sampleIndex,
        zone,
        zonePoint: candidate.zonePoint,
        direction: candidate.direction,
        missing: candidate.missing,
        severity,
        distance: candidate.distance,
        maxPixels: candidate.distance * stageScale(),
        relativeError: ratio * 100,
        userPoint: candidate.userPoint,
        targetPoint: candidate.targetPoint,
        correction: candidate.correction || {
          x: candidate.targetPoint.x - candidate.userPoint.x,
          y: candidate.targetPoint.y - candidate.userPoint.y,
        },
        ...(candidate.userLocation ? { userLocation: candidate.userLocation } : {}),
        ...(candidate.targetLocation ? { targetLocation: candidate.targetLocation } : {}),
      });
      if (selected.length >= limit) break;
    }
    return selected;
  }

  function nearestAnchorTo(stagePoint) {
    let best = null;
    state.paths.forEach((pathItem, pathIndex) => {
      pathItem.points.forEach((pathPoint, pointIndex) => {
        const candidateDistance = distance(stagePoint, pathPoint);
        if (!best || candidateDistance < best.distance) {
          best = { pathIndex, pointIndex, distance: candidateDistance };
        }
      });
    });
    return best;
  }

  function inspectSelfIntersections(pathData = null, options = {}) {
    if (!GeometryCore?.findSelfIntersections || !GeometryCore?.flattenPathData) return [];
    const source = typeof pathData === "string" ? pathData : buildCompoundPath(state.paths);
    if (!source.trim()) return [];
    return GeometryCore.findSelfIntersections(GeometryCore.flattenPathData(source, options), options);
  }

  function focusSelfIntersection(index = 0, pathData = null, { announce = true } = {}) {
    const intersections = inspectSelfIntersections(pathData);
    const item = intersections[Math.max(0, Math.trunc(Number(index) || 0))];
    if (!item) return null;
    hideStageResult();
    setMode("edit");
    state.camera.center = point(item.point.x, item.point.y);
    state.camera.zoom = clamp(Math.max(state.camera.zoom, 2.75), CAMERA_LIMITS.min, CAMERA_LIMITS.max);
    state.camera.panned = true;
    applyCameraViewBox();

    const affectedPaths = new Set(item.branches.map((branch) => branch.path));
    let anchor = null;
    state.paths.forEach((pathItem, pathIndex) => {
      if (!affectedPaths.has(pathIndex)) return;
      pathItem.points.forEach((pathPoint, pointIndex) => {
        const candidateDistance = distance(item.point, pathPoint);
        if (!anchor || candidateDistance < anchor.distance) anchor = { pathIndex, pointIndex, distance: candidateDistance };
      });
    });
    if (anchor) state.selected = { kind: "anchor", pathIndex: anchor.pathIndex, pointIndex: anchor.pointIndex };
    renderHandlesAndAnchors();
    $.stage.focus({ preventScroll: true });
    if (announce) {
      const segments = item.branches.map((branch) => branch.segment + 1).join(" et ");
      showToast("Auto-intersection localisée", `Segments ${segments}, centrés dans la zone de travail.`, "warning");
    }
    return clone(item);
  }

  function focusCorrectionItem(item, { announce = true } = {}) {
    if (!item?.userPoint || !item?.targetPoint) return false;
    if ($.resultDialog?.open) $.resultDialog.close();
    hideStageResult();
    setMode("edit");
    const focusPoint = item.missing
      ? point(item.targetPoint.x, item.targetPoint.y)
      : point((item.userPoint.x + item.targetPoint.x) / 2, (item.userPoint.y + item.targetPoint.y) / 2);
    state.camera.center = focusPoint;
    state.camera.zoom = clamp(Math.max(state.camera.zoom, item.severity === "critical" ? 2.75 : 2.25), CAMERA_LIMITS.min, CAMERA_LIMITS.max);
    state.camera.panned = true;
    applyCameraViewBox();

    const anchor = nearestAnchorTo(item.userPoint);
    if (anchor) state.selected = { kind: "anchor", pathIndex: anchor.pathIndex, pointIndex: anchor.pointIndex };
    const actionKind = correctionActionKind(item);
    const movePixels = Math.max(1, Math.round(item.maxPixels || item.distance * stageScale()));
    const correctionMessage = actionKind === "anchor"
      ? `Déplacez le nœud sélectionné d’environ ${movePixels} px vers le repère rouge.`
      : `Orientez ses poignées dans le sens de la flèche, puis réduisez l’écart d’environ ${movePixels} px.`;
    const report = {
      valid: false,
      label: "zone de correction",
      zone: item.zone,
      direction: item.direction,
      meanDistance: item.distance,
      p95Distance: item.distance,
      maxDistance: item.distance,
      maxPixels: item.distance * stageScale(),
      tolerance: validationTolerance(),
      hardLimit: targetDiagonal() * VALIDATION.hardRatio,
      directional: true,
      actionKind,
      movePixels,
      worst: {
        userPoint: point(item.userPoint.x, item.userPoint.y),
        targetPoint: point(item.targetPoint.x, item.targetPoint.y),
        zonePoint: point(item.zonePoint.x, item.zonePoint.y),
        direction: item.direction,
        distance: item.distance,
        missing: item.missing,
      },
    };
    showValidationReport(report, {
      persistent: true,
      title: `Correction ${item.rank} — ${item.zone}`,
      message: correctionMessage,
      tone: item.severity === "minor" ? "info" : "error",
    });
    renderScene();
    if (announce) showToast("Zone centrée", `Correction ${item.rank} sur ${state.correctionPlan.length} affichée à ${Math.round(state.camera.zoom * 100)} %.`, "info");
    return true;
  }

  function renderCorrectionPlan() {
    if (!$.correctionPlan || !$.correctionPlanList || !$.correctionPlanEmpty) return;
    const hasScore = Boolean(state.lastScore);
    const items = Array.isArray(state.correctionPlan) ? state.correctionPlan : [];
    $.correctionPlan.hidden = !hasScore;
    $.correctionPlanList.replaceChildren();
    if (!hasScore) return;

    $.correctionPlanCount.textContent = `${items.length} zone${items.length > 1 ? "s" : ""}`;
    $.correctionPlanEmpty.hidden = items.length > 0;
    if (items.length === 0) {
      $.correctionPlanEmpty.textContent = "Le contour ne présente aucune zone critique. Vous pouvez encore optimiser le nombre de nœuds.";
      return;
    }

    items.forEach((item, index) => {
      const entry = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = `correction-plan-button is-${item.severity}`;
      button.dataset.correctionIndex = String(index);
      const pixels = Math.max(1, Math.round(item.maxPixels));
      const relative = round(item.relativeError, 2);
      button.innerHTML = `
        <span class="correction-plan-rank">${index + 1}</span>
        <span class="correction-plan-copy"><strong></strong><small></small></span>
        <span class="correction-plan-measure">${pixels} px</span>
        <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m7 5 5 5-5 5"></path></svg>
      `;
      button.querySelector("strong").textContent = item.zone.replace(/^./, (letter) => letter.toUpperCase());
      button.querySelector("small").textContent = `${item.direction} · ${relative} % de la diagonale`;
      button.setAttribute("aria-label", `Centrer la correction ${index + 1}, ${item.zone}, écart ${pixels} pixels`);
      button.addEventListener("click", () => focusCorrectionItem(item));
      entry.appendChild(button);
      $.correctionPlanList.appendChild(entry);
    });
  }

  function samplePathData(pathData, sampleCount = VALIDATION.segmentSamples) {
    if (!pathData) return [];
    $.validationProbePath.setAttribute("d", pathData);
    try {
      const length = $.validationProbePath.getTotalLength();
      if (!Number.isFinite(length) || length <= 0) return [];
      const samples = [];
      for (let index = 0; index < sampleCount; index += 1) {
        const sampled = $.validationProbePath.getPointAtLength((index / Math.max(1, sampleCount - 1)) * length);
        samples.push(point(sampled.x, sampled.y));
      }
      return samples;
    } catch (_error) {
      return [];
    }
  }

  function segmentPathData(pathItem, endIndex) {
    const points = pathItem?.points || [];
    if (points.length < 2) return "";
    const safeEnd = ((endIndex % points.length) + points.length) % points.length;
    const startIndex = (safeEnd - 1 + points.length) % points.length;
    const start = points[startIndex];
    const end = points[safeEnd];
    return `M ${start.x} ${start.y} C ${start.out.x} ${start.out.y} ${end.in.x} ${end.in.y} ${end.x} ${end.y}`;
  }

  function closingSegmentPathData(pathItem) {
    const points = pathItem?.points || [];
    if (!pathItem?.closed || points.length < 2) return "";
    const closeIndex = clamp(Number.isInteger(pathItem.closeIndex) ? pathItem.closeIndex : 0, 0, Math.max(0, points.length - 2));
    const start = points[points.length - 1];
    const end = points[closeIndex];
    return `M ${start.x} ${start.y} C ${start.out.x} ${start.out.y} ${end.in.x} ${end.in.y} ${end.x} ${end.y}`;
  }

  function renderValidationMarker(report) {
    $.validationMarkerLayer.replaceChildren();
    if (!report?.worst) return;
    const userPoint = report.worst.userPoint;
    const targetPoint = report.worst.targetPoint;
    if (!userPoint || !targetPoint) return;

    if (report.valid) {
      const ring = createSvg("circle", {
        cx: userPoint.x,
        cy: userPoint.y,
        r: 9,
        class: "validation-success-ring",
      });
      const check = createSvg("path", {
        d: `M ${userPoint.x - 4} ${userPoint.y} l 3 3 6 -7`,
        class: "validation-success-check",
      });
      $.validationMarkerLayer.append(ring, check);
      return;
    }

    const directional = report.directional === true;
    const dx = targetPoint.x - userPoint.x;
    const dy = targetPoint.y - userPoint.y;
    const vectorLength = Math.max(0.001, Math.hypot(dx, dy));
    const ux = dx / vectorLength;
    const uy = dy / vectorLength;
    const line = createSvg("line", directional ? {
      x1: userPoint.x + ux * 9,
      y1: userPoint.y + uy * 9,
      x2: targetPoint.x - ux * 9,
      y2: targetPoint.y - uy * 9,
      class: "feedback-marker-line correction-vector-line",
      "marker-end": "url(#correction-arrowhead)",
    } : {
      x1: targetPoint.x,
      y1: targetPoint.y,
      x2: userPoint.x,
      y2: userPoint.y,
      class: "feedback-marker-line",
    });
    const target = createSvg("circle", {
      cx: targetPoint.x,
      cy: targetPoint.y,
      r: 5.5,
      class: "feedback-marker-target",
    });
    const user = createSvg("circle", {
      cx: userPoint.x,
      cy: userPoint.y,
      r: 6.5,
      class: "feedback-marker-user",
    });
    $.validationMarkerLayer.append(line, target, user);
    if (directional) {
      const label = createSvg("text", {
        x: (userPoint.x + targetPoint.x) / 2 - uy * 12,
        y: (userPoint.y + targetPoint.y) / 2 + ux * 12,
        class: "correction-vector-label",
        "text-anchor": "middle",
      });
      label.textContent = `${Math.max(1, Math.round(report.movePixels || report.maxPixels || 0))} px`;
      $.validationMarkerLayer.append(label);
    }
  }

  function visibleRelativeRect(element, frameRect) {
    if (!element) return null;
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      left: rect.left - frameRect.left,
      right: rect.right - frameRect.left,
      top: rect.top - frameRect.top,
      bottom: rect.bottom - frameRect.top,
      width: rect.width,
      height: rect.height,
    };
  }

  function positionValidationFeedback(report) {
    if (!report?.worst || !$.validationFeedback || $.validationFeedback.hidden) return;
    const matrix = $.stage.getScreenCTM();
    if (!matrix) return;
    const frameRect = $.stageFrame.getBoundingClientRect();
    const anchor = report.worst.userPoint || report.worst.zonePoint || report.worst.targetPoint;
    if (!anchor) return;
    const screen = new DOMPoint(anchor.x, anchor.y).matrixTransform(matrix);
    const anchorX = screen.x - frameRect.left;
    const anchorY = screen.y - frameRect.top;
    const feedbackWidth = Math.min($.validationFeedback.offsetWidth || 350, frameRect.width - 20);
    const feedbackHeight = $.validationFeedback.offsetHeight || 58;
    const desktopPanels = window.innerWidth > 820;
    const leftSafe = desktopPanels && state.settings.leftPanelOpen && $.levelPanel
      ? Math.max(10, $.levelPanel.getBoundingClientRect().right - frameRect.left + 12)
      : 10;
    const rightSafe = desktopPanels && state.settings.rightPanelOpen && $.inspectorPanel
      ? Math.min(frameRect.width - 10, $.inspectorPanel.getBoundingClientRect().left - frameRect.left - 12)
      : frameRect.width - 10;
    const availableWidth = rightSafe - leftSafe;

    const topControls = [$.commandIsland, $.brandCluster]
      .map((element) => visibleRelativeRect(element, frameRect))
      .filter(Boolean);
    const bottomDock = visibleRelativeRect($.bottomCommandDock, frameRect);
    const topSafe = Math.max(10, ...topControls.map((rect) => rect.bottom + 10));
    const bottomSafe = Math.min(
      frameRect.height - 10,
      bottomDock ? bottomDock.top - 10 : frameRect.height - 10,
    );
    const maxTop = Math.max(topSafe, bottomSafe - feedbackHeight);

    let side = anchorX < leftSafe + availableWidth / 2 ? "right" : "left";
    let left = side === "right" ? anchorX + 18 : anchorX - feedbackWidth - 18;
    let top = anchorY - feedbackHeight / 2;

    if (availableWidth < feedbackWidth + 34 || window.innerWidth <= 820) {
      side = "center";
      left = clamp((frameRect.width - feedbackWidth) / 2, 10, Math.max(10, frameRect.width - feedbackWidth - 10));
      top = clamp(top, topSafe, maxTop);
    } else {
      left = clamp(left, leftSafe, Math.max(leftSafe, rightSafe - feedbackWidth));
      top = clamp(top, topSafe, maxTop);
    }

    $.validationFeedback.dataset.side = side;
    $.validationFeedback.style.setProperty("--feedback-left", `${round(left, 1)}px`);
    $.validationFeedback.style.setProperty("--feedback-top", `${round(top, 1)}px`);
  }

  function hideValidationFeedback({ clearMarker = false, clearReport = false } = {}) {
    window.clearTimeout(state.validationTimer);
    state.validationTimer = null;
    if ($.validationFeedback) {
      $.validationFeedback.hidden = true;
      $.validationFeedback.classList.remove("is-success", "is-error", "is-info", "is-finish-success");
      $.validationFeedback.removeAttribute("data-side");
      $.validationFeedback.style.removeProperty("--feedback-left");
      $.validationFeedback.style.removeProperty("--feedback-top");
    }
    if (clearMarker) $.validationMarkerLayer.replaceChildren();
    if (clearReport) state.validationReport = null;
  }

  function showValidationReport(report, {
    persistent = false,
    title = null,
    message = null,
    tone = null,
    completion = false,
    duration = null,
  } = {}) {
    if (!report) return;
    window.clearTimeout(state.validationTimer);
    state.validationReport = report;
    const maxPixels = Number.isFinite(report.maxPixels) ? Math.max(1, Math.round(report.maxPixels)) : null;
    const feedbackTone = tone || (report.valid ? "success" : "error");

    $.validationFeedback.hidden = false;
    $.validationFeedback.classList.remove("is-success", "is-error", "is-info", "is-finish-success");
    $.validationFeedback.classList.add(`is-${feedbackTone}`);
    if (completion) $.validationFeedback.classList.add("is-finish-success");
    $.validationFeedbackTitle.textContent = title || (report.valid ? "Trait bien placé" : `À corriger ${report.zone}`);
    $.validationFeedbackMessage.textContent = message || (report.valid
      ? `Le ${report.label} reste dans la zone de tolérance ${report.zone}.`
      : `Le trait ${report.direction} ${report.zone}${maxPixels ? ` (écart max. ${maxPixels} px)` : ""}.`);
    renderValidationMarker(report);
    renderStatus();
    window.requestAnimationFrame(() => positionValidationFeedback(report));

    if (!persistent) {
      state.validationTimer = window.setTimeout(
        () => hideValidationFeedback({ clearMarker: report.valid, clearReport: false }),
        Number.isFinite(duration) ? duration : (report.valid ? 2100 : 4800),
      );
    }
  }

  function validateAnchorPoint(pathIndex, pointIndex) {
    if (state.practice?.active || state.authoring?.active) return null;
    const pathPoint = state.paths[pathIndex]?.points?.[pointIndex];
    if (!pathPoint) return null;
    const report = perfMeasure("validation.local", () => analyzeSamples([point(pathPoint.x, pathPoint.y)], { label: "point" }));
    showValidationReport(report);
    return report;
  }

  function validateSegment(pathIndex, endIndex, { persistent = false } = {}) {
    if (state.practice?.active || state.authoring?.active) return null;
    const pathItem = state.paths[pathIndex];
    const samples = samplePathData(segmentPathData(pathItem, endIndex), localSampleCount(VALIDATION.segmentSamples, 40));
    const report = perfMeasure("validation.local", () => analyzeSamples(samples, { label: "segment" }));
    showValidationReport(report, { persistent });
    return report;
  }

  function validatePointNeighborhood(pathIndex, pointIndex) {
    if (state.practice?.active || state.authoring?.active) return null;
    const pathItem = state.paths[pathIndex];
    if (!pathItem || pathItem.points.length < 2) return validateAnchorPoint(pathIndex, pointIndex);
    const samples = [];
    const lastIndex = pathItem.points.length - 1;
    const closeIndex = pathItem.closed
      ? clamp(Number.isInteger(pathItem.closeIndex) ? pathItem.closeIndex : 0, 0, Math.max(0, lastIndex - 1))
      : null;

    const neighborhoodSamples = localSampleCount(48, 28);
    if (pointIndex > 0) samples.push(...samplePathData(segmentPathData(pathItem, pointIndex), neighborhoodSamples));
    if (pointIndex < lastIndex) samples.push(...samplePathData(segmentPathData(pathItem, pointIndex + 1), neighborhoodSamples));
    if (pathItem.closed && (pointIndex === lastIndex || pointIndex === closeIndex)) {
      samples.push(...samplePathData(closingSegmentPathData(pathItem), neighborhoodSamples));
    }
    const report = perfMeasure("validation.local", () => analyzeSamples(samples, { label: "zone modifiée" }));
    showValidationReport(report);
    return report;
  }

  function expectedContourCount(level = currentLevel()) {
    if (Number.isFinite(level?.targetContours) && level.targetContours > 0) return Math.round(level.targetContours);
    if (Array.isArray(level?.starts) && level.starts.length > 0) return level.starts.length;
    return 1;
  }

  function finishedPaths() {
    return state.paths.filter((pathItem) => pathItem.finished && pathItem.points.length >= 2);
  }

  function showFinishSuccess(report) {
    const level = currentLevel();
    const nodes = countNodes(state.paths);
    const idealNote = nodes === level.idealNodes
      ? ` avec le nombre idéal de ${nodes} nœud${nodes > 1 ? "s" : ""}`
      : ` avec ${nodes} nœud${nodes > 1 ? "s" : ""}`;

    state.finishState = {
      valid: true,
      levelId: level.id,
      completedAt: new Date().toISOString(),
    };
    $.stageFrame.classList.remove("is-finish-success");
    void $.stageFrame.offsetWidth;
    $.stageFrame.classList.add("is-finish-success");
    window.clearTimeout(state.finishPulseTimer);
    state.finishPulseTimer = window.setTimeout(() => {
      $.stageFrame.classList.remove("is-finish-success");
      state.finishPulseTimer = null;
    }, 980);

    const guidedFinish = currentPenProfileId() === "bezier-game";
    showValidationReport(report, {
      title: guidedFinish ? "Niveau complété" : "Forme réussie",
      message: guidedFinish
        ? `Le dernier point a rejoint son repère et le tracé reste entièrement dans la zone de tolérance${idealNote}. Ouvrez le score pour finaliser le niveau.`
        : `Le tracé reste entièrement dans la zone de tolérance${idealNote}. Ouvrez le score pour finaliser le niveau.`,
      tone: "success",
      completion: true,
      duration: 5600,
    });
    renderScene();
  }

  function handleFinishedPath(pathIndex) {
    if (state.authoring?.active) {
      updateAuthoringUi();
      const expected = expectedContourCount(currentLevel());
      const finished = finishedPaths().length;
      if (finished >= expected && state.activePathIndex === null) {
        showToast("Solution prête", "Tous les contours sont terminés. Vérifiez le nombre de nœuds puis enregistrez.", "success");
      }
      return null;
    }
    if (state.practice?.active) {
      renderPracticeCoach();
      return null;
    }
    const level = currentLevel();
    const pathItem = state.paths[pathIndex];
    if (!pathItem?.finished || pathItem.points.length < 2) return null;

    const expected = expectedContourCount(level);
    const finished = finishedPaths();
    const remaining = Math.max(0, expected - finished.length);
    const pathSamples = samplePathData(buildCompoundPath([pathItem]), Math.max(VALIDATION.segmentSamples * 2, 120));
    const contourReport = analyzeSamples(pathSamples, { label: "contour" });

    if (remaining > 0) {
      if (contourReport.valid) {
        showValidationReport(contourReport, {
          title: "Contour validé",
          message: `${remaining} contour${remaining > 1 ? "s" : ""} reste${remaining > 1 ? "nt" : ""} à tracer. Cliquez dans le canevas pour continuer.`,
          tone: "success",
          duration: 3400,
        });
      } else {
        showValidationReport(contourReport, { persistent: true });
      }
      renderScene();
      return contourReport;
    }

    if (level.closed && finished.some((candidate) => !candidate.closed)) {
      showToast("Silhouette incomplète", "Tous les contours de ce niveau doivent être fermés.", "warning");
      return contourReport;
    }

    const userSamples = sampleUserPath(VALIDATION.finalSamples);
    const finalReport = analyzeSamples(userSamples, { bidirectional: true, label: "tracé complet" });
    if (finalReport.valid) {
      showFinishSuccess(finalReport);
    } else {
      clearFinishState();
      showValidationReport(finalReport, {
        persistent: true,
        title: `Dernière correction ${finalReport.zone}`,
      });
      renderScene();
    }
    return finalReport;
  }

  function isPointInsideGeometry(element, stagePoint) {
    if (typeof element.isPointInFill !== "function") return false;
    try {
      return element.isPointInFill(stagePointToLocal(element, stagePoint));
    } catch (_error) {
      return false;
    }
  }

  function createCanvasPathFromSvgElement(element) {
    if (typeof Path2D !== "function" || !element) return null;
    const tag = element.localName?.toLowerCase();
    try {
      if (tag === "path") return new Path2D(element.getAttribute("d") || "");
      const path = new Path2D();
      const number = (name, fallback = 0) => Number.parseFloat(element.getAttribute(name) || String(fallback));
      if (tag === "circle") {
        path.arc(number("cx"), number("cy"), Math.max(0, number("r")), 0, Math.PI * 2);
      } else if (tag === "ellipse") {
        path.ellipse(number("cx"), number("cy"), Math.max(0, number("rx")), Math.max(0, number("ry")), 0, 0, Math.PI * 2);
      } else if (tag === "rect") {
        const x = number("x");
        const y = number("y");
        const width = Math.max(0, number("width"));
        const height = Math.max(0, number("height"));
        const rx = Math.max(0, number("rx"));
        const ry = Math.max(0, number("ry", rx));
        if ((rx || ry) && typeof path.roundRect === "function") path.roundRect(x, y, width, height, [rx, ry]);
        else path.rect(x, y, width, height);
      } else if (tag === "line") {
        path.moveTo(number("x1"), number("y1"));
        path.lineTo(number("x2"), number("y2"));
      } else if (tag === "polyline" || tag === "polygon") {
        const values = (element.getAttribute("points") || "").trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
        if (values.length < 2) return null;
        path.moveTo(values[0], values[1]);
        for (let index = 2; index + 1 < values.length; index += 2) path.lineTo(values[index], values[index + 1]);
        if (tag === "polygon") path.closePath();
      } else {
        return null;
      }
      return path;
    } catch (_error) {
      return null;
    }
  }

  function localToStageMatrix(element) {
    const elementMatrix = element?.getScreenCTM?.();
    const stageMatrix = $.stage?.getScreenCTM?.();
    if (!elementMatrix || !stageMatrix || typeof DOMMatrix !== "function") return null;
    try {
      const stageInverse = new DOMMatrix([
        stageMatrix.a, stageMatrix.b, stageMatrix.c,
        stageMatrix.d, stageMatrix.e, stageMatrix.f,
      ]).inverse();
      const localToScreen = new DOMMatrix([
        elementMatrix.a, elementMatrix.b, elementMatrix.c,
        elementMatrix.d, elementMatrix.e, elementMatrix.f,
      ]);
      return stageInverse.multiply(localToScreen);
    } catch (_error) {
      return null;
    }
  }

  function buildTargetFillRaster(targetElements) {
    if (typeof Path2D !== "function") return null;
    const entries = [];
    for (const element of targetElements || []) {
      const localPath = createCanvasPathFromSvgElement(element);
      if (!localPath) return null;
      let stagePath = localPath;
      const matrix = localToStageMatrix(element);
      if (matrix && typeof Path2D.prototype.addPath === "function") {
        try {
          stagePath = new Path2D();
          stagePath.addPath(localPath, matrix);
        } catch (_error) {
          return null;
        }
      } else if (element.hasAttribute("transform") || element.closest("g[transform]")) {
        return null;
      }
      const rawRule = element.getAttribute("fill-rule");
      entries.push({ path: stagePath, rule: rawRule === "evenodd" ? "evenodd" : "nonzero" });
    }
    return entries.length ? entries : null;
  }

  function calculateSilhouetteIou(targetElements) {
    const level = currentLevel();
    if (!level.closed) return null;
    const [minX, minY, width, height] = level.viewBox;
    const columns = 96;
    const rows = Math.max(48, Math.round(columns * (height / width)));
    let intersection = 0;
    let union = 0;

    const rasterEntries = state.targetFillRaster || buildTargetFillRaster(targetElements);
    if (rasterEntries) state.targetFillRaster = rasterEntries;
    let context = null;
    let userPath = null;
    if (rasterEntries && typeof Path2D === "function") {
      try {
        context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        userPath = new Path2D($.userPath.getAttribute("d") || "");
      } catch (_error) {
        context = null;
        userPath = null;
      }
    }

    for (let row = 0; row < rows; row += 1) {
      const y = minY + ((row + 0.5) / rows) * height;
      for (let column = 0; column < columns; column += 1) {
        const x = minX + ((column + 0.5) / columns) * width;
        let inTarget = false;
        let inUser = false;
        if (context && userPath && rasterEntries) {
          inTarget = rasterEntries.some((entry) => context.isPointInPath(entry.path, x, y, entry.rule));
          inUser = context.isPointInPath(userPath, x, y, "evenodd");
        } else {
          const stagePoint = point(x, y);
          inTarget = targetElements.some((element) => isPointInsideGeometry(element, stagePoint));
          try {
            inUser = $.userPath.isPointInFill(new DOMPoint(x, y));
          } catch (_error) {
            inUser = false;
          }
        }
        if (inTarget || inUser) union += 1;
        if (inTarget && inUser) intersection += 1;
      }
    }

    return union > 0 ? intersection / union : 0;
  }

  function vectorShadowReport() {
    const latest = new Map(state.vectorShadowReports.map((report) => [report.levelId, report]));
    const reports = state.levels.flatMap((level) => {
      const session = latest.get(level.id);
      if (session) return [clone(session)];
      const metrics = progressFor(level.id).lastMetrics || {};
      if (typeof metrics.vectorSupported !== "boolean") return [];
      return [{
        levelId: level.id,
        levelTitle: level.title,
        family: level.skill || (level.closed ? "Forme fermée" : "Contour ouvert"),
        supported: metrics.vectorSupported,
        rasterIou: Number.isFinite(metrics.rasterSilhouette) ? metrics.rasterSilhouette / 100 : null,
        vectorIou: Number.isFinite(metrics.vectorSilhouette) ? metrics.vectorSilhouette / 100 : null,
        iouDelta: Number.isFinite(metrics.vectorDelta) ? metrics.vectorDelta / 100 : null,
        legacyScore: Number.isFinite(progressFor(level.id).lastScore) ? progressFor(level.id).lastScore : null,
        vectorScore: Number.isFinite(metrics.vectorScore) ? metrics.vectorScore : null,
        scoreDelta: Number.isFinite(metrics.vectorScoreDelta) ? metrics.vectorScoreDelta : null,
        source: "progress",
      }];
    });
    const supported = reports.filter((report) => report.supported && Number.isFinite(report.iouDelta));
    const byFamily = {};
    supported.forEach((report) => {
      const current = byFamily[report.family] || { count: 0, sumAbsoluteIouDelta: 0, maxAbsoluteIouDelta: 0 };
      const absolute = Math.abs(report.iouDelta);
      current.count += 1;
      current.sumAbsoluteIouDelta += absolute;
      current.maxAbsoluteIouDelta = Math.max(current.maxAbsoluteIouDelta, absolute);
      byFamily[report.family] = current;
    });
    Object.values(byFamily).forEach((family) => {
      family.meanAbsoluteIouDelta = family.count ? family.sumAbsoluteIouDelta / family.count : 0;
      delete family.sumAbsoluteIouDelta;
    });
    return {
      format: "bezier-lab-vector-shadow-report",
      version: 1,
      mode: "shadow",
      calibration: VECTOR_SCORE_CALIBRATION,
      summary: {
        total: reports.length,
        supported: supported.length,
        unsupported: reports.length - supported.length,
        meanAbsoluteIouDelta: supported.length ? numericMean(supported.map((report) => Math.abs(report.iouDelta))) : 0,
        maxAbsoluteIouDelta: supported.length ? Math.max(...supported.map((report) => Math.abs(report.iouDelta))) : 0,
        withinCalibration: supported.every((report) => Math.abs(report.iouDelta) <= VECTOR_SCORE_CALIBRATION.maxIouDelta),
        byFamily,
      },
      reports,
    };
  }

  function persistVectorShadow(report) {
    const progress = state.progress.levels[report.levelId];
    if (!progress || progress.lastPlayedAt !== report.checkedAt) return;
    progress.lastMetrics = {
      ...(progress.lastMetrics || {}),
      vectorSupported: report.supported,
      ...(Number.isFinite(report.rasterIou) ? { rasterSilhouette: report.rasterIou * 100 } : {}),
      ...(Number.isFinite(report.vectorIou) ? { vectorSilhouette: report.vectorIou * 100 } : {}),
      ...(Number.isFinite(report.iouDelta) ? { vectorDelta: report.iouDelta * 100 } : {}),
      ...(Number.isFinite(report.vectorScore) ? { vectorScore: report.vectorScore } : {}),
      ...(Number.isFinite(report.scoreDelta) ? { vectorScoreDelta: report.scoreDelta } : {}),
    };
    saveProgress();
  }

  async function scheduleVectorShadow({ level, userPathData, rasterIou, score }) {
    const base = {
      levelId: level.id,
      levelTitle: level.title,
      family: level.skill || (level.closed ? "Forme fermée" : "Contour ouvert"),
      checkedAt: score.checkedAt,
      legacyScore: score.final,
      rasterIou: Number.isFinite(rasterIou) ? rasterIou : null,
      tolerance: VECTOR_SCORE_CALIBRATION.tolerance,
      source: "session",
    };
    let report;
    const targetPathData = Array.isArray(level.solution) && level.solution.length ? buildCompoundPath(level.solution) : "";
    if (!level.closed) {
      report = { ...base, supported: false, reason: "open-level", vectorIou: null, iouDelta: null, vectorScore: null, scoreDelta: null };
    } else if (!userPathData || !targetPathData || !window.BezierGeometry?.vectorIou) {
      report = { ...base, supported: false, reason: "missing-canonical-path", vectorIou: null, iouDelta: null, vectorScore: null, scoreDelta: null };
    } else {
      const vector = await window.BezierGeometry.vectorIou(userPathData, targetPathData, {
        tolerance: VECTOR_SCORE_CALIBRATION.tolerance,
      });
      if (!vector.supported) {
        report = { ...base, supported: false, reason: vector.reason, vectorIou: null, iouDelta: null, vectorScore: null, scoreDelta: null };
      } else {
        const vectorScore = Math.round(clamp(
          score.contour * VECTOR_SCORE_CALIBRATION.contourWeight
            + vector.value * 100 * VECTOR_SCORE_CALIBRATION.silhouetteWeight
            + score.efficiency * VECTOR_SCORE_CALIBRATION.efficiencyWeight,
          0,
          100,
        ));
        report = {
          ...base,
          supported: true,
          reason: null,
          vectorIou: vector.value,
          iouDelta: Number.isFinite(rasterIou) ? vector.value - rasterIou : null,
          vectorScore,
          scoreDelta: vectorScore - score.final,
          intersectionArea: vector.intersectionArea,
          unionArea: vector.unionArea,
          engine: vector.engine,
        };
      }
    }
    state.vectorShadowReports = state.vectorShadowReports.filter((item) => item.levelId !== report.levelId);
    state.vectorShadowReports.push(report);
    if (state.vectorShadowReports.length > 100) state.vectorShadowReports.splice(0, state.vectorShadowReports.length - 100);
    persistVectorShadow(report);
    if (state.lastScore?.checkedAt === report.checkedAt) state.lastScore.vectorShadow = clone(report);
    document.dispatchEvent(new CustomEvent("bezier:vector-shadow", { detail: clone(report) }));
    return report;
  }

  function renderDiagnostic(userSamples, distances, diagonal) {
    $.diagnosticLayer.replaceChildren();
    if (!state.settings.diagnosticVisible || !userSamples.length || !distances.length) return;
    const targetDots = localSampleCount(72, 36);
    const step = Math.max(1, Math.floor(userSamples.length / targetDots));
    for (let index = 0; index < Math.min(userSamples.length, distances.length); index += step) {
      const sample = userSamples[index];
      const normalized = distances[index] / Math.max(1, diagonal);
      const category = normalized <= 0.009 ? "is-good" : normalized <= 0.024 ? "is-medium" : "is-bad";
      const dot = createSvg("circle", {
        cx: sample.x,
        cy: sample.y,
        r: 4.2,
        class: `diagnostic-dot ${category}`,
      });
      $.diagnosticLayer.appendChild(dot);
    }
  }

  function evaluatePath() {
    if (state.authoring?.active) {
      saveAuthoringSolution();
      return null;
    }
    if (state.practice?.active) {
      showToast("Pratique guidée", "La vérification notée est désactivée pendant cet exercice.", "info");
      return null;
    }
    if ($.checkButton.disabled) return;
    const level = currentLevel();
    const targetElements = getTargetElements();
    const targetSamples = state.targetSamples.length
      ? state.targetSamples
      : sampleGeometryElements(targetElements, 1200);
    const userSamples = sampleUserPath(VALIDATION.finalSamples);
    const [, , width, height] = level.viewBox;
    const diagonal = Math.hypot(width, height);
    const userPaths = state.paths.filter((pathItem) => pathItem.points.length >= 2);
    const userClosed = userPaths.length > 0 && userPaths.every((pathItem) => pathItem.closed);
    const nodes = countNodes(state.paths);

    const evaluated = perfMeasure("score.final", () => {
      const comparison = compareGeometry(userSamples, targetSamples);
      const iou = perfMeasure("silhouette.iou", () => calculateSilhouetteIou(getTargetFillElements()));
      const score = scoreFromSamples({
        targetSamples,
        userSamples,
        diagonal,
        silhouetteIou: iou,
        nodes,
        idealNodes: level.idealNodes,
        closed: level.closed,
        closedUserPath: userClosed,
        comparison,
      });
      const deviation = analyzeSamples(userSamples, {
        bidirectional: true,
        label: "tracé complet",
        comparison,
      });
      return { score, deviation, comparison, rasterIou: iou };
    });
    const { score, deviation, comparison, rasterIou } = evaluated;
    score.nodes = nodes;
    score.diagonal = diagonal;
    score.deviation = deviation;
    score.passed = Boolean(
      score.final >= (level.passScore || 68) &&
      deviation.p95Distance <= deviation.tolerance * 1.35 &&
      deviation.maxDistance <= deviation.hardLimit * 1.45
    );
    score.checkedAt = new Date().toISOString();
    score.hintLevel = clamp(Math.round(Number(state.maxHintLevelUsed) || 0), 0, HINT_LEVELS.length - 1);
    score.hintUsed = state.hintUsed || score.hintLevel > 0;
    score.correctionPlan = buildCorrectionPlan(userSamples, targetSamples, { comparison });
    score.mastered = Boolean(
      score.passed &&
      !score.hintUsed &&
      score.nodes <= level.idealNodes &&
      score.final >= Math.max(MASTERY_SCORE, level.passScore || 68)
    );

    state.correctionPlan = clone(score.correctionPlan);
    updateRepeatedErrorCoaching(score);
    updateAdaptiveProgress(score);
    state.lastScore = score;
    state.lastDiagnostic = { userSamples, distances: score.distances, diagonal };
    renderDiagnostic(userSamples, score.distances, diagonal);
    showValidationReport(deviation, { persistent: true });
    recordAttempt(score);
    updateScorePanel();
    showStageResult(score);
    renderStatus();
    void scheduleVectorShadow({
      level: clone(level),
      userPathData: buildCompoundPath(userPaths),
      rasterIou,
      score: clone(score),
    }).catch((error) => {
      console.warn("Score vectoriel shadow indisponible", error);
    });
  }

  function coachingKeyForScore(score) {
    const correction = score.correctionPlan?.[0];
    if (correction) return `zone:${correction.zone}:${correction.direction}`;
    if (score.nodes > currentLevel().idealNodes) return "efficiency:nodes";
    return null;
  }

  function correctionActionKind(item) {
    if (!item?.userPoint) return "handles";
    if (item.missing) return "anchor";
    const anchor = nearestAnchorTo(item.userPoint);
    const anchorPixels = anchor ? anchor.distance * stageScale() : Number.POSITIVE_INFINITY;
    return anchorPixels <= 22 ? "anchor" : "handles";
  }

  function adaptiveSkillForScore(score) {
    const level = currentLevel();
    const correction = score.correctionPlan?.[0];
    if (!correction && score.nodes > level.idealNodes) return "efficiency";
    if (!correction) return null;
    if ((level.solution?.length || 0) > 1) return "contours";
    if (!level.closed) return "open-path";
    if (/dissoci|longues tangentes/i.test(level.skill || "")) return "independent-handles";
    return correctionActionKind(correction) === "anchor" ? "placement" : "tangents";
  }

  function recommendedLevelForSkill(skillId) {
    const definition = ADAPTIVE_SKILLS[skillId];
    if (!definition) return null;
    const candidates = definition.levelIds
      .map((levelId) => state.levels.find((level) => level.id === levelId))
      .filter(Boolean);
    return candidates.find((level) => level.id !== currentLevel().id) || candidates[0] || null;
  }

  function updateAdaptiveProgress(score) {
    const skillId = adaptiveSkillForScore(score);
    score.adaptiveSkill = skillId;
    score.recommendation = null;
    if (!skillId) return;
    if (!state.progress.skillErrors || typeof state.progress.skillErrors !== "object") state.progress.skillErrors = {};
    const previous = state.progress.skillErrors[skillId] || { count: 0 };
    const recommendationLevel = recommendedLevelForSkill(skillId);
    const count = Math.max(0, Number(previous.count) || 0) + 1;
    state.progress.skillErrors[skillId] = {
      count,
      lastSeenAt: score.checkedAt,
      ...(recommendationLevel ? { recommendedLevelId: recommendationLevel.id } : {}),
    };
    if (count < 2 || !recommendationLevel) return;
    score.recommendation = {
      skillId,
      label: ADAPTIVE_SKILLS[skillId].label,
      levelId: recommendationLevel.id,
      levelTitle: recommendationLevel.title,
      count,
    };
  }

  function updateRepeatedErrorCoaching(score) {
    const level = currentLevel();
    const key = coachingKeyForScore(score);
    if (!key) {
      state.coaching = { levelId: level.id, key: null, count: 0, message: "" };
      score.coachingMessage = "";
      return;
    }
    const repeated = state.coaching.levelId === level.id && state.coaching.key === key;
    const count = repeated ? state.coaching.count + 1 : 1;
    let message = "";
    const correction = score.correctionPlan?.[0];
    if (count >= 2 && correction) {
      const zone = correction.zone.replace(/^./, (letter) => letter.toUpperCase());
      message = correction.missing
        ? `${zone} revient. Déplacez un nœud vers le repère rouge, puis réglez ses poignées.`
        : `${zone} revient. Centrez le nœud le plus proche, puis alignez ses poignées sur le contour.`;
    } else if (count >= 2) {
      message = `Le contour est juste. Essayez ${level.idealNodes} nœuds au lieu de ${score.nodes}.`;
    }
    state.coaching = { levelId: level.id, key, count, message };
    score.coachingMessage = message;
  }

  function recordAttempt(score) {
    const level = currentLevel();
    const previous = progressFor(level.id);
    state.progress.levels[level.id] = {
      bestScore: Number.isFinite(previous.bestScore) ? Math.max(previous.bestScore, score.final) : score.final,
      lastScore: score.final,
      attempts: (previous.attempts || 0) + 1,
      completed: Boolean(previous.completed || score.passed),
      mastered: Boolean(previous.mastered || score.mastered),
      bestUnassistedScore: score.hintUsed
        ? (Number.isFinite(previous.bestUnassistedScore) ? previous.bestUnassistedScore : null)
        : (Number.isFinite(previous.bestUnassistedScore) ? Math.max(previous.bestUnassistedScore, score.final) : score.final),
      lastPlayedAt: score.checkedAt,
      lastMetrics: {
        contour: score.contour,
        silhouette: score.silhouette,
        efficiency: score.efficiency,
        nodes: score.nodes,
        hintUsed: score.hintUsed,
        hintLevel: score.hintLevel || 0,
        correctionZones: Array.isArray(score.correctionPlan) ? score.correctionPlan.length : 0,
        mastered: score.mastered,
      },
    };
    saveProgress();
    renderLevelList();
  }

  function updateScorePanel() {
    const level = currentLevel();
    const progress = progressFor(level.id);
    $.bestScore.textContent = Number.isFinite(progress.bestScore) ? `${progress.bestScore}` : "—";
    $.attemptCount.textContent = `${progress.attempts || 0} tentative${(progress.attempts || 0) > 1 ? "s" : ""}`;

    const score = state.lastScore;
    $.scorePlaceholder.hidden = Boolean(score);
    $.scoreContent.hidden = !score;
    renderCorrectionPlan();
    if (!score) return;

    const descriptor = scoreDescriptor(score.final);
    $.scoreValue.textContent = score.final;
    $.scoreRingValue.setAttribute("stroke-dasharray", `${score.final} ${100 - score.final}`);
    $.scoreVerdict.textContent = descriptor.verdict;
    $.metricContour.textContent = `${score.contour} %`;
    $.metricContourBar.style.width = `${score.contour}%`;
    $.metricSilhouette.textContent = level.closed ? `${score.silhouette} %` : "non mesurée";
    $.metricSilhouetteBar.style.width = level.closed ? `${score.silhouette}%` : "100%";
    $.metricEfficiency.textContent = `${score.efficiency} %`;
    $.metricEfficiencyBar.style.width = `${score.efficiency}%`;
    $.metricMeanError.textContent = `${round((score.meanError / score.diagonal) * 100, 2)} %`;
    $.metricP95Error.textContent = `${round((score.p95Error / score.diagonal) * 100, 2)} %`;
    $.metricNodes.textContent = `${score.nodes} / ${level.idealNodes}`;
  }

  function hideStageResult() {
    if (!$.stageResultSheet) return;
    stopComparisonReplay();
    $.stageResultSheet.hidden = true;
    $.stageFrame?.classList.remove("has-stage-result");
  }

  function setReplayPath(element, pathData) {
    if (!element) return 0;
    element.setAttribute("d", pathData || "");
    let length = 0;
    try {
      length = element.getTotalLength();
    } catch (_error) {
      length = 0;
    }
    const safeLength = Math.max(1, length);
    element.style.strokeDasharray = `${safeLength}`;
    element.style.strokeDashoffset = `${safeLength}`;
    return length;
  }

  function stopComparisonReplay({ clear = true } = {}) {
    state.replay = { active: false };
    $.stageFrame?.classList.remove("is-comparison-replay");
    if (clear) {
      [$.comparisonReplayUser, $.comparisonReplaySolution].forEach((element) => {
        if (!element) return;
        element.setAttribute("d", "");
        element.style.removeProperty("stroke-dasharray");
        element.style.removeProperty("stroke-dashoffset");
      });
    }
    if ($.stageResultReplay) {
      $.stageResultReplay.textContent = "Revoir le tracé";
      $.stageResultReplay.setAttribute("aria-pressed", "false");
    }
  }

  function startComparisonReplay() {
    const solution = currentLevel()?.solution;
    if (!state.lastScore || !Array.isArray(solution) || solution.length === 0) return false;
    stopComparisonReplay({ clear: false });
    const userLength = setReplayPath($.comparisonReplayUser, buildCompoundPath(state.paths));
    const solutionLength = setReplayPath($.comparisonReplaySolution, buildCompoundPath(solution));
    if (userLength <= 0 || solutionLength <= 0) {
      stopComparisonReplay();
      return false;
    }
    state.replay.active = true;
    $.stageFrame?.classList.add("is-comparison-replay");
    if ($.stageResultReplay) {
      $.stageResultReplay.textContent = "Masquer la comparaison";
      $.stageResultReplay.setAttribute("aria-pressed", "true");
    }
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reducedMotion) {
      $.comparisonReplayUser.style.strokeDashoffset = "0";
      $.comparisonReplaySolution.style.strokeDashoffset = "0";
    } else {
      window.requestAnimationFrame(() => {
        if (!state.replay.active) return;
        $.comparisonReplayUser.style.strokeDashoffset = "0";
        $.comparisonReplaySolution.style.strokeDashoffset = "0";
      });
    }
    return true;
  }

  function toggleComparisonReplay() {
    if (state.replay.active) stopComparisonReplay();
    else startComparisonReplay();
  }

  function showStageResult(score) {
    if (!$.stageResultSheet) return;
    stopComparisonReplay();
    hideValidationFeedback({ clearMarker: false, clearReport: false });
    const descriptor = scoreDescriptor(score.final);
    const firstCorrection = score.correctionPlan?.[0];
    $.stageResultSheet.classList.toggle("is-success", Boolean(score.passed));
    $.stageResultScore.textContent = score.final;
    $.stageResultKicker.textContent = score.mastered
      ? "Maîtrise confirmée"
      : score.passed && score.hintUsed
        ? "Niveau validé avec aide"
        : score.passed
          ? "Niveau validé"
          : "À ajuster";
    $.stageResultTitle.textContent = descriptor.title;
    if (firstCorrection) {
      const zone = firstCorrection.zone.replace(/^./, (letter) => letter.toUpperCase());
      $.stageResultSummary.textContent = `${zone} : ${firstCorrection.direction}.`;
    } else if (score.nodes > currentLevel().idealNodes) {
      $.stageResultSummary.textContent = `${score.nodes} nœuds utilisés, idéalement ${currentLevel().idealNodes}.`;
    } else if (score.mastered) {
      $.stageResultSummary.textContent = `Réussi sans aide avec ${score.nodes} nœud${score.nodes > 1 ? "s" : ""}.`;
    } else {
      $.stageResultSummary.textContent = "Le contour reste dans la zone de tolérance.";
    }
    $.stageResultCoach.hidden = !score.coachingMessage;
    $.stageResultCoach.textContent = score.coachingMessage ? `Conseil · ${score.coachingMessage}` : "";
    const replayAvailable = Array.isArray(currentLevel().solution) && currentLevel().solution.length > 0;
    $.stageResultReplay.hidden = !replayAvailable;
    $.stageResultReplay.textContent = "Revoir le tracé";
    $.stageResultReplay.setAttribute("aria-pressed", "false");
    $.stageResultPractice.hidden = !score.recommendation;
    $.stageResultPractice.textContent = score.recommendation ? `Travailler : ${score.recommendation.levelTitle}` : "Exercice conseillé";
    $.stageResultPractice.dataset.levelId = score.recommendation?.levelId || "";
    $.stageResultPractice.dataset.skillLabel = score.recommendation?.label || "";
    $.stageResultPractice.title = score.recommendation
      ? `${score.recommendation.count} difficultés liées à ${score.recommendation.label}. Ouvrir ${score.recommendation.levelTitle}.`
      : "";
    $.stageResultCorrect.textContent = firstCorrection ? "Corriger" : "Optimiser";
    $.stageResultNext.textContent = state.levelIndex < state.levels.length - 1
      ? (score.passed ? "Niveau suivant" : "Passer")
      : "Recommencer";
    $.stageResultSheet.hidden = false;
    $.stageFrame?.classList.add("has-stage-result");
    $.checkButton.disabled = true;
    if ($.checkButtonLabel) $.checkButtonLabel.textContent = "Score affiché";
    const primaryAction = score.passed ? $.stageResultNext : $.stageResultCorrect;
    primaryAction?.focus({ preventScroll: true });
  }

  function _showResultDialog(score) {
    const level = currentLevel();
    const descriptor = scoreDescriptor(score.final);
    $.resultIcon.classList.toggle("is-warning", !score.passed);
    $.resultKicker.textContent = score.mastered
      ? "Maîtrise confirmée"
      : score.passed && score.hintUsed
        ? "Niveau validé avec aide"
        : score.passed
          ? "Niveau validé"
          : "À retravailler";
    $.resultTitle.textContent = descriptor.title;
    const deviation = score.deviation;
    const hintNote = score.hintLevel > 0
      ? ` Aide utilisée : niveau ${score.hintLevel} — ${HINT_LEVELS[score.hintLevel]?.label || "progressive"}.`
      : "";
    $.resultSummary.textContent = descriptor.verdict + hintNote;
    if ($.resultLocation) {
      $.resultLocation.hidden = false;
      $.resultLocation.classList.toggle("is-success", Boolean(deviation?.valid));
      $.resultLocation.classList.toggle("is-error", Boolean(deviation && !deviation.valid));
      if (deviation?.valid) {
        $.resultLocation.textContent = "Validation locale : le contour reste dans la zone de tolérance.";
      } else if (deviation) {
        const pixels = Number.isFinite(deviation.maxPixels) ? Math.max(1, Math.round(deviation.maxPixels)) : null;
        $.resultLocation.textContent = `Zone à corriger ${deviation.zone} : le trait ${deviation.direction}${pixels ? `, avec un écart maximal de ${pixels} px` : ""}. Le repère rouge indique l’endroit précis.`;
      } else {
        $.resultLocation.hidden = true;
      }
    }
    $.dialogScore.textContent = score.final;
    $.resultStars.textContent = `${"★ ".repeat(descriptor.stars)}${"☆ ".repeat(3 - descriptor.stars)}`.trim();
    $.resultStars.setAttribute("aria-label", `${descriptor.stars} étoile${descriptor.stars > 1 ? "s" : ""} sur 3`);
    $.dialogContour.textContent = `${score.contour} %`;
    $.dialogSilhouette.textContent = level.closed ? `${score.silhouette} %` : "—";
    $.dialogNodes.textContent = `${score.nodes} / ${level.idealNodes}`;
    if ($.focusErrorButton) {
      const hasCorrection = Array.isArray(state.correctionPlan) && state.correctionPlan.length > 0;
      $.focusErrorButton.hidden = !hasCorrection;
      $.focusErrorButton.textContent = hasCorrection ? `Voir la zone prioritaire` : "Voir la zone";
    }

    const hasNext = state.levelIndex < state.levels.length - 1;
    $.nextLevelButton.hidden = !hasNext;
    $.nextLevelButton.textContent = score.passed ? "Niveau suivant" : "Passer au suivant";
    openDialogWithFocus($.resultDialog, "#result-title");
  }

  function toggleSolution() {
    const level = currentLevel();
    if (!Array.isArray(level.solution) || level.solution.length === 0) return;
    setHintLevel((state.hintLevel + 1) % HINT_LEVELS.length, { announce: true });
  }

  function resetProgress() {
    const confirmed = window.confirm("Réinitialiser tous les scores et toutes les tentatives ? Les niveaux SVG importés seront conservés.");
    if (!confirmed) return;
    state.progress = { version: StateCodecs.PROGRESS_VERSION, levels: {}, skillErrors: {} };
    saveProgress();
    renderLevelList();
    updateScorePanel();
    showToast("Progression réinitialisée", "Les niveaux personnalisés ont été conservés.", "success");
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportResults() {
    const payload = {
      format: "bezier-lab-results",
      version: 2,
      exportedAt: new Date().toISOString(),
      vectorShadow: vectorShadowReport(),
      levels: state.levels.map((level) => ({
        id: level.id,
        title: level.title,
        custom: Boolean(level.custom),
        idealNodes: level.idealNodes,
        maxNodes: level.maxNodes,
        progress: progressFor(level.id),
      })),
    };
    const date = new Date().toISOString().slice(0, 10);
    downloadBlob(`bezier-lab-resultats-${date}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    showToast("Export créé", "Le fichier JSON contient les scores, tentatives et métriques de chaque niveau.", "success");
  }

  function workshopSvgText(markup, viewBox) {
    const safeViewBox = Array.isArray(viewBox) && viewBox.length === 4 ? viewBox : [0, 0, 1000, 700];
    return `<svg xmlns="${SVG_NS}" viewBox="${safeViewBox.join(" ")}">${markup || ""}</svg>`;
  }

  function currentCustomLevel() {
    const level = currentLevel();
    return level?.custom ? level : null;
  }

  function customLevelIndexById(levelId) {
    return state.customLevels.findIndex((level) => level.id === levelId);
  }

  function updateCustomLevelSection() {
    if (!$.customLevelSection) return;
    const level = currentCustomLevel();
    $.customLevelSection.hidden = !level || Boolean(state.authoring?.active);
    if (!level) return;
    const hasSolution = Array.isArray(level.solution) && level.solution.length > 0;
    $.customLevelState.textContent = hasSolution ? "Solution prête" : "Sans solution";
    $.customLevelState.classList.toggle("is-ready", hasSolution);
    $.customLevelNote.textContent = hasSolution
      ? `Solution experte : ${countNodes(level.solution)} nœud${countNodes(level.solution) > 1 ? "s" : ""}. Tolérance ${Math.round((level.toleranceScale || 1) * 100)} %.`
      : `Définissez les repères, la tolérance et, si nécessaire, une solution experte pour ${level.targetContours || 1} contour${(level.targetContours || 1) > 1 ? "s" : ""}.`;
  }

  function workshopRootPoint(element, localPoint) {
    const elementMatrix = element.getScreenCTM();
    const previewMatrix = $.workshopPreview?.getScreenCTM();
    if (!elementMatrix || !previewMatrix) return point(localPoint.x, localPoint.y);
    const screenPoint = new DOMPoint(localPoint.x, localPoint.y).matrixTransform(elementMatrix);
    const rootPoint = screenPoint.matrixTransform(previewMatrix.inverse());
    return point(rootPoint.x, rootPoint.y);
  }

  function workshopEventPoint(event) {
    const matrix = $.workshopPreview?.getScreenCTM();
    if (!matrix) return point(0, 0);
    const value = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return point(value.x, value.y);
  }

  function sampleWorkshopGeometry() {
    if (!state.workshop?.analysis || !$.workshopTargetLayer) return [];
    const elements = Array.from($.workshopTargetLayer.querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon"))
      .filter((element) => element.dataset.targetFillSource !== "true");
    const samples = elements.map((element, fallbackIndex) => {
      const geometryIndex = Number.isFinite(Number(element.dataset.geometryIndex))
        ? Number(element.dataset.geometryIndex)
        : fallbackIndex;
      let length = 0;
      try { length = element.getTotalLength(); } catch (_error) { length = 0; }
      const count = Math.max(40, Math.min(360, Math.round(length / 5) || 80));
      const points = [];
      if (Number.isFinite(length) && length > 0) {
        for (let index = 0; index < count; index += 1) {
          const local = element.getPointAtLength((index / Math.max(1, count - 1)) * length);
          points.push(workshopRootPoint(element, local));
        }
      }
      return { index: geometryIndex, element, length, points };
    }).sort((a, b) => a.index - b.index);
    state.workshop.geometrySamples = samples;
    return samples;
  }

  function nearestWorkshopSample(candidate) {
    const geometrySamples = state.workshop?.geometrySamples || [];
    let nearest = null;
    let minimum = Number.POSITIVE_INFINITY;
    for (const geometry of geometrySamples) {
      for (const sample of geometry.points) {
        const dx = candidate.x - sample.x;
        const dy = candidate.y - sample.y;
        const squared = dx * dx + dy * dy;
        if (squared < minimum) {
          minimum = squared;
          nearest = { point: sample, contourIndex: geometry.index, distance: Math.sqrt(squared) };
        }
      }
    }
    return nearest;
  }

  function ensureWorkshopMarkers({ reset = false } = {}) {
    const workshop = state.workshop;
    if (!workshop?.analysis) return;
    const samples = workshop.geometrySamples || [];
    const contourCount = Math.max(1, workshop.analysis.geometryCount || samples.length || 1);
    if (reset) {
      workshop.starts = [];
      workshop.ends = [];
    }
    for (let index = 0; index < contourCount; index += 1) {
      const geometry = samples.find((item) => item.index === index) || samples[index];
      if (!workshop.starts[index] && geometry?.points?.length) workshop.starts[index] = clone(geometry.points[0]);
      if (!workshop.closed && !workshop.ends[index] && geometry?.points?.length) workshop.ends[index] = clone(geometry.points[geometry.points.length - 1]);
    }
    if (workshop.closed) workshop.ends = [];
    workshop.activeContour = clamp(Number(workshop.activeContour) || 0, 0, contourCount - 1);
  }

  function workshopMarkerRadius() {
    const viewBox = state.workshop?.analysis?.viewBox || [0, 0, 1000, 700];
    return Math.max(0.001, Math.hypot(viewBox[2], viewBox[3]) * 0.009);
  }

  function workshopMarkerLabel(marker, text, radius) {
    const [viewX, viewY, viewWidth, viewHeight] = state.workshop?.analysis?.viewBox || [0, 0, 1000, 700];
    const fontSize = radius * 2.15;
    const offset = radius * 2.2;
    const margin = radius * 1.2;
    const estimatedWidth = fontSize * Math.max(1.25, text.length * 0.72);
    const minX = viewX + margin;
    const maxX = viewX + viewWidth - margin;
    const minY = viewY + margin + fontSize * 0.55;
    const maxY = viewY + viewHeight - margin - fontSize * 0.55;

    let anchor = "start";
    let x = marker.x + offset;
    if (x + estimatedWidth > maxX) {
      anchor = "end";
      x = marker.x - offset;
    }
    if (anchor === "start") x = clamp(x, minX, Math.max(minX, maxX - estimatedWidth));
    else x = clamp(x, Math.min(maxX, minX + estimatedWidth), maxX);

    let y = marker.y - offset;
    if (y < minY) y = marker.y + offset;
    if (y > maxY) y = marker.y - offset;
    y = clamp(y, minY, maxY);

    const label = createSvg("text", {
      x,
      y,
      class: "workshop-marker-label",
      "text-anchor": anchor,
      "font-size": fontSize,
      "stroke-width": fontSize * 0.34,
    });
    label.textContent = text;
    return label;
  }

  function renderWorkshopMarkers() {
    if (!$.workshopMarkerLayer || !state.workshop?.analysis) return;
    $.workshopMarkerLayer.replaceChildren();
    const workshop = state.workshop;
    const radius = workshopMarkerRadius();
    const contourCount = Math.max(1, workshop.analysis.geometryCount || 1);
    for (let index = 0; index < contourCount; index += 1) {
      const start = workshop.starts[index];
      if (start) {
        const halo = createSvg("circle", { cx: start.x, cy: start.y, r: radius * 1.9, class: "workshop-marker-halo" });
        const dot = createSvg("circle", { cx: start.x, cy: start.y, r: radius * 0.65, class: "workshop-marker-dot" });
        const label = workshopMarkerLabel(start, `D${index + 1}`, radius);
        $.workshopMarkerLayer.append(halo, dot, label);
      }
      const end = !workshop.closed ? workshop.ends[index] : null;
      if (end) {
        const halo = createSvg("circle", { cx: end.x, cy: end.y, r: radius * 1.9, class: "workshop-marker-halo is-end" });
        const dot = createSvg("circle", { cx: end.x, cy: end.y, r: radius * 0.65, class: "workshop-marker-dot is-end" });
        const label = workshopMarkerLabel(end, `F${index + 1}`, radius);
        $.workshopMarkerLayer.append(halo, dot, label);
      }
    }

    $.workshopTargetLayer.querySelectorAll(".target-geometry").forEach((element, fallbackIndex) => {
      const index = Number.isFinite(Number(element.dataset.geometryIndex)) ? Number(element.dataset.geometryIndex) : fallbackIndex;
      element.classList.toggle("is-active-contour", index === workshop.activeContour);
    });

    const selected = workshop.markerMode === "end" && !workshop.closed
      ? workshop.ends[workshop.activeContour]
      : workshop.starts[workshop.activeContour];
    $.workshopMarkerCoordinates.textContent = selected
      ? `${round(selected.x, 1)}, ${round(selected.y, 1)}`
      : "—";
    $.workshopMarkerInstruction.textContent = workshop.closed
      ? `Contour ${workshop.activeContour + 1} : placez le départ ; la fermeture reviendra sur ce même repère.`
      : `Contour ${workshop.activeContour + 1} : placez le repère ${workshop.markerMode === "end" ? "Fin" : "Départ"} directement sur la ligne.`;
  }

  function renderWorkshopContourList() {
    if (!$.workshopContourList) return;
    $.workshopContourList.replaceChildren();
    const workshop = state.workshop;
    if (!workshop?.analysis) return;
    const count = Math.max(1, workshop.analysis.geometryCount || 1);
    for (let index = 0; index < count; index += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "workshop-contour-button";
      button.classList.toggle("is-active", index === workshop.activeContour);
      button.textContent = String(index + 1).padStart(2, "0");
      button.title = `Contour ${index + 1}`;
      button.addEventListener("click", () => {
        workshop.activeContour = index;
        renderWorkshopContourList();
        renderWorkshopMarkers();
      });
      $.workshopContourList.appendChild(button);
    }
    $.workshopContourHelp.textContent = count > 1
      ? `${count} contours seront dessinés dans cet ordre.`
      : "Un seul contour détecté.";
  }

  function workshopGeometryElements(root = $.workshopTargetLayer) {
    return Array.from(root?.querySelectorAll?.("path,circle,ellipse,rect,line,polyline,polygon") || [])
      .filter((element) => element.dataset.targetFillSource !== "true");
  }

  function setWorkshopConstructiveStatus(message, tone = "") {
    if (!$.workshopConstructiveStatus) return;
    $.workshopConstructiveStatus.textContent = message;
    $.workshopConstructiveStatus.classList.toggle("is-error", tone === "error");
    $.workshopConstructiveStatus.classList.toggle("is-success", tone === "success");
  }

  function renderWorkshopConstructiveOverlay() {
    if (!$.workshopConstructiveLayer) return;
    $.workshopConstructiveLayer.replaceChildren();
    const constructive = state.workshop?.constructive;
    const preview = constructive?.preview;
    if (preview?.regions?.length) preview.regions.forEach((region) => {
      $.workshopConstructiveLayer.appendChild(createSvg("path", {
        d: region.pathData,
        class: "workshop-constructive-preview-path",
        "fill-rule": "evenodd",
      }));
    });
    const offsetPreview = constructive?.offsetPreview;
    if (!offsetPreview?.regions?.length || !$.workshopOffsetSafety?.checked) return;
    offsetPreview.regions.forEach((region) => {
      $.workshopConstructiveLayer.appendChild(createSvg("path", {
        d: region.pathData,
        class: `workshop-offset-preview-path${offsetPreview.open ? " is-open" : ""}`,
        "fill-rule": "evenodd",
      }));
    });
  }

  function cancelWorkshopConstructivePreview(message = "Aperçu annulé.") {
    const constructive = state.workshop?.constructive;
    if (!constructive) return false;
    constructive.preview = null;
    renderWorkshopConstructiveOverlay();
    setWorkshopConstructiveStatus(message);
    renderWorkshopConstructiveControls();
    return true;
  }

  function renderWorkshopConstructiveControls() {
    const workshop = state.workshop;
    const constructive = workshop?.constructive;
    if (!constructive || !$.workshopOperandA || !$.workshopOperandB) return;
    const count = workshop.analysis ? workshopGeometryElements().length : 0;
    const optionsSignature = Array.from({ length: count }, (_, index) => `${index}:${index + 1}`).join("|");
    if (constructive.optionsSignature !== optionsSignature) {
      constructive.optionsSignature = optionsSignature;
      for (const select of [$.workshopOperandA, $.workshopOperandB]) {
        select.replaceChildren();
        for (let index = 0; index < count; index += 1) {
          const option = document.createElement("option");
          option.value = String(index);
          option.textContent = `Forme ${String(index + 1).padStart(2, "0")}`;
          select.appendChild(option);
        }
      }
      constructive.a = clamp(Number(constructive.a) || 0, 0, Math.max(0, count - 1));
      constructive.b = clamp(Number.isFinite(Number(constructive.b)) ? Number(constructive.b) : 1, 0, Math.max(0, count - 1));
    }
    $.workshopOperandA.value = String(constructive.a);
    $.workshopOperandB.value = String(constructive.b);
    const available = count >= 2;
    const distinct = available && constructive.a !== constructive.b;
    $.workshopOperandA.disabled = !available || constructive.busy;
    $.workshopOperandB.disabled = !available || constructive.busy;
    $.workshopSwapOperands.disabled = !distinct || constructive.busy;
    $.workshopConstructiveSelect.disabled = !available || constructive.busy;
    $.workshopConstructiveSelect.setAttribute("aria-pressed", String(Boolean(constructive.selecting)));
    $.workshopConstructiveSelect.textContent = constructive.selecting
      ? `Choisir ${constructive.selectionSlot} sur l’aperçu`
      : "Sélectionner sur l’aperçu";
    $.workshopOperandOrder.textContent = distinct
      ? `Ordre : A = forme ${constructive.a + 1}, B = forme ${constructive.b + 1}. La soustraction calcule A − B.`
      : available ? "A et B doivent désigner deux formes distinctes." : "Importez au moins deux formes pour utiliser les booléens.";
    $.workshopOperationButtons.forEach((button) => {
      const active = button.dataset.workshopOperation === constructive.operation;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = !available || constructive.busy;
    });
    $.workshopConstructivePreview.disabled = !distinct || constructive.busy;
    $.workshopConstructiveApply.disabled = !constructive.preview?.regions?.length || constructive.preview.revision !== constructive.revision || constructive.busy;
    $.workshopConstructiveCancel.disabled = !constructive.preview || constructive.busy;
    $.workshopConstructiveUndo.disabled = !constructive.history.length || constructive.busy;
    $.workshopConstructiveCard?.setAttribute("aria-busy", String(Boolean(constructive.busy)));
    workshopGeometryElements().forEach((element, index) => {
      element.classList.toggle("is-operand-a", index === constructive.a);
      element.classList.toggle("is-operand-b", index === constructive.b);
    });
    renderWorkshopConstructiveOverlay();
    renderWorkshopOffsetControls();
  }

  function setWorkshopOffsetStatus(message, tone = "") {
    if (!$.workshopOffsetStatus) return;
    $.workshopOffsetStatus.textContent = message;
    $.workshopOffsetStatus.classList.toggle("is-error", tone === "error");
    $.workshopOffsetStatus.classList.toggle("is-success", tone === "success");
  }

  function renderWorkshopOffsetControls() {
    const workshop = state.workshop;
    const constructive = workshop?.constructive;
    if (!constructive || !$.workshopOffsetOperand) return;
    const operands = workshop.analysis ? workshopOffsetOperands() : [];
    const count = operands.length;
    const signature = operands.map((operand, index) => `${index}:${operand.contourCount}`).join("|");
    if (constructive.offsetOptionsSignature !== signature) {
      constructive.offsetOptionsSignature = signature;
      $.workshopOffsetOperand.replaceChildren();
      for (let index = 0; index < count; index += 1) {
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = operands[index].contourCount > 1
          ? `Forme composée ${String(index + 1).padStart(2, "0")} · ${operands[index].contourCount} contours`
          : `Forme ${String(index + 1).padStart(2, "0")}`;
        $.workshopOffsetOperand.appendChild(option);
      }
      constructive.offsetOperand = clamp(Number(constructive.offsetOperand) || 0, 0, Math.max(0, count - 1));
    }
    const distanceValue = clamp(Number($.workshopOffsetDistance?.value) || 0, -80, 80);
    $.workshopOffsetOutput.textContent = `${distanceValue > 0 ? "+" : ""}${distanceValue}`;
    $.workshopOffsetOperand.value = String(constructive.offsetOperand);
    $.workshopOffsetOperand.disabled = count < 1 || constructive.busy;
    $.workshopOffsetDistance.disabled = count < 1 || constructive.busy;
    $.workshopOffsetSafety.disabled = count < 1 || constructive.busy;
    $.workshopOffsetPreview.disabled = count < 1 || Math.abs(distanceValue) < 1e-8 || constructive.busy;
    $.workshopOffsetApply.disabled = !constructive.offsetPreview?.regions?.length || constructive.offsetPreview.open
      || constructive.offsetPreview.revision !== constructive.revision || constructive.busy;
    $.workshopOffsetCancel.disabled = !constructive.offsetPreview || constructive.busy;
    $.workshopOffsetUndo.disabled = !constructive.history.length || constructive.busy;
    $.workshopOffsetCard?.setAttribute("aria-busy", String(Boolean(constructive.busy)));
    renderWorkshopConstructiveOverlay();
  }

  function workshopOffsetOperands() {
    const operands = [];
    const seenGroups = new Set();
    workshopGeometryElements().forEach((element) => {
      const compoundGroup = element.closest?.('g[data-compound-path="true"]');
      if (compoundGroup) {
        if (seenGroups.has(compoundGroup)) return;
        seenGroups.add(compoundGroup);
        const source = compoundGroup.querySelector('[data-target-fill-source="true"]');
        const contourCount = compoundGroup.querySelectorAll(':scope > path:not([data-target-fill-source="true"])').length;
        if (source) operands.push({ element: source, contourCount: Math.max(1, contourCount) });
        return;
      }
      operands.push({ element, contourCount: 1 });
    });
    return operands;
  }

  function packWorkshopOffsetOperand(index) {
    const element = workshopOffsetOperands()[index]?.element;
    if (!element || element.localName?.toLowerCase() !== "path") {
      throw new Error(`La forme ${index + 1} doit être un chemin SVG pour le décalage.`);
    }
    const flattened = GeometryCore.flattenPathData(element.getAttribute("d") || "", { tolerance: .35 });
    const transformed = flattened.map((subpath) => ({
      closed: subpath.closed,
      points: subpath.points.map((vertex) => workshopRootPoint(element, vertex)),
    }));
    const normalized = GeometryCore.normalizeContours(transformed);
    if (normalized.rejected.length || (normalized.contours.length && normalized.openContours.length)) {
      throw new Error("Le chemin mélange des contours ouverts, fermés ou ambigus.");
    }
    if (normalized.openContours.length === 1 && !normalized.contours.length) {
      return { open: true, contours: [window.BezierGeometry.packContour(normalized.openContours[0].points, { closed: false })] };
    }
    if (!normalized.openContours.length && normalized.contours.length) {
      return {
        open: false,
        contours: normalized.contours.map((contour) => window.BezierGeometry.packContour(contour.points, { closed: true })),
      };
    }
    throw new Error("Le chemin ne contient aucun contour décalable.");
  }

  async function previewWorkshopOffset() {
    const workshop = state.workshop;
    const constructive = workshop?.constructive;
    if (!constructive || constructive.busy) return null;
    const distanceValue = clamp(Number($.workshopOffsetDistance.value) || 0, -80, 80);
    if (Math.abs(distanceValue) < 1e-8) return null;
    constructive.busy = true;
    constructive.preview = null;
    constructive.offsetPreview = null;
    const revision = constructive.revision;
    setWorkshopOffsetStatus(`Calcul de la marge ${distanceValue > 0 ? "+" : ""}${distanceValue}…`);
    renderWorkshopConstructiveControls();
    try {
      const packed = packWorkshopOffsetOperand(constructive.offsetOperand);
      // Cavalier applique un offset positif vers l’intérieur d’un contour CCW.
      // L’interface expose la convention pédagogique inverse : positif = extérieur.
      const engineDistance = packed.open ? distanceValue : -distanceValue;
      const result = packed.open
        ? await constructive.worker.runLatest("workshop-offset", "open-offset", { contour: packed.contours[0], distance: engineDistance })
        : await constructive.worker.runLatest("workshop-offset", "offset", { contours: packed.contours, distance: engineDistance });
      if (!state.workshop || state.workshop.constructive !== constructive || revision !== constructive.revision) return null;
      const regions = packed.open
        ? (result.contours || []).map((contour, index) => ({ index, pathData: window.BezierGeometry.packedContourToPathData(contour), holes: 0 }))
        : window.BezierGeometry.workerBooleanResultToRegions(result);
      constructive.offsetPreview = {
        operand: constructive.offsetOperand,
        distance: distanceValue,
        revision,
        open: packed.open,
        regions,
      };
      if (!regions.length) setWorkshopOffsetStatus("La région disparaît à cette distance. Réduisez le retrait pour retrouver un résultat.", "error");
      else if (packed.open) setWorkshopOffsetStatus(`${regions.length} parallèle${regions.length > 1 ? "s" : ""} en aperçu uniquement ; aucune extrémité ou jointure de trait n’est synthétisée.`, "success");
      else setWorkshopOffsetStatus(`${regions.length} région${regions.length > 1 ? "s" : ""} décalée${regions.length > 1 ? "s" : ""}. La source reste visible comme zone de sécurité.`, "success");
      return clone(constructive.offsetPreview);
    } catch (error) {
      if (error?.name !== "AbortError") setWorkshopOffsetStatus(`Décalage impossible : ${error.message}`, "error");
      return null;
    } finally {
      if (state.workshop?.constructive === constructive && revision === constructive.revision) {
        constructive.busy = false;
        renderWorkshopConstructiveControls();
      }
    }
  }

  function cancelWorkshopOffsetPreview(message = "Aperçu de marge annulé.") {
    const constructive = state.workshop?.constructive;
    if (!constructive) return false;
    constructive.offsetPreview = null;
    setWorkshopOffsetStatus(message);
    renderWorkshopConstructiveControls();
    return true;
  }

  function applyWorkshopOffsetPreview() {
    const workshop = state.workshop;
    const constructive = workshop?.constructive;
    const preview = constructive?.offsetPreview;
    if (!preview?.regions?.length || preview.open || preview.revision !== constructive.revision || constructive.busy) return false;
    try {
      const container = document.createElementNS(SVG_NS, "svg");
      container.innerHTML = workshop.analysis.markup;
      preview.regions.forEach((region, index) => {
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", region.pathData);
        path.setAttribute("fill-rule", "evenodd");
        path.setAttribute("aria-label", `Décalage ${preview.distance > 0 ? "+" : ""}${preview.distance} · région ${index + 1}`);
        container.appendChild(path);
      });
      const nextAnalysis = sanitizeSvg(workshopSvgText(container.innerHTML, workshop.analysis.viewBox));
      const expectedCount = workshop.analysis.geometryCount
        + preview.regions.reduce((sum, region) => sum + 1 + (Number(region.holes) || 0), 0);
      if (nextAnalysis.geometryCount !== expectedCount) throw new Error("La nouvelle géométrie ne conserve pas toutes les régions d’offset.");
      constructive.history.push({ analysis: clone(workshop.analysis), starts: clone(workshop.starts), ends: clone(workshop.ends) });
      if (constructive.history.length > 50) constructive.history.shift();
      workshop.analysis = nextAnalysis;
      workshop.starts = [];
      workshop.ends = [];
      workshop.geometrySamples = [];
      constructive.offsetPreview = null;
      constructive.revision += 1;
      constructive.optionsSignature = "";
      constructive.offsetOptionsSignature = "";
      renderWorkshopPreview();
      setWorkshopOffsetStatus(`Décalage ${preview.distance > 0 ? "+" : ""}${preview.distance} créé comme géométrie distincte et annulable.`, "success");
      renderWorkshopConstructiveControls();
      return true;
    } catch (error) {
      setWorkshopOffsetStatus(`Création refusée sans modifier le document : ${error.message}`, "error");
      return false;
    }
  }

  function setWorkshopOperands(a, b) {
    const constructive = state.workshop?.constructive;
    const count = workshopGeometryElements().length;
    if (!constructive || count < 2) return false;
    constructive.a = clamp(Math.trunc(Number(a) || 0), 0, count - 1);
    constructive.b = clamp(Math.trunc(Number(b) || 0), 0, count - 1);
    constructive.preview = null;
    constructive.offsetPreview = null;
    setWorkshopConstructiveStatus(constructive.a === constructive.b
      ? "A et B doivent être distinctes."
      : `Formes ${constructive.a + 1} et ${constructive.b + 1} sélectionnées.`);
    renderWorkshopConstructiveControls();
    return constructive.a !== constructive.b;
  }

  function setWorkshopBooleanOperation(operation) {
    const constructive = state.workshop?.constructive;
    if (!constructive || !new Set(["or", "and", "not", "xor"]).has(operation)) return false;
    constructive.operation = operation;
    constructive.preview = null;
    constructive.offsetPreview = null;
    setWorkshopConstructiveStatus(`Opération ${ { or: "Union", and: "Intersection", not: "A − B", xor: "Exclusion" }[operation] } sélectionnée.`);
    renderWorkshopConstructiveControls();
    return true;
  }

  function packWorkshopOperand(index) {
    const element = workshopGeometryElements()[index];
    if (!element || element.localName?.toLowerCase() !== "path") {
      throw new Error(`La forme ${index + 1} doit être un chemin SVG pour cette opération.`);
    }
    const pathData = element.getAttribute("d") || "";
    const flattened = GeometryCore.flattenPathData(pathData, { tolerance: .35 });
    const transformed = flattened.map((subpath) => ({
      closed: subpath.closed,
      points: subpath.points.map((vertex) => workshopRootPoint(element, vertex)),
    }));
    const normalized = GeometryCore.normalizeContours(transformed);
    if (normalized.openContours.length || normalized.rejected.length || normalized.contours.length !== 1 || normalized.contours[0].role !== "exterior") {
      throw new Error(`La forme ${index + 1} doit contenir un seul contour fermé, sans trou ni ambiguïté.`);
    }
    return window.BezierGeometry.packContour(normalized.contours[0].points, { closed: true });
  }

  async function previewWorkshopBoolean() {
    const workshop = state.workshop;
    const constructive = workshop?.constructive;
    if (!constructive || constructive.a === constructive.b || constructive.busy) return null;
    constructive.busy = true;
    constructive.preview = null;
    constructive.offsetPreview = null;
    const revision = constructive.revision;
    setWorkshopConstructiveStatus("Calcul de l’aperçu…");
    renderWorkshopConstructiveControls();
    try {
      const a = packWorkshopOperand(constructive.a);
      const b = packWorkshopOperand(constructive.b);
      const result = await constructive.worker.runLatest("workshop-boolean", "boolean", {
        a,
        b,
        booleanOperation: constructive.operation,
      });
      if (!state.workshop || state.workshop.constructive !== constructive || revision !== constructive.revision) return null;
      const regions = window.BezierGeometry.workerBooleanResultToRegions(result);
      constructive.preview = {
        operation: constructive.operation,
        a: constructive.a,
        b: constructive.b,
        revision,
        resultInfo: result.resultInfo,
        regions,
      };
      if (!regions.length) setWorkshopConstructiveStatus("Résultat vide : aucune région ne sera appliquée.", "error");
      else setWorkshopConstructiveStatus(`${regions.length} région${regions.length > 1 ? "s" : ""} produite${regions.length > 1 ? "s" : ""}. Vérifiez l’aperçu avant d’appliquer.`, "success");
      return clone(constructive.preview);
    } catch (error) {
      if (error?.name !== "AbortError") setWorkshopConstructiveStatus(`Aperçu impossible : ${error.message}`, "error");
      return null;
    } finally {
      if (state.workshop?.constructive === constructive && revision === constructive.revision) {
        constructive.busy = false;
        renderWorkshopConstructiveControls();
      }
    }
  }

  function applyWorkshopBooleanPreview() {
    const workshop = state.workshop;
    const constructive = workshop?.constructive;
    const preview = constructive?.preview;
    if (!preview?.regions?.length || preview.revision !== constructive.revision || constructive.busy) return false;
    try {
      const container = document.createElementNS(SVG_NS, "svg");
      container.innerHTML = workshop.analysis.markup;
      const geometries = workshopGeometryElements(container);
      const indexes = [preview.a, preview.b].sort((a, b) => b - a);
      for (const index of indexes) {
        if (!geometries[index]) throw new Error(`La forme ${index + 1} n’existe plus.`);
        geometries[index].remove();
      }
      preview.regions.forEach((region, index) => {
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", region.pathData);
        path.setAttribute("fill-rule", "evenodd");
        path.setAttribute("aria-label", `Résultat ${ { or: "union", and: "intersection", not: "soustraction", xor: "exclusion" }[preview.operation] } · région ${index + 1}`);
        container.appendChild(path);
      });
      const nextAnalysis = sanitizeSvg(workshopSvgText(container.innerHTML, workshop.analysis.viewBox));
      const expectedCount = geometries.length - 2
        + preview.regions.reduce((sum, region) => sum + 1 + (Number(region.holes) || 0), 0);
      if (nextAnalysis.geometryCount !== expectedCount) throw new Error("Le résultat importable ne conserve pas toutes les régions attendues.");
      constructive.history.push({
        analysis: clone(workshop.analysis),
        starts: clone(workshop.starts),
        ends: clone(workshop.ends),
      });
      if (constructive.history.length > 50) constructive.history.shift();
      workshop.analysis = nextAnalysis;
      workshop.starts = [];
      workshop.ends = [];
      workshop.geometrySamples = [];
      constructive.preview = null;
      constructive.offsetPreview = null;
      constructive.revision += 1;
      constructive.a = 0;
      constructive.b = Math.min(1, Math.max(0, nextAnalysis.geometryCount - 1));
      constructive.optionsSignature = "";
      constructive.offsetOptionsSignature = "";
      renderWorkshopPreview();
      setWorkshopConstructiveStatus(`${preview.regions.length} région${preview.regions.length > 1 ? "s" : ""} appliquée${preview.regions.length > 1 ? "s" : ""}. L’application peut être annulée.`, "success");
      renderWorkshopConstructiveControls();
      return true;
    } catch (error) {
      setWorkshopConstructiveStatus(`Application refusée sans modifier le document : ${error.message}`, "error");
      return false;
    }
  }

  function undoWorkshopBooleanApplication() {
    const workshop = state.workshop;
    const constructive = workshop?.constructive;
    const previous = constructive?.history.pop();
    if (!previous || constructive.busy) return false;
    workshop.analysis = previous.analysis;
    workshop.starts = previous.starts;
    workshop.ends = previous.ends;
    workshop.geometrySamples = [];
    constructive.preview = null;
    constructive.offsetPreview = null;
    constructive.revision += 1;
    constructive.a = 0;
    constructive.b = Math.min(1, Math.max(0, workshop.analysis.geometryCount - 1));
    constructive.optionsSignature = "";
    constructive.offsetOptionsSignature = "";
    renderWorkshopPreview();
    setWorkshopConstructiveStatus("Application annulée : les formes A et B sont restaurées.", "success");
    setWorkshopOffsetStatus("Création annulée : la géométrie précédente est restaurée.", "success");
    renderWorkshopConstructiveControls();
    return true;
  }

  function workshopToleranceLabel(value) {
    const ratio = Number(value) || 1;
    const label = ratio < 0.86 ? "Strict" : ratio > 1.16 ? "Souple" : "Standard";
    return `${label} · ${Math.round(ratio * 100)} %`;
  }

  function syncWorkshopRules() {
    if (!state.workshop) return;
    state.workshop.closed = Boolean($.workshopClosed.checked);
    if (state.workshop.closed) {
      state.workshop.ends = [];
      state.workshop.markerMode = "start";
    } else {
      ensureWorkshopMarkers();
    }
    $.workshopEndModeButton.disabled = state.workshop.closed;
    $.workshopReverseButton.disabled = state.workshop.closed;
    $.workshopMarkerModeButtons.forEach((button) => {
      const active = button.dataset.workshopMarkerMode === state.workshop.markerMode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const ideal = clamp(Math.round(Number($.workshopIdeal.value) || state.workshop.analysis?.estimatedNodes || 2), 2, 160);
    const maximum = clamp(Math.round(Number($.workshopMax.value) || ideal), ideal, 200);
    $.workshopIdeal.value = String(ideal);
    $.workshopMax.value = String(maximum);
    $.workshopToleranceOutput.textContent = workshopToleranceLabel($.workshopTolerance.value);
    renderWorkshopMarkers();
    updateWorkshopValidity();
  }

  function updateWorkshopSteps() {
    const workshop = state.workshop;
    const analysis = workshop?.analysis;
    const contourCount = analysis ? Math.max(1, analysis.geometryCount || 1) : 0;
    const startsReady = Boolean(analysis) && Array.from({ length: contourCount }, (_, index) => workshop.starts[index]).every((value) => value && Number.isFinite(value.x) && Number.isFinite(value.y));
    const endsReady = !analysis || workshop.closed || Array.from({ length: contourCount }, (_, index) => workshop.ends[index]).every((value) => value && Number.isFinite(value.x) && Number.isFinite(value.y));
    const rulesReady = Boolean(analysis && $.workshopTitle.value.trim() && Number($.workshopIdeal.value) >= 2 && Number($.workshopMax.value) >= Number($.workshopIdeal.value));
    const solutionReady = Array.isArray(workshop?.solution) && workshop.solution.length > 0;

    let activeStep = "source";
    if (analysis && (!startsReady || !endsReady)) activeStep = "markers";
    else if (analysis && !rulesReady) activeStep = "rules";
    else if (analysis) activeStep = "solution";

    const complete = {
      source: Boolean(analysis),
      markers: Boolean(analysis && startsReady && endsReady),
      rules: Boolean(analysis && startsReady && endsReady && rulesReady),
      solution: solutionReady,
    };
    $.workshopSteps.forEach((step) => {
      const id = step.dataset.workshopStep;
      step.classList.toggle("is-active", id === activeStep);
      step.classList.toggle("is-complete", Boolean(complete[id]));
      if (id === activeStep) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    });
  }

  function updateWorkshopValidity() {
    const workshop = state.workshop;
    const hasSource = Boolean(workshop?.analysis);
    const contourCount = hasSource ? Math.max(1, workshop.analysis.geometryCount || 1) : 0;
    const startsReady = hasSource && Array.from({ length: contourCount }, (_, index) => workshop.starts[index]).every((value) => value && Number.isFinite(value.x) && Number.isFinite(value.y));
    const endsReady = !hasSource || workshop.closed || Array.from({ length: contourCount }, (_, index) => workshop.ends[index]).every((value) => value && Number.isFinite(value.x) && Number.isFinite(value.y));
    const titleReady = Boolean($.workshopTitle.value.trim());
    const valid = hasSource && startsReady && endsReady && titleReady;
    const saving = Boolean(workshop?.saving);
    $.workshopSaveButton.disabled = !valid || saving;
    $.workshopRecordButton.disabled = !valid || saving;
    $.workshopForm?.setAttribute("aria-busy", String(saving));
    updateWorkshopSteps();
    return valid;
  }

  function renderWorkshopDiagnostics() {
    $.workshopDiagnostics.replaceChildren();
    const analysis = state.workshop?.analysis;
    if (!analysis) {
      const paragraph = document.createElement("p");
      paragraph.textContent = "Aucun fichier chargé.";
      $.workshopDiagnostics.appendChild(paragraph);
      $.workshopGeometryCount.textContent = "0 contour";
      return;
    }
    $.workshopGeometryCount.textContent = `${analysis.geometryCount} contour${analysis.geometryCount > 1 ? "s" : ""}`;
    analysis.diagnostics.forEach((diagnostic) => {
      const item = document.createElement("div");
      item.className = `diagnostic-message ${diagnostic.type === "warning" ? "is-warning" : diagnostic.type === "error" ? "is-error" : ""}`.trim();
      item.textContent = diagnostic.text;
      $.workshopDiagnostics.appendChild(item);
    });
    const workshopPaths = Array.from($.workshopTargetLayer.querySelectorAll("path"))
      .filter((element) => element.dataset.targetFillSource !== "true")
      .map((element) => element.getAttribute("d") || "")
      .filter(Boolean);
    let health = null;
    if (workshopPaths.length && GeometryCore?.diagnoseContours) {
      try {
        const reports = workshopPaths.map((pathData) => GeometryCore.diagnoseContours(
          GeometryCore.flattenPathData(pathData, { tolerance: .35 }),
          { expectedClosed: state.workshop.closed },
        ));
        let intersectionOffset = 0;
        health = { issues: [], intersections: [] };
        reports.forEach((report, pathIndex) => {
          health.issues.push(...report.issues.map((issue) => ({
            ...issue,
            id: `workshop:${pathIndex}:${issue.id}`,
            path: pathIndex,
            ...(Number.isInteger(issue.intersection) ? { intersection: issue.intersection + intersectionOffset } : {}),
          })));
          health.intersections.push(...report.intersections.map((intersection) => ({ ...intersection, path: pathIndex })));
          intersectionOffset += report.intersections.length;
        });
      } catch (_error) {
        health = null;
      }
    }
    state.workshop.healthReport = health;
    if (health) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "button button-quiet button-full workshop-health-toggle";
      toggle.setAttribute("aria-pressed", String(Boolean(state.workshop.healthVisible)));
      toggle.textContent = state.workshop.healthVisible ? "Masquer la santé du tracé" : "Afficher la santé du tracé";
      toggle.addEventListener("click", () => {
        state.workshop.healthVisible = !state.workshop.healthVisible;
        renderWorkshopDiagnostics();
      });
      $.workshopDiagnostics.appendChild(toggle);
      health.issues.slice(0, 8).forEach((issue) => {
        const item = document.createElement(issue.code === "self-intersection" ? "button" : "div");
        if (item instanceof HTMLButtonElement) item.type = "button";
        item.className = `diagnostic-message is-${issue.severity}`;
        item.textContent = `${issue.message} ${issue.recommendation}`;
        if (issue.code === "self-intersection") {
          item.addEventListener("click", () => {
            state.workshop.activeHealthIntersection = issue.intersection;
            renderWorkshopHealthOverlay();
            $.workshopPreview.focus({ preventScroll: true });
          });
        }
        $.workshopDiagnostics.appendChild(item);
      });
    }
    renderWorkshopHealthOverlay();
  }

  function renderWorkshopHealthOverlay() {
    if (!$.workshopPreview || !$.workshopMarkerLayer) return;
    let layer = $.workshopPreview.querySelector("#workshop-health-layer");
    if (!layer) {
      layer = createSvg("g", { id: "workshop-health-layer", "aria-hidden": "true" });
      $.workshopPreview.insertBefore(layer, $.workshopMarkerLayer);
    }
    layer.replaceChildren();
    const report = state.workshop?.healthReport;
    if (!state.workshop?.healthVisible || !report) return;
    report.intersections.forEach((intersection, index) => {
      const active = state.workshop.activeHealthIntersection === index;
      layer.append(
        createSvg("circle", { cx: intersection.point.x, cy: intersection.point.y, r: active ? 18 : 12, class: "health-intersection-ring" }),
        createSvg("circle", { cx: intersection.point.x, cy: intersection.point.y, r: 4.5, class: "health-intersection" }),
      );
    });
  }

  function renderWorkshopPreview() {
    const workshop = state.workshop;
    const analysis = workshop?.analysis;
    $.workshopTargetLayer.replaceChildren();
    $.workshopConstructiveLayer?.replaceChildren();
    $.workshopMarkerLayer.replaceChildren();
    $.workshopEmpty.hidden = Boolean(analysis);
    if (!analysis) {
      $.workshopPreview.setAttribute("viewBox", "0 0 1000 700");
      $.workshopPreview.querySelector(".workshop-preview-background")?.setAttribute("width", "1000");
      $.workshopPreview.querySelector(".workshop-preview-background")?.setAttribute("height", "700");
      renderWorkshopContourList();
      renderWorkshopDiagnostics();
      renderWorkshopConstructiveControls();
      updateWorkshopValidity();
      return;
    }

    const [x, y, width, height] = analysis.viewBox;
    $.workshopPreview.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
    const background = $.workshopPreview.querySelector(".workshop-preview-background");
    if (background) {
      background.setAttribute("x", String(x));
      background.setAttribute("y", String(y));
      background.setAttribute("width", String(width));
      background.setAttribute("height", String(height));
    }
    $.workshopTargetLayer.innerHTML = analysis.markup;
    $.workshopTargetLayer.querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon").forEach((element, index) => {
      element.classList.add("target-geometry");
      if (!element.dataset.geometryIndex) element.dataset.geometryIndex = String(index);
      element.setAttribute("vector-effect", "non-scaling-stroke");
    });
    renderWorkshopConstructiveControls();
    renderWorkshopDiagnostics();
    window.requestAnimationFrame(() => {
      sampleWorkshopGeometry();
      ensureWorkshopMarkers();
      renderWorkshopContourList();
      renderWorkshopMarkers();
      updateWorkshopValidity();
    });
  }

  function resetWorkshopFields() {
    $.workshopTitle.value = "";
    $.workshopSkill.value = "SVG personnalisé";
    $.workshopDescription.value = "";
    $.workshopInstruction.value = "Reproduisez le contour avec le moins de nœuds possible.";
    $.workshopClosed.checked = true;
    $.workshopIdeal.value = "4";
    $.workshopMax.value = "6";
    $.workshopPassScore.value = "68";
    $.workshopTolerance.value = "1";
    $.workshopProfile.value = "bezier-game";
    $.workshopSolutionState.textContent = "Non enregistrée";
    $.workshopSolutionState.classList.remove("is-ready");
    $.workshopSolutionNote.textContent = "Une solution active l’indice visuel, fixe les extrémités exactes et définit le nombre idéal de nœuds.";
    $.workshopSaveButton.textContent = "Créer le niveau";
    $.workshopRecordButton.querySelector("span").textContent = "Créer puis enregistrer la solution";
    $.workshopDeleteButton.hidden = true;
  }

  let workshopConstructiveEventsBound = false;

  function bindWorkshopConstructiveEvents() {
    if (workshopConstructiveEventsBound || !$.workshopConstructiveSelect) return;
    workshopConstructiveEventsBound = true;
    $.workshopConstructiveSelect.addEventListener("click", () => {
      const constructive = state.workshop?.constructive;
      if (!constructive) return;
      constructive.selecting = !constructive.selecting;
      constructive.selectionSlot = "A";
      setWorkshopConstructiveStatus(constructive.selecting ? "Cliquez une forme pour A, puis une forme pour B." : "Sélection sur l’aperçu désactivée.");
      renderWorkshopConstructiveControls();
    });
    $.workshopOperandA.addEventListener("change", () => setWorkshopOperands($.workshopOperandA.value, $.workshopOperandB.value));
    $.workshopOperandB.addEventListener("change", () => setWorkshopOperands($.workshopOperandA.value, $.workshopOperandB.value));
    $.workshopSwapOperands.addEventListener("click", () => {
      const constructive = state.workshop?.constructive;
      if (!constructive) return;
      setWorkshopOperands(constructive.b, constructive.a);
    });
    $.workshopOperationButtons.forEach((button) => button.addEventListener("click", () => setWorkshopBooleanOperation(button.dataset.workshopOperation)));
    $.workshopConstructivePreview.addEventListener("click", previewWorkshopBoolean);
    $.workshopConstructiveApply.addEventListener("click", applyWorkshopBooleanPreview);
    $.workshopConstructiveCancel.addEventListener("click", () => cancelWorkshopConstructivePreview());
    $.workshopConstructiveUndo.addEventListener("click", undoWorkshopBooleanApplication);
    $.workshopOffsetOperand.addEventListener("change", () => {
      const constructive = state.workshop?.constructive;
      if (!constructive) return;
      constructive.offsetOperand = clamp(Math.trunc(Number($.workshopOffsetOperand.value) || 0), 0, Math.max(0, workshopOffsetOperands().length - 1));
      constructive.offsetPreview = null;
      setWorkshopOffsetStatus(`Forme ${constructive.offsetOperand + 1} sélectionnée pour le décalage.`);
      renderWorkshopConstructiveControls();
    });
    $.workshopOffsetDistance.addEventListener("input", () => {
      const constructive = state.workshop?.constructive;
      if (!constructive) return;
      constructive.offsetPreview = null;
      const distanceValue = clamp(Number($.workshopOffsetDistance.value) || 0, -80, 80);
      setWorkshopOffsetStatus(`Marge réglée à ${distanceValue > 0 ? "+" : ""}${distanceValue}. Lancez l’aperçu.`);
      renderWorkshopOffsetControls();
    });
    $.workshopOffsetSafety.addEventListener("change", renderWorkshopConstructiveOverlay);
    $.workshopOffsetPreview.addEventListener("click", previewWorkshopOffset);
    $.workshopOffsetApply.addEventListener("click", applyWorkshopOffsetPreview);
    $.workshopOffsetCancel.addEventListener("click", () => cancelWorkshopOffsetPreview());
    $.workshopOffsetUndo.addEventListener("click", undoWorkshopBooleanApplication);
  }

  function hydrateWorkshopConstructiveControls() {
    if (!$.workshopConstructiveCard) {
      const fragment = $.workshopConstructiveTemplate?.content?.cloneNode(true);
      if (!fragment || !$.workshopConstructiveSlot) throw new Error("Interface constructive différée indisponible.");
      $.workshopConstructiveSlot.appendChild(fragment);
      Object.assign($, {
        workshopConstructiveCard: document.getElementById("workshop-constructive-card"),
        workshopConstructiveSelect: document.getElementById("workshop-constructive-select"),
        workshopOperandA: document.getElementById("workshop-operand-a"),
        workshopOperandB: document.getElementById("workshop-operand-b"),
        workshopSwapOperands: document.getElementById("workshop-swap-operands"),
        workshopOperandOrder: document.getElementById("workshop-operand-order"),
        workshopOperationButtons: Array.from(document.querySelectorAll("[data-workshop-operation]")),
        workshopConstructiveStatus: document.getElementById("workshop-constructive-status"),
        workshopConstructivePreview: document.getElementById("workshop-constructive-preview"),
        workshopConstructiveApply: document.getElementById("workshop-constructive-apply"),
        workshopConstructiveCancel: document.getElementById("workshop-constructive-cancel"),
        workshopConstructiveUndo: document.getElementById("workshop-constructive-undo"),
        workshopOffsetCard: document.getElementById("workshop-offset-card"),
        workshopOffsetOperand: document.getElementById("workshop-offset-operand"),
        workshopOffsetDistance: document.getElementById("workshop-offset-distance"),
        workshopOffsetOutput: document.getElementById("workshop-offset-output"),
        workshopOffsetSafety: document.getElementById("workshop-offset-safety"),
        workshopOffsetStatus: document.getElementById("workshop-offset-status"),
        workshopOffsetPreview: document.getElementById("workshop-offset-preview"),
        workshopOffsetApply: document.getElementById("workshop-offset-apply"),
        workshopOffsetCancel: document.getElementById("workshop-offset-cancel"),
        workshopOffsetUndo: document.getElementById("workshop-offset-undo"),
      });
    }
    bindWorkshopConstructiveEvents();
  }

  function openWorkshop({ analysis = null, fileName = "", level = null } = {}) {
    if (state.practice?.active) exitPractice({ announce: false });
    if (state.authoring?.active) return;
    hydrateWorkshopConstructiveControls();
    state.workshop?.constructive?.worker?.close?.();
    resetWorkshopFields();
    let safeAnalysis = analysis;
    if (level) {
      safeAnalysis = sanitizeSvg(workshopSvgText(level.targetMarkup, level.viewBox));
    }
    state.workshop = {
      analysis: safeAnalysis,
      fileName: fileName || level?.sourceFile || "niveau.svg",
      editLevelId: level?.id || null,
      markerMode: "start",
      activeContour: 0,
      starts: clone(level?.starts || []),
      ends: clone(level?.ends || []),
      geometrySamples: [],
      closed: level ? Boolean(level.closed) : Boolean(safeAnalysis?.closed ?? true),
      solution: clone(level?.solution || null),
      healthVisible: Boolean(state.settings.healthVisible),
      healthReport: null,
      activeHealthIntersection: null,
      constructive: {
        a: 0,
        b: 1,
        operation: "or",
        selecting: false,
        selectionSlot: "A",
        preview: null,
        offsetPreview: null,
        offsetOperand: 0,
        offsetOptionsSignature: "",
        busy: false,
        revision: 0,
        history: [],
        optionsSignature: "",
        worker: window.BezierGeometry.createWorkerClient(),
      },
    };

    if (safeAnalysis) {
      const baseName = (fileName || level?.sourceFile || "niveau.svg").replace(/\.svg$/i, "").replace(/[-_]+/g, " ").trim() || "Niveau SVG";
      const ideal = clamp(Number(level?.idealNodes) || safeAnalysis.estimatedNodes || 4, 2, 160);
      $.workshopTitle.value = level?.title || (baseName.charAt(0).toUpperCase() + baseName.slice(1));
      $.workshopSkill.value = level?.skill || "SVG personnalisé";
      $.workshopDescription.value = level?.description || `Niveau importé depuis ${fileName || "un fichier SVG"}.`;
      $.workshopInstruction.value = level?.instruction || "Reproduisez le contour avec le moins de nœuds possible.";
      $.workshopClosed.checked = state.workshop.closed;
      $.workshopIdeal.value = String(ideal);
      $.workshopMax.value = String(clamp(Number(level?.maxNodes) || ideal + Math.max(2, Math.ceil(ideal * 0.25)), ideal, 200));
      $.workshopPassScore.value = String(clamp(Number(level?.passScore) || 68, 40, 100));
      $.workshopTolerance.value = String(clamp(Number(level?.toleranceScale) || 1, 0.6, 1.6));
      $.workshopProfile.value = PEN_PROFILE_IDS.has(level?.recommendedProfile) ? level.recommendedProfile : "bezier-game";
    }

    const hasSolution = Array.isArray(state.workshop.solution) && state.workshop.solution.length > 0;
    $.workshopHeading.textContent = level ? `Modifier « ${level.title} »` : "Atelier de niveau";
    $.workshopSubtitle.textContent = level
      ? "Ajustez les repères, les règles ou réenregistrez la solution experte."
      : "Importez un SVG, définissez les repères et enregistrez éventuellement une solution experte.";
    $.workshopSaveButton.textContent = level ? "Enregistrer les modifications" : "Créer le niveau";
    $.workshopRecordButton.querySelector("span").textContent = hasSolution ? "Réenregistrer la solution" : (level ? "Enregistrer une solution" : "Créer puis enregistrer la solution");
    $.workshopSolutionState.textContent = hasSolution ? `${countNodes(state.workshop.solution)} nœuds` : "Non enregistrée";
    $.workshopSolutionState.classList.toggle("is-ready", hasSolution);
    $.workshopSolutionNote.textContent = hasSolution
      ? "La solution actuelle peut être affichée comme indice. Un nouvel enregistrement la remplacera."
      : "Une solution active l’indice visuel, fixe les extrémités exactes et définit le nombre idéal de nœuds.";
    $.workshopDeleteButton.hidden = !level;
    syncWorkshopRules();
    renderWorkshopPreview();
    if (!$.workshopDialog.open) $.workshopDialog.showModal();
  }

  function openWorkshopForCurrent() {
    const level = currentCustomLevel();
    openWorkshop(level ? { level } : {});
  }

  function closeWorkshop() {
    state.workshop?.constructive?.worker?.close?.();
    state.workshop = null;
    if ($.workshopDialog?.open) $.workshopDialog.close();
  }

  function setWorkshopMarkerMode(mode) {
    if (!state.workshop || !new Set(["start", "end"]).has(mode)) return;
    if (mode === "end" && state.workshop.closed) return;
    state.workshop.markerMode = mode;
    syncWorkshopRules();
  }

  function handleWorkshopPreviewPointer(event) {
    if (event.button !== 0 || !state.workshop?.analysis) return;
    event.preventDefault();
    const candidate = workshopEventPoint(event);
    const nearest = nearestWorkshopSample(candidate);
    if (!nearest) return;
    if (state.workshop.constructive?.selecting) {
      const constructive = state.workshop.constructive;
      if (constructive.selectionSlot === "A") constructive.a = nearest.contourIndex;
      else constructive.b = nearest.contourIndex;
      constructive.selectionSlot = constructive.selectionSlot === "A" ? "B" : "A";
      constructive.preview = null;
      setWorkshopConstructiveStatus(`Forme ${nearest.contourIndex + 1} assignée à ${constructive.selectionSlot === "B" ? "A" : "B"}.`);
      renderWorkshopConstructiveControls();
      return;
    }
    state.workshop.activeContour = nearest.contourIndex;
    if (state.workshop.markerMode === "end" && !state.workshop.closed) state.workshop.ends[nearest.contourIndex] = clone(nearest.point);
    else state.workshop.starts[nearest.contourIndex] = clone(nearest.point);
    renderWorkshopContourList();
    renderWorkshopMarkers();
    updateWorkshopValidity();
  }

  function reverseWorkshopContour() {
    const workshop = state.workshop;
    if (!workshop?.analysis || workshop.closed) return;
    const index = workshop.activeContour;
    const start = workshop.starts[index];
    const end = workshop.ends[index];
    workshop.starts[index] = end ? clone(end) : start;
    workshop.ends[index] = start ? clone(start) : end;
    renderWorkshopMarkers();
    updateWorkshopValidity();
  }

  function resetWorkshopMarkers() {
    if (!state.workshop?.analysis) return;
    ensureWorkshopMarkers({ reset: true });
    renderWorkshopMarkers();
    updateWorkshopValidity();
  }

  function buildWorkshopLevel() {
    if (!updateWorkshopValidity()) return null;
    const workshop = state.workshop;
    const existing = workshop.editLevelId ? state.customLevels[customLevelIndexById(workshop.editLevelId)] : null;
    const raw = {
      ...(existing || {}),
      id: existing?.id || makeId("svg"),
      title: $.workshopTitle.value.trim(),
      skill: $.workshopSkill.value.trim() || "SVG personnalisé",
      description: $.workshopDescription.value.trim() || `Niveau importé depuis ${workshop.fileName}.`,
      instruction: $.workshopInstruction.value.trim() || "Reproduisez le contour avec le moins de nœuds possible.",
      viewBox: workshop.analysis.viewBox,
      targetMarkup: workshop.analysis.markup,
      idealNodes: Number($.workshopIdeal.value),
      maxNodes: Number($.workshopMax.value),
      closed: workshop.closed,
      starts: workshop.starts,
      ends: workshop.closed ? [] : workshop.ends,
      targetContours: workshop.analysis.geometryCount,
      passScore: Number($.workshopPassScore.value),
      toleranceScale: Number($.workshopTolerance.value),
      recommendedProfile: $.workshopProfile.value,
      solution: workshop.solution,
      custom: true,
      sourceFile: workshop.fileName,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    return sanitizeLevelDefinition(raw);
  }

  async function upsertWorkshopLevel({ recordSolution = false } = {}) {
    if (state.workshop?.saving) return null;
    const level = buildWorkshopLevel();
    if (!level) return null;
    state.workshop.saving = true;
    updateWorkshopValidity();
    const previousCustomLevels = state.customLevels.slice();
    const existingIndex = customLevelIndexById(state.workshop.editLevelId || level.id);
    if (existingIndex >= 0) state.customLevels.splice(existingIndex, 1, level);
    else state.customLevels.push(level);
    state.levels = builtInLevels.concat(state.customLevels);
    const saved = await saveCustomLevels();
    if (!saved) {
      state.customLevels = previousCustomLevels;
      state.levels = builtInLevels.concat(state.customLevels);
      state.workshop.saving = false;
      showToast("Enregistrement impossible", "Le niveau n’a pas pu être enregistré. Vérifiez l’espace de stockage disponible, puis réessayez.", "error");
      updateWorkshopValidity();
      return null;
    }
    state.workshop.saving = false;
    const levelIndex = getLevelIndexById(level.id);
    closeWorkshop();
    loadLevel(levelIndex);
    showToast(existingIndex >= 0 ? "Niveau mis à jour" : "Niveau créé", recordSolution ? "Le mode Solution experte va s’ouvrir." : "Le niveau est enregistré dans ce navigateur.", "success");
    if (recordSolution) window.setTimeout(() => startAuthoringSolution(level.id), 80);
    return level;
  }

  function captureAuthoringSession() {
    return capturePracticeSession();
  }

  function authoringReady() {
    if (!state.authoring?.active) return false;
    const level = currentLevel();
    const finished = finishedPaths();
    const expected = expectedContourCount(level);
    if (state.activePathIndex !== null || finished.length < expected) return false;
    if (level.closed && finished.some((pathItem) => !pathItem.closed)) return false;
    return countNodes(finished) >= 2;
  }

  function updateAuthoringUi() {
    const active = Boolean(state.authoring?.active);
    $.root.dataset.authoring = String(active);
    if ($.authorBar) $.authorBar.hidden = !active;
    if (!active) return;
    const level = currentLevel();
    const nodes = countNodes(state.paths);
    const finished = finishedPaths().length;
    const expected = expectedContourCount(level);
    const ready = authoringReady();
    $.authorTitle.textContent = `Solution de « ${level.title} »`;
    $.authorNodeCount.textContent = String(nodes);
    $.authorContourCount.textContent = `${finished} / ${expected} contour${expected > 1 ? "s" : ""}`;
    const saving = Boolean(state.authoring?.saving);
    $.authorSaveButton.disabled = !ready || saving;
    if (saving) {
      $.authorStatus.textContent = "Enregistrement de la solution experte…";
    } else if (ready) {
      $.authorStatus.textContent = "Solution complète. L’enregistrement remplacera le budget idéal par ce nombre de nœuds.";
    } else if (state.activePathIndex !== null) {
      $.authorStatus.textContent = "Terminez le contour actif avant d’enregistrer.";
    } else {
      const remaining = Math.max(0, expected - finished);
      $.authorStatus.textContent = `${remaining} contour${remaining > 1 ? "s" : ""} reste${remaining > 1 ? "nt" : ""} à tracer.`;
    }
  }

  function startAuthoringSolution(levelId) {
    const index = getLevelIndexById(levelId);
    const level = state.levels[index];
    if (!level?.custom) return;
    if (state.practice?.active) exitPractice({ announce: false });
    const saved = captureAuthoringSession();
    state.authoring = { active: true, levelId, saved };
    $.root.dataset.authoring = "true";
    setPenProfile("illustrator", { announce: false });
    loadLevel(index);
    setMode("pen");
    hideValidationFeedback({ clearMarker: true, clearReport: true });
    updatePenProfileUi();
    updateAuthoringUi();
    showToast("Solution experte", "Tracez chaque contour comme vous souhaitez le montrer aux apprenants. Entrée termine un chemin ouvert.", "info");
  }

  function restoreAuthoringSession(saved) {
    setPenProfile(saved.profileId, { announce: false });
    loadLevel(getLevelIndexById(saved.levelId));
    state.paths = clone(saved.geometry?.paths || []);
    state.activePathIndex = Number.isInteger(saved.geometry?.activePathIndex) ? saved.geometry.activePathIndex : null;
    state.selected = saved.geometry?.selected ? clone(saved.geometry.selected) : null;
    editorHistory.importStacks(saved);
    state.hintLevel = Number.isFinite(saved.hintLevel) ? clamp(Math.round(saved.hintLevel), 0, HINT_LEVELS.length - 1) : (saved.showSolution ? 3 : 0);
    state.showSolution = state.hintLevel > 0;
    state.maxHintLevelUsed = Number.isFinite(saved.maxHintLevelUsed) ? clamp(Math.round(saved.maxHintLevelUsed), 0, HINT_LEVELS.length - 1) : state.hintLevel;
    state.correctionPlan = Array.isArray(saved.correctionPlan) ? clone(saved.correctionPlan) : [];
    state.lastScore = saved.lastScore ? clone(saved.lastScore) : null;
    state.lastDiagnostic = saved.lastDiagnostic ? clone(saved.lastDiagnostic) : null;
    state.hintUsed = Boolean(saved.hintUsed);
    state.validationReport = saved.validationReport ? clone(saved.validationReport) : null;
    state.finishState = saved.finishState ? clone(saved.finishState) : null;
    state.camera = saved.camera ? clone(saved.camera) : state.camera;
    state.mode = saved.mode || "pen";
    state.settings.lastLevelId = saved.lastLevelId || saved.levelId;
    saveSettings();
    updatePenProfileUi();
    setMode(state.mode);
    applyCameraViewBox();
    updateSolutionButton();
    updateScorePanel();
    if (state.lastDiagnostic && state.settings.diagnosticVisible) renderDiagnostic(state.lastDiagnostic.userSamples, state.lastDiagnostic.distances, state.lastDiagnostic.diagonal);
    renderScene();
  }

  function exitAuthoring({ announce = true, savedMessage = false } = {}) {
    if (!state.authoring?.active) return;
    const saved = state.authoring.saved;
    state.authoring = null;
    $.root.dataset.authoring = "false";
    if ($.authorBar) $.authorBar.hidden = true;
    restoreAuthoringSession(saved);
    if (announce) showToast(savedMessage ? "Solution enregistrée" : "Enregistrement annulé", savedMessage ? "La solution experte et le budget idéal ont été mis à jour." : "Le niveau a été conservé sans modifier sa solution.", savedMessage ? "success" : "info");
  }

  async function saveAuthoringSolution() {
    if (!state.authoring?.active) return null;
    if (state.authoring.saving) return null;
    if (!authoringReady()) {
      showToast("Solution incomplète", "Terminez tous les contours avant de l’enregistrer.", "warning");
      return null;
    }
    const solution = sanitizeSolution(finishedPaths());
    if (!solution) return null;
    const index = customLevelIndexById(state.authoring.levelId);
    if (index < 0) return null;
    state.authoring.saving = true;
    updateAuthoringUi();
    const previousCustomLevels = state.customLevels.slice();
    const level = state.customLevels[index];
    const nodes = countNodes(solution);
    const updated = sanitizeLevelDefinition({
      ...level,
      solution,
      idealNodes: nodes,
      maxNodes: Math.max(nodes, Number(level.maxNodes) || nodes),
      starts: solution.map((pathItem) => point(pathItem.points[0].x, pathItem.points[0].y)),
      ends: level.closed ? [] : solution.map((pathItem) => {
        const last = pathItem.points[pathItem.points.length - 1];
        return point(last.x, last.y);
      }),
      updatedAt: new Date().toISOString(),
    });
    state.customLevels.splice(index, 1, updated);
    state.levels = builtInLevels.concat(state.customLevels);
    const saved = await saveCustomLevels();
    if (!saved) {
      state.customLevels = previousCustomLevels;
      state.levels = builtInLevels.concat(state.customLevels);
      state.authoring.saving = false;
      showToast("Enregistrement impossible", "La solution experte n’a pas pu être enregistrée. Vérifiez l’espace de stockage disponible, puis réessayez.", "error");
      updateAuthoringUi();
      return null;
    }
    state.authoring.saving = false;
    exitAuthoring({ announce: true, savedMessage: true });
    return updated;
  }

  function cancelAuthoring() {
    if (!state.authoring?.active) return;
    const hasGeometry = countNodes(state.paths) > 0;
    if (hasGeometry && !window.confirm("Abandonner l’enregistrement de cette solution experte ?")) return;
    exitAuthoring({ announce: true, savedMessage: false });
  }

  async function deleteCustomLevel(levelId = currentCustomLevel()?.id) {
    const index = customLevelIndexById(levelId);
    if (index < 0) return false;
    const level = state.customLevels[index];
    if (!window.confirm(`Supprimer définitivement le niveau « ${level.title} » de ce navigateur ?`)) return false;
    const previousCustomLevels = state.customLevels.slice();
    state.customLevels.splice(index, 1);
    state.levels = builtInLevels.concat(state.customLevels);
    const saved = await saveCustomLevels();
    if (!saved) {
      state.customLevels = previousCustomLevels;
      state.levels = builtInLevels.concat(state.customLevels);
      showToast("Suppression impossible", "Le niveau n’a pas pu être supprimé du stockage local.", "error");
      return false;
    }
    delete state.progress.levels[level.id];
    saveProgress();
    if ($.workshopDialog?.open) closeWorkshop();
    loadLevel(Math.min(state.levelIndex, state.levels.length - 1));
    showToast("Niveau supprimé", "Le niveau local et ses scores ont été retirés.", "success");
    return true;
  }

  function levelPackFilename(title = "niveaux") {
    const slug = String(title).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "niveaux";
    return `bezier-lab-${slug}.json`;
  }

  function exportLevelPack(levels, title) {
    if (!Array.isArray(levels) || levels.length === 0) {
      showToast("Aucun niveau local", "Créez ou importez un niveau avant d’exporter un pack.", "warning");
      return;
    }
    const pack = createLevelPack(levels, { appVersion: "2.3", title });
    downloadBlob(levelPackFilename(title), new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" }));
    showToast("Pack exporté", `${levels.length} niveau${levels.length > 1 ? "x" : ""} et leurs solutions ont été inclus.`, "success");
  }

  function exportCustomLevels() {
    exportLevelPack(state.customLevels, "mes-niveaux");
  }

  function exportCurrentCustomLevel() {
    const level = currentCustomLevel();
    if (!level) return;
    exportLevelPack([level], level.title);
  }

  async function handleLevelPackFile(file) {
    if (!file) return;
    if (file.size > 5_000_000) {
      showToast("Pack trop volumineux", "Les packs JSON sont limités à 5 Mo.", "error");
      return;
    }
    try {
      const parsed = parseLevelPack(await file.text());
      const existingIds = new Set(state.levels.map((level) => level.id));
      const imported = parsed.levels.map((level) => {
        const mustRegenerate = existingIds.has(level.id);
        const safe = mustRegenerate ? sanitizeLevelDefinition(level, { regenerateId: true }) : level;
        existingIds.add(safe.id);
        return safe;
      });
      const previousCustomLevels = state.customLevels.slice();
      state.customLevels.push(...imported);
      state.levels = builtInLevels.concat(state.customLevels);
      const saved = await saveCustomLevels();
      if (!saved) {
        state.customLevels = previousCustomLevels;
        state.levels = builtInLevels.concat(state.customLevels);
        showToast("Import non enregistré", "Les niveaux du pack n’ont pas pu être enregistrés. Vérifiez l’espace de stockage disponible, puis réessayez.", "error");
        return;
      }
      loadLevel(getLevelIndexById(imported[0].id));
      const ignored = parsed.errors.length;
      showToast("Pack importé", `${imported.length} niveau${imported.length > 1 ? "x" : ""} ajouté${imported.length > 1 ? "s" : ""}${ignored ? ` · ${ignored} entrée${ignored > 1 ? "s" : ""} ignorée${ignored > 1 ? "s" : ""}` : ""}.`, ignored ? "warning" : "success");
    } catch (error) {
      console.error(error);
      showToast("Import impossible", error.message || "Le pack JSON n’a pas pu être lu.", "error");
    } finally {
      $.levelPackFileInput.value = "";
    }
  }

  async function handleSvgFile(file) {
    if (!file) return;
    if (file.size > 2_000_000) {
      showToast("SVG trop volumineux", "Les imports SVG sont limités à 2 Mo.", "error");
      return;
    }

    try {
      const text = await file.text();
      const analysis = sanitizeSvg(text);
      openWorkshop({ analysis, fileName: file.name });
    } catch (error) {
      console.error(error);
      showToast("Import impossible", error.message || "Le SVG n’a pas pu être analysé.", "error");
    } finally {
      $.fileInput.value = "";
    }
  }

  function isTypingContext(event) {
    if (event.defaultPrevented || event.isComposing) return true;
    const path = typeof event.composedPath === "function" ? event.composedPath() : [event.target];
    return path.some((node) => {
      if (!(node instanceof Element)) return false;
      if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement) return true;
      if (node.isContentEditable) return true;
      const role = node.getAttribute("role");
      return role === "textbox" || role === "searchbox" || role === "combobox" || role === "spinbutton";
    });
  }

  function dumpLabState() {
    const level = currentLevel();
    return clone({
      version: APP_VERSION,
      generatedAt: new Date().toISOString(),
      href: window.location.href,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      lastError: lastRuntimeError,
      levelId: level?.id || null,
      penProfile: currentPenProfileId(),
      mode: state.mode,
      paths: state.paths,
      activePathIndex: state.activePathIndex,
      selected: state.selected,
      regionPaintPreview: Boolean(state.regionPaintPreview),
      camera: state.camera,
      hintLevel: state.hintLevel,
      features: window.BezierFeatures?.loaded?.() || [],
      geometryLoaded: Boolean(window.BezierGeometry?.isLoaded?.()),
      history: {
        undo: editorHistory.undoCount,
        redo: editorHistory.redoCount,
      },
      settings: state.settings,
    });
  }

  function copyLabDump() {
    const snapshot = dumpLabState();
    const text = JSON.stringify(snapshot, null, 2);
    console.info("[BezierLab.dump]", snapshot);
    try { navigator.clipboard?.writeText?.(text); } catch {}
    showToast("État de debug", "L’état est dans la console. Ctrl+Alt+D le recopie.", "info");
    return snapshot;
  }

  function reportRuntimeError(title, message) {
    const detail = String(message || "Erreur inattendue").slice(0, 220);
    lastRuntimeError = { title, message: detail, at: new Date().toISOString() };
    console.error(`[BezierLab] ${title}: ${detail}`);
    try { showToast(title, detail, "error"); } catch {}
  }

  function installRuntimeErrorReporting() {
    if (window.__bezierLabErrorReporting) return;
    window.__bezierLabErrorReporting = true;
    window.addEventListener("error", (event) => {
      reportRuntimeError("Erreur", event.message || event.error?.message || "Erreur inattendue");
    });
    window.addEventListener("unhandledrejection", (event) => {
      const reason = event.reason;
      reportRuntimeError("Erreur", reason instanceof Error ? reason.message : String(reason || "Promesse rejetée"));
    });
  }

  function handleKeyDown(event) {
    if (document.querySelector("dialog[open]")) return;
    const academyDialog = document.getElementById("academy-dialog");
    const courseDialog = document.getElementById("course-dialog");
    const learningDialog = document.getElementById("learning-dialog");
    if (academyDialog?.open || courseDialog?.open || learningDialog?.open) return;
    if (isTypingContext(event)) return;
    if ((event.ctrlKey || event.metaKey) && event.altKey && event.code === "KeyD") {
      event.preventDefault();
      copyLabDump();
      return;
    }
    const target = event.target;
    if (event.key === "Escape" && isCompactViewport() && state.compactToolsOpen) {
      event.preventDefault();
      state.compactToolsOpen = false;
      applyFocusMode({ refit: true });
      $.focusStageButton?.focus();
      return;
    }
    const nativeControl = target instanceof Element
      ? target.closest("a, button, select, summary, [role='button'], [role='checkbox'], [role='radio'], [role='slider'], [role='tab']")
      : null;
    if (nativeControl) return;

    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.shiftKey && event.key.toLowerCase() === "e") {
      event.preventDefault();
      exportCustomLevels();
      return;
    }
    if (event.code === "Space" && !modifier) {
      event.preventDefault();
      if (!event.repeat) setSpacePanning(true);
      return;
    }
    if (!modifier && (event.key === "+" || event.key === "=" || event.code === "NumpadAdd")) {
      event.preventDefault();
      zoomBy(CAMERA_LIMITS.step);
      return;
    }
    if (!modifier && (event.key === "-" || event.code === "NumpadSubtract")) {
      event.preventDefault();
      zoomBy(1 / CAMERA_LIMITS.step);
      return;
    }
    if (!modifier && event.key === "0") {
      event.preventDefault();
      resetCameraZoom({ announce: true });
      return;
    }
    if (!modifier && event.key === "1") {
      event.preventDefault();
      fitCameraToTarget({ announce: true });
      return;
    }
    if (!modifier && event.key.toLowerCase() === "f") {
      event.preventDefault();
      toggleStageFocus();
      return;
    }
    if (!modifier && event.key.toLowerCase() === "h") {
      event.preventDefault();
      toggleSolution();
      return;
    }
    if (!modifier && event.key.toLowerCase() === "t") {
      event.preventDefault();
      openTutorial();
      return;
    }
    if (!modifier && event.key.toLowerCase() === "g") {
      event.preventDefault();
      if (state.authoring?.active) {
        showToast("Solution experte active", "Terminez ou annulez l’enregistrement avant de lancer une pratique.", "info");
      } else if (state.practice?.active) restartPractice();
      else startPractice(currentPenProfileId());
      return;
    }
    if (!modifier && event.key.toLowerCase() === "a") {
      event.preventDefault();
      if (state.authoring?.active) showToast("Solution experte active", "Terminez ou annulez l’enregistrement avant d’ouvrir l’atelier.", "info");
      else openWorkshopForCurrent();
      return;
    }
    if (!modifier && event.key === "[") {
      event.preventDefault();
      togglePanel("left");
      return;
    }
    if (!modifier && event.key === "]") {
      event.preventDefault();
      togglePanel("right");
      return;
    }
    if (modifier && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (modifier && event.key.toLowerCase() === "x") {
      event.preventDefault();
      clearStage();
      return;
    }
    if (event.key.toLowerCase() === "p" && !modifier) {
      event.preventDefault();
      setMode("pen");
      return;
    }
    if (event.key.toLowerCase() === "v" && !modifier) {
      event.preventDefault();
      setMode("edit");
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (state.activePathIndex !== null) finishActivePath({ reason: "enter" });
      else if (state.authoring?.active) saveAuthoringSolution();
      else if ($.stageResultSheet && !$.stageResultSheet.hidden) $.stageResultNext?.click();
      else if (!$.checkButton.disabled) evaluatePath();
      return;
    }
    if (event.key === "Escape") {
      if ($.stageLevelPopover && !$.stageLevelPopover.hidden) {
        event.preventDefault();
        closeStageLevelPopover({ restoreFocus: true });
      } else if ($.stageResultSheet && !$.stageResultSheet.hidden) {
        event.preventDefault();
        hideStageResult();
        setMode("edit");
      } else
      if (state.activePathIndex !== null) {
        event.preventDefault();
        finishActivePath({ reason: "escape" });
      } else {
        state.selected = null;
        renderScene();
      }
      return;
    }
    if (event.key === "Backspace" || event.key === "Delete") {
      if (state.selected) {
        event.preventDefault();
        deleteSelectedPoint();
      }
      return;
    }
    if (!modifier && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      if (nudgeSelectedPoint(event)) event.preventDefault();
      return;
    }
    if (event.key === "?" || (event.shiftKey && event.key === "/")) {
      event.preventDefault();
      openDialogWithFocus($.shortcutsDialog, "#shortcuts-title");
    }
  }

  function handleKeyUp(event) {
    if (event.code === "Space") setSpacePanning(false);
  }

  function bindEvents() {
    $.stageStatus?.addEventListener("click", toggleStageLevelPopover);
    $.stageStatus?.addEventListener("keydown", (event) => {
      if (event.key.toLowerCase() !== "t" || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      openTutorial();
    });
    $.stageLevelPopover?.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeStageLevelPopover({ restoreFocus: true });
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const options = Array.from($.stageLevelList.querySelectorAll("button:not(:disabled)"));
      if (!options.length) return;
      event.preventDefault();
      const currentIndex = Math.max(0, options.indexOf(document.activeElement));
      const nextIndex = event.key === "Home"
        ? 0
        : event.key === "End"
          ? options.length - 1
          : (currentIndex + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
      options[nextIndex].focus({ preventScroll: true });
    });
    document.addEventListener("pointerdown", (event) => {
      if ($.stageLevelPopover?.hidden) return;
      if ($.stageLevelPopover.contains(event.target) || $.stageStatus?.contains(event.target)) return;
      closeStageLevelPopover();
    });
    $.stageResultCorrect?.addEventListener("click", () => {
      const first = state.correctionPlan?.[0];
      if (first) focusCorrectionItem(first, { announce: false });
      else {
        hideStageResult();
        setMode("edit");
        $.stage.focus({ preventScroll: true });
      }
    });
    $.stageResultNext?.addEventListener("click", () => {
      hideStageResult();
      loadLevel(state.levelIndex < state.levels.length - 1 ? state.levelIndex + 1 : state.levelIndex);
    });
    $.stageResultReplay?.addEventListener("click", toggleComparisonReplay);
    $.stageResultPractice?.addEventListener("click", () => {
      const levelId = $.stageResultPractice.dataset.levelId;
      const levelIndex = state.levels.findIndex((level) => level.id === levelId);
      if (levelIndex < 0) return;
      const skillLabel = $.stageResultPractice.dataset.skillLabel || "ce geste";
      hideStageResult();
      loadLevel(levelIndex);
      showToast("Exercice ciblé", `${currentLevel().title} travaille ${skillLabel}.`, "info");
    });
    $.penProfileButtons.forEach((button) => button.addEventListener("click", () => setPenProfile(button.dataset.penProfile)));
    bindFigmaMirroringEvents();
    bindAffinityNodeEvents();
    $.tutorialButton?.addEventListener("click", () => openTutorial());
    $.profileTutorialButton?.addEventListener("click", () => openTutorial());
    $.profileContextChip?.addEventListener("click", () => openTutorial());
    $.tutorialProfileButtons.forEach((button) => {
      button.addEventListener("click", () => renderTutorialProfile(button.dataset.tutorialProfile));
      button.addEventListener("keydown", handleTutorialTabKey);
    });
    $.tutorialUseProfileButton?.addEventListener("click", () => {
      setPenProfile(state.tutorialProfile);
      state.settings.tutorialVersion = 2;
      saveSettings();
      if ($.tutorialDialog?.open) $.tutorialDialog.close();
    });
    $.profilePracticeButton?.addEventListener("click", () => startPractice(currentPenProfileId()));
    $.tutorialPracticeButton?.addEventListener("click", () => {
      const profileId = state.tutorialProfile;
      state.settings.tutorialVersion = Math.max(2, state.settings.tutorialVersion || 0);
      saveSettings();
      if ($.tutorialDialog?.open) $.tutorialDialog.close();
      startPractice(profileId);
    });
    $.practiceCloseButton?.addEventListener("click", () => exitPractice());
    $.practiceRestartButton?.addEventListener("click", restartPractice);
    $.practiceFinishButton?.addEventListener("click", () => exitPractice());
    $.tutorialDialog?.addEventListener("close", () => {
      state.settings.tutorialVersion = Math.max(2, state.settings.tutorialVersion || 0);
      saveSettings();
    });

    $.toolButtons.forEach((button) => button.addEventListener("click", () => setMode(button.dataset.mode)));
    $.layoutButtons.forEach((button) => button.addEventListener("click", () => setLayout(button.dataset.layoutChoice)));
    $.hintLevelButtons.forEach((button) => button.addEventListener("click", () => setHintLevel(Number(button.dataset.hintLevel), { announce: true })));
    $.uiDensityButtons.forEach((button) => button.addEventListener("click", () => setUiDensity(button.dataset.uiDensity)));
    $.performanceModeButtons.forEach((button) => button.addEventListener("click", () => setPerformanceMode(button.dataset.performanceMode)));
    $.undoButton.addEventListener("click", undo);
    $.redoButton.addEventListener("click", redo);
    $.clearButton.addEventListener("click", () => clearStage());
    $.restartLevelButton.addEventListener("click", restartLevel);
    $.resetProgressButton.addEventListener("click", resetProgress);
    $.checkButton.addEventListener("click", evaluatePath);
    $.showSolutionButton.addEventListener("click", toggleSolution);
    $.exportResultsButton.addEventListener("click", exportResults);
    $.themeButton.addEventListener("click", toggleTheme);
    $.shortcutsButton.addEventListener("click", () => openDialogWithFocus($.shortcutsDialog, "#shortcuts-title"));
    $.snapButton.addEventListener("click", () => setModifier("snap", !state.modifiers.snap));
    $.breakButton.addEventListener("click", () => setModifier("breakHandles", !state.modifiers.breakHandles));
    $.zoomOutButton.addEventListener("click", () => zoomBy(1 / CAMERA_LIMITS.step));
    $.zoomInButton.addEventListener("click", () => zoomBy(CAMERA_LIMITS.step));
    $.zoomFitButton.addEventListener("click", () => fitCameraToTarget({ announce: true }));
    $.focusStageButton.addEventListener("click", toggleStageFocus);
    $.commandIsland?.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("button") : null;
      if (!button || button === $.focusStageButton || !isCompactViewport() || !state.compactToolsOpen) return;
      state.compactToolsOpen = false;
      applyFocusMode({ refit: true });
    });
    $.leftPanelToggle?.addEventListener("click", () => togglePanel("left"));
    $.rightPanelToggle?.addEventListener("click", () => togglePanel("right"));
    $.leftPanelClose?.addEventListener("click", () => setPanelState("left", false));
    $.rightPanelClose?.addEventListener("click", () => setPanelState("right", false));

    $.targetToggle.addEventListener("change", () => {
      state.settings.targetVisible = $.targetToggle.checked;
      saveSettings();
      renderScene();
    });
    $.handlesToggle.addEventListener("change", () => {
      state.settings.handlesVisible = $.handlesToggle.checked;
      saveSettings();
      renderScene();
    });
    $.diagnosticToggle.addEventListener("change", () => {
      state.settings.diagnosticVisible = $.diagnosticToggle.checked;
      saveSettings();
      if (state.lastDiagnostic) {
        renderDiagnostic(state.lastDiagnostic.userSamples, state.lastDiagnostic.distances, state.lastDiagnostic.diagonal);
      }
      renderScene();
    });
    $.healthToggle?.addEventListener("change", () => {
      state.settings.healthVisible = $.healthToggle.checked;
      state.healthPreview = null;
      saveSettings();
      renderPathHealth();
    });
    $.healthApply?.addEventListener("click", applyHealthPreview);
    $.healthCancel?.addEventListener("click", cancelHealthPreview);

    $.stage.addEventListener("pointerdown", handlePanPointerDown, true);
    $.stage.addEventListener("pointerdown", handleStagePointerDown);
    $.stage.addEventListener("pointermove", handlePointerMove);
    $.stage.addEventListener("wheel", handleWheelZoom, { passive: false });
    $.stage.addEventListener("pointerup", endPointerDrag);
    $.stage.addEventListener("pointercancel", endPointerDrag);
    $.stage.addEventListener("pointerleave", () => {
      if (!state.drag) {
        state.hoverPoint = null;
        state.hoverTarget = null;
        state.pointerClient = null;
        hidePenCursorHud();
        scheduleHoverRender();
      }
    });
    $.anchorsLayer.addEventListener("pointerdown", handleAnchorPointerDown);
    $.anchorsLayer.addEventListener("dblclick", (event) => {
      const hit = event.target.closest?.(".anchor-hit");
      if (!hit) return;
      event.preventDefault();
      event.stopPropagation();
      toggleSelectedPointType(Number(hit.dataset.pathIndex), Number(hit.dataset.pointIndex));
    });
    $.handlesLayer.addEventListener("pointerdown", handleHandlePointerDown);

    $.workshopButton?.addEventListener("click", openWorkshopForCurrent);
    $.workshopSessionButton?.addEventListener("click", openWorkshopForCurrent);
    $.importButton.addEventListener("click", () => $.fileInput.click());
    $.workshopPickSvgButton?.addEventListener("click", () => $.fileInput.click());
    $.workshopEmptyPickButton?.addEventListener("click", () => $.fileInput.click());
    $.fileInput.addEventListener("change", () => handleSvgFile($.fileInput.files?.[0]));
    $.importPackButton?.addEventListener("click", () => $.levelPackFileInput.click());
    $.levelPackFileInput?.addEventListener("change", () => handleLevelPackFile($.levelPackFileInput.files?.[0]));
    $.exportLevelsButton?.addEventListener("click", exportCustomLevels);
    $.editCustomLevelButton?.addEventListener("click", () => {
      const level = currentCustomLevel();
      if (level) openWorkshop({ level });
    });
    $.exportCurrentLevelButton?.addEventListener("click", exportCurrentCustomLevel);
    $.deleteCustomLevelButton?.addEventListener("click", () => deleteCustomLevel());

    $.workshopForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      upsertWorkshopLevel({ recordSolution: false });
    });
    $.workshopCloseButton?.addEventListener("click", closeWorkshop);
    $.workshopCancelButton?.addEventListener("click", closeWorkshop);
    $.workshopRecordButton?.addEventListener("click", () => upsertWorkshopLevel({ recordSolution: true }));
    $.workshopDeleteButton?.addEventListener("click", () => {
      const levelId = state.workshop?.editLevelId;
      if (levelId) deleteCustomLevel(levelId);
    });
    $.workshopMarkerModeButtons.forEach((button) => button.addEventListener("click", () => setWorkshopMarkerMode(button.dataset.workshopMarkerMode)));
    $.workshopPreview?.addEventListener("pointerdown", handleWorkshopPreviewPointer);
    bindWorkshopConstructiveEvents();
    $.workshopReverseButton?.addEventListener("click", reverseWorkshopContour);
    $.workshopResetMarkersButton?.addEventListener("click", resetWorkshopMarkers);
    $.workshopClosed?.addEventListener("change", syncWorkshopRules);
    [$.workshopIdeal, $.workshopMax, $.workshopPassScore, $.workshopTolerance, $.workshopTitle, $.workshopSkill, $.workshopDescription, $.workshopInstruction, $.workshopProfile].forEach((control) => {
      control?.addEventListener("input", syncWorkshopRules);
      control?.addEventListener("change", syncWorkshopRules);
    });
    $.workshopPreviewFrame?.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      $.workshopPreviewFrame.classList.add("is-drag-over");
    });
    $.workshopPreviewFrame?.addEventListener("dragleave", () => $.workshopPreviewFrame.classList.remove("is-drag-over"));
    $.workshopPreviewFrame?.addEventListener("drop", (event) => {
      event.preventDefault();
      $.workshopPreviewFrame.classList.remove("is-drag-over");
      const file = Array.from(event.dataTransfer?.files || []).find((item) => item.type === "image/svg+xml" || /\.svg$/i.test(item.name));
      if (file) handleSvgFile(file);
      else showToast("Fichier non reconnu", "Déposez un fichier SVG dans l’atelier.", "warning");
    });
    $.workshopDialog?.addEventListener("close", () => {
      if (!state.authoring?.active) {
        state.workshop?.constructive?.worker?.close?.();
        state.workshop = null;
      }
    });

    $.authorCancelButton?.addEventListener("click", cancelAuthoring);
    $.authorSaveButton?.addEventListener("click", saveAuthoringSolution);

    $.nextLevelButton.addEventListener("click", (event) => {
      event.preventDefault();
      if ($.resultDialog.open) $.resultDialog.close();
      if (state.levelIndex < state.levels.length - 1) loadLevel(state.levelIndex + 1);
    });
    $.dialogContinueButton.addEventListener("click", (event) => {
      event.preventDefault();
      if ($.resultDialog.open) $.resultDialog.close();
      setMode("edit");
    });
    $.focusErrorButton?.addEventListener("click", (event) => {
      event.preventDefault();
      const first = state.correctionPlan?.[0];
      if (first) focusCorrectionItem(first, { announce: false });
    });

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    window.addEventListener("resize", scheduleCameraRefit);
    window.addEventListener("blur", () => {
      setSpacePanning(false);
      if (state.drag) {
        const synthetic = { pointerId: state.drag.pointerId };
        endPointerDrag(synthetic);
      }
    });
  }

  function initialize() {
    $.root.dataset.authoring = "false";
    applyTheme();
    applyLayout();
    applyUiDensity();
    applyPerformanceMode();
    applyFocusMode({ refit: false });
    applyPanelState({ refit: false });
    $.targetToggle.checked = state.settings.targetVisible;
    $.handlesToggle.checked = state.settings.handlesVisible;
    $.diagnosticToggle.checked = state.settings.diagnosticVisible;
    if ($.healthToggle) $.healthToggle.checked = state.settings.healthVisible;
    updatePenProfileUi();
    bindEvents();
    Perf?.setContextProvider?.(() => ({
      domNodes: document.getElementsByTagName("*").length,
      svgNodes: document.querySelectorAll("svg *").length,
      performanceMode: effectivePerformanceMode(),
      nodeCount: countNodes(state.paths),
      levelId: currentLevel()?.id || null,
    }));
    if (Perf) window.setInterval(() => updateAutomaticPerformance(Perf.getSnapshot()), 2000);
    setModifier("snap", false);
    setModifier("breakHandles", false);
    setMode("pen");
    loadLevel(getLevelIndexById(state.settings.lastLevelId));
    hydrateCustomLevels();
    installRuntimeErrorReporting();
    if (debugRequested) showToast("Debug", "Ctrl+Alt+D copie l’état dans la console.", "info");
    /** API de test et de debug. `dump()` est le résumé unique à inspecter. */
    window.BezierLab = Object.freeze({
      dump: dumpLabState,
      copyDump: copyLabDump,
      getState: () => clone({
        levelId: currentLevel().id,
        paths: state.paths,
        activePathIndex: state.activePathIndex,
        selected: state.selected,
        progress: state.progress,
        settings: state.settings,
        camera: state.camera,
        hintLevel: state.hintLevel,
        maxHintLevelUsed: state.maxHintLevelUsed,
        correctionPlan: state.correctionPlan,
        coaching: state.coaching,
        replay: state.replay,
        compactViewport: state.compactViewport,
        compactToolsOpen: state.compactToolsOpen,
        compactPanel: state.compactPanel,
        lastScore: state.lastScore,
        validationReport: state.validationReport,
        finishState: state.finishState,
        practice: state.practice ? {
          active: state.practice.active,
          profileId: state.practice.profileId,
          stepIndex: state.practice.stepIndex,
          completedSteps: state.practice.completedSteps,
          completed: state.practice.completed,
        } : null,
        authoring: state.authoring ? { active: state.authoring.active, levelId: state.authoring.levelId } : null,
        customLevels: state.customLevels,
        regionPaintPreview: Boolean(state.regionPaintPreview),
      }),
      loadLevel: (idOrIndex) => {
        const index = typeof idOrIndex === "string" ? getLevelIndexById(idOrIndex) : Number(idOrIndex);
        loadLevel(index);
      },
      evaluate: evaluatePath,
      fit: () => fitCameraToTarget(),
      zoomTo: (value) => setZoom(Number(value) || 1),
      setProfile: (profileId) => setPenProfile(profileId, { announce: false }),
      setMirrorMode: (mode) => setFigmaMirrorMode(mode, { announce: false }),
      setAffinityNodeKind: (kind) => setAffinityNodeKind(kind, { announce: false }),
      previewFigmaRegion: () => toggleFigmaRegionPreview(),
      applyFigmaRegionPaint: () => applyFigmaRegionPaint(),
      setHintLevel: (level) => setHintLevel(level, { announce: false }),
      setUiDensity: (density) => setUiDensity(density),
      setPerformanceMode: (mode) => setPerformanceMode(mode),
      getPerformance: () => Perf?.getSnapshot?.() || null,
      getGeometryCache: () => geometryCache?.snapshot?.() || null,
      getPathHealth: () => clone(currentPathHealth()),
      getVectorShadowReport: () => clone(vectorShadowReport()),
      computeVectorIou: (firstPathData, secondPathData, options = {}) => window.BezierGeometry.vectorIou(firstPathData, secondPathData, options),
      setHealthVisible: (visible) => {
        state.settings.healthVisible = Boolean(visible);
        saveSettings();
        renderPathHealth();
      },
      previewHealthAction: (actionId, pathIndex = 0) => beginHealthPreview({
        id: `api:${actionId}:${pathIndex}`,
        path: Math.max(0, Math.trunc(Number(pathIndex) || 0)),
        action: { id: actionId, label: actionId },
      }),
      applyHealthPreview,
      cancelHealthPreview,
      getSelfIntersections: (pathData = null, options = {}) => clone(inspectSelfIntersections(pathData, options)),
      focusSelfIntersection: (index = 0, pathData = null) => focusSelfIntersection(index, pathData, { announce: false }),
      togglePerformanceOverlay: () => Perf?.toggleOverlay?.(),
      focusCorrection: (index = 0) => focusCorrectionItem(state.correctionPlan?.[Number(index) || 0], { announce: false }),
      toggleComparisonReplay,
      openTutorial: (profileId) => openTutorial(profileId),
      startPractice: (profileId) => startPractice(profileId),
      restartPractice,
      exitPractice: () => exitPractice({ announce: false }),
      openWorkshop: (levelId = null) => {
        const level = levelId ? state.levels[getLevelIndexById(levelId)] : currentCustomLevel();
        openWorkshop(level?.custom ? { level } : {});
      },
      importSvgText: (svgText, fileName = "niveau.svg") => {
        const analysis = sanitizeSvg(svgText);
        openWorkshop({ analysis, fileName });
        return clone(analysis);
      },
      getWorkshopState: () => state.workshop ? clone({
        fileName: state.workshop.fileName,
        editLevelId: state.workshop.editLevelId,
        closed: state.workshop.closed,
        starts: state.workshop.starts,
        ends: state.workshop.ends,
        geometryCount: state.workshop.analysis?.geometryCount || 0,
        hasSolution: Array.isArray(state.workshop.solution) && state.workshop.solution.length > 0,
        constructive: state.workshop.constructive ? {
          a: state.workshop.constructive.a,
          b: state.workshop.constructive.b,
          operation: state.workshop.constructive.operation,
          selecting: state.workshop.constructive.selecting,
          preview: state.workshop.constructive.preview,
          offsetOperand: state.workshop.constructive.offsetOperand,
          offsetDistance: clamp(Number($.workshopOffsetDistance?.value) || 0, -80, 80),
          offsetPreview: state.workshop.constructive.offsetPreview,
          history: state.workshop.constructive.history.length,
          revision: state.workshop.constructive.revision,
        } : null,
      }) : null,
      setWorkshopOperands,
      setWorkshopBooleanOperation,
      previewWorkshopBoolean,
      applyWorkshopBooleanPreview,
      cancelWorkshopConstructivePreview,
      undoWorkshopBooleanApplication,
      setWorkshopOffsetOperand: (index) => {
        const constructive = state.workshop?.constructive;
        const count = workshopOffsetOperands().length;
        if (!constructive || !count) return false;
        constructive.offsetOperand = clamp(Math.trunc(Number(index) || 0), 0, count - 1);
        constructive.offsetPreview = null;
        renderWorkshopConstructiveControls();
        return true;
      },
      setWorkshopOffsetDistance: (distanceValue) => {
        if (!state.workshop?.constructive || !$.workshopOffsetDistance) return false;
        $.workshopOffsetDistance.value = String(clamp(Number(distanceValue) || 0, -80, 80));
        state.workshop.constructive.offsetPreview = null;
        renderWorkshopConstructiveControls();
        return true;
      },
      previewWorkshopOffset,
      applyWorkshopOffsetPreview,
      cancelWorkshopOffsetPreview,
      exportLevels: exportCustomLevels,
      startSolutionAuthoring: startAuthoringSolution,
      saveSolution: saveAuthoringSolution,
      cancelSolution: cancelAuthoring,
      runPerformanceBenchmark,
      insertNodeAtParameter: (pathIndex, segmentIndex, t) => insertNodeOnSegment(pathIndex, segmentIndex, t, { announce: false }),
      elevateQuadraticPath: (pathIndex) => elevateQuadraticOnPath(pathIndex, { announce: false }),
      notify: (title, message, tone = "info") => showToast(title, message, tone),
    });
  }

  initialize();
})();
