(function startBezierLab() {
  "use strict";

  // Ce fichier orchestre l’interface ; les calculs purs et modules lourds restent séparés.
  const Core = window.BezierCore;
  const StateCodecs = window.BezierStateCodecs;
  const EditorHistory = window.BezierEditorHistory;
  const builtInLevels = Array.from(window.BEZIER_BUILTIN_LEVELS || []);
  const Perf = window.BezierPerf || null;
  const PersistentStorage = window.BezierStorage || null;
  const GeometryCore = window.BezierGeometryCore || null;
  const Catalog = window.BezierPenCatalog;
  if (!Core || !StateCodecs || !EditorHistory || !Catalog || builtInLevels.length === 0) {
    throw new Error("Bézier Lab n’a pas pu charger son moteur, son état ou ses niveaux.");
  }
  const {
    PEN_PROFILES,
    PEN_PROFILE_IDS,
    MIRROR_MODE_IDS,
    AFFINITY_NODE_KINDS,
    AFFINITY_KIND_IDS,
    GUIDED,
    VISUAL_GUIDES,
    HINT_LEVELS,
    PRACTICE_SEQUENCES,
  } = Catalog;
  const locationParams = new URLSearchParams(new URL(document.baseURI).search);
  const debugRequested = locationParams.get("debug") === "1";
  const APP_VERSION = "2.3.22";
  let lastRuntimeError = null;
  let workshop = null;

  const {
    SVG_NS,
    buildCompoundPath,
    buildSubpath,
    clamp,
    compareSampleSets,
    createSpatialIndex,
    nearestDistances,
    clone,
    constrainPoint,
    countNodes,
    deviationBand,
    insertNodeAtT,
    elevateQuadraticSegments,
    distance,
    makeId,
    percentile,
    point,
    reflectHandle,
    removeEditablePoint,
    reverseEditablePath,
    round,
    sanitizeLevelDefinition,
    sanitizeSolution,
    sanitizeSvg,
    parseLevelPack,
    createLevelPack,
    scoreDescriptor,
    scoreFromSamples,
  } = Core;

  // 100 % logique correspond à l’ancien rendu physique à 64 %.
  const CAMERA_REFERENCE_SCALE = 1;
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
    placement: Object.freeze({
      label: "placement des nœuds",
      levelIds: Object.freeze(["angles-nets", "goutte-asymetrique"]),
    }),
    tangents: Object.freeze({
      label: "tangentes et poignées",
      levelIds: Object.freeze(["cercle-equilibre", "goutte-asymetrique", "nuage-trois-lobes"]),
    }),
    "independent-handles": Object.freeze({
      label: "poignées dissociées",
      levelIds: Object.freeze(["coeur-debutant", "goutte-asymetrique"]),
    }),
    efficiency: Object.freeze({ label: "économie de nœuds", levelIds: Object.freeze(["capsule", "angles-nets"]) }),
    "open-path": Object.freeze({ label: "courbes ouvertes", levelIds: Object.freeze(["vague-s"]) }),
    contours: Object.freeze({ label: "contours multiples", levelIds: Object.freeze(["anneau-double"]) }),
  });
  const UI_DENSITIES = new Set(["compact", "auto", "comfortable"]);
  const LANDSCAPE_PHONE = "(max-height: 500px) and (min-width: 560px) and (max-width: 1000px)";
  const PERFORMANCE_MODES = new Set(["precise", "auto", "economy"]);
  const THEME_SEQUENCE = Object.freeze(["dark", "light", "bezier"]);
  const THEME_LABELS = Object.freeze({ dark: "Sombre", light: "Clair", bezier: "Bleu Bézier Game" });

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
    contextLayer: document.getElementById("level-context-layer"),
    overlayLayer: document.getElementById("level-overlay-layer"),
    targetStartLayer: document.getElementById("target-start-layer"),
    comparisonReplaySolution: document.getElementById("comparison-replay-solution"),
    comparisonReplayUser: document.getElementById("comparison-replay-user"),
    userPath: document.getElementById("user-path"),
    traceLayer: document.getElementById("trace-layer"),
    overflowLayer: document.getElementById("overflow-layer"),
    resultQualityLayer: document.getElementById("result-quality-layer"),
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
    stageResultNodes: document.getElementById("stage-result-nodes"),
    stageResultNodesUnit: document.getElementById("stage-result-nodes-unit"),
    stageResultNodesMax: document.getElementById("stage-result-nodes-max"),
    stageResultKicker: document.getElementById("stage-result-kicker"),
    stageResultTitle: document.getElementById("stage-result-title"),
    stageResultSummary: document.getElementById("stage-result-summary"),
    stageResultCoach: document.getElementById("stage-result-coach"),
    stageResultCompare: document.getElementById("stage-result-compare"),
    stageResultReplay: document.getElementById("stage-result-replay"),
    rubberBandToggle: document.getElementById("rubber-band-toggle"),
    stageResultPractice: document.getElementById("stage-result-practice"),
    stageResultCorrect: document.getElementById("stage-result-correct"),
    stageResultNext: document.getElementById("stage-result-next"),
    stageMessageLane: document.getElementById("stage-message-lane"),
    stageNodeCounter: document.getElementById("stage-node-counter"),
    stageFinishButton: document.getElementById("stage-finish-button"),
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
    stageLevelPrevious: document.getElementById("stage-level-previous"),
    stageLevelNext: document.getElementById("stage-level-next"),
    nodesUsed: document.getElementById("nodes-used"),
    nodesMax: document.getElementById("nodes-max"),
    nodesIdeal: document.getElementById("nodes-ideal"),
    budgetFill: document.getElementById("budget-fill"),
    budgetTrack: document.querySelector(".budget-track"),
    budgetStatus: document.getElementById("budget-status"),
    stageStatus: document.getElementById("stage-status"),
    stageProgressMessage: document.getElementById("stage-progress-message"),
    stageProgressToggle: document.getElementById("stage-progress-toggle"),
    stageProgressDetail: document.getElementById("stage-progress-detail"),
    checkButton: document.getElementById("check-button"),
    checkButtonLabel: document.querySelector("#check-button > span"),
    showSolutionButton: document.getElementById("show-solution-button"),
    hintLevelControl: document.querySelector(".hint-level-control"),
    hintButtonLabel: document.getElementById("hint-button-label"),
    undoButton: document.getElementById("undo-button"),
    redoButton: document.getElementById("redo-button"),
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
    pathStyleButtons: Array.from(document.querySelectorAll("[data-path-style-choice]")),
    profileTutorialButton: document.getElementById("profile-tutorial-button"),
    profilePracticeButton: document.getElementById("profile-practice-button"),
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
    guidedAutoFinishRow: document.getElementById("guided-auto-finish-row"),
    guidedAutoFinish: document.getElementById("guided-auto-finish"),
    freePlay: document.getElementById("free-play"),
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

  function isQuotaError(error) {
    return error?.name === "QuotaExceededError" || error?.code === 22;
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn(`Écriture impossible pour ${key}`, error);
      if (key === STORAGE.progress || key === STORAGE.customLevels || key === STORAGE.settings) {
        state.persistFailure = { quotaExceeded: isQuotaError(error) };
      }
      return false;
    }
  }

  const savedCustomLevels = [];
  const isolatedTestState = locationParams.get("testState") === "clean";
  const savedProgress = StateCodecs.decodeProgress(isolatedTestState ? null : readStorage(STORAGE.progress, null));
  const savedSettings = StateCodecs.decodeSettings(isolatedTestState ? null : readStorage(STORAGE.settings, null), {
    viewportWidth: window.innerWidth,
    defaultLevelId: builtInLevels[0].id,
  });
  savedSettings.advancedMode = !isolatedTestState && readStorage(STORAGE.settings, null)?.advancedMode === true;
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
    contextFraming: false,
    tutorialProfile: PEN_PROFILE_IDS.has(savedProfileId) ? savedProfileId : "bezier-game",
    practice: null,
    progress: savedProgress,
    settings: savedSettings,
    advancedMode: locationParams.get("advanced") === "1" || savedSettings.advancedMode,
    modifiers: {
      snap: false,
      snapHeld: false,
      breakHandles: false,
    },
    hintUsed: false,
    targetSamples: [],
    targetSpatialIndex: null,
    targetFillRaster: null,
    targetBounds: null,
    autoPerformance: { effective: "precise", slowVotes: 0, fastVotes: 0 },
    persistFailure: { quotaExceeded: false },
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
      correctionFocus: false,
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
    tracePieces: [],
    overflow: { index: null, pieces: new Map() },
    healthPathData: null,
    healthExpectedClosed: null,
    healthReport: null,
  };

  function perfMeasure(name, callback) {
    return Perf?.measure ? Perf.measure(name, callback) : callback();
  }

  function currentLevel() {
    return state.levelVariant || state.levels[state.levelIndex];
  }

  function progressFor(levelId) {
    return state.progress.levels[levelId] || { bestScore: null, attempts: 0, completed: false };
  }

  function saveProgress({ announce = false } = {}) {
    state.progress = StateCodecs.decodeProgress(state.progress);
    const ok = writeStorage(STORAGE.progress, state.progress);
    if (!ok && announce) {
      showToast(
        "Progression non enregistrée",
        persistFailureDetail("La progression n’a pas pu être enregistrée dans ce navigateur."),
        "error",
      );
    }
    return ok;
  }

  let settingsPersistWarned = false;

  function saveSettings() {
    const advancedMode = state.settings.advancedMode === true;
    state.settings = StateCodecs.decodeSettings(state.settings, {
      viewportWidth: window.innerWidth,
      defaultLevelId: builtInLevels[0].id,
    });
    state.settings.advancedMode = advancedMode;
    const ok = writeStorage(STORAGE.settings, state.settings);
    if (!ok && !settingsPersistWarned) {
      settingsPersistWarned = true;
      showToast(
        "Réglages non enregistrés",
        persistFailureDetail("Les préférences n’ont pas pu être enregistrées dans ce navigateur."),
        "error",
      );
    }
    return ok;
  }

  function applyAdvancedMode() {
    if (state.advancedMode && !document.querySelector('[data-feature-style="advanced"]')) {
      const template = document.getElementById("advanced-style-template");
      if (template) {
        const style = template.content.querySelector("style").cloneNode(true);
        style.dataset.featureStyle = "advanced";
        document.head.append(style);
      } else {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "css/advanced.css";
        link.dataset.featureStyle = "advanced";
        link.addEventListener("error", () => link.remove(), { once: true });
        document.head.append(link);
      }
    }
    $.root.dataset.advanced = String(state.advancedMode);
    document.getElementById("advanced-mode-toggle").checked = state.advancedMode;
    if (!state.advancedMode) Perf?.hideHud?.();
  }

  function setAdvancedMode(enabled) {
    const next = Boolean(enabled);
    if (next === state.advancedMode) return;
    // An unfinished workshop draft is kept intact; save/cancel it before leaving.
    if (!next && (state.authoring?.active || $.workshopDialog?.open)) {
      document.getElementById("advanced-mode-toggle").checked = true;
      showToast("Atelier ouvert", "Enregistrez ou annulez le niveau avant de quitter le mode avancé.", "info");
      return;
    }
    if (!next && state.practice?.active) exitPractice({ announce: false });
    // Un tracé libre n’a suivi ni budget ni repères : il ne devient pas une tentative notée.
    const freeTrace = !next && freePlay() && state.paths.length > 0;
    state.advancedMode = next;
    state.settings.advancedMode = next;
    state.regionPaintPreview = false;
    state.healthPreview = null;
    state.compactToolsOpen = false;
    state.compactPanel = null;
    if (!next) {
      state.mode = "pen";
      window.BezierContinuation?.stopDualChallenge?.();
      for (const id of ["tutorial-dialog", "academy-dialog", "stack-dialog"]) document.getElementById(id)?.close?.();
    } else {
      window.BezierFeatures?.load?.("continuation")
        ?.then?.(() => window.BezierContinuation?.syncProfileBar?.())
        .catch(() => {});
    }
    applyAdvancedMode();
    applyLayout();
    updatePenProfileUi();
    applyFocusMode();
    renderScene();
    saveSettings();
    if (freeTrace) restartLevel();
    document.dispatchEvent(new CustomEvent("bezier:advanced-mode", { detail: { enabled: next } }));
    requestAnimationFrame(() => refreshCameraLayout({ preserveView: true }));
  }

  function guardAdvancedShortcut(event) {
    if (state.advancedMode || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const owned = window.BezierFeatureLoaderCore?.hasProtectedKeyboardOwner(event);
    const modifier = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const hidden =
      (!modifier && !event.altKey && ["a", "l", "t", "g", "f", "v", "]"].includes(key)) ||
      (modifier && event.shiftKey && key === "e") ||
      (modifier && event.altKey && ["p", "d"].includes(key));
    if (hidden && (!owned || modifier)) {
      if (!owned) event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  function currentPenProfileId() {
    if (!state.advancedMode) return "bezier-game";
    return PEN_PROFILE_IDS.has(state.settings.penProfile) ? state.settings.penProfile : "bezier-game";
  }

  function guidedAutoFinishEnabled() {
    return state.advancedMode && currentPenProfileId() === "bezier-game" && state.settings.guidedAutoFinish === true;
  }

  function guidedArrivalAutoFinishEnabled() {
    return (
      guidedAutoFinishEnabled() ||
      (currentPenProfileId() === "bezier-game" &&
        window.BezierAcademyLesson?.autoFinishOnArrival(currentLevel().id) === true)
    );
  }

  // Le dernier nœud est posé sur le repère Fin : il ne reste rien à tracer, seulement à terminer.
  function arrivedAtGuidedEnd() {
    if (freePlay() || state.authoring?.active || state.practice?.active) return false;
    if (currentPenProfileId() !== "bezier-game" || state.activePathIndex === null || currentLevel().closed)
      return false;
    const points = state.paths[state.activePathIndex]?.points || [];
    const contourIndex = contourIndexForNextPath();
    const end = guidedEndPoint(contourIndex);
    return Boolean(end && points.length >= expectedNodesForContour(contourIndex) && distance(points.at(-1), end) < 0.5);
  }

  function nodeBudgetSpent() {
    return !freePlay() && !state.authoring?.active && countNodes(state.paths) >= currentLevel().maxNodes;
  }

  function freePlay() {
    return state.advancedMode && state.settings.freePlay;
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

  function affinityKindForPoint(pathPoint) {
    if (!pathPoint) return null;
    const hasHandle = distance(pathPoint.in, pathPoint) > 0.8 || distance(pathPoint.out, pathPoint) > 0.8;
    return hasHandle ? affinityKindFromMirror(pointMirrorMode(pathPoint)) : "sharp";
  }

  function mirrorFromAffinityKind(kind) {
    return AFFINITY_NODE_KINDS[kind] || "angle";
  }

  function profileMirrorMode(profileId = currentPenProfileId()) {
    if (profileId === "figma") return state.settings.figmaMirrorMode;
    return "angle";
  }

  function profileUsesMirrorModes(profileId = currentPenProfileId()) {
    return profileId === "figma" || profileId === "affinity";
  }

  function profileIsOrientedPath(profileId = currentPenProfileId()) {
    return profileId === "illustrator" || profileId === "affinity";
  }

  function affinitySmartAssistCopy() {
    return (
      window.BezierCourseCore?.smartAssistCopy?.() ||
      "Smart est une assistance Affinity : il propose un lissage. Ce n’est pas une magie, ni une contrainte que Figma ou Illustrator exposent sous ce nom."
    );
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
    return (
      distance(candidate, target) <=
      stageUnitsForPixels(matchMedia("(pointer: coarse)").matches ? Math.max(18, radiusPx) : radiusPx)
    );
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
    return state.practice?.exercise || PRACTICE_SEQUENCES[profileId] || PRACTICE_SEQUENCES["bezier-game"];
  }

  function currentPracticeStep() {
    if (!state.practice?.active || state.practice.completed) return null;
    return practiceSequence(state.practice.profileId).steps[state.practice.stepIndex] || null;
  }

  function capturePracticeSession() {
    const history = editorHistory.exportStacks();
    return clone({
      levelId: currentLevel().id,
      freePlay: state.settings.freePlay,
      resultOpen: !$.stageResultSheet.hidden,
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
    if (state.practice?.active) window.BezierFeedbackPosition?.positionCoach($);
  }

  function renderPracticeCoach() {
    if (!$.practiceCoach) return;
    const active = Boolean(state.practice?.active);
    $.practiceCoach.hidden = !active;
    window.BezierContinuation?.syncPracticeAction(state.practice);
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
      if ($.practiceStepCount)
        $.practiceStepCount.textContent = total === 1 ? "Geste réussi" : `${total} gestes sur ${total}`;
      if ($.practiceInstruction)
        $.practiceInstruction.textContent =
          sequence.conclusion ||
          `Vous avez reproduit les gestes distinctifs du profil ${profile.label}. Revenez au niveau pour les appliquer sur une forme notée.`;
      if ($.practiceGestureKey) $.practiceGestureKey.textContent = "✓";
      if ($.practiceGestureLabel)
        $.practiceGestureLabel.textContent =
          total === 1 ? sequence.steps[0].gesture : "Tous les gestes ont été reconnus";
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
      case "space-pose":
        return type === "anchor-created" && detail.profileId === "illustrator";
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
        return (
          type === "anchor-created" && detail.profileId === "illustrator" && detail.usedCommand && detail.unequalLinked
        );
      case "break":
        return (
          (type === "anchor-created" || type === "handle-adjusted") &&
          detail.profileId === "illustrator" &&
          detail.broken
        );
      case "close-drag":
        return (
          type === "path-closed" && detail.profileId === "illustrator" && detail.dragged && detail.closeIndex === 0
        );
      case "guided-start":
        return type === "guided-start" && detail.profileId === "bezier-game";
      case "budget-ready":
        return type === "node-count" && detail.profileId === "bezier-game" && detail.count >= detail.expected;
      case "guided-finish":
        return type === "path-closed" && detail.profileId === "bezier-game";
      case "affinity-sharp":
        return type === "anchor-created" && detail.profileId === "affinity" && !detail.hasCurve;
      case "affinity-smooth":
        return (
          type === "anchor-created" &&
          detail.profileId === "affinity" &&
          detail.hasCurve &&
          detail.mirrorMode === "angle"
        );
      case "affinity-smart":
        return (
          detail.profileId === "affinity" &&
          (detail.nodeKind === "smart" || detail.mirrorMode === "angle-length") &&
          (type === "node-kind-changed" || type === "anchor-created" || type === "handle-adjusted") &&
          Boolean(detail.hasCurve || detail.appliedAssist)
        );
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
      const relevant = new Set([
        "anchor-created",
        "handle-adjusted",
        "path-finished-open",
        "path-resumed",
        "path-closed",
      ]);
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
      if (state.practice.exercise) renderTargetHelpers();
    } else {
      state.practice.stepIndex += 1;
    }
    renderPracticeCoach();
    setPracticeNudge(
      state.practice.completed
        ? "Séquence complète. Vous pouvez revenir à votre niveau."
        : "Geste reconnu. Passez à l’étape suivante.",
      "success",
    );
    return true;
  }

  // Fermer la page pendant un exercice ne doit pas laisser ses réglages à la prochaine visite.
  window.addEventListener("pagehide", () => {
    const saved = state.practice?.saved || state.authoring?.saved;
    if (!saved) return;
    writeStorage(STORAGE.settings, {
      ...state.settings,
      penProfile: saved.profileId,
      freePlay: saved.freePlay,
      lastLevelId: saved.lastLevelId || saved.levelId,
    });
  });

  function startPractice(profileId = currentPenProfileId(), exercise = null) {
    const safeProfileId = PEN_PROFILE_IDS.has(profileId) ? profileId : currentPenProfileId();
    if (state.practice?.active) exitPractice({ announce: false });
    const saved = capturePracticeSession();
    state.settings.freePlay = false;
    const sequence = exercise || practiceSequence(safeProfileId);
    state.practice = {
      exercise,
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
    loadLevel(sequence.levelId);
    setMode("pen");
    hideValidationFeedback({ clearMarker: true, clearReport: true });
    renderPracticeCoach();
    window.BezierFeatures.load("feedback-position")
      .then(positionPracticeCoach)
      .catch(() => {});
    if (!exercise)
      showToast(
        "Pratique guidée",
        `Quatre gestes ${PEN_PROFILES[safeProfileId].label} à reproduire. Vos scores ne seront pas modifiés.`,
        "info",
      );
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

    state.settings.freePlay = saved.freePlay;
    setPenProfile(saved.profileId, { announce: false });
    loadLevel(saved.levelId);
    state.paths = clone(saved.geometry?.paths || []);
    state.activePathIndex = Number.isInteger(saved.geometry?.activePathIndex) ? saved.geometry.activePathIndex : null;
    state.selected = saved.geometry?.selected ? clone(saved.geometry.selected) : null;
    editorHistory.importStacks(saved);
    state.hintLevel = Number.isFinite(saved.hintLevel)
      ? clamp(Math.round(saved.hintLevel), 0, HINT_LEVELS.length - 1)
      : saved.showSolution
        ? 3
        : 0;
    state.showSolution = state.hintLevel > 0;
    state.maxHintLevelUsed = Number.isFinite(saved.maxHintLevelUsed)
      ? clamp(Math.round(saved.maxHintLevelUsed), 0, HINT_LEVELS.length - 1)
      : state.hintLevel;
    state.correctionPlan = Array.isArray(saved.correctionPlan) ? clone(saved.correctionPlan) : [];
    state.lastScore = saved.lastScore ? clone(saved.lastScore) : null;
    state.lastDiagnostic = saved.lastDiagnostic ? clone(saved.lastDiagnostic) : null;
    state.hintUsed = Boolean(saved.hintUsed);
    state.validationReport = saved.validationReport ? clone(saved.validationReport) : null;
    state.finishState = saved.finishState ? clone(saved.finishState) : null;
    state.camera = saved.camera ? clone(saved.camera) : state.camera;
    state.restoredCameraRevision = state.levelLoadRevision;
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
    if (saved.resultOpen && state.lastScore) showStageResult(state.lastScore);
    if (announce)
      showToast(
        wasCompleted ? "Pratique terminée" : "Pratique quittée",
        "Votre niveau précédent a été restauré sans modification.",
        wasCompleted ? "success" : "info",
      );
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
      return { icon: "∿", label: "Glisser pour courber · clic pour insérer", tone: "default" };
    }

    if (target?.kind === "handle") {
      return { icon: "↗", label: modifierBreak(event) ? "Poignée libre" : "Ajuster la poignée", tone: "default" };
    }

    if (target?.kind === "anchor") {
      const pathItem = state.paths[target.pathIndex];
      const pointIndex = target.pointIndex;
      const lastIndex = (pathItem?.points?.length || 1) - 1;
      if (!pathItem) return null;

      if (
        state.activePathIndex === null &&
        pathItem.finished &&
        !pathItem.closed &&
        (pointIndex === 0 || pointIndex === lastIndex)
      ) {
        return { icon: "↗", label: "Reprendre cette extrémité", tone: "success" };
      }

      if (state.activePathIndex === target.pathIndex && pathItem.points.length >= 2) {
        if (profileId === "figma" && pointIndex < lastIndex) {
          return { icon: "○", label: pointIndex === 0 ? "Fermer au départ" : "Fermer sur ce nœud", tone: "success" };
        }
        if (pointIndex === 0 && profileId !== "figma" && (profileId !== "bezier-game" || currentLevel().closed)) {
          if (profileId === "bezier-game") {
            const expected = expectedNodesForContour(contourIndexForNextPath());
            const missing = Math.max(0, expected - pathItem.points.length);
            if (missing > 0)
              return {
                icon: "!",
                label: `${missing} nœud${missing > 1 ? "s" : ""} manquant${missing > 1 ? "s" : ""}`,
                tone: "warning",
              };
            return { icon: "✓", label: "Fermer et valider", tone: "success" };
          }
          return { icon: "○", label: "Cliquer ou glisser pour fermer", tone: "success" };
        }
        if (
          profileIsOrientedPath(profileId) &&
          pointIndex === lastIndex &&
          distance(pathItem.points[pointIndex].out, pathItem.points[pointIndex]) > 0.8
        ) {
          return {
            icon: "⌁",
            label: profileId === "affinity" ? "Repartir en Sharp" : "Repartir en angle",
            tone: "default",
          };
        }
      }
      return { icon: "•", label: "Point existant", tone: "default", compact: true };
    }

    if (profileIsOrientedPath(profileId) && state.activePathIndex !== null && modifierCommand(event)) {
      return {
        icon: "⌘",
        label: profileId === "affinity" ? "Clic : finir ouvert" : "Clic : finir · glisser : poignées inégales",
        tone: "default",
      };
    }

    if (arrivedAtGuidedEnd()) return { icon: "✓", label: "Cliquer pour terminer", tone: "success" };

    if (profileId === "bezier-game" && state.hoverPoint && !freePlay()) {
      const contourIndex = contourIndexForNextPath();
      const activePath = state.activePathIndex === null ? null : state.paths[state.activePathIndex];
      if (!activePath) {
        const start = guidedStartPoint(contourIndex);
        if (start && isNearStagePoint(state.hoverPoint, start, GUIDED.startRadiusPx))
          return { icon: "●", label: "Placer le départ", tone: "success" };
        return { icon: "!", label: "Départ imposé", tone: "warning" };
      }
      const end = guidedEndPoint(contourIndex);
      const expected = expectedNodesForContour(contourIndex);
      if (end && isNearStagePoint(state.hoverPoint, end, GUIDED.magnetRadiusPx)) {
        const missing = Math.max(0, expected - activePath.points.length);
        if (missing > 0)
          return { icon: "!", label: `${missing} nœud${missing > 1 ? "s" : ""} avant la fin`, tone: "warning" };
        return {
          icon: "✓",
          label:
            currentLevel().closed || guidedArrivalAutoFinishEnabled()
              ? "Terminer au repère"
              : "Repère atteint · Entrée",
          tone: "success",
        };
      }
    }

    if (nodeBudgetSpent()) return { icon: "!", label: "Plus de nœud disponible", tone: "warning" };

    return state.activePathIndex === null
      ? { icon: "●", label: "Commencer un tracé", tone: "default" }
      : { icon: "●", label: "Ajouter un nœud", tone: "default" };
  }

  function hidePenCursorHud() {
    if (!$.penCursorHud) return;
    $.penCursorHud.hidden = true;
    $.stage.removeAttribute("data-pen-action");
  }

  function placeCursorHud(client, { icon, label, tone = "default", compact = false, penTool = false }) {
    $.penCursorHud.hidden = false;
    $.penCursorHud.dataset.tone = tone;
    $.penCursorHud.dataset.compact = String(Boolean(compact));
    $.penCursorHud.dataset.penTool = String(Boolean(penTool));
    if ($.penCursorIcon) $.penCursorIcon.textContent = icon;
    if ($.penCursorLabel) $.penCursorLabel.textContent = label;
    const frameRect = $.stageFrame.getBoundingClientRect();
    let x = client.x - frameRect.left + 16;
    let y = client.y - frameRect.top + 16;
    const width = $.penCursorHud.offsetWidth || 120;
    const height = $.penCursorHud.offsetHeight || 28;
    if (x + width > frameRect.width - 8) x = client.x - frameRect.left - width - 14;
    if (y + height > frameRect.height - 8) y = client.y - frameRect.top - height - 14;
    $.penCursorHud.style.setProperty(
      "--cursor-x",
      `${round(clamp(x, 8, Math.max(8, frameRect.width - width - 8)), 1)}px`,
    );
    $.penCursorHud.style.setProperty(
      "--cursor-y",
      `${round(clamp(y, 8, Math.max(8, frameRect.height - height - 8)), 1)}px`,
    );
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
    $.stage.dataset.penAction = action.label;
    placeCursorHud(event ? point(event.clientX, event.clientY) : state.pointerClient, {
      ...action,
      penTool: state.mode === "pen" && action.icon === "●",
    });
  }

  function showDragHud(event, icon, label) {
    if (!$.penCursorHud || state.pointerType === "touch") return;
    placeCursorHud(point(event.clientX, event.clientY), { icon, label, compact: true });
  }

  function profileLevelInstruction(level = currentLevel()) {
    const profileId = currentPenProfileId();
    const base = level?.instruction || "Placez vos nœuds aux changements de direction, puis ajustez les poignées.";
    if (level?.pedagogy) {
      if (!level.closed && guidedArrivalAutoFinishEnabled()) {
        return "Suivez la cible jusqu’à l’arrivée : le tracé se termine automatiquement.";
      }
      return level.closed ? base : `${base} Choisissez Terminer (ou Échap) à la fin.`;
    }
    if (profileId === "figma") {
      return level?.closed
        ? `${base} En profil Figma, terminez en cliquant un nœud déjà présent ; Échap conserve le réseau ouvert.`
        : `${base} Appuyez sur Échap pour laisser le réseau ouvert, puis reprenez-le depuis l’une de ses extrémités.`;
    }
    if (profileId === "illustrator") {
      return level?.closed
        ? `${base} Revenez sur le premier nœud : cliquez pour fermer, ou glissez pour régler la tangente de fermeture.`
        : `${base} Terminez par Ctrl/Cmd-clic hors du chemin, ou par Échap avec l’aperçu élastique visible.`;
    }
    if (profileId === "affinity") {
      return level?.closed
        ? `${base} En profil Affinity, fermez sur le premier nœud. Sélectionnez un nœud pour le convertir en Sharp, Smooth ou Smart.`
        : `${base} Terminez ouvert par Échap ou Ctrl/Cmd-clic. Sharp, Smooth et Smart convertissent le nœud sélectionné.`;
    }
    return level?.closed
      ? `${base} Commencez dans le repère Départ, puis revenez dans ce même repère : la fermeture s’aimante.`
      : `${base} Commencez au repère Départ et atteignez le repère Fin : le dernier nœud s’y aimante${guidedAutoFinishEnabled() ? " et termine le contour automatiquement" : ". Choisissez Terminer, ou appuyez sur Échap"}.`;
  }

  function updateLevelInstruction() {
    if (!$.levelInstruction) return;
    $.levelInstruction.textContent = state.authoring?.active
      ? "Tracez la solution experte contour par contour. Le nombre de nœuds utilisé deviendra le budget idéal du niveau."
      : profileLevelInstruction();
  }

  function tutorialDiagramMarkup(profileId) {
    return window.BezierTutorialDiagrams?.markup?.(profileId) || "";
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
  }

  async function openTutorial(profileId = currentPenProfileId()) {
    $.tutorialDialog.returnFocus = document.activeElement;
    try {
      await window.BezierFeatures?.loadStyle?.("tutorial", "css/tutorial.css");
      await window.BezierFeatures?.load?.("tutorial-diagrams");
    } catch (error) {
      console.error(error);
      showToast("Tutoriel sans mise en forme", "La feuille du tutoriel n’a pas pu être chargée.", "warning");
    }
    renderTutorialProfile(profileId);
    openDialogWithFocus($.tutorialDialog, "#tutorial-title");
  }

  function openDialogWithFocus(dialog, targetSelector) {
    if (!dialog || dialog.open) return;
    dialog.returnFocus ||= document.activeElement;
    dialog.showModal();
    dialog.querySelector(targetSelector)?.focus({ preventScroll: true });
  }

  function handleTutorialTabKey(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const buttons = $.tutorialProfileButtons;
    const currentIndex = Math.max(0, buttons.indexOf(event.currentTarget));
    const nextIndex =
      event.key === "Home"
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
    $.mirrorModeButtons.forEach((button) =>
      button.addEventListener("click", () => setFigmaMirrorMode(button.dataset.mirrorMode)),
    );
    $.figmaRegionPreview?.addEventListener("click", () => toggleFigmaRegionPreview());
    $.figmaRegionApply?.addEventListener("click", () => applyFigmaRegionPaint());
  }

  function bindAffinityNodeEvents() {
    if (affinityNodeEventsBound || !$.affinityNodes) return;
    affinityNodeEventsBound = true;
    $.affinityNodeButtons.forEach((button) =>
      button.addEventListener("click", () => setAffinityNodeKind(button.dataset.affinityNode)),
    );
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

  function revealAffinityNodeControls() {
    if (currentPenProfileId() === "affinity") $.affinityNodes?.scrollIntoView({ block: "nearest" });
  }

  function updatePenProfileUi() {
    const profileId = currentPenProfileId();
    hydratePenProfileControls(profileId);
    const profile = PEN_PROFILES[profileId];
    $.root.dataset.penProfile = profileId;
    $.toolButtons.forEach((button) => {
      const unavailable = profileId === "bezier-game" && button.dataset.mode === "edit";
      const active = button.dataset.mode === state.mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute("aria-disabled", String(unavailable));
      if (unavailable) button.title = "Indisponible en mode Bézier Game : utilisez Annuler pour corriger";
      else if (button.dataset.mode === "edit") button.removeAttribute("title");
    });
    $.stage.classList.toggle("is-pen-mode", state.mode === "pen");
    $.stage.classList.toggle("is-edit-mode", state.mode === "edit");
    applyPathStyle();
    $.penProfileButtons.forEach((button) => {
      const active = button.dataset.penProfile === profileId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
      button.disabled = Boolean(state.practice?.active || state.authoring?.active);
    });
    if ($.profilePracticeButton)
      $.profilePracticeButton.disabled = Boolean(state.practice?.active || state.authoring?.active);
    updateStageLevelLabel();
    if ($.profileBehaviorMark) $.profileBehaviorMark.textContent = profile.mark;
    if ($.profileBehaviorName) $.profileBehaviorName.textContent = profile.label;
    if ($.profileBehaviorSubtitle) $.profileBehaviorSubtitle.textContent = profile.subtitle;
    if ($.profileBehaviorSummary) {
      $.profileBehaviorSummary.textContent =
        profileId === "bezier-game" && !guidedAutoFinishEnabled()
          ? "Le départ et l’arrivée restent magnétiques, mais vous confirmez la fin avec Entrée. Le jeu ne termine donc pas le tracé à votre place."
          : profile.summary;
    }
    if ($.profileOpenBehavior) {
      $.profileOpenBehavior.textContent =
        profileId === "bezier-game" && !guidedAutoFinishEnabled()
          ? "Arrivée magnétique, confirmation par Entrée"
          : profile.openBehavior;
    }
    window.BezierContinuation?.syncProfileBar?.();
    if ($.profileCloseBehavior) $.profileCloseBehavior.textContent = profile.closeBehavior;
    if ($.profileHandleBehavior) $.profileHandleBehavior.textContent = profile.handleBehavior;
    if ($.figmaMirroring) $.figmaMirroring.hidden = profileId !== "figma";
    if ($.affinityNodes) $.affinityNodes.hidden = profileId !== "affinity";
    if ($.guidedAutoFinishRow) $.guidedAutoFinishRow.hidden = profileId !== "bezier-game";
    if ($.guidedAutoFinish) {
      $.guidedAutoFinish.checked = guidedAutoFinishEnabled();
      $.guidedAutoFinish.disabled = Boolean(state.practice?.active || state.authoring?.active);
    }
    if ($.freePlay) {
      $.freePlay.checked = freePlay();
      $.freePlay.disabled = Boolean(state.practice?.active || state.authoring?.active);
    }
    $.root.dataset.freePlay = String(freePlay());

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
    const canConvertAffinityNode = profileId === "affinity" && Boolean(selectedPoint);
    const nodeKind = canConvertAffinityNode ? affinityKindForPoint(selectedPoint) : null;
    $.affinityNodeButtons.forEach((button) => {
      const active = button.dataset.affinityNode === nodeKind;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
      button.disabled = !canConvertAffinityNode;
    });
    if ($.affinityNodeStatus) {
      $.affinityNodeStatus.textContent = !canConvertAffinityNode
        ? "Sélectionnez un nœud. Clic crée Sharp ; clic-glissé crée Smooth."
        : nodeKind === "smart"
          ? affinitySmartAssistCopy()
          : nodeKind === "sharp"
            ? "Sharp : angle ou poignées indépendantes."
            : "Smooth : poignées colinéaires, longueurs libres. C’est G1, pas G2.";
    }
    if ($.breakButtonText) {
      $.breakButtonText.textContent =
        profileId === "figma"
          ? "Miroir temporairement libre"
          : profileId === "affinity"
            ? "Convertir en Sharp"
            : "Poignées dissociées";
    }
    if ($.profilePracticeButton) {
      const label = $.profilePracticeButton.querySelector("span");
      if (label) label.textContent = `Pratiquer ${profile.label}`;
    }
    updateLevelInstruction();
    updateFigmaRegionPaintUi();
    saveSettings();
  }

  function setPenProfile(profileId, { announce = true } = {}) {
    if (!PEN_PROFILE_IDS.has(profileId)) return;
    const changed = state.settings.penProfile !== profileId;
    state.settings.penProfile = profileId;
    applyLayout();
    state.tutorialProfile = profileId;
    // Bézier Game corrige un point posé par Annuler ou Recommencer.
    if (profileId === "bezier-game") state.mode = "pen";
    setModifier("breakHandles", false);
    updatePenProfileUi();
    renderScene();
    revealAffinityNodeControls();
    if (changed && announce) {
      const reset =
        (state.activePathIndex !== null || state.paths.length > 0) &&
        !freePlay() &&
        !state.practice?.active &&
        !state.authoring?.active;
      if (reset) restartLevel();
      const profile = PEN_PROFILES[profileId];
      showToast(
        `Plume ${profile.label}`,
        reset ? "Tracé effacé pour ne pas mélanger les styles." : profile.summary,
        reset ? "warning" : "info",
      );
    }
    window.requestAnimationFrame(() => $.stage.focus({ preventScroll: true }));
  }

  function setGuidedAutoFinish(enabled, { announce = true } = {}) {
    state.settings.guidedAutoFinish = Boolean(enabled);
    updatePenProfileUi();
    renderScene();
    if (announce) {
      showToast(
        state.settings.guidedAutoFinish ? "Complétion automatique activée" : "Confirmation manuelle activée",
        state.settings.guidedAutoFinish
          ? "Atteindre le repère Fin terminera immédiatement une courbe ouverte."
          : "Le repère Fin aimante toujours le point, puis Entrée confirme la fin du tracé.",
        "info",
      );
    }
  }

  function setFreePlay(enabled, { announce = true } = {}) {
    const next = Boolean(enabled);
    const leaving = freePlay() && !next && (state.activePathIndex !== null || state.paths.length > 0);
    state.settings.freePlay = next;
    if (leaving) restartLevel();
    updatePenProfileUi();
    renderScene();
    if (announce)
      showToast(
        next ? "Mode libre" : "Mode noté",
        next ? "Sans score. Changer de Plume conserve le tracé." : "Changer de Plume relance la tentative.",
        "info",
      );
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
      const referenceType = outLength > 0.8 ? "out" : inLength > 0.8 ? "in" : null;
      if (referenceType && mode !== "none") {
        const oppositeType = referenceType === "out" ? "in" : "out";
        const targetLength =
          mode === "angle-length"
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
      const labels = {
        none: "Aucun miroir",
        angle: "Miroir de l’angle",
        "angle-length": "Miroir de l’angle et de la longueur",
      };
      showToast("Poignées Figma", labels[mode], "info");
    }
  }

  function setAffinityNodeKind(kind, { announce = true } = {}) {
    if (!AFFINITY_KIND_IDS.has(kind) || currentPenProfileId() !== "affinity") return false;
    const selected = state.selected;
    const pathPoint = selected ? state.paths[selected.pathIndex]?.points?.[selected.pointIndex] : null;
    if (!pathPoint) {
      updatePenProfileUi();
      return false;
    }
    state.settings.affinityNodeKind = kind;
    const mode = mirrorFromAffinityKind(kind);
    const before = snapshot();
    let appliedAssist = false;
    let hasCurve = false;
    const outLength = distance(pathPoint.out, pathPoint);
    const inLength = distance(pathPoint.in, pathPoint);
    hasCurve = Math.max(outLength, inLength) > 0.8;
    setPointMirrorMode(pathPoint, mode);
    const referenceType = outLength > 0.8 ? "out" : inLength > 0.8 ? "in" : null;
    if (referenceType && mode !== "none") {
      const oppositeType = referenceType === "out" ? "in" : "out";
      const targetLength =
        mode === "angle-length"
          ? distance(pathPoint[referenceType], pathPoint)
          : distance(pathPoint[oppositeType], pathPoint);
      pathPoint[oppositeType] = reflectHandle(pathPoint, pathPoint[referenceType], targetLength);
      appliedAssist = kind === "smart";
    }
    invalidateScore();
    commitTransaction(before);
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
        showToast(
          "Smart Affinity",
          hasCurve
            ? affinitySmartAssistCopy()
            : "Smart propose un lissage seulement si une poignée existe. Un clic sans glisser n’invente pas de courbe.",
          "info",
        );
      } else {
        const labels = { sharp: "Sharp : poignées indépendantes", smooth: "Smooth : angle lié, longueurs libres" };
        showToast("Nœud Affinity", labels[kind], "info");
      }
    }
    return true;
  }

  function smoothPathWithSpline(pathIndex, segments, { announce = true } = {}) {
    if (currentPenProfileId() !== "illustrator" && !freePlay()) return false;
    if (state.practice?.active || state.authoring?.active) return false;
    const idx =
      Number.isInteger(pathIndex) && state.paths[pathIndex]
        ? pathIndex
        : Number.isInteger(state.selected?.pathIndex) && state.paths[state.selected.pathIndex]
          ? state.selected.pathIndex
          : state.paths.length - 1;
    const targetPath = state.paths[idx];
    if (!targetPath || !Array.isArray(targetPath.points) || targetPath.points.length < 3) return false;
    // Boucle Figma avec une branche : les solveurs supposent un cycle qui repasse par le premier nœud.
    if (targetPath.closed && targetPath.closeIndex > 0) return false;
    const expected = targetPath.closed ? targetPath.points.length : targetPath.points.length - 1;
    if (!Array.isArray(segments) || segments.length !== expected) return false;
    for (const seg of segments) {
      if (
        !Array.isArray(seg) ||
        seg.length !== 4 ||
        seg.some((pt) => !pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y))
      ) {
        return false;
      }
    }
    const before = snapshot();
    const pts = targetPath.points;
    for (let i = 0; i < expected; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      a.out = point(segments[i][1].x, segments[i][1].y);
      b.in = point(segments[i][2].x, segments[i][2].y);
      a.linked = true;
      a.mirror = "angle";
      b.linked = true;
      b.mirror = "angle";
    }
    if (!targetPath.closed) {
      pts[0].in = point(pts[0].x, pts[0].y);
      pts[pts.length - 1].out = point(pts[pts.length - 1].x, pts[pts.length - 1].y);
    }
    if (Array.isArray(targetPath.segmentKinds)) {
      targetPath.segmentKinds = targetPath.segmentKinds.map(() => "cubic");
    }
    invalidateScore();
    commitTransaction(before);
    renderScene();
    if (announce) {
      showToast(
        "Outil Courbure (Hobby)",
        "Poignées interpolées depuis les ancres. Retouchez-les à la main ou annulez avec Ctrl/Cmd+Z.",
        "info",
      );
    }
    return true;
  }

  function figmaRegionEditable() {
    if (currentPenProfileId() !== "figma") return { ok: false, reason: "Choisissez le profil Figma." };
    if (state.paths.length > 1)
      return { ok: false, reason: "Une seule branche reste éditable. Ce n’est pas un Shape Builder." };
    const path = Number.isInteger(state.activePathIndex) ? state.paths[state.activePathIndex] : state.paths[0];
    if (!path?.closed || !path.points?.length)
      return { ok: false, reason: "Fermez un contour pour peindre ou vider sa région." };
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
      status.path.regionFilled !== false
        ? "Région peinte. Le tracé est inchangé."
        : "Région vidée. Le tracé est inchangé.",
      "info",
    );
    return status.path.regionFilled !== false;
  }

  function persistFailureDetail(fallback) {
    return state.persistFailure?.quotaExceeded
      ? "Le stockage du navigateur est plein. Libérez de l’espace, puis réessayez."
      : fallback;
  }

  function writeCustomLevelsFallback() {
    try {
      localStorage.setItem(STORAGE.customLevels, JSON.stringify(state.customLevels));
      return true;
    } catch (error) {
      console.warn(`Écriture impossible pour ${STORAGE.customLevels}`, error);
      state.persistFailure = { quotaExceeded: isQuotaError(error) };
      return false;
    }
  }

  function customLevelsSignature(levels) {
    return JSON.stringify((levels || []).map((level) => [level.id, level.updatedAt]));
  }

  let customLevelsHydrated = false;
  /** Identifiants présents en base à la dernière synchronisation de cet onglet. */
  let knownStoredLevelIds = new Set();
  /** Niveau demandé à l’ouverture mais pas encore chargé (parcours différé ou niveau local). */
  let resumeLevelId = "";
  let storageHydrationPromise = null;
  let storageHydrationTimer = null;
  let storageHydrationIdleCallback = null;
  let storageHydrationScheduled = true;

  function mergeCustomLevelSnapshots(stored, pending) {
    const merged = new Map((stored || []).map((level) => [level.id, level]));
    for (const level of pending || []) merged.set(level.id, level);
    return Array.from(merged.values());
  }

  /** Ajoute les niveaux créés par un autre onglet depuis la dernière synchronisation. */
  async function adoptLevelsFromOtherTabs() {
    const stored = await PersistentStorage.loadCustomLevels();
    const mine = new Set(state.customLevels.map((level) => level.id));
    const foreign = (stored || []).filter((level) => !mine.has(level?.id) && !knownStoredLevelIds.has(level?.id));
    if (!foreign.length) return;
    state.customLevels.push(...StateCodecs.decodeCustomLevels(foreign, sanitizeLevelDefinition).levels);
    state.levels = builtInLevels.concat(state.customLevels);
  }

  function withLevelStoreLock(action) {
    return navigator.locks?.request ? navigator.locks.request("bezier-lab-custom-levels", action) : action();
  }

  async function saveCustomLevels() {
    state.persistFailure = { quotaExceeded: false };
    if (!PersistentStorage?.saveCustomLevels) {
      return writeCustomLevelsFallback();
    }
    try {
      await ensureCustomLevelsHydrated();
      const result = await withLevelStoreLock(async () => {
        await adoptLevelsFromOtherTabs();
        return PersistentStorage.saveCustomLevels(state.customLevels);
      });
      if (result?.persisted !== false) knownStoredLevelIds = new Set(state.customLevels.map((level) => level.id));
      state.persistFailure = { quotaExceeded: Boolean(result?.quotaExceeded) };
      return result?.persisted !== false && (result?.count || 0) === state.customLevels.length;
    } catch (error) {
      console.warn("IndexedDB indisponible, repli vers localStorage", error);
      return writeCustomLevelsFallback();
    }
  }

  async function hydrateCustomLevels() {
    if (customLevelsHydrated) return state.customLevels;
    if (!PersistentStorage?.loadCustomLevels) {
      customLevelsHydrated = true;
      return state.customLevels;
    }
    const before = customLevelsSignature(state.customLevels);
    const pendingAtStart = state.customLevels.slice();
    const stored = await PersistentStorage.loadCustomLevels();
    const decoded = StateCodecs.decodeCustomLevels(stored, sanitizeLevelDefinition);
    const pending = customLevelsSignature(state.customLevels) === before ? pendingAtStart : state.customLevels;
    const hydrated = pending.length ? mergeCustomLevelSnapshots(decoded.levels, pending) : decoded.levels;
    for (const error of decoded.errors) console.warn(`Niveau IndexedDB ${error.index} ignoré`, error.message);
    const currentId = currentLevel()?.id || builtInLevels[0].id;
    const requestedId = resumeLevelId || state.settings.lastLevelId;
    const changed = customLevelsSignature(hydrated) !== customLevelsSignature(state.customLevels);
    state.customLevels = hydrated;
    state.levels = builtInLevels.concat(hydrated);
    customLevelsHydrated = true;
    knownStoredLevelIds = new Set(decoded.levels.map((level) => level.id));
    const requestedIndex = state.levels.findIndex((level) => level.id === requestedId);
    const currentIndex = state.levels.findIndex((level) => level.id === currentId);
    const nextIndex = requestedIndex >= 0 ? requestedIndex : Math.max(0, currentIndex);
    if (changed || nextIndex !== state.levelIndex) {
      const nextId = state.levels[nextIndex]?.id;
      const currentStillPresent = currentIndex >= 0;
      if (!currentStillPresent) {
        loadLevel(Math.max(0, requestedIndex >= 0 ? requestedIndex : 0));
      } else if (nextId && nextId !== currentId && canResumeLevel()) {
        loadLevel(nextIndex);
      } else {
        state.levelIndex = currentIndex;
        renderLevelList();
        workshop.updateCustomLevelSection();
      }
    }
    document.dispatchEvent(
      new CustomEvent("bezier:storage-ready", {
        detail: { levels: hydrated.length, merged: pending.length > 0 },
      }),
    );
    return hydrated;
  }

  function ensureCustomLevelsHydrated() {
    storageHydrationScheduled = false;
    if (storageHydrationTimer !== null) {
      window.clearTimeout(storageHydrationTimer);
      storageHydrationTimer = null;
    }
    if (storageHydrationIdleCallback !== null && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(storageHydrationIdleCallback);
      storageHydrationIdleCallback = null;
    }
    if (customLevelsHydrated) return Promise.resolve(state.customLevels);
    if (!storageHydrationPromise) {
      storageHydrationPromise = hydrateCustomLevels().catch((error) => {
        storageHydrationPromise = null;
        throw error;
      });
    }
    return storageHydrationPromise;
  }

  function scheduleCustomLevelHydration() {
    const afterLoad = () => {
      if (!storageHydrationScheduled) return;
      storageHydrationTimer = window.setTimeout(() => {
        storageHydrationTimer = null;
        if (!storageHydrationScheduled) return;
        const hydrate = () => {
          storageHydrationIdleCallback = null;
          ensureCustomLevelsHydrated().catch((error) => {
            console.warn("Hydratation IndexedDB impossible", error);
          });
        };
        if (typeof window.requestIdleCallback === "function") {
          storageHydrationIdleCallback = window.requestIdleCallback(hydrate, { timeout: 1000 });
        } else {
          hydrate();
        }
      }, 750);
    };
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
  }

  function runWorkshopUiAction(action) {
    return Promise.resolve()
      .then(action)
      .catch((error) => {
        console.error(error);
        showToast("Atelier indisponible", error?.message || "L’action n’a pas pu être terminée.", "error");
        return null;
      });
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
      if ([box.x, box.y, box.width, box.height].every(Number.isFinite) && (box.width > 0 || box.height > 0)) {
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      }
    } catch (_error) {
      /* le SVG peut être entre deux rendus */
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

    const toolbar = $.stageStatus.parentNode;
    if (!state.advancedMode && window.matchMedia(LANDSCAPE_PHONE).matches) {
      reserveTopBelow(document.querySelector(".topbar"));
      reserveLeftOf(toolbar);
      reserveLeftOf($.stageResultSheet);
      reserveBottomAbove($.bottomCommandDock);
      return insets;
    }
    reserveTopBelow($.commandIsland, 12);
    reserveTopBelow(toolbar, 14);
    // L’étiquette « Départ » se lit au-dessus de son repère : sur écran étroit, la consigne la couvrirait.
    const short = stageRect.height < 700;
    if (stageRect.width < 760 && !short && currentPenProfileId() === "bezier-game") insets.top += 30;
    reserveTopBelow($.stageResultSheet, 12);
    if ($.stageResultSheet && !$.stageResultSheet.hidden) insets.top = Math.max(insets.top, 118);
    reserveBottomAbove($.bottomCommandDock, 14);
    // Réserver la ligne fixe des messages au-dessus des commandes.
    // Écran court : un message passager peut recouvrir le bas du dessin.
    if (!short) reserveBottomAbove($.stageMessageLane, 14);

    if (stageRect.width >= 760) {
      if (state.settings.leftPanelOpen) reserveLeftOf($.levelPanel);
      if (state.settings.rightPanelOpen) reserveRightOf($.inspectorPanel);
      reserveRightOf(document.getElementById("dual-challenge-card"));
    }

    const maxHorizontal = Math.max(18, stageRect.width * 0.38);
    const maxVertical = Math.max(18, stageRect.height * 0.44);
    insets.left = Math.min(insets.left, maxHorizontal);
    insets.right = Math.min(insets.right, maxHorizontal);
    insets.bottom = Math.min(insets.bottom, maxVertical);
    insets.top = Math.min(insets.top, Math.max(18, stageRect.height - insets.bottom - (short ? 96 : 120)));
    return insets;
  }

  // Un tutoriel qui montre ses poignées doit les montrer entières : elles entrent dans le cadrage.
  function shownHandleBounds() {
    const level = currentLevel();
    if (freePlay() || level?.demo !== "handles" || level.pedagogy) return null;
    if (!level.tutorial && $.stageFrame?.dataset.levelDemo !== level.id) return null;
    // Les niveaux d’origine décrivent leur geste en lignes [x, y, entrée x, y, sortie x, y].
    const handles = level.solution?.length
      ? level.solution.flatMap(({ points }) => points.flatMap((node) => [node.in, node.out])).filter(Boolean)
      : (level.demoPoints || []).flatMap(([x, y, ix = x, iy = y, ox = x, oy = y]) => [point(ix, iy), point(ox, oy)]);
    const xs = handles.map((handle) => handle.x);
    const ys = handles.map((handle) => handle.y);
    if (!xs.length) return null;
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  }

  function homeViewBoxForBounds(bounds) {
    const levelPadding = clamp(Number(currentLevel()?.cameraPadding) || 1, 1, 1.6);
    const stageRect = $.stage.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) {
      const padX = Math.max(28, bounds.width * 0.12) * levelPadding;
      const padY = Math.max(28, bounds.height * 0.18) * levelPadding;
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
    const safeHeight = Math.max(96, stageRect.height - insets.top - insets.bottom);
    const padX = Math.max(22, bounds.width * 0.085) * levelPadding;
    const padY = Math.max(22, bounds.height * 0.105) * levelPadding;
    const content = {
      left: bounds.x - padX,
      top: bounds.y - padY,
      right: bounds.x + bounds.width + padX,
      bottom: bounds.y + bounds.height + padY,
    };
    const handles = shownHandleBounds();
    if (handles) {
      content.left = Math.min(content.left, handles.left - 12);
      content.top = Math.min(content.top, handles.top - 12);
      content.right = Math.max(content.right, handles.right + 12);
      content.bottom = Math.max(content.bottom, handles.bottom + 12);
    }
    const contentWidth = content.right - content.left;
    const contentHeight = content.bottom - content.top;
    const lesson = window.BezierAcademyLesson?.getFramingBounds(currentLevel().id);
    const scale = Math.max(
      0.0001,
      Math.min(safeWidth / contentWidth, safeHeight / contentHeight, lesson ? 1.25 : Infinity),
    );
    const width = stageRect.width / scale;
    const height = stageRect.height / scale;
    const safeCenterX = insets.left + safeWidth / 2;
    const safeCenterY = insets.top + safeHeight / 2;
    const targetCenterX = (content.left + content.right) / 2;
    const targetCenterY = (content.top + content.bottom) / 2;
    const x = targetCenterX - safeCenterX / scale;
    const y = targetCenterY - safeCenterY / scale;
    return [x, y, width, height];
  }

  function applyCameraViewBox() {
    const [homeX, homeY, homeWidth, homeHeight] = state.camera.homeViewBox;
    const zoom = clamp(state.camera.zoom, CAMERA_LIMITS.min, CAMERA_LIMITS.max);
    const renderScale = zoom * CAMERA_REFERENCE_SCALE;
    state.camera.zoom = zoom;
    const width = homeWidth / renderScale;
    const height = homeHeight / renderScale;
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
    renderTargetHelpers();
    renderHandlesAndAnchors();
    // Le curseur de leçon reste à sa taille écran, y compris en pause au zoom.
    window.BezierAcademyLesson?.refreshViewport();
    window.BezierLevelDemo?.refreshViewport();
    if (state.validationReport && $.validationFeedback && !$.validationFeedback.hidden) {
      window.requestAnimationFrame(() => positionValidationFeedback(state.validationReport));
    }
  }

  function refreshCameraGeometry() {
    state.targetBounds = targetBoundsFromLayer();
    const lesson = window.BezierAcademyLesson?.getFramingBounds(currentLevel().id);
    const target = state.targetBounds;
    let bounds = lesson
      ? {
          x: Math.min(target.x, lesson.x),
          y: Math.min(target.y, lesson.y),
          width: Math.max(target.x + target.width, lesson.x + lesson.width) - Math.min(target.x, lesson.x),
          height: Math.max(target.y + target.height, lesson.y + lesson.height) - Math.min(target.y, lesson.y),
        }
      : target;
    // Framing may include the illustration. Scoring keeps targetBounds above.
    if (state.contextFraming) {
      for (const layer of [$.contextLayer, $.overlayLayer]) {
        if (!layer.childElementCount) continue;
        const box = layer.getBBox();
        const x = Math.min(bounds.x, box.x),
          y = Math.min(bounds.y, box.y);
        bounds = {
          x,
          y,
          width: Math.max(bounds.x + bounds.width, box.x + box.width) - x,
          height: Math.max(bounds.y + bounds.height, box.y + box.height) - y,
        };
      }
    }
    state.camera.homeViewBox = homeViewBoxForBounds(bounds);
    const targetDiagonal = Math.hypot(state.targetBounds.width, state.targetBounds.height);
    const toleranceScale = clamp(Number(currentLevel()?.toleranceScale) || 1, 0.5, 2);
    $.stage.style.setProperty(
      "--target-zone-width",
      String(round(targetDiagonal * VALIDATION.toleranceRatio * 2.1 * toleranceScale, 3)),
    );
  }

  function refreshCameraLayout({ preserveView = true } = {}) {
    const shouldPreserve =
      preserveView && (state.camera.panned || Math.abs((Number(state.camera.zoom) || 1) - 1) > 0.001);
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
    state.camera.correctionFocus = false;
    refreshCameraGeometry();
    const [x, y, width, height] = state.camera.homeViewBox;
    state.camera.center = point(x + width / 2, y + height / 2);
    state.camera.zoom = 1;
    state.camera.panned = false;
    applyCameraViewBox();
    if (announce) showToast("Forme ajustée", "La cible occupe de nouveau toute la zone de travail.", "info");
  }

  function resetCameraZoom({ announce = false } = {}) {
    state.camera.correctionFocus = false;
    const [x, y, width, height] = state.camera.homeViewBox;
    state.camera.center = point(x + width / 2, y + height / 2);
    state.camera.zoom = 1;
    state.camera.panned = false;
    applyCameraViewBox();
    if (announce) showToast("Zoom réinitialisé", "Affichage revenu à 100 %.", "info");
  }

  function setZoom(nextZoom, { anchor = null, announce = false } = {}) {
    state.camera.correctionFocus = false;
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
    const rightHidden =
      !state.advancedMode || (compact ? state.compactPanel !== "right" : focused || !state.settings.rightPanelOpen);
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
    $.focusStageButton?.setAttribute(
      "aria-label",
      compact
        ? `${state.compactToolsOpen ? "Masquer" : "Afficher"} les outils`
        : active
          ? "Afficher les outils"
          : "Activer le mode Focus",
    );
    $.focusStageButton?.setAttribute(
      "title",
      compact
        ? `${state.compactToolsOpen ? "Masquer" : "Afficher"} les outils (F)`
        : active
          ? "Afficher les outils (F)"
          : "Activer le mode Focus (F)",
    );
    const label = $.focusStageButton?.querySelector(".focus-button-label");
    if (label) label.textContent = compact ? "Outils" : active ? "Outils" : "Focus";
    syncPanelAccessibility();
    syncAcademyFocus();
    if (refit) window.requestAnimationFrame(() => fitCameraToTarget());
  }

  function syncAcademyFocus() {
    const active = Boolean(
      !state.advancedMode &&
      currentLevel()?.pedagogy?.introduction &&
      !state.compactToolsOpen &&
      !state.compactPanel &&
      !state.practice?.active &&
      !state.authoring?.active &&
      !freePlay(),
    );
    if ($.root.dataset.academyFocus !== String(active)) $.root.dataset.academyFocus = String(active);
    window.BezierLevelDemo?.syncDrawingUi();
    const button = document.getElementById("stage-levels-button");
    const picker = active || (!state.advancedMode && currentLevel().id.startsWith("suite-"));
    button?.setAttribute("aria-controls", picker ? "stage-level-picker" : "level-panel");
    button?.setAttribute(
      "aria-expanded",
      String(
        picker
          ? Boolean(document.getElementById("stage-level-picker")?.matches(":popover-open"))
          : isCompactViewport()
            ? state.compactPanel === "left"
            : state.settings.focusMode === false && state.settings.leftPanelOpen,
      ),
    );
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
    if (state.settings.focusMode === false) revealAffinityNodeControls();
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
      renderStatus();
      // A correction zoom is automatic: refit it when the available drawing area
      // changes, so the drawing cannot fall underneath the compact feedback lane.
      // Explicit user zooms keep their view.
      refreshCameraLayout({ preserveView: !state.camera.correctionFocus });
      state.camera.correctionFocus = false;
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
    const theme = THEME_SEQUENCE.includes(state.settings.theme) ? state.settings.theme : "dark";
    state.settings.theme = theme;
    $.root.dataset.theme = theme;
    const nextTheme = THEME_SEQUENCE[(THEME_SEQUENCE.indexOf(theme) + 1) % THEME_SEQUENCE.length];
    const label = `Thème actif : ${THEME_LABELS[theme]}. Passer au thème ${THEME_LABELS[nextTheme]}`;
    $.themeButton?.setAttribute("aria-label", label);
    $.themeButton?.setAttribute("title", label);
    const themeLabel = document.getElementById("theme-button-label");
    if (themeLabel) themeLabel.textContent = label;
    const themeColor = document.getElementById("theme-color-meta");
    if (themeColor)
      themeColor.setAttribute("content", theme === "light" ? "#f1f0ec" : theme === "bezier" ? "#1b2432" : "#09090b");
    saveSettings();
  }

  function toggleTheme() {
    const currentIndex = THEME_SEQUENCE.indexOf(state.settings.theme);
    state.settings.theme = THEME_SEQUENCE[(Math.max(0, currentIndex) + 1) % THEME_SEQUENCE.length];
    applyTheme();
  }

  function applyPathStyle() {
    // Par défaut, seule la planche Bézier Game est colorée : Illustrator, Figma et Affinity gardent leur trait uni.
    const colored = state.settings.pathStyleChosen || currentPenProfileId() === "bezier-game";
    const pathStyle = state.settings.pathStyle === "gradient" && colored ? "gradient" : "solid";
    // L’attribut HTML permet au CSS de changer la peinture du chemin sans
    // toucher aux coordonnées SVG : l’apparence change, pas le dessin.
    $.root.dataset.pathStyle = pathStyle;
    $.pathStyleButtons.forEach((button) => {
      const active = button.dataset.pathStyleChoice === pathStyle;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    renderTrace();
    renderPreview();
  }

  function setPathStyle(pathStyle) {
    if (pathStyle !== "solid" && pathStyle !== "gradient") return;
    state.settings.pathStyle = pathStyle;
    state.settings.pathStyleChosen = true;
    applyPathStyle();
    saveSettings();
  }

  function applyLayout() {
    // Les deux menus affichent un seul état : le mode de Plume actif.
    const layout = currentPenProfileId();
    state.settings.layout = layout;
    $.root.dataset.layout = layout;
    $.layoutButtons.forEach((button) => {
      const active = button.dataset.layoutChoice === layout;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
    });
    saveSettings();
  }

  function setLayout(layout) {
    // Le menu du haut partage la mutation du radiogroupe de droite.
    setPenProfile(layout);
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

  const AUTO_PERF_INTERVAL_MS = 2000;
  const AUTO_PERF_IDLE_MS = 5000;
  let autoPerfTimer = 0;
  let lastAutoPerfActivity = performance.now();

  function stopAutoPerformanceTimer() {
    if (!autoPerfTimer) return;
    window.clearInterval(autoPerfTimer);
    autoPerfTimer = 0;
  }

  function isAutoPerformanceActive(now = performance.now()) {
    return (
      Boolean(Perf) &&
      state.settings.performanceMode === "auto" &&
      !document.hidden &&
      now - lastAutoPerfActivity < AUTO_PERF_IDLE_MS
    );
  }

  function tickAutomaticPerformance() {
    if (!isAutoPerformanceActive()) {
      stopAutoPerformanceTimer();
      return;
    }
    updateAutomaticPerformance();
  }

  function syncAutoPerformanceTimer() {
    if (!isAutoPerformanceActive()) {
      stopAutoPerformanceTimer();
      return;
    }
    if (!autoPerfTimer) {
      autoPerfTimer = window.setInterval(tickAutomaticPerformance, AUTO_PERF_INTERVAL_MS);
    }
  }

  function noteAutoPerformanceActivity() {
    if (state.settings.performanceMode !== "auto" || document.hidden) return;
    lastAutoPerfActivity = performance.now();
    if (!autoPerfTimer) syncAutoPerformanceTimer();
  }

  function handleAutoPerformanceVisibilityChange() {
    if (document.hidden) {
      stopAutoPerformanceTimer();
      return;
    }
    if (state.settings.performanceMode === "auto") {
      lastAutoPerfActivity = performance.now();
      syncAutoPerformanceTimer();
    }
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
    const frameP95 = selected === "auto" && !document.hidden ? Perf?.getSnapshot?.().frames?.p95 || 0 : 0;
    if ($.performanceModeStatus) {
      const selectedLabel = { precise: "Précis", auto: "Auto", economy: "Économie" }[selected];
      const effectiveLabel = effective === "economy" ? "économie" : "précis";
      $.performanceModeStatus.textContent =
        selected === "auto"
          ? `${selectedLabel} · ${effectiveLabel}${frameP95 ? ` · frame p95 ${round(frameP95, 1)} ms` : ""}`
          : `${selectedLabel} · validation finale toujours complète`;
    }
    if (selected === "auto") lastAutoPerfActivity = performance.now();
    syncAutoPerformanceTimer();
    saveSettings();
    if (announce) {
      const message =
        selected === "auto"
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

  function updateAutomaticPerformance(snapshot = null) {
    if (state.settings.performanceMode !== "auto" || document.hidden) return;
    const current = snapshot || Perf?.getSnapshot?.();
    if (!current?.frames?.count) return;
    const next = current.effective === "economy" ? "economy" : "precise";
    state.autoPerformance.effective = next;
    $.root.dataset.performanceEffective = next;
    if ($.performanceModeStatus) {
      const dragP95 = current.measures?.["render.drag"]?.p95 || 0;
      const detail = dragP95
        ? ` · glisser p95 ${round(dragP95, 1)} ms`
        : ` · frame p95 ${round(current.frames.p95, 1)} ms`;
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
    syncAcademyFocus();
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
    if (side === "right" && open) revealAffinityNodeControls();
    window.requestAnimationFrame(() => $.stage.focus({ preventScroll: true }));
  }

  function togglePanel(side) {
    const open = isCompactViewport()
      ? state.compactPanel === side
      : side === "left"
        ? state.settings.leftPanelOpen
        : state.settings.rightPanelOpen;
    setPanelState(side, !open);
  }

  function showToast(title, message, type = "info") {
    if ($.stageResultSheet && !$.stageResultSheet.hidden) return;
    const key = `${type}:${title}:${message}`;
    document.querySelectorAll(".toast").forEach((item) => item.remove());
    // Toutes les notifications partagent la ligne fixe du bas.
    hideValidationFeedback();

    const toast = document.createElement("div");
    toast.className = `toast is-${type}`;
    toast.dataset.toastKey = key;
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.innerHTML = `
      <span class="toast-dot" aria-hidden="true"></span>
      <div><strong></strong><p></p></div>
    `;
    toast.querySelector("strong").textContent = title;
    toast.querySelector("p").textContent = message;
    ($.stageMessageLane || $.toastRegion).appendChild(toast);
    window.setTimeout(() => {
      if (!toast.isConnected) return;
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 180);
    }, 3600);
  }

  function setMode(mode) {
    if (!["pen", "edit", "hand"].includes(mode)) return;
    if (mode === "edit" && currentPenProfileId() === "bezier-game") {
      state.mode = "pen";
      updatePenProfileUi();
      showToast(
        "Sélection indisponible dans ce mode",
        "Bézier Game fige les nœuds et les poignées après leur pose. Utilisez Annuler ou Effacer pour recommencer.",
        "info",
      );
      $.stage.focus({ preventScroll: true });
      return;
    }
    state.mode = mode;
    $.toolButtons.forEach((button) => {
      const active = button.dataset.mode === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    $.stage.classList.toggle("is-pen-mode", mode === "pen");
    $.stage.classList.toggle("is-edit-mode", mode === "edit");
    $.stage.classList.toggle("is-pan-ready", (mode === "hand" || state.camera.spaceHeld) && !state.drag);
    updatePenProfileUi();
    renderScene();
    $.stage.focus({ preventScroll: true });
  }

  function setModifier(name, enabled) {
    state.modifiers[name] = Boolean(enabled);
    if (name === "snap") {
      $.snapButton.setAttribute("aria-pressed", String(state.modifiers.snap));
    } else if (name === "breakHandles") {
      $.breakButton.setAttribute("aria-pressed", String(state.modifiers.breakHandles));
    }
    if (name !== "breakHandles") scheduleHoverRender();
  }

  function getLevelIndexById(id) {
    const index = state.levels.findIndex((level) => level.id === id);
    return index >= 0 ? index : 0;
  }

  /** Garde en mémoire le niveau à rouvrir tant qu’il n’est pas encore disponible. */
  function expectLevel(id) {
    resumeLevelId = id;
    state.settings.lastLevelId = id;
    saveSettings();
  }

  function canResumeLevel() {
    return countNodes(state.paths) === 0 && !state.practice?.active && !state.authoring?.active;
  }

  function registerBuiltInLevels(levels) {
    if (
      !Array.isArray(levels) ||
      levels.length < 2 ||
      (builtInLevels.length === levels.length && builtInLevels[0]?.id === levels[0].id)
    )
      return false;
    const currentId = currentLevel()?.id;
    const resume = resumeLevelId;
    builtInLevels.splice(0, builtInLevels.length, ...levels);
    state.levels = builtInLevels.concat(state.customLevels);
    if (resume && canResumeLevel() && state.levels.some((level) => level.id === resume)) {
      loadLevel(getLevelIndexById(resume));
    } else {
      const keep = state.levels.findIndex((level) => level.id === currentId);
      if (keep >= 0) {
        state.levelIndex = keep;
        renderLevelList();
        updateStageLevelLabel();
      } else {
        loadLevel(0);
        if (resume) expectLevel(resume);
      }
    }
    document.dispatchEvent(new CustomEvent("bezier:curriculum-loaded", { detail: { count: builtInLevels.length } }));
    return true;
  }

  // À partir de quatre nœuds, trouver où les poser devient un exercice en soi.
  function hasManyWaypoints(level) {
    return (level.solution || []).reduce((sum, { points }) => sum + points.length, 0) >= 4;
  }

  function toggleWaypoints() {
    state.settings.waypoints = state.hintLevel === 0;
    setHintLevel(state.settings.waypoints ? 1 : 0);
    saveSettings();
  }

  function updateSolutionButton() {
    const level = currentLevel();
    const available = Array.isArray(level.solution) && level.solution.length > 0;
    const hintLevel = available ? clamp(Math.round(Number(state.hintLevel) || 0), 0, HINT_LEVELS.length - 1) : 0;
    const hint = HINT_LEVELS[hintLevel];
    state.hintLevel = hintLevel;
    state.showSolution = hintLevel > 0;
    $.showSolutionButton.disabled = Boolean(state.authoring?.active) || !available;
    $.showSolutionButton.value = String(hintLevel);
    const waypoints = document.getElementById("stage-waypoints-button");
    waypoints.hidden = !hasManyWaypoints(level) || $.showSolutionButton.disabled;
    waypoints.setAttribute("aria-pressed", String(hintLevel > 0));
    const compactHints = document.getElementById("stage-hints-select");
    if (compactHints) {
      compactHints.value = String(hintLevel);
      compactHints.disabled = $.showSolutionButton.disabled;
    }
    $.showSolutionButton.dataset.hintLevel = String(hintLevel);
    $.hintLevelControl.dataset.hintLevel = String(hintLevel);
    const accessible = available
      ? `Aides : ${$.showSolutionButton.options[hintLevel].textContent}. ${hint.description}.`
      : "Aides indisponibles : aucune solution experte enregistrée pour ce niveau";
    $.hintButtonLabel.textContent = "Aides";
    $.showSolutionButton.setAttribute("aria-label", accessible);
    $.showSolutionButton.title = accessible;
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

  function loadLevel(index, { unaided = false, variant = null } = {}) {
    if (typeof index === "string") index = (window.ensureBezierLevel?.(index), getLevelIndexById(index));
    const safeIndex = clamp(Number(index) || 0, 0, state.levels.length - 1);
    window.BezierLevelDemo?.stop();
    const loadRevision = (state.levelLoadRevision = (state.levelLoadRevision || 0) + 1);
    state.levelIndex = safeIndex;
    state.levelVariant = variant;
    resumeLevelId = "";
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
    // Le choix « Points de passage » suit l’élève d’un niveau complexe à l’autre ; « sans aide » l’écarte.
    const waypoints = state.settings.waypoints && !unaided && hasManyWaypoints(currentLevel());
    state.showSolution = waypoints;
    state.hintLevel = Number(waypoints);
    state.maxHintLevelUsed = Number(waypoints);
    state.correctionPlan = [];
    state.lastScore = null;
    state.lastDiagnostic = null;
    state.healthPreview = null;
    renderRuntime.healthPathData = null;
    renderRuntime.healthReport = null;
    $.diagnosticLayer.replaceChildren();
    $.healthLayer?.replaceChildren();
    state.hintUsed = waypoints;
    state.targetSamples = [];
    state.targetSpatialIndex = null;
    state.targetFillRaster = null;
    state.validationReport = null;
    state.coaching = { levelId: currentLevel().id, key: null, count: 0, message: "" };
    clearFinishState();
    hideStageResult();
    hideValidationFeedback({ clearMarker: true, clearReport: true });

    const level = currentLevel();
    syncAcademyFocus();
    $.stage.classList.toggle("is-open-level", !level.closed);
    $.targetLayer.classList.toggle("is-open", !level.closed);
    $.targetZoneLayer.classList.toggle("is-open", !level.closed);
    window.BezierLevelArtwork.render(level, $.contextLayer, $.overlayLayer);
    state.contextFraming = Boolean($.contextLayer.childElementCount) && level.frameContext !== false;
    const contextFrame = document.getElementById("context-frame-toggle");
    contextFrame.checked = state.contextFraming;
    contextFrame.closest("label").hidden = !$.contextLayer.childElementCount;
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
    workshop.updateCustomLevelSection();
    workshop.updateAuthoringUi();
    window.requestAnimationFrame(() => {
      if (state.levelLoadRevision !== loadRevision) return;
      // Sortie d’entraînement ou d’enregistrement : le cadrage restauré prime sur le recadrage du niveau.
      if (state.restoredCameraRevision === loadRevision) refreshCameraLayout();
      else fitCameraToTarget();
      // Déjà calculés au chargement ; repris ici seulement si la scène n’était pas encore mesurable.
      if (!state.targetSamples.length) {
        state.targetSamples = sampleGeometryElements(getTargetElements(), 1200);
        state.targetSpatialIndex = createSpatialIndex(state.targetSamples);
        renderOverflow();
      }
      if (state.practice?.active) {
        renderPracticeCoach();
        positionPracticeCoach();
      }
      document.dispatchEvent(new CustomEvent("bezier:level-loaded"));
      $.stage.focus({ preventScroll: true });
    });
  }

  function restartLevel({ unaided = false } = {}) {
    const levelIndex = state.levelIndex;
    $.stageFrame.dataset.replayDemo = currentLevel().pedagogy ? "skip" : "1";
    loadLevel(levelIndex, { unaided, variant: state.levelVariant });
  }

  function markDemoUsed() {
    state.hintUsed = true;
    const levelId = currentLevel().id;
    state.progress.levels[levelId] = { ...progressFor(levelId), demoSeen: true };
    saveProgress();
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
        if (progress.completed && progress.bestNodes <= level.idealNodes)
          scoreSpan.textContent = `★ ${scoreSpan.textContent}`;
      }

      button.append(indexSpan, nameSpan, scoreSpan);
      button.setAttribute(
        "aria-label",
        `${level.title}${progress.mastered ? ", maîtrisé sans aide" : progress.completed ? ", validé" : ""}${progress.completed && progress.bestNodes <= level.idealNodes ? ", par atteint" : ""}${Number.isFinite(progress.bestScore) ? `, meilleur score ${progress.bestScore}` : ""}`,
      );
      button.addEventListener("click", () => {
        if (isCompactViewport()) setPanelState("left", false);
        loadLevel(index);
      });
      item.appendChild(button);
      $.levelList.appendChild(item);
    });
    window.syncBezierLevelTrack?.("", state.practice?.active || state.authoring?.active);
  }

  function updateStageLevelNavigation() {
    if (!$.stageLevelPrevious || !$.stageLevelNext || !state.levels.length) return;
    const navigationLocked = Boolean(state.practice?.active || state.authoring?.active);
    const previousLevel = state.levels[state.levelIndex - 1];
    const nextLevel = state.levels[state.levelIndex + 1];

    $.stageLevelPrevious.disabled = navigationLocked || !previousLevel;
    $.stageLevelNext.disabled = navigationLocked || !nextLevel;
    $.stageLevelPrevious.setAttribute(
      "aria-label",
      previousLevel ? `Niveau précédent : ${previousLevel.title}` : "Premier niveau atteint",
    );
    $.stageLevelNext.setAttribute(
      "aria-label",
      nextLevel ? `Niveau suivant : ${nextLevel.title}` : "Dernier niveau atteint",
    );
    $.stageLevelPrevious.title = previousLevel ? `Niveau précédent : ${previousLevel.title}` : "Premier niveau atteint";
    $.stageLevelNext.title = nextLevel ? `Niveau suivant : ${nextLevel.title}` : "Dernier niveau atteint";
  }

  function changeLevelByStep(direction) {
    if (state.practice?.active || state.authoring?.active) return false;
    const step = direction < 0 ? -1 : 1;
    const targetIndex = state.levelIndex + step;
    if (targetIndex < 0 || targetIndex >= state.levels.length) return false;

    const level = currentLevel();
    if (!progressFor(level.id).completed) {
      const destination = step > 0 ? "suivant" : "précédent";
      const accepted = window.confirm(
        `Le niveau « ${level.title} » n’est pas encore réussi. Passer quand même au niveau ${destination} ? ` +
          "Vous poursuivez sans l’avoir validé, en connaissance de cause.",
      );
      if (!accepted) return false;
    }

    loadLevel(targetIndex);
    return true;
  }

  function updateStageLevelLabel() {
    if (!$.stageProfileLabel || !state.levels.length) return;
    const level = currentLevel();
    const peers = level.pedagogy
      ? state.levels.filter((item) => item.pedagogy?.role === level.pedagogy.role)
      : state.levels;
    const position = peers.indexOf(state.levels[state.levelIndex]) + 1;
    const kind = level.pedagogy?.role === "challenge" ? "Défi facultatif" : "Niveau";
    if (state.authoring?.active) {
      $.stageProfileLabel.textContent = "Atelier · Solution";
    } else if (state.practice?.active) {
      $.stageProfileLabel.textContent = `Pratique · ${PEN_PROFILES[state.practice.profileId].shortLabel}`;
    } else {
      $.stageProfileLabel.textContent = `${level.pedagogy?.role === "challenge" ? "Défi " : ""}${position}/${peers.length} · ${level.title}`;
      if (level.pedagogy) $.levelPosition.textContent = `${kind} ${position} sur ${peers.length}`;
    }
    $.stageStatus?.setAttribute("aria-label", `${kind} ${position} sur ${peers.length} : ${level.title}`);
    updateStageLevelNavigation();
  }

  // Les annotations sont en pixels d’écran, pas en unités du dessin :
  // zoomer la courbe ne doit ni miniaturiser le texte ni agrandir sa hitbox.
  let guidedOffsetCache = new Map();
  let guidedLabelBoxes = [];

  // Ce qu’une étiquette ne doit pas toucher, en pixels de la scène.
  function guidedLabelObstacles(stageRect, viewBox, scale) {
    const level = currentLevel();
    const controls = [
      document.querySelector(".topbar"),
      $.commandIsland,
      ...($.stageStatus?.parentNode?.children || []),
      ...($.bottomCommandDock?.children || []),
    ]
      .map((element) => element?.getBoundingClientRect())
      .filter((rect) => rect?.width && rect.height)
      .map((rect) => ({
        left: rect.left - stageRect.left - 4,
        right: rect.right - stageRect.left + 4,
        top: rect.top - stageRect.top - 4,
        bottom: rect.bottom - stageRect.top + 4,
      }));
    const radius = VISUAL_GUIDES.startBubbleRadius + 2;
    const markers = [...(level.starts || []), ...((!level.closed && level.ends) || [])].map((point) => {
      const x = (point.x - viewBox.x) / scale;
      const y = (point.y - viewBox.y) / scale;
      return { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius };
    });
    return [...controls, ...markers];
  }

  // Du plus près au plus loin du repère ; au-delà de 60 px, le texte ne s’y rattache plus.
  function guidedOffsetsByDistance(box) {
    const offsets = [];
    for (let x = -box.width - 72; x <= 72; x += 8)
      for (let y = -box.height - 60; y <= 60; y += 8) {
        const gap = Math.hypot(Math.max(x, 0, -x - box.width), Math.max(y, 0, -y - box.height));
        const centering = Math.min(Math.abs(x + box.width / 2), Math.abs(y + box.height / 2));
        if (gap <= 60) offsets.push([x - box.x, y - box.y, gap + centering * 0.1]);
      }
    return offsets.sort((a, b) => a[2] - b[2]);
  }

  function appendGuidedLabel(anchor, title, note = "", end = false) {
    const scale = stageUnitsForPixels(1);
    const viewBox = $.stage.viewBox.baseVal;
    const screenX = (anchor.x - viewBox.x) / scale;
    const width = $.stage.getBoundingClientRect().width;
    const insets = stageSafeInsets();
    const beside = end ? screenX < width - insets.right - 170 : screenX > insets.left + 240;
    const x = beside ? (end ? 32 : -32) : 0;
    const y = beside ? -12 : -52;
    const group = createSvg("g", {
      transform: `translate(${anchor.x} ${anchor.y}) scale(${scale})`,
      class: "guided-screen-label",
    });
    const label = createSvg("text", {
      x,
      y,
      "text-anchor": beside ? (end ? "start" : "end") : screenX > width / 2 ? "end" : "start",
      class: `${end ? "target-end-label" : "target-start-label"} guided-marker-label`,
      style: "font-size:14px",
    });
    label.textContent = title;
    group.append(label);
    if (note) {
      const instruction = createSvg("text", {
        x,
        y: y + 20,
        "text-anchor": label.getAttribute("text-anchor"),
        class: "guided-start-instruction",
        style: "font-size:13px",
      });
      instruction.textContent = note;
      group.append(instruction);
    }
    $.targetStartLayer.append(group);
    // Context framing can put a marker near the screen centre on narrow views.
    // Clamp the text in screen pixels without moving its marker or scoring target.
    const box = group.getBBox();
    const left = screenX + box.x,
      right = left + box.width;
    const shift = left < 12 ? 12 - left : right > width - 12 ? width - 12 - right : 0;
    // Le trait gris fait 12 px : 10 px autour du texte laissent 4 px d’air.
    const coversTarget = (dx, dy) => {
      const l = anchor.x + (dx + box.x - 10) * scale;
      const r = l + (box.width + 20) * scale;
      const t = anchor.y + (dy + box.y - 10) * scale;
      const b = t + (box.height + 20) * scale;
      return state.targetSamples.some(({ x, y }) => x > l && x < r && y > t && y < b);
    };
    const screenY = (anchor.y - viewBox.y) / scale;
    const stageRect = $.stage.getBoundingClientRect();
    const blocked = [...guidedLabelBoxes, ...guidedLabelObstacles(stageRect, viewBox, scale)];
    // Recalculé seulement si la cible, le cadrage ou un voisin changent.
    const key = [
      currentLevel().id,
      state.targetSamples.length,
      title,
      note,
      box.x,
      box.y,
      anchor.x,
      anchor.y,
      scale,
      screenX,
      screenY,
      width,
      stageRect.height,
      blocked.map((item) => `${Math.round(item.left)},${Math.round(item.top)},${Math.round(item.bottom)}`).join(";"),
    ].join("|");
    if (!guidedOffsetCache.has(key)) {
      if (guidedOffsetCache.size > 40) guidedOffsetCache = new Map();
      const isFree = ([dx, dy]) => {
        const l = left + dx - 2;
        const r = right + dx + 2;
        const t = screenY + box.y + dy;
        const b = t + box.height;
        return (
          l >= 6 &&
          r <= width - 6 &&
          t >= 4 &&
          b <= stageRect.height - 4 &&
          !blocked.some((item) => l < item.right && r > item.left && t < item.bottom && b > item.top) &&
          !coversTarget(dx, dy)
        );
      };
      guidedOffsetCache.set(key, [[shift, 0]].find(isFree) || guidedOffsetsByDistance(box).find(isFree) || null);
    }
    const offset = guidedOffsetCache.get(key);
    if (!offset) {
      // Pas de place pour deux lignes : le titre suffit, la consigne du niveau dit déjà quoi faire.
      // Pas de place du tout : la bulle suffit.
      group.remove();
      if (note) appendGuidedLabel(anchor, title, "", end);
      return;
    }
    const [dx, dy] = offset;
    // Le texte s’aligne du côté de son repère, où qu’il ait trouvé sa place.
    const middle = box.x + box.width / 2 + dx;
    const side = Math.abs(middle) < 16 ? 0.5 : middle > 0 ? 0 : 1;
    group.querySelectorAll("text").forEach((line) => {
      line.setAttribute("x", box.x + box.width * side);
      line.setAttribute("text-anchor", ["start", "middle", "end"][side * 2]);
    });
    guidedLabelBoxes.push({
      left: left + dx,
      right: right + dx,
      top: screenY + box.y + dy,
      bottom: screenY + box.y + box.height + dy,
    });
    if (dx || dy)
      group.setAttribute("transform", `translate(${anchor.x + dx * scale} ${anchor.y + dy * scale}) scale(${scale})`);
  }

  function renderTargetHelpers() {
    $.targetStartLayer.replaceChildren();
    guidedLabelBoxes = [];
    if (state.practice?.exercise && !state.practice.completed) state.practice.exercise.draw($.targetStartLayer);
    const level = currentLevel();
    const guided = currentPenProfileId() === "bezier-game" && !freePlay();
    const totalContours = expectedContourCount(level);
    const completedContours = finishedPaths().length;
    const activePath = state.activePathIndex === null ? null : state.paths[state.activePathIndex];

    if ((!state.advancedMode || state.settings.targetVisible) && guided && completedContours < totalContours) {
      const contourIndex = Math.min(completedContours, totalContours - 1);
      const start = guidedStartPoint(contourIndex);
      const expectedNodes = expectedNodesForContour(contourIndex);
      const canFinish = Boolean(activePath && activePath.points.length >= expectedNodes);
      if (start && (level.closed || !activePath?.points?.length)) {
        const closingTarget = Boolean(level.closed && canFinish);
        const halo = createSvg("circle", {
          cx: start.x,
          cy: start.y,
          r: stageUnitsForPixels(VISUAL_GUIDES.haloRadius),
          class: `guided-marker-halo ${closingTarget ? "is-ready" : ""}`.trim(),
        });
        const marker = createSvg("circle", {
          cx: start.x,
          cy: start.y,
          r: stageUnitsForPixels(VISUAL_GUIDES.markerRadius),
          class: `target-start-marker is-guided guided-marker-pulse ${closingTarget ? "is-active-target" : ""}`.trim(),
        });
        const title = closingTarget
          ? "Fermez ici"
          : completedContours > 0
            ? `Contour ${completedContours + 1}`
            : "Départ";
        const instruction = closingTarget
          ? "Cliquez sur le cercle de départ"
          : completedContours > 0
            ? "Nouveau contour séparé"
            : "Cliquez dans ce cercle";
        if (!activePath?.points?.length || closingTarget) {
          // Le contour gris enfle en bulle au départ : il se repère sans lire l’étiquette.
          const bubble = createSvg("circle", {
            cx: start.x,
            cy: start.y,
            r: stageUnitsForPixels(VISUAL_GUIDES.startBubbleRadius),
            class: "guided-start-bubble",
          });
          const dot = createSvg("circle", {
            cx: start.x,
            cy: start.y,
            r: stageUnitsForPixels(VISUAL_GUIDES.startDotRadius),
            class: "guided-start-dot",
          });
          $.targetStartLayer.append(bubble, marker, halo, dot);
        } else $.targetStartLayer.append(marker);
        // Premier point posé : « Cliquez dans ce cercle » mentirait.
        appendGuidedLabel(start, title, !activePath?.points?.length || closingTarget ? instruction : "");
      }

      if (!level.closed) {
        const end = guidedEndPoint(contourIndex);
        if (end && (!start || distance(end, start) >= 0.5)) {
          const endReady = arrivedAtGuidedEnd();
          const halo = createSvg("circle", {
            cx: end.x,
            cy: end.y,
            r: stageUnitsForPixels(VISUAL_GUIDES.haloRadius),
            class: `guided-marker-halo is-end ${endReady ? "is-ready" : ""}`.trim(),
          });
          const marker = createSvg("circle", {
            cx: end.x,
            cy: end.y,
            r: stageUnitsForPixels(VISUAL_GUIDES.markerRadius),
            class: `target-end-marker is-guided guided-marker-pulse ${endReady ? "is-active-target" : ""}`.trim(),
          });
          if (endReady) $.targetStartLayer.append(halo);
          $.targetStartLayer.append(marker);
          appendGuidedLabel(end, endReady ? "Fin atteinte" : "Fin", "", true);
        }
      }
    } else if ((!state.advancedMode || state.settings.targetVisible) && Array.isArray(level.starts)) {
      level.starts.forEach((start, index) => {
        const marker = createSvg("circle", {
          cx: start.x,
          cy: start.y,
          r: stageUnitsForPixels(VISUAL_GUIDES.markerRadius),
          class: "target-start-marker",
        });
        $.targetStartLayer.append(marker);
        appendGuidedLabel(start, `D${index + 1}`);
        const end = !level.closed && Array.isArray(level.ends) ? level.ends[index] : null;
        if (end) {
          const endMarker = createSvg("circle", {
            cx: end.x,
            cy: end.y,
            r: stageUnitsForPixels(VISUAL_GUIDES.markerRadius),
            class: "target-end-marker",
          });
          $.targetStartLayer.append(endMarker);
          appendGuidedLabel(end, `F${index + 1}`, "", true);
        }
      });
    }

    const hintLevel = state.compareHold ? 3 : clamp(Math.round(Number(state.hintLevel) || 0), 0, 3);
    if (hintLevel > 0 && Array.isArray(level.solution)) {
      if (hintLevel >= 3) {
        const ghost = createSvg("path", {
          d: buildCompoundPath(level.solution),
          class: "solution-ghost-path",
        });
        $.targetStartLayer.appendChild(ghost);
      }

      const directionLength = stageUnitsForPixels(24);
      for (const pathItem of level.solution) {
        for (const [index, solutionPoint] of pathItem.points.entries()) {
          if (hintLevel === 1) {
            // Le départ garde son repère clignotant ; les autres points portent leur ordre et leur couleur.
            if (index === 0 && $.targetStartLayer.querySelector(".guided-start-dot")) continue;
            const waypoint = createSvg("g", {
              class: "solution-node hint-level-1",
              style: `--node-color:var(--trace-${index % 5})`,
              transform: `translate(${solutionPoint.x} ${solutionPoint.y}) scale(${stageUnitsForPixels(1)})`,
            });
            const number = createSvg("text", { y: 0.5 });
            number.textContent = String(index + 1);
            waypoint.append(createSvg("circle", { r: VISUAL_GUIDES.nodeRadius }), number);
            $.targetStartLayer.append(waypoint);
            continue;
          }

          if (hintLevel >= 2) {
            for (const handleType of ["in", "out"]) {
              const handle = solutionPoint[handleType];
              const handleDistance = handle ? distance(handle, solutionPoint) : 0;
              if (!handle || handleDistance < 1) continue;
              const scale = hintLevel >= 3 ? 1 : directionLength / Math.max(0.001, handleDistance);
              const end =
                hintLevel >= 3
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
                $.targetStartLayer.appendChild(
                  createSvg("circle", {
                    cx: end.x,
                    cy: end.y,
                    r: stageUnitsForPixels(VISUAL_GUIDES.handleRadius),
                    class: "solution-handle-dot",
                  }),
                );
              }
            }
          }
          const circle = createSvg("circle", {
            cx: solutionPoint.x,
            cy: solutionPoint.y,
            r: stageUnitsForPixels(4),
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
    const authoring = Boolean(state.authoring?.active) || freePlay();
    const remaining = authoring ? 0 : Math.max(0, level.maxNodes - used);
    const ratio = authoring
      ? clamp(used / Math.max(1, level.idealNodes || used || 1), 0, 1)
      : level.maxNodes > 0
        ? clamp(used / level.maxNodes, 0, 1)
        : 0;
    $.nodesUsed.textContent = used;
    $.nodesMax.textContent = authoring ? "—" : level.maxNodes;
    $.budgetFill.style.width = `${ratio * 100}%`;
    $.budgetStatus.textContent = authoring
      ? "solution en cours"
      : remaining === 0
        ? "budget atteint"
        : `${remaining} disponible${remaining > 1 ? "s" : ""}`;
    if ($.stageNodeCounter) {
      $.stageNodeCounter.dataset.remaining = String(remaining);
      $.stageNodeCounter.dataset.arrived = String(arrivedAtGuidedEnd());
      $.stageNodeCounter.textContent = authoring
        ? `${used} nœud${used > 1 ? "s" : ""} dans la solution`
        : arrivedAtGuidedEnd()
          ? `${used} nœuds posés`
          : remaining === 0
            ? "Budget de nœuds atteint"
            : used === 0 && level.idealNodes < level.maxNodes
              ? `${level.idealNodes} conseillés`
              : level.pedagogy
                ? `${used} / ${level.idealNodes} nœuds`
                : `${remaining} nœud${remaining > 1 ? "s" : ""} restant${remaining > 1 ? "s" : ""}`;
      if (
        !authoring &&
        !arrivedAtGuidedEnd() &&
        remaining > 0 &&
        (level.pedagogy || (used === 0 && level.idealNodes < level.maxNodes))
      ) {
        const maximum = document.createElement("small");
        maximum.textContent = ` · ${level.maxNodes} max.`;
        $.stageNodeCounter.append(maximum);
      }
      $.stageNodeCounter.title = authoring ? "" : `Objectif : ${level.idealNodes} nœuds · Maximum : ${level.maxNodes}`;
    }
    $.budgetTrack.classList.toggle("is-warning", ratio >= 0.75 && ratio < 1);
    $.budgetTrack.classList.toggle("is-full", ratio >= 1);
  }

  function renderStatus() {
    updateFinishButton();
    const used = countNodes(state.paths);
    if (state.authoring?.active) {
      const ready = workshop.authoringReady();
      $.stageStatus.className = `stage-status ${ready ? "is-complete" : "is-active"}`;
      setStageProgressMessage(
        ready
          ? "Solution experte complète — enregistrez-la dans la barre inférieure"
          : "Solution experte — tracez tous les contours de la cible",
      );
      return;
    }
    const activePath = Number.isInteger(state.activePathIndex) ? state.paths[state.activePathIndex] : null;
    const profileId = currentPenProfileId();
    let message = profileLevelInstruction();
    let statusClass = "";

    if (activePath) {
      statusClass = "is-active";
      if (activePath.points.length === 1) {
        message =
          currentLevel().pedagogy && currentLevel().demo === "click"
            ? "Cliquez le point suivant, sans glisser"
            : "Ajoutez un second point — glissez pour créer une courbe";
      } else if (profileId === "figma") {
        message = "Cliquez un nœud existant pour fermer · Échap pour laisser ouvert";
      } else if (profileId === "illustrator") {
        message = currentLevel().closed
          ? "Cliquez ou glissez sur le premier nœud pour fermer · Échap pour terminer ouvert"
          : "Échap ou Ctrl/Cmd-clic hors du chemin pour laisser ouvert";
      } else if (profileId === "affinity") {
        message = currentLevel().closed
          ? "Sélectionnez un nœud pour le convertir · fermez sur le premier nœud"
          : "Échap ou Ctrl/Cmd-clic pour laisser ouvert";
      } else if (currentLevel().closed) {
        message = "Revenez dans le repère de départ pour fermer et valider";
      } else {
        message = guidedArrivalAutoFinishEnabled()
          ? "Atteignez le repère d’arrivée : le tracé se termine automatiquement"
          : arrivedAtGuidedEnd()
            ? "Tracé complet — cliquez n’importe où ou choisissez Terminer"
            : "Atteignez le repère Fin, puis choisissez Terminer";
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
    setStageProgressMessage(message);
  }

  function setStageProgressMessage(message) {
    if (!$.stageProgressMessage) return;
    const text = String(message || "").trim();
    const compact =
      isCompactViewport() && countNodes(state.paths) === 0 && !state.authoring?.active && !state.practice?.active;
    const summary = compact ? text.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() || text : text;
    const toggle = $.stageProgressToggle;
    const detail = $.stageProgressDetail;
    if (toggle && detail) {
      const changed = detail.textContent !== text;
      detail.textContent = text;
      toggle.hidden = summary === text;
      if (changed || toggle.hidden) toggle.setAttribute("aria-expanded", "false");
      detail.hidden = toggle.hidden || toggle.getAttribute("aria-expanded") !== "true";
    }
    $.stageProgressMessage.textContent = summary;
    $.stageProgressMessage.hidden = !text;
  }

  function updateFinishButton() {
    const button = $.stageFinishButton;
    if (!button) return;
    const activePath = state.paths[state.activePathIndex];
    const hasPoints = activePath?.points?.length >= 2;
    const canCheck = state.activePathIndex === null && finishedPaths().length > 0;
    button.hidden = Boolean(
      state.authoring?.active ||
      state.practice?.active ||
      freePlay() ||
      state.lastScore?.passed ||
      (activePath && currentLevel().closed) ||
      (!hasPoints && !canCheck),
    );
    button.disabled = Boolean(state.drag || state.evaluatingScore);
    button.textContent = hasPoints ? "Terminer" : "Vérifier";
    button.setAttribute("aria-label", hasPoints ? "Terminer le tracé" : "Vérifier le tracé");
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
      ? state.paths
          .map((pathItem, pathIndex) => geometryCache.get(pathIndex, () => buildSubpath(pathItem)))
          .filter(Boolean)
          .join(" ")
      : buildCompoundPath(state.paths);
    if (pathData !== renderRuntime.renderedPathData) {
      $.userPath.setAttribute("d", pathData);
      renderRuntime.renderedPathData = pathData;
      renderTrace();
    }
    applyUserPathRegionClass();
  }

  const traceColor = (pointIndex) => `var(--trace-${pointIndex % 5})`;

  function setTraceGradient(gradient, from, to, fromColor, toColor) {
    setSvgAttributes(gradient, { x1: from.x, y1: from.y, x2: to.x, y2: to.y });
    gradient.children[0].style.stopColor = fromColor;
    gradient.children[1].style.stopColor = toColor;
  }

  function createTraceGradient(id) {
    const gradient = createSvg("linearGradient", { id, gradientUnits: "userSpaceOnUse" });
    gradient.append(createSvg("stop", { offset: 0 }), createSvg("stop", { offset: 1 }));
    return gradient;
  }

  // Portions d’un segment plus éloignées de la cible que la tolérance de validation, coupées au passage exact.
  function overflowOf(data, limit) {
    const numbers = (data.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number);
    if (numbers.length < 4) return "";
    const [ax, ay] = numbers;
    const [bx, by, cx, cy, dx, dy] =
      numbers.length < 8 ? [ax, ay, ...numbers.slice(2, 4), ...numbers.slice(2, 4)] : numbers.slice(2);
    const samples = Array.from({ length: 49 }, (_, step) => {
      const t = step / 48;
      const u = 1 - t;
      const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return point(a * ax + b * bx + c * cx + d * dx, a * ay + b * by + c * cy + d * dy);
    });
    const gaps = nearestDistances(samples, state.targetSpatialIndex).map((gap) => gap - limit);
    const at = ({ x, y }) => `${round(x, 2)} ${round(y, 2)}`;
    const crossing = (step) => {
      const [from, to] = [samples[step - 1], samples[step]];
      const ratio = gaps[step - 1] / (gaps[step - 1] - gaps[step]);
      return at(point(from.x + (to.x - from.x) * ratio, from.y + (to.y - from.y) * ratio));
    };
    let result = "";
    gaps.forEach((gap, step) => {
      const wasOut = step > 0 && gaps[step - 1] > 0;
      if (gap > 0)
        result += wasOut
          ? `L${at(samples[step])}`
          : step
            ? `M${crossing(step)}L${at(samples[step])}`
            : `M${at(samples[0])}`;
      else if (wasOut) result += `L${crossing(step)}`;
    });
    return result;
  }

  // Ce qui sort de la zone autorisée passe en rouge pointillé, pendant le geste même ; le reste ne change pas.
  function renderOverflow() {
    const judged = state.targetSpatialIndex?.samples.length && !freePlay() && !state.authoring?.active;
    const cache = renderRuntime.overflow;
    if (cache.index !== state.targetSpatialIndex || cache.pieces.size > 400)
      Object.assign(cache, { index: state.targetSpatialIndex, pieces: new Map() });
    let data = "";
    if (judged) {
      const limit = validationTolerance();
      for (const pathItem of state.paths) {
        const segments = pathItem.points.slice(1).map((_, index) => segmentPathData(pathItem, index + 1));
        for (const segment of [...segments, closingSegmentPathData(pathItem)]) {
          if (!segment) continue;
          if (!cache.pieces.has(segment)) cache.pieces.set(segment, overflowOf(segment, limit));
          data += cache.pieces.get(segment);
        }
      }
    }
    for (const path of $.overflowLayer.children) setSvgAttributes(path, { d: data });
  }

  // Un morceau par segment, réutilisé d’un rendu à l’autre : un glisser ne modifie que les morceaux touchés.
  function renderTrace() {
    renderOverflow();
    if ($.root.dataset.pathStyle !== "gradient") return;
    if (!renderRuntime.traceCasing) {
      renderRuntime.traceCasing = createSvg("path", { class: "trace-casing" });
      renderRuntime.tracePreview = createTraceGradient("trace-preview");
      $.traceLayer.append(renderRuntime.traceCasing, renderRuntime.tracePreview);
    }
    setSvgAttributes(renderRuntime.traceCasing, { d: $.userPath.getAttribute("d") || "" });
    const pieces = renderRuntime.tracePieces;
    let used = 0;
    const add = (pathItem, startIndex, endIndex, data) => {
      let piece = pieces[used];
      if (!piece) {
        const gradient = createTraceGradient(`trace-${used}-paint`);
        piece = { gradient, path: createSvg("path", { style: `stroke:url(#${gradient.id})` }), data: "" };
        $.traceLayer.append(gradient, piece.path);
        pieces.push(piece);
      }
      used += 1;
      const key = `${data}|${startIndex}|${endIndex}`;
      if (piece.data === key) return;
      piece.data = key;
      piece.path.setAttribute("d", data);
      const points = pathItem.points;
      setTraceGradient(
        piece.gradient,
        points[startIndex],
        points[endIndex],
        traceColor(startIndex),
        traceColor(endIndex),
      );
    };
    for (const pathItem of state.paths) {
      const last = pathItem.points.length - 1;
      for (let index = 1; index <= last; index += 1) add(pathItem, index - 1, index, segmentPathData(pathItem, index));
      const closing = closingSegmentPathData(pathItem);
      if (closing) add(pathItem, last, clamp(pathItem.closeIndex || 0, 0, Math.max(0, last - 1)), closing);
    }
    pieces.splice(used).forEach((piece) => {
      piece.gradient.remove();
      piece.path.remove();
    });
  }

  function ensureAnchorGroup(key) {
    let entry = renderRuntime.anchors.get(key);
    if (entry) return entry;
    const group = createSvg("g", { "data-render-key": key });
    const hit = createSvg("circle", { class: "anchor-hit" });
    const visible = createSvg("rect", { class: "anchor-point" });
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
    const guidedReady =
      profileId !== "bezier-game" ||
      (currentLevel().closed && pathItem.points.length >= expectedNodesForContour(contourIndexForNextPath()));
    const isSelected = state.selected?.pathIndex === pathIndex && state.selected?.pointIndex === pointIndex;
    const isHoveredAction =
      state.hoverTarget?.kind === "anchor" &&
      state.hoverTarget.pathIndex === pathIndex &&
      state.hoverTarget.pointIndex === pointIndex;
    const isFirst = pointIndex === 0;
    const isNetworkCloseable = active && profileId === "figma" && pointIndex < lastIndex;
    const isCloseable = active && (isNetworkCloseable || (isFirst && profileId !== "figma" && guidedReady));

    const anchorKey = `a:${pathIndex}:${pointIndex}`;
    seenAnchors?.add(anchorKey);
    const anchorEntry = ensureAnchorGroup(anchorKey);
    anchorEntry.group.style.setProperty("--node-color", traceColor(pointIndex));
    setSvgAttributes(anchorEntry.hit, {
      cx: pathPoint.x,
      cy: pathPoint.y,
      r: stageUnitsForPixels(matchMedia("(pointer: coarse)").matches ? 18 : 6),
      "data-kind": "anchor",
      "data-path-index": pathIndex,
      "data-point-index": pointIndex,
    });
    const nodeRadius = stageUnitsForPixels(4);
    const affinityKind = profileId === "affinity" ? affinityKindForPoint(pathPoint) : null;
    const cornerRadius = affinityKind === "sharp" ? 0 : nodeRadius;
    setSvgAttributes(anchorEntry.visible, {
      x: pathPoint.x - nodeRadius,
      y: pathPoint.y - nodeRadius,
      width: nodeRadius * 2,
      height: nodeRadius * 2,
      rx: cornerRadius,
      ry: cornerRadius,
      "data-affinity-kind": affinityKind,
    });
    anchorEntry.visible.setAttribute(
      "class",
      [
        "anchor-point",
        isSelected ? "is-selected" : "",
        isFirst ? "is-first" : "",
        isCloseable ? "is-closeable" : "",
        isNetworkCloseable ? "is-network-closeable" : "",
        isHoveredAction ? "is-hover-action" : "",
        isHoveredAction && profileId === "bezier-game" && isCloseable ? "is-guided-action" : "",
      ]
        .filter(Boolean)
        .join(" "),
    );

    for (const handleType of ["in", "out"]) {
      const handleKey = `h:${pathIndex}:${pointIndex}:${handleType}`;
      const handle = pathPoint[handleType];
      if (!handle || distance(handle, pathPoint) < 0.8) {
        removeRetainedEntry(renderRuntime.handles, handleKey);
        continue;
      }
      seenHandles?.add(handleKey);
      const entry = ensureHandleGroup(handleKey);
      entry.group.style.setProperty("--node-color", traceColor(pointIndex));
      setSvgAttributes(entry.line, { x1: pathPoint.x, y1: pathPoint.y, x2: handle.x, y2: handle.y });
      setSvgAttributes(entry.hit, {
        cx: handle.x,
        cy: handle.y,
        r: stageUnitsForPixels(matchMedia("(pointer: coarse)").matches ? 18 : 5),
        "data-kind": "handle",
        "data-path-index": pathIndex,
        "data-point-index": pointIndex,
        "data-handle-type": handleType,
      });
      setSvgAttributes(entry.visible, { cx: handle.x, cy: handle.y, r: stageUnitsForPixels(3) });
    }
  }

  function renderHandlesAndAnchors() {
    const seenAnchors = new Set();
    const seenHandles = new Set();
    const expected = expectedContourCount();
    // Pendant la pose d’une forme composée, seuls les points du contour en cours restent visibles.
    // En sélection ou en mode libre, chaque point doit rester saisissable.
    const isolatedPathIndex =
      expected > 1 && state.mode === "pen" && !freePlay() && finishedPaths().length < expected
        ? (state.activePathIndex ?? state.paths.length)
        : null;
    state.paths.forEach((pathItem, pathIndex) => {
      if (isolatedPathIndex !== null && pathIndex !== isolatedPathIndex) return;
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

  function scheduleDragRender(pathIndex, pointIndex, otherPointIndex = null) {
    renderRuntime.pendingDragPoint = { pathIndex, pointIndex, otherPointIndex };
    if (renderRuntime.dragFrame) return;
    renderRuntime.dragFrame = window.requestAnimationFrame(() => {
      renderRuntime.dragFrame = 0;
      const pending = renderRuntime.pendingDragPoint;
      renderRuntime.pendingDragPoint = null;
      if (!pending) return;
      perfMeasure("render.drag", () => {
        renderPathGeometry({ changedPathIndex: pending.pathIndex });
        updateRetainedPoint(pending.pathIndex, pending.pointIndex);
        if (Number.isInteger(pending.otherPointIndex)) updateRetainedPoint(pending.pathIndex, pending.otherPointIndex);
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
      if (Number.isInteger(pending.otherPointIndex)) updateRetainedPoint(pending.pathIndex, pending.otherPointIndex);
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
    renderRuntime.healthReport = perfMeasure("geometry.health", () =>
      GeometryCore.diagnoseContours(GeometryCore.flattenPathData(pathData, { tolerance: 0.35 }), { expectedClosed }),
    );
    return renderRuntime.healthReport;
  }

  function collapsedControl(control, anchor) {
    return !control || distance(control, anchor) <= 0.01;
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
    state.paths[pathIndex] = reverseEditablePath(pathItem);
    if (state.selected?.pathIndex === pathIndex) state.selected.pointIndex = count - 1 - state.selected.pointIndex;
    state.healthPreview = null;
    invalidateScore();
    commitTransaction(before);
    renderRuntime.healthPathData = null;
    renderScene();
    return true;
  }

  function removeSafeVertices(pathIndex, actionId) {
    let pathItem = state.paths[pathIndex];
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
      const redundant =
        collapsedControl(previous.out, previous) &&
        collapsedControl(current.in, current) &&
        collapsedControl(current.out, current) &&
        collapsedControl(next.in, next) &&
        strictlyBetween(previous, current, next);
      if ((actionId === "remove-repeated" && repeated) || (actionId === "remove-redundant" && redundant))
        removable.push(index);
    }
    if (!removable.length) return 0;
    const before = snapshot();
    removable
      .slice()
      .sort((a, b) => b - a)
      .forEach((index) => {
        pathItem = removeEditablePoint(pathItem, index);
      });
    state.paths[pathIndex] = pathItem;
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
    const applied =
      preview.actionId === "reverse-contour"
        ? reverseEditorContour(preview.path)
        : removeSafeVertices(preview.path, preview.actionId) > 0;
    if (!applied) {
      state.healthPreview = null;
      renderPathHealth();
      showToast(
        "Action non applicable",
        "Le contour a changé ou cette correction ne préserverait pas exactement sa géométrie.",
        "warning",
      );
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
    if (!state.advancedMode || !state.settings.healthVisible || !report) return;
    report.intersections.forEach((intersection, index) => {
      const ring = createSvg("circle", {
        cx: intersection.point.x,
        cy: intersection.point.y,
        r: 13,
        class: "health-intersection-ring",
      });
      const marker = createSvg("circle", {
        cx: intersection.point.x,
        cy: intersection.point.y,
        r: 4.5,
        class: "health-intersection",
        "data-health-intersection": index,
      });
      $.healthLayer.append(ring, marker);
    });
    if (state.healthPreview) {
      const pathItem = state.paths[state.healthPreview.path];
      const pathData = buildSubpath(pathItem);
      if (pathData)
        $.healthLayer.appendChild(
          createSvg("path", { d: pathData, class: "health-preview-path", "fill-rule": "evenodd" }),
        );
    }
  }

  function renderPathHealth() {
    if (!$.healthContent || !$.healthList) return;
    const visible = state.advancedMode && Boolean(state.settings.healthVisible);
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
      [$.healthArea, $.healthPerimeter, $.healthOrientation, $.healthRegions].forEach((element) => {
        element.textContent = "—";
      });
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
    $.healthOrientation.textContent =
      { counterClockwise: "Anti-horaire", clockwise: "Horaire", compound: "Composée", none: "Ouverte" }[
        summary.orientation
      ] || summary.orientation;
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
      $.healthPreviewCopy.textContent =
        state.healthPreview?.actionId === "reverse-contour"
          ? "Aperçu : le sens du contour sera inversé sans déplacer ses points."
          : "Aperçu : seuls les sommets dont la suppression conserve strictement le contour seront retirés.";
    }
    renderHealthOverlay(report);
  }

  function renderScene() {
    syncAcademyFocus();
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
      const hasFinishedPath = state.paths.some((pathItem) => pathItem.points.length >= 2 && pathItem.finished);
      const checkEnabled =
        !state.practice?.active &&
        !state.authoring?.active &&
        !freePlay() &&
        hasFinishedPath &&
        state.activePathIndex === null;
      $.checkButton.disabled = !checkEnabled;
      $.checkButton.hidden = true;
      $.checkButton.classList.remove("is-ready-success");
      if ($.checkButtonLabel) $.checkButtonLabel.textContent = "Vérifier";
      $.checkButton.setAttribute("aria-label", "Vérifier, Entrée");
      $.checkButton.title = "Vérifier (Entrée)";
      $.targetLayer.classList.toggle("is-hidden", state.advancedMode && !state.settings.targetVisible);
      $.targetZoneLayer.classList.toggle("is-hidden", state.advancedMode && !state.settings.targetVisible);
      $.targetStartLayer.style.display = !state.advancedMode || state.settings.targetVisible ? "" : "none";
      $.handlesLayer.classList.toggle("is-hidden", state.advancedMode && !state.settings.handlesVisible);
      $.diagnosticLayer.classList.toggle("is-hidden", !state.settings.diagnosticVisible);
      renderPathHealth();
      updateHistoryButtons();
      workshop.updateCustomLevelSection();
      workshop.updateAuthoringUi();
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
      const tangentX = (-Math.sin(angle) * radiusX * ((Math.PI * 2) / nodeCount)) / 3;
      const tangentY = (Math.cos(angle) * radiusY * ((Math.PI * 2) / nodeCount)) / 3;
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
        const angle = (index / 1200) * Math.PI * 2;
        return point(Math.cos(angle) * 420, Math.sin(angle) * 300);
      });
      const userSamples = Array.from({ length: 560 }, (_unused, index) => {
        const angle = (index / 560) * Math.PI * 2;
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
    if (!activePath || activePath.points.length === 0 || activePath.finished || arrivedAtGuidedEnd()) return;

    const profileId = currentPenProfileId();
    if (profileId === "illustrator" && state.settings.rubberBand === false) return;
    const last = activePath.points[activePath.points.length - 1];
    let endpoint = point(state.hoverPoint.x, state.hoverPoint.y);
    let endpointIn = endpoint;
    let previewClass = "";
    let magnetic = false;

    const hoveredAnchor =
      state.hoverTarget?.kind === "anchor" && state.hoverTarget.pathIndex === state.activePathIndex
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
        const guidedReady =
          profileId !== "bezier-game" ||
          (currentLevel().closed && activePath.points.length >= expectedNodesForContour(contourIndexForNextPath()));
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

    // Sans nœud disponible, seule la fermeture reste possible : ne pas promettre un segment refusé au clic.
    if (!previewClass && nodeBudgetSpent()) return;

    // Maj contraint le segment fantôme avant le clic, comme dans un éditeur.
    if (!previewClass && modifierSnap()) endpointIn = endpoint = constrainPoint(last, endpoint, 45);

    const previousOut = last.out || last;
    const hasOut = distance(previousOut, last) > 0.8;
    const hasIn = distance(endpointIn, endpoint) > 0.8;
    const data =
      hasOut || hasIn
        ? `M ${last.x} ${last.y} C ${previousOut.x} ${previousOut.y} ${endpointIn.x} ${endpointIn.y} ${endpoint.x} ${endpoint.y}`
        : `M ${last.x} ${last.y} L ${endpoint.x} ${endpoint.y}`;
    $.previewPath.setAttribute("d", data);
    if (previewClass) $.previewPath.classList.add(previewClass);
    $.previewPath.classList.toggle("is-magnetic", magnetic);
    if (renderRuntime.tracePreview) {
      const lastIndex = activePath.points.length - 1;
      const closing = previewClass && currentLevel().closed;
      const target = closing ? 0 : lastIndex + 1;
      setTraceGradient(renderRuntime.tracePreview, last, endpoint, traceColor(lastIndex), traceColor(target));
    }
  }

  function eventToStagePoint(event) {
    const matrix = $.stage.getScreenCTM();
    if (!matrix) return point(0, 0);
    const svgPoint = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return point(svgPoint.x, svgPoint.y);
  }

  function handlePanPointerDown(event) {
    const wantsPan = event.button === 1 || (event.button === 0 && (state.camera.spaceHeld || state.mode === "hand"));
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
    // Espace transforme le prochain glisser en déplacement de vue.
    state.camera.spaceHeld = Boolean(enabled);
    $.stage.classList.toggle("is-pan-ready", (state.camera.spaceHeld || state.mode === "hand") && !state.drag);
  }

  function modifierSnap(event) {
    return Boolean(event?.shiftKey || state.modifiers.snap || state.modifiers.snapHeld);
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
    $.checkButton.hidden = true;
    if ($.checkButtonLabel) $.checkButtonLabel.textContent = "Vérifier";
    $.checkButton.setAttribute("aria-label", "Vérifier, Entrée");
    $.checkButton.title = "Vérifier (Entrée)";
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
    if (arrivedAtGuidedEnd()) {
      finishActivePath({ reason: "guided-end" });
      return;
    }
    const level = currentLevel();
    const profileId = currentPenProfileId();
    const nodeLimit = state.authoring?.active || freePlay() ? 200 : level.maxNodes;
    if (countNodes(state.paths) >= nodeLimit) {
      showToast(
        "Budget atteint",
        state.authoring?.active
          ? "La solution experte est limitée à 200 nœuds."
          : `Ce niveau autorise au maximum ${level.maxNodes} nœuds.`,
        "warning",
      );
      return;
    }

    const startingNewPath = state.activePathIndex === null;
    const contourIndex = contourIndexForNextPath();
    const rawAnchor = eventToStagePoint(event);
    let anchor = point(rawAnchor.x, rawAnchor.y);
    let guidedAutoFinish = false;
    let guidedMagnet = null;

    if (profileId === "bezier-game" && startingNewPath && !freePlay()) {
      const expectedStart = guidedStartPoint(contourIndex);
      if (expectedStart && !isNearStagePoint(anchor, expectedStart, GUIDED.startRadiusPx)) {
        showGuidedGateFeedback(anchor, expectedStart, {
          title: "Commencez dans le repère",
          message:
            "Le profil Bézier Game impose le point de départ du contour. Le cercle pulsant indique où poser le premier nœud.",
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

    if (profileId === "bezier-game" && !level.closed && !freePlay() && activePath.points.length > 0) {
      const expectedEnd = guidedEndPoint(contourIndex);
      const expectedNodes = expectedNodesForContour(contourIndex);
      const enoughNodes = activePath.points.length + 1 >= expectedNodes;
      if (expectedEnd && enoughNodes && isNearStagePoint(rawAnchor, expectedEnd, GUIDED.magnetRadiusPx)) {
        anchor = point(expectedEnd.x, expectedEnd.y);
        // L’aimantation place le point ; Entrée confirme ensuite la fin.
        guidedAutoFinish = guidedArrivalAutoFinishEnabled();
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
      origin: anchor,
      lastPointer: rawAnchor,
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
      /* les événements globaux prennent le relais */
    }
    renderScene();
  }

  function reverseOpenPathDirection(pathItem) {
    return reverseEditablePath(pathItem);
  }

  function resumeOpenPath(pathIndex, pointIndex) {
    if (state.activePathIndex !== null) return false;
    let pathItem = state.paths[pathIndex];
    if (!pathItem || pathItem.closed || !pathItem.finished || pathItem.points.length < 2) return false;
    const lastIndex = pathItem.points.length - 1;
    if (pointIndex !== 0 && pointIndex !== lastIndex) return false;
    const before = snapshot();
    if (pointIndex === 0) {
      pathItem = reverseOpenPathDirection(pathItem);
      state.paths[pathIndex] = pathItem;
    }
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
      if (pointIndex === 0 && (profileId !== "bezier-game" || currentLevel().closed)) {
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

    if (profileId === "bezier-game") {
      showToast(
        "Point déjà posé",
        "Dans Bézier Game, un nœud terminé ne se déplace plus. Annulez la dernière pose ou recommencez le tracé.",
        "info",
      );
      return;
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
        showToast(
          "Poignée sortante supprimée",
          profileId === "affinity"
            ? "Le prochain segment partira en ligne droite. Le nœud est devenu Sharp."
            : "Le prochain segment partira en ligne droite, comme après un clic sur le dernier nœud dans Illustrator.",
          "info",
        );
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
    if (currentPenProfileId() === "bezier-game") {
      showToast(
        "Poignée déjà posée",
        "Ce mode reproduit le jeu : les poignées se règlent pendant la pose, puis restent figées.",
        "info",
      );
      return;
    }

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
    return (
      first.kind === second.kind &&
      first.pathIndex === second.pathIndex &&
      first.pointIndex === second.pointIndex &&
      first.handleType === second.handleType
    );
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
      state.camera.correctionFocus = false;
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
    if (drag.kind === "segment") {
      const pathItem = state.paths[drag.pathIndex];
      const a = pathItem?.points?.[drag.segmentIndex];
      const nextIndex = (drag.segmentIndex + 1) % (pathItem?.points?.length || 1);
      const b = pathItem?.points?.[nextIndex];
      if (!a || !b) return;
      const dx = candidate.x - drag.last.x;
      const dy = candidate.y - drag.last.y;
      if (distance(candidate, drag.startPoint) > stageUnitsForPixels(2.5)) drag.moved = true;
      if (drag.moved && (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4)) {
        Core.bendSegment(a, b, drag.t, dx, dy);
        if (a.linked !== false && pointMirrorMode(a) !== "none" && distance(a.in, a) > 0.8) {
          const len = pointMirrorMode(a) === "angle-length" ? distance(a.out, a) : distance(a.in, a);
          a.in = reflectHandle(a, a.out, len);
        }
        if (b.linked !== false && pointMirrorMode(b) !== "none" && distance(b.out, b) > 0.8) {
          const len = pointMirrorMode(b) === "angle-length" ? distance(b.in, b) : distance(b.out, b);
          b.out = reflectHandle(b, b.in, len);
        }
        drag.last = candidate;
        showDragHud(pointerEvent, "∿", "Courber le segment");
        scheduleDragRender(drag.pathIndex, drag.segmentIndex, nextIndex);
      }
      return;
    }

    const pathPoint = state.paths[drag.pathIndex]?.points?.[drag.pointIndex];
    if (!pathPoint) return;
    drag.equalSnap = false;

    if (drag.kind === "create") {
      drag.lastPointer = candidate;
      if (drag.spaceReposition) {
        if (drag.repositionLast) {
          const dx = candidate.x - drag.repositionLast.x;
          const dy = candidate.y - drag.repositionLast.y;
          drag.anchor.x += dx;
          drag.anchor.y += dy;
          pathPoint.x += dx;
          pathPoint.y += dy;
          pathPoint.in.x += dx;
          pathPoint.in.y += dy;
          pathPoint.out.x += dx;
          pathPoint.out.y += dy;
          if (drag.fixedIn) {
            drag.fixedIn.x += dx;
            drag.fixedIn.y += dy;
          }
        }
        drag.repositionLast = candidate;
        showDragHud(pointerEvent, "✥", "Espace · déplacer l’ancre");
        scheduleDragRender(drag.pathIndex, drag.pointIndex);
        return;
      }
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
          drag.angleOnlyLength = Math.max(distance(pathPoint.in, drag.anchor), distance(handlePosition, drag.anchor));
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
      else if (drag.profileId === "affinity") {
        const oppLen = distance(pathPoint[drag.oppositeType], pathPoint);
        const curLen = distance(handlePosition, pathPoint);
        if (oppLen > stageUnitsForPixels(8) && curLen > 0.1 && Math.abs(curLen - oppLen) <= stageUnitsForPixels(4)) {
          const scale = oppLen / curLen;
          handlePosition = point(
            pathPoint.x + (handlePosition.x - pathPoint.x) * scale,
            pathPoint.y + (handlePosition.y - pathPoint.y) * scale,
          );
          drag.equalSnap = true;
        }
      }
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
          const oppositeLength = mode === "angle-length" ? distance(handlePosition, pathPoint) : drag.oppositeLength;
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

    if (drag.equalSnap) showDragHud(pointerEvent, "=", "Poignées égales");
    else if (modifierSnap(pointerEvent) && drag.kind !== "anchor") showDragHud(pointerEvent, "∠", "45°");
    else if (modifierBreak(pointerEvent) && drag.kind !== "anchor") showDragHud(pointerEvent, "⌁", "Alt · angle libre");
    else hidePenCursorHud();

    scheduleDragRender(drag.pathIndex, drag.pointIndex);
  }

  function endPointerDrag(event) {
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const drag = state.drag;

    if (drag.kind === "pan") {
      state.drag = null;
      $.stage.classList.remove("is-panning");
      $.stage.classList.toggle("is-pan-ready", state.camera.spaceHeld || state.mode === "hand");
      try {
        $.stage.releasePointerCapture(event.pointerId);
      } catch (_error) {}
      return;
    }

    if (drag.kind === "segment") {
      state.drag = null;
      hidePenCursorHud();
      try {
        $.stage.releasePointerCapture(event.pointerId);
      } catch (_error) {}
      if (!drag.moved) {
        restoreSnapshot(drag.before);
        insertNodeOnSegment(drag.pathIndex, drag.segmentIndex, drag.t, { announce: true });
      } else {
        invalidateScore();
        commitTransaction(drag.before);
        window.BezierContinuation?.segmentBent();
        updatePenProfileUi();
        renderScene();
      }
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
    if (drag.kind === "create" && currentPracticeStep()?.id === "space-pose") {
      const hint = state.practice.exercise.check(drag, pathPoint, event.type);
      if (hint) {
        restoreSnapshot(drag.before);
        state.practice.nudge = hint;
        setPracticeNudge(hint);
        window.requestAnimationFrame(positionPracticeCoach);
        return;
      }
    }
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
          nodeKind: affinityKindForPoint(createdPoint),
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
          nodeKind: affinityKindForPoint(adjustedPoint),
          hasCurve:
            Math.max(distance(adjustedPoint.in, adjustedPoint), distance(adjustedPoint.out, adjustedPoint)) > 0.8,
        });
      }
      validatePointNeighborhood(drag.pathIndex, drag.pointIndex);
    } else if (drag.kind === "anchor") {
      validatePointNeighborhood(drag.pathIndex, drag.pointIndex);
    }
  }

  function handleStagePointerDown(event) {
    hidePenCursorHud();
    $.stage.focus({ preventScroll: true });
    if (state.camera.spaceHeld || event.button === 1) return;
    if (event.target.closest?.(".anchor-hit,.handle-hit")) return;
    if (state.mode === "edit") {
      if (beginSegmentBendAtPointer(event)) return;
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
      event.preventDefault();
      createAnchor(event);
      if (state.drag?.kind === "create") state.drag.commandClickCandidate = true;
      return;
    }

    if (profileId === "bezier-game" && state.activePathIndex !== null && currentLevel().closed && !freePlay()) {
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

    if (profileId === "figma" && reason !== "escape" && reason !== "bend") {
      showToast(
        "Réseau toujours actif",
        "Dans le profil Figma, appuyez sur Échap pour laisser la branche ouverte, ou cliquez un nœud existant pour la fermer.",
        "info",
      );
      return false;
    }

    if (profileIsOrientedPath(profileId) && !new Set(["command-click", "escape"]).has(reason)) {
      showToast(
        "Chemin toujours actif",
        profileId === "affinity"
          ? "Dans le profil Affinity, terminez ouvert par Échap ou Ctrl/Cmd-clic hors du chemin."
          : "Dans le profil Illustrator, terminez ouvert par Ctrl/Cmd-clic hors du chemin, ou par Échap avec l’aperçu élastique visible.",
        "info",
      );
      return false;
    }

    if (profileId === "bezier-game" && !freePlay()) {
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
          message:
            "Le profil Bézier Game termine une silhouette fermée uniquement lorsque vous revenez dans le cercle de départ. Cliquez pour fermer, ou glissez pour régler la poignée entrante.",
          zone: "à la fermeture",
        });
        return false;
      }

      const expectedEnd = guidedEndPoint(contourIndex);
      const last = pathItem.points[pathItem.points.length - 1];
      if (expectedEnd && !isNearStagePoint(last, expectedEnd, GUIDED.magnetRadiusPx)) {
        showGuidedGateFeedback(last, expectedEnd, {
          title: "Atteignez le repère final",
          message: "Placez le dernier nœud dans le repère d’arrivée, puis choisissez Terminer.",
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
    if (reason === "bend") return true;
    if (level.closed) {
      const profileLabel = currentPenProfileDefinition().label;
      showToast(
        "Contour laissé ouvert",
        `${profileLabel} a terminé le tracé sans fermer la silhouette. Vous pouvez reprendre une extrémité avec la Plume.`,
        "warning",
      );
    } else {
      if (profileId === "figma" && reason === "escape") {
        showToast("Tracé ouvert", "Échap a désélectionné le réseau sans relier ses extrémités.", "info");
      } else if (profileId === "illustrator" && reason === "command-click") {
        showToast("Tracé ouvert", "Ctrl/Cmd-clic a terminé le chemin à son extrémité actuelle.", "info");
      } else if (profileId === "illustrator" && reason === "escape") {
        showToast(
          "Tracé ouvert",
          "Échap a terminé le chemin, comme dans Illustrator lorsque l’aperçu élastique est actif.",
          "info",
        );
      } else if (profileId === "affinity") {
        showToast(
          "Tracé ouvert",
          "La courbe Affinity reste ouverte. Reprenez une extrémité, ou fermez sur le premier nœud.",
          "info",
        );
      }
      window.requestAnimationFrame(() => handleFinishedPath(pathIndex));
    }
    return true;
  }

  function nudgeSelectedPoint(event) {
    const selected = state.selected;
    if (
      !selected ||
      state.drag ||
      state.practice?.active ||
      state.authoring?.active ||
      currentPenProfileId() === "bezier-game"
    )
      return false;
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
    if (!selected || currentPenProfileId() === "bezier-game") return;
    let pathItem = state.paths[selected.pathIndex];
    if (!pathItem?.points?.[selected.pointIndex]) return;

    const before = snapshot();
    pathItem = removeEditablePoint(pathItem, selected.pointIndex);
    state.paths[selected.pathIndex] = pathItem;
    if (pathItem.points.length === 0) {
      state.paths.splice(selected.pathIndex, 1);
      if (state.activePathIndex === selected.pathIndex) state.activePathIndex = null;
      else if (state.activePathIndex > selected.pathIndex) state.activePathIndex -= 1;
    } else if (pathItem.points.length < 2) {
      if (state.activePathIndex !== null && state.activePathIndex !== selected.pathIndex) {
        // Un autre contour est en cours : un point isolé ne pourrait plus être repris ni terminé.
        state.paths.splice(selected.pathIndex, 1);
        if (state.activePathIndex > selected.pathIndex) state.activePathIndex -= 1;
      } else {
        pathItem.closed = false;
        pathItem.finished = false;
        state.activePathIndex = selected.pathIndex;
      }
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
      const direction = previous && next ? point(next.x - previous.x, next.y - previous.y) : point(1, 0);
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
    return Array.from($.targetLayer.querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon")).filter(
      (element) => element.dataset.targetFillSource !== "true",
    );
  }

  function getTargetFillElements() {
    const fillSources = Array.from($.targetLayer.querySelectorAll('[data-target-fill-source="true"]'));
    if (fillSources.length) {
      const ordinary = getTargetElements().filter((element) => {
        const parentHasCompoundSource = Boolean(
          element.parentElement?.querySelector(':scope > [data-target-fill-source="true"]'),
        );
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

  // Les morceaux d’un chemin absolu M L H V C Q A Z, chacun mesurable seul. Null pour toute autre écriture.
  function pathPieces(data) {
    const sizes = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7, Z: 0 };
    const tokens = data.match(/[a-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [];
    const pieces = [];
    let command = "";
    let x = 0;
    let y = 0;
    let home = [0, 0];
    for (let index = 0; index < tokens.length;) {
      if (/^[a-z]$/i.test(tokens[index])) command = tokens[index++];
      else if (command === "M") command = "L";
      const size = sizes[command];
      if (size === undefined || (command === "Z" && index < tokens.length && !/^[a-z]$/i.test(tokens[index])))
        return null;
      const values = tokens.slice(index, index + size).map(Number);
      if (values.length < size || values.some((value) => !Number.isFinite(value))) return null;
      index += size;
      const from = `M${x} ${y}`;
      if (command === "Z") [x, y] = home;
      else if (command === "H") x = values[0];
      else if (command === "V") y = values[0];
      else [x, y] = values.slice(-2);
      if (command === "M") home = [x, y];
      else pieces.push(`${from}${"HVZ".includes(command) ? `L${x} ${y}` : command + values.join(" ")}`);
    }
    return pieces;
  }

  // getPointAtLength remesure tout le chemin à chaque appel : 1 200 points coûtaient plus de 100 ms.
  // Mesurer chaque segment à part donne les mêmes points ; sinon, retour au calcul natif.
  function evenPointsAlong(element, length, count) {
    const step = length / Math.max(1, count - 1);
    let start = 0;
    const pieces = (element.localName === "path" && pathPieces(element.getAttribute("d") || "")) || [];
    const spans = pieces.map((d) => {
      const piece = createSvg("path", { d });
      const span = { piece, start, length: piece.getTotalLength() };
      start += span.length;
      return span;
    });
    const usable = spans.length > 1 && Math.abs(start - length) <= length * 1e-3;
    let current = 0;
    return Array.from({ length: count }, (_unused, index) => {
      if (!usable) return element.getPointAtLength(index * step);
      const target = Math.min((index * step * start) / length, start);
      while (current < spans.length - 1 && target > spans[current].start + spans[current].length) current += 1;
      return spans[current].piece.getPointAtLength(target - spans[current].start);
    });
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

    const stageMatrix = $.stage.getScreenCTM();
    valid.forEach((entry) => {
      const count = Math.max(8, Math.round((entry.length / totalLength) * totalSamples));
      const elementMatrix = entry.element.getScreenCTM();
      const toStage = elementMatrix && stageMatrix ? stageMatrix.inverse().multiply(elementMatrix) : null;
      evenPointsAlong(entry.element, entry.length, count).forEach((local) => {
        const { x, y } = toStage ? new DOMPoint(local.x, local.y).matrixTransform(toStage) : local;
        samples.push(point(x, y));
      });
    });
    return samples;
  }

  function sampleUserPath(totalSamples = 360) {
    const data = $.userPath.getAttribute("d") || "";
    if (!data) return [];
    try {
      const length = $.userPath.getTotalLength();
      if (!Number.isFinite(length) || length <= 0) return [];
      return evenPointsAlong($.userPath, length, totalSamples).map((local) => point(local.x, local.y));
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

  function describeZone(stagePoint) {
    const bounds = state.targetBounds || targetBoundsFromLayer();
    const epsilon = Math.max(1, bounds.width, bounds.height) * 1e-6;
    const nx = bounds.width <= epsilon ? 0.5 : clamp((stagePoint.x - bounds.x) / bounds.width, 0, 1);
    const ny = bounds.height <= epsilon ? 0.5 : clamp((stagePoint.y - bounds.y) / bounds.height, 0, 1);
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
    return perfMeasure("geometry.compare", () =>
      compareSampleSets(userSamples, targetSamples, {
        targetIndex: state.targetSpatialIndex,
      }),
    );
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
    const hardLimit =
      targetDiagonal() * VALIDATION.hardRatio * clamp(Number(currentLevel()?.toleranceScale) || 1, 0.5, 2);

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
        const local = GeometryCore.closestPointOnPathData(pathData, localSample, { tolerance: 0.35 });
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
      const result = GeometryCore.closestPointOnPathData(pathData, stageSample, { tolerance: 0.35 });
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

  function findSegmentHitAtPointer(event) {
    if (event.button !== 0 || state.drag || state.activePathIndex !== null) return null;
    const stagePoint = eventToStagePoint(event);
    const hit = continuousClosestOnUser(stagePoint);
    if (!hit || !Number.isFinite(hit.distance)) return null;
    const threshold = 14 / Math.max(0.25, Number(state.camera?.zoom) || 1);
    if (hit.distance > threshold) return null;
    const parameter = hit.location?.t;
    if (!Number.isFinite(parameter) || parameter <= 0.02 || parameter >= 0.98) return null;
    const mapped = mapFlattenLocation(hit.location);
    if (!mapped) {
      if (state.paths.some((item) => item.closed && Number(item.closeIndex) > 0)) {
        showToast(
          "Insertion indisponible",
          "Ce réseau Figma à fermeture intérieure n’est pas encore subdivisé nœud par nœud.",
          "info",
        );
        return { blocked: true };
      }
      return null;
    }
    return { ...mapped, t: parameter, stagePoint };
  }

  function beginSegmentBendAtPointer(event) {
    const hit = findSegmentHitAtPointer(event);
    if (!hit) return false;
    if (hit.blocked) return true;
    event.preventDefault();
    state.drag = {
      kind: "segment",
      pointerId: event.pointerId,
      pathIndex: hit.pathIndex,
      segmentIndex: hit.segmentIndex,
      t: hit.t,
      before: snapshot(),
      startPoint: hit.stagePoint,
      last: hit.stagePoint,
      moved: false,
    };
    try {
      $.stage.setPointerCapture(event.pointerId);
    } catch (_error) {}
    return true;
  }

  function tryInsertNodeAtPointer(event) {
    const hit = findSegmentHitAtPointer(event);
    if (!hit) return false;
    if (hit.blocked) return true;
    return insertNodeOnSegment(hit.pathIndex, hit.segmentIndex, hit.t, { announce: true });
  }

  function insertNodeOnSegment(pathIndex, segmentIndex, t, { announce = false } = {}) {
    const pathItem = state.paths[pathIndex];
    if (!pathItem) return false;
    const level = currentLevel();
    const nodeLimit = state.authoring?.active || freePlay() ? 200 : level.maxNodes;
    if (countNodes(state.paths) >= nodeLimit) {
      if (announce)
        showToast(
          "Budget atteint",
          state.authoring?.active
            ? "La solution experte est limitée à 200 nœuds."
            : `Ce niveau autorise au maximum ${level.maxNodes} nœuds.`,
          "warning",
        );
      return false;
    }
    let result = null;
    try {
      result = insertNodeAtT(pathItem, segmentIndex, t);
    } catch (error) {
      if (announce)
        showToast(
          "Insertion impossible",
          error instanceof Error ? error.message : "Le segment n’a pas pu être subdivisé.",
          "warning",
        );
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
      if (announce)
        showToast(
          "Élévation impossible",
          error instanceof Error ? error.message : "Aucun segment quadratique à élever.",
          "warning",
        );
      return false;
    }
    const before = snapshot();
    state.paths[pathIndex] = result.path;
    invalidateScore();
    commitTransaction(before);
    renderScene();
    if (announce)
      showToast(
        "Quadratique élevée",
        `${result.elevated} segment${result.elevated > 1 ? "s" : ""} réécrit${result.elevated > 1 ? "s" : ""} en cubique — la courbe reste la même.`,
        "success",
      );
    return true;
  }

  function refineCorrectionCandidate(candidate) {
    const refined =
      candidate.source === "user"
        ? continuousClosestOnTarget(candidate.userPoint)
        : continuousClosestOnUser(candidate.targetPoint);
    if (!refined) return candidate;
    if (candidate.source === "user") {
      return {
        ...candidate,
        distance: refined.distance,
        targetPoint: refined.point,
        targetLocation: refined.location,
        correction: refined.correction,
      };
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
    if (
      !Array.isArray(userSamples) ||
      userSamples.length < 2 ||
      !Array.isArray(targetSamples) ||
      targetSamples.length < 2
    )
      return [];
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
      const severity =
        candidate.distance > hardLimit * 1.35 ? "critical" : candidate.distance > tolerance ? "warning" : "minor";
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
        if (!anchor || candidateDistance < anchor.distance)
          anchor = { pathIndex, pointIndex, distance: candidateDistance };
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
    hideStageResult();
    setMode("edit");
    const focusPoint = item.missing
      ? point(item.targetPoint.x, item.targetPoint.y)
      : point((item.userPoint.x + item.targetPoint.x) / 2, (item.userPoint.y + item.targetPoint.y) / 2);
    state.camera.center = focusPoint;
    state.camera.zoom = clamp(
      Math.max(state.camera.zoom, item.severity === "critical" ? 2.75 : 2.25),
      CAMERA_LIMITS.min,
      CAMERA_LIMITS.max,
    );
    state.camera.correctionFocus = true;
    state.camera.panned = true;
    applyCameraViewBox();

    const anchor = nearestAnchorTo(item.userPoint);
    if (anchor) state.selected = { kind: "anchor", pathIndex: anchor.pathIndex, pointIndex: anchor.pointIndex };
    const actionKind = correctionActionKind(item);
    const movePixels = Math.max(1, Math.round(item.maxPixels || item.distance * stageScale()));
    const correctionMessage =
      actionKind === "anchor"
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
    if (announce)
      showToast(
        "Zone centrée",
        `Correction ${item.rank} sur ${state.correctionPlan.length} affichée à ${Math.round(state.camera.zoom * 100)} %.`,
        "info",
      );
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
      $.correctionPlanEmpty.textContent =
        state.lastScore.nodes > currentLevel().idealNodes
          ? "Le contour ne présente aucune zone critique. Vous pouvez encore optimiser le nombre de nœuds."
          : "Le contour est précis et le budget idéal est respecté.";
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
    const closeIndex = clamp(
      Number.isInteger(pathItem.closeIndex) ? pathItem.closeIndex : 0,
      0,
      Math.max(0, points.length - 2),
    );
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

    // La ligne de message suffit : aucun second « OK » sur le tracé.
    if (report.valid) return;

    const directional = report.directional === true;
    const dx = targetPoint.x - userPoint.x;
    const dy = targetPoint.y - userPoint.y;
    const vectorLength = Math.max(0.001, Math.hypot(dx, dy));
    const ux = dx / vectorLength;
    const uy = dy / vectorLength;
    const line = createSvg(
      "line",
      directional
        ? {
            x1: userPoint.x + ux * 9,
            y1: userPoint.y + uy * 9,
            x2: targetPoint.x - ux * 9,
            y2: targetPoint.y - uy * 9,
            class: "feedback-marker-line correction-vector-line",
            "marker-end": "url(#correction-arrowhead)",
          }
        : {
            x1: targetPoint.x,
            y1: targetPoint.y,
            x2: userPoint.x,
            y2: userPoint.y,
            class: "feedback-marker-line",
          },
    );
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

  function positionValidationFeedback(report) {
    if (!report?.worst || !$.validationFeedback || $.validationFeedback.hidden) return;
    // La ligne fixe garde les nœuds et poignées accessibles.
    $.validationFeedback.dataset.feedbackAnchor = "message-lane";
  }

  function hideValidationFeedback({ clearMarker = false, clearReport = false } = {}) {
    window.clearTimeout(state.validationTimer);
    state.validationTimer = null;
    if ($.validationFeedback) {
      $.validationFeedback.hidden = true;
      $.validationFeedback.classList.remove("is-success", "is-error", "is-info", "is-finish-success");
      $.validationFeedback.removeAttribute("data-side");
      $.validationFeedback.removeAttribute("data-feedback-anchor");
      $.validationFeedback.style.removeProperty("--feedback-left");
      $.validationFeedback.style.removeProperty("--feedback-top");
      $.validationFeedback.style.removeProperty("--feedback-arrow-x");
      $.validationFeedback.style.removeProperty("--feedback-arrow-y");
    }
    if (clearMarker) $.validationMarkerLayer.replaceChildren();
    if (clearReport) state.validationReport = null;
  }

  function showValidationReport(
    report,
    { persistent = false, title = null, message = null, tone = null, completion = false, duration = null } = {},
  ) {
    if (!report) return;
    document.querySelectorAll(".toast").forEach((item) => item.remove());
    window.clearTimeout(state.validationTimer);
    state.validationReport = report;
    const maxPixels = Number.isFinite(report.maxPixels) ? Math.max(1, Math.round(report.maxPixels)) : null;
    const feedbackTone = tone || (report.valid ? "success" : "error");

    $.validationFeedback.hidden = false;
    $.validationFeedback.classList.remove("is-success", "is-error", "is-info", "is-finish-success");
    $.validationFeedback.classList.add(`is-${feedbackTone}`);
    if (completion) $.validationFeedback.classList.add("is-finish-success");
    const label = report.label || "trait";
    const feminine = /^(courbe|forme|silhouette)\b/i.test(label);
    const subject = `${feminine ? "La" : "Le"} ${label}`;
    const placed = `${label.charAt(0).toUpperCase()}${label.slice(1)} bien placé${feminine ? "e" : ""}`;
    $.validationFeedbackTitle.textContent = title || (report.valid ? placed : `À corriger ${report.zone}`);
    $.validationFeedbackMessage.textContent =
      message ||
      (report.valid
        ? `${subject} reste dans la zone de tolérance ${report.zone}.`
        : `Le trait ${report.direction} ${report.zone}${maxPixels ? ` (écart max. ${maxPixels} px)` : ""}.`);
    renderValidationMarker(report);
    renderStatus();
    window.requestAnimationFrame(() => positionValidationFeedback(report));

    if (!persistent) {
      state.validationTimer = window.setTimeout(
        () => hideValidationFeedback({ clearMarker: report.valid, clearReport: false }),
        Number.isFinite(duration) ? duration : report.valid ? 2100 : 4800,
      );
    }
  }

  function validateAnchorPoint(pathIndex, pointIndex) {
    if (freePlay() || state.practice?.active || state.authoring?.active) return null;
    const pathPoint = state.paths[pathIndex]?.points?.[pointIndex];
    if (!pathPoint) return null;
    const report = perfMeasure("validation.local", () =>
      analyzeSamples([point(pathPoint.x, pathPoint.y)], { label: "point" }),
    );
    showValidationReport(report);
    return report;
  }

  function validateSegment(pathIndex, endIndex, { persistent = false } = {}) {
    if (freePlay() || state.practice?.active || state.authoring?.active) return null;
    const pathItem = state.paths[pathIndex];
    const samples = samplePathData(
      segmentPathData(pathItem, endIndex),
      localSampleCount(VALIDATION.segmentSamples, 40),
    );
    const report = perfMeasure("validation.local", () => analyzeSamples(samples, { label: "segment" }));
    showValidationReport(report, { persistent });
    return report;
  }

  function validatePointNeighborhood(pathIndex, pointIndex) {
    if (freePlay() || state.practice?.active || state.authoring?.active) return null;
    const pathItem = state.paths[pathIndex];
    if (!pathItem || pathItem.points.length < 2) return validateAnchorPoint(pathIndex, pointIndex);
    const samples = [];
    const lastIndex = pathItem.points.length - 1;
    const closeIndex = pathItem.closed
      ? clamp(Number.isInteger(pathItem.closeIndex) ? pathItem.closeIndex : 0, 0, Math.max(0, lastIndex - 1))
      : null;

    const neighborhoodSamples = localSampleCount(48, 28);
    if (pointIndex > 0) samples.push(...samplePathData(segmentPathData(pathItem, pointIndex), neighborhoodSamples));
    if (pointIndex < lastIndex)
      samples.push(...samplePathData(segmentPathData(pathItem, pointIndex + 1), neighborhoodSamples));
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

  function pulseFinishSuccess() {
    window.BezierFeatures?.loadStyle?.("result", "css/result.css").catch(console.warn);
    state.finishState = {
      valid: true,
      levelId: currentLevel().id,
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
  }

  function handleFinishedPath(pathIndex) {
    if (state.authoring?.active) {
      workshop.updateAuthoringUi();
      const expected = expectedContourCount(currentLevel());
      const finished = finishedPaths().length;
      if (finished >= expected && state.activePathIndex === null) {
        showToast(
          "Solution prête",
          "Tous les contours sont terminés. Vérifiez le nombre de nœuds puis enregistrez.",
          "success",
        );
      }
      return null;
    }
    if (state.practice?.active) {
      renderPracticeCoach();
      return null;
    }
    if (freePlay()) return null;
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
        const nextContourMessage =
          level.id === "anneau-double"
            ? "Grand cercle fermé. Ses points sont masqués pour libérer le centre. Cliquez sur le repère intérieur « Tracé 2 » et dessinez un nouveau cercle fermé."
            : `${remaining} contour${remaining > 1 ? "s" : ""} reste${remaining > 1 ? "nt" : ""} à tracer. Cliquez dans le canevas pour continuer.`;
        showValidationReport(contourReport, {
          title: level.id === "anneau-double" ? "Premier cercle terminé" : "Contour validé",
          message: nextContourMessage,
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
    if (finalReport.valid) pulseFinishSuccess();
    else clearFinishState();
    evaluatePath();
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
        path.ellipse(
          number("cx"),
          number("cy"),
          Math.max(0, number("rx")),
          Math.max(0, number("ry")),
          0,
          0,
          Math.PI * 2,
        );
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
        const values = (element.getAttribute("points") || "")
          .trim()
          .split(/[\s,]+/)
          .map(Number)
          .filter(Number.isFinite);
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
        stageMatrix.a,
        stageMatrix.b,
        stageMatrix.c,
        stageMatrix.d,
        stageMatrix.e,
        stageMatrix.f,
      ]).inverse();
      const localToScreen = new DOMMatrix([
        elementMatrix.a,
        elementMatrix.b,
        elementMatrix.c,
        elementMatrix.d,
        elementMatrix.e,
        elementMatrix.f,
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
      return [
        {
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
        },
      ];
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
        withinCalibration: supported.every(
          (report) => Math.abs(report.iouDelta) <= VECTOR_SCORE_CALIBRATION.maxIouDelta,
        ),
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
    const targetPathData =
      Array.isArray(level.solution) && level.solution.length ? buildCompoundPath(level.solution) : "";
    if (!level.closed) {
      report = {
        ...base,
        supported: false,
        reason: "open-level",
        vectorIou: null,
        iouDelta: null,
        vectorScore: null,
        scoreDelta: null,
      };
    } else if (!userPathData || !targetPathData || !window.BezierGeometry?.vectorIou) {
      report = {
        ...base,
        supported: false,
        reason: "missing-canonical-path",
        vectorIou: null,
        iouDelta: null,
        vectorScore: null,
        scoreDelta: null,
      };
    } else {
      const vector = await window.BezierGeometry.vectorIou(userPathData, targetPathData, {
        tolerance: VECTOR_SCORE_CALIBRATION.tolerance,
      });
      if (!vector.supported) {
        report = {
          ...base,
          supported: false,
          reason: vector.reason,
          vectorIou: null,
          iouDelta: null,
          vectorScore: null,
          scoreDelta: null,
        };
      } else {
        const vectorScore = Math.round(
          clamp(
            score.contour * VECTOR_SCORE_CALIBRATION.contourWeight +
              vector.value * 100 * VECTOR_SCORE_CALIBRATION.silhouetteWeight +
              score.efficiency * VECTOR_SCORE_CALIBRATION.efficiencyWeight,
            0,
            100,
          ),
        );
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
    if (state.vectorShadowReports.length > 100)
      state.vectorShadowReports.splice(0, state.vectorShadowReports.length - 100);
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

  function canScoreAttempt() {
    if (state.authoring?.active || state.practice?.active || freePlay()) return false;
    const hasFinishedPath = state.paths.some((pathItem) => pathItem.points.length >= 2 && pathItem.finished);
    return hasFinishedPath && state.activePathIndex === null;
  }

  function evaluatePath() {
    if (state.authoring?.active) {
      runWorkshopUiAction(() => workshop.saveAuthoringSolution());
      return null;
    }
    if (state.practice?.active) {
      showToast("Pratique guidée", "La vérification notée est désactivée pendant cet exercice.", "info");
      return null;
    }
    if (freePlay()) return null;
    if (!canScoreAttempt()) return null;
    if (state.evaluatingScore) return null;
    if ($.stageResultSheet && !$.stageResultSheet.hidden) return null;
    state.evaluatingScore = true;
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
      deviation.maxDistance <= deviation.hardLimit * 1.45,
    );
    score.checkedAt = new Date().toISOString();
    score.hintLevel = clamp(Math.round(Number(state.maxHintLevelUsed) || 0), 0, HINT_LEVELS.length - 1);
    score.hintUsed = state.hintUsed || score.hintLevel > 0;
    score.correctionPlan = buildCorrectionPlan(userSamples, targetSamples, { comparison });
    score.mastered = Boolean(
      score.passed &&
      !score.hintUsed &&
      score.nodes <= level.idealNodes &&
      score.final >= Math.max(MASTERY_SCORE, level.passScore || 68),
    );

    state.correctionPlan = clone(score.correctionPlan);
    updateRepeatedErrorCoaching(score);
    updateAdaptiveProgress(score);
    state.lastScore = score;
    state.lastDiagnostic = { userSamples, distances: score.distances, diagonal };
    renderDiagnostic(userSamples, score.distances, diagonal);
    recordAttempt(score);
    updateScorePanel();
    void showStageResult(score).finally(() => {
      state.evaluatingScore = false;
    });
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
    if (level.pedagogy?.focus) return level.pedagogy.focus;
    if ((level.solution?.length || 0) > 1) return "contours";
    if (!level.closed) return "open-path";
    if (/dissoci|longues tangentes/i.test(level.skill || "")) return "independent-handles";
    return correctionActionKind(correction) === "anchor" ? "placement" : "tangents";
  }

  function recommendedLevelForSkill(skillId) {
    const definition = ADAPTIVE_SKILLS[skillId];
    if (!definition) return null;
    const academyCandidates = state.levels.filter(
      (level) => level.pedagogy?.role === "core" && level.pedagogy.focus === skillId,
    );
    const candidates = academyCandidates.length
      ? academyCandidates
      : definition.levelIds.map((levelId) => state.levels.find((level) => level.id === levelId)).filter(Boolean);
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
    const record =
      score.passed &&
      (!Number.isFinite(previous.bestNodes) ||
        score.nodes < previous.bestNodes ||
        (score.nodes === previous.bestNodes &&
          (previous.bestRevision !== level.revision || score.final >= (previous.bestPathScore || 0))));
    const recordPath = record ? Core.buildCompoundPath(state.paths) : "";
    state.progress.levels[level.id] = {
      ...previous,
      ...(record ? { bestNodes: score.nodes, bestPathScore: score.final, bestRevision: level.revision } : {}),
      ...(record && recordPath.length <= 12000 ? { bestPath: recordPath } : {}),
      bestScore: score.passed ? Math.max(previous.bestScore || 0, score.final) : previous.bestScore,
      lastScore: score.final,
      attempts: (previous.attempts || 0) + 1,
      completed: Boolean(previous.completed || score.passed),
      mastered: Boolean(previous.mastered || score.mastered),
      skipped: previous.skipped,
      bestUnassistedScore: score.hintUsed
        ? Number.isFinite(previous.bestUnassistedScore)
          ? previous.bestUnassistedScore
          : null
        : Number.isFinite(previous.bestUnassistedScore)
          ? Math.max(previous.bestUnassistedScore, score.final)
          : score.final,
      bestUnassistedPassedScore:
        score.passed && !score.hintUsed
          ? Math.max(previous.bestUnassistedPassedScore || 0, score.final)
          : (previous.bestUnassistedPassedScore ?? null),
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
    saveProgress({ announce: true });
    renderLevelList();
  }

  function updateScorePanel() {
    const level = currentLevel();
    const progress = progressFor(level.id);
    $.bestScore.textContent = Number.isFinite(progress.bestScore) ? `${progress.bestScore}` : "—";
    $.attemptCount.textContent = `${progress.attempts || 0} tentative${(progress.attempts || 0) > 1 ? "s" : ""}`;

    const score = state.lastScore;
    $.scorePlaceholder.hidden = Boolean(score);
    const emptyMessage = $.scorePlaceholder.querySelector("p");
    if (emptyMessage)
      emptyMessage.textContent = level.closed
        ? "Fermez chaque contour pour vérifier votre tracé."
        : guidedArrivalAutoFinishEnabled()
          ? profileLevelInstruction(level)
          : "Atteignez la fin, puis choisissez Terminer pour vérifier votre tracé.";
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

  function setCompareHold(active) {
    const next = Boolean(
      active && state.lastScore && Array.isArray(currentLevel()?.solution) && currentLevel().solution.length > 0,
    );
    if (state.compareHold === next) return;
    state.compareHold = next;
    $.stageFrame?.classList.toggle("is-comparing-solution", next);
    $.stageResultCompare?.setAttribute("aria-pressed", String(next));
    renderTargetHelpers();
  }

  function setRubberBand(enabled) {
    state.settings.rubberBand = Boolean(enabled);
    if ($.rubberBandToggle) $.rubberBandToggle.checked = state.settings.rubberBand;
    saveSettings();
    renderPreview();
  }

  function hideStageResult() {
    if (!$.stageResultSheet) return;
    const restoreStage = $.stageResultSheet.contains(document.activeElement);
    setCompareHold(false);
    window.BezierTraceReview?.close();
    window.BezierContinuation?.clearExtrema?.();
    stopComparisonReplay();
    $.resultQualityLayer?.replaceChildren();
    window.BezierLevelDemo?.clearSuccess();
    $.stageResultSheet.hidden = true;
    $.stageResultSheet.inert = true;
    $.stageFrame?.classList.remove("has-stage-result", "is-level-revealed");
    document.documentElement.removeAttribute("data-stage-result");
    state.evaluatingScore = false;
    if (restoreStage) $.stage.focus({ preventScroll: true });
  }

  function renderResultQuality(score) {
    if (!$.resultQualityLayer) return;
    $.resultQualityLayer.replaceChildren();
    const samples = state.lastDiagnostic?.userSamples || [];
    const distances = score?.distances || [];
    const tolerance = validationTolerance();
    if (samples.length < 2 || distances.length < samples.length || !Number.isFinite(tolerance) || tolerance <= 0)
      return;

    const commands = Array.from({ length: 5 }, () => []);
    const maximumStep = Math.max(tolerance * 4, targetDiagonal() / 80);
    let previousBand = -1;
    for (let index = 1; index < samples.length; index += 1) {
      const previous = samples[index - 1];
      const current = samples[index];
      // Un grand saut signale le passage à un autre contour : il ne faut pas
      // inventer une ligne colorée entre deux formes indépendantes.
      if (distance(previous, current) > maximumStep) {
        previousBand = -1;
        continue;
      }
      const band = deviationBand(Math.max(distances[index - 1], distances[index]), tolerance);
      commands[band].push(
        previousBand === band
          ? `L ${round(current.x, 2)} ${round(current.y, 2)}`
          : `M ${round(previous.x, 2)} ${round(previous.y, 2)} L ${round(current.x, 2)} ${round(current.y, 2)}`,
      );
      previousBand = band;
    }
    commands.forEach((segments, band) => {
      if (!segments.length) return;
      $.resultQualityLayer.appendChild(
        createSvg("path", {
          class: `result-quality-path result-quality-band-${band}`,
          d: segments.join(" "),
          "data-quality-band": band,
        }),
      );
    });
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

  async function showStageResult(score) {
    document.querySelectorAll(".toast").forEach((item) => item.remove());
    hideValidationFeedback();
    if (!$.stageResultSheet) return;
    try {
      await Promise.all([
        window.BezierFeatures?.loadStyle?.("result", "css/result.css"),
        window.BezierFeatures?.load?.("continuation"),
        currentLevel().pedagogy ? window.BezierFeatures.load("level-demo") : null,
      ]);
    } catch (error) {
      console.warn(error);
    }
    if (state.lastScore !== score) return;
    stopComparisonReplay();
    hideValidationFeedback({ clearMarker: false, clearReport: false });
    const passed = score.passed;
    const descriptor = scoreDescriptor(score.final);
    const firstCorrection = score.correctionPlan?.[0];
    const level = currentLevel();
    const idealNodes = level.par || level.idealNodes;
    const maxNodes = level.maxNodes;
    const nodeWord = score.nodes > 1 ? "nœuds" : "nœud";
    const nodeSummary =
      score.nodes < idealNodes
        ? `${score.nodes} ${nodeWord} · sous le par (−${idealNodes - score.nodes})`
        : score.nodes === idealNodes
          ? `${score.nodes} ${nodeWord} utilisé${score.nodes > 1 ? "s" : ""} · par parfait`
          : `${score.nodes} nœuds utilisés · par ${idealNodes}`;
    $.stageResultSheet.classList.toggle("is-success", passed);
    $.stageResultScore.textContent = score.final;
    $.stageResultNodes.textContent = String(score.nodes);
    $.stageResultNodesUnit.textContent = nodeWord;
    $.stageResultNodesMax.textContent = `/${maxNodes}`;
    $.stageResultSheet.style.setProperty(
      "--ring",
      Math.min(100, level.pedagogy ? score.final : (score.nodes / maxNodes) * 100),
    );
    $.stageResultKicker.textContent = score.mastered
      ? "Maîtrise confirmée"
      : passed && score.hintUsed
        ? "Niveau validé avec aide"
        : passed
          ? "Niveau validé"
          : "Score invalide";
    $.stageResultTitle.textContent = passed ? descriptor.title : "Score insuffisant";
    if (firstCorrection) {
      const zone = firstCorrection.zone.replace(/^./, (letter) => letter.toUpperCase());
      $.stageResultSummary.textContent = `${nodeSummary}. ${zone} : ${firstCorrection.direction}.`;
    } else if (score.nodes > idealNodes) {
      $.stageResultSummary.textContent = `${nodeSummary}. Vous pouvez simplifier le tracé.`;
    } else if (score.mastered) {
      $.stageResultSummary.textContent = `${nodeSummary}. Réussi sans aide.`;
    } else {
      $.stageResultSummary.textContent = `${nodeSummary}. Le contour reste dans la zone de tolérance.`;
    }
    if (!passed && !level.par)
      $.stageResultSummary.textContent += " Passer ne compte pas comme une réussite : ce niveau restera à corriger.";
    $.stageResultCoach.hidden = !score.coachingMessage;
    $.stageResultCoach.textContent = score.coachingMessage ? `Conseil · ${score.coachingMessage}` : "";
    document.getElementById("stage-result-review").hidden = !passed;
    const replayAvailable = Array.isArray(currentLevel().solution) && currentLevel().solution.length > 0;
    if ($.stageResultCompare) {
      $.stageResultCompare.hidden = !replayAvailable;
      $.stageResultCompare.setAttribute("aria-pressed", "false");
    }
    $.stageResultReplay.hidden = !replayAvailable;
    $.stageResultReplay.textContent = "Revoir le tracé";
    $.stageResultReplay.setAttribute("aria-pressed", "false");
    $.stageResultPractice.hidden = !score.recommendation;
    $.stageResultPractice.textContent = score.recommendation
      ? `Travailler : ${score.recommendation.levelTitle}`
      : "Exercice conseillé";
    $.stageResultPractice.dataset.levelId = score.recommendation?.levelId || "";
    $.stageResultPractice.dataset.skillLabel = score.recommendation?.label || "";
    $.stageResultPractice.title = score.recommendation
      ? `${score.recommendation.count} difficultés liées à ${score.recommendation.label}. Ouvrir ${score.recommendation.levelTitle}.`
      : "";
    $.stageResultCorrect.textContent =
      passed && level.pedagogy
        ? "Réessayer sans aide"
        : passed
          ? "Réessayer"
          : firstCorrection
            ? "Corriger"
            : "Réessayer";
    const canAdvance = state.levelIndex < state.levels.length - 1;
    const campaignButton = document.getElementById("stage-result-campaign");
    if (campaignButton) campaignButton.hidden = canAdvance || Boolean(level.custom);
    $.stageResultNext.textContent = canAdvance
      ? passed || level.par
        ? "Niveau suivant"
        : "Passer sans valider"
      : "Recommencer";
    if (
      passed &&
      level.pedagogy?.role === "core" &&
      state.levels[state.levelIndex + 1]?.pedagogy?.role === "challenge"
    ) {
      $.stageResultNext.textContent = "Découvrir les défis facultatifs";
      $.stageResultSummary.textContent += " Fin du socle : les défis sont facultatifs.";
    }
    $.stageResultNext.className = `button ${!passed && canAdvance && !level.par ? "button-danger" : "button-primary"}`;
    $.stageResultNext.removeAttribute("aria-label");
    const introResult =
      window.BezierLevelDemo?.configureIntroductionResult(score, level, state.levels[state.levelIndex + 1]?.title) ||
      false;
    window.BezierContinuation?.syncResultUi?.(score);
    renderResultQuality(score);
    $.stageResultSheet.hidden = false;
    $.stageResultSheet.inert = false;
    $.stageFrame?.classList.add("has-stage-result");
    $.stageFrame?.classList.toggle("is-level-revealed", passed);
    document.documentElement.setAttribute("data-stage-result", "");
    $.checkButton.disabled = true;
    $.checkButton.hidden = true;
    if ($.checkButtonLabel) $.checkButtonLabel.textContent = "Vérifier";
    if (!introResult) fitCameraToTarget();
    $.stage.focus({ preventScroll: true });
  }

  function toggleSolution() {
    const level = currentLevel();
    if (!Array.isArray(level.solution) || level.solution.length === 0) return;
    setHintLevel((state.hintLevel + 1) % HINT_LEVELS.length, { announce: true });
  }

  function resetProgress() {
    const confirmed = window.confirm(
      "Réinitialiser tous les scores et toutes les tentatives ? Les niveaux SVG importés seront conservés.",
    );
    if (!confirmed) return;
    const previous = state.progress;
    state.progress = { version: StateCodecs.PROGRESS_VERSION, levels: {}, skillErrors: {} };
    if (!saveProgress({ announce: true })) {
      state.progress = previous;
      renderLevelList();
      updateScorePanel();
      return;
    }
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

  async function exportResults() {
    await Promise.allSettled([window.BezierFeatures?.load?.("curriculum"), ensureCustomLevelsHydrated()]);
    // Les scores des trois parcours, pas seulement ceux du parcours affiché.
    const catalog = new Map();
    for (const track of Object.values(window.BEZIER_LEVEL_TRACKS || {}))
      for (const level of track.levels) catalog.set(level.id, { level, track: track.id });
    for (const level of state.levels)
      if (!catalog.has(level.id)) catalog.set(level.id, { level, track: level.custom ? "custom" : null });
    for (const id of Object.keys(state.progress.levels))
      if (!catalog.has(id)) catalog.set(id, { level: { id, title: id }, track: null });
    const payload = {
      format: "bezier-lab-results",
      version: 2,
      exportedAt: new Date().toISOString(),
      vectorShadow: vectorShadowReport(),
      levels: Array.from(catalog.values(), ({ level, track }) => ({
        id: level.id,
        track,
        title: level.title,
        custom: Boolean(level.custom),
        idealNodes: level.idealNodes,
        maxNodes: level.maxNodes,
        progress: progressFor(level.id),
      })),
    };
    const date = new Date().toISOString().slice(0, 10);
    downloadBlob(
      `bezier-lab-resultats-${date}.json`,
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
    );
    showToast(
      "Export créé",
      "Le fichier JSON contient les scores, tentatives et métriques de chaque niveau.",
      "success",
    );
  }

  function isTypingContext(event) {
    if (event.defaultPrevented || event.isComposing) return true;
    const path = typeof event.composedPath === "function" ? event.composedPath() : [event.target];
    return [...path, document.activeElement].some((node) => {
      if (!(node instanceof Element)) return false;
      if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement)
        return true;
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
    try {
      navigator.clipboard?.writeText?.(text);
    } catch {}
    showToast("État de debug", "L’état est dans la console. Ctrl+Alt+D le recopie.", "info");
    return snapshot;
  }

  function reportRuntimeError(title, message) {
    const detail = String(message || "Erreur inattendue").slice(0, 220);
    lastRuntimeError = { title, message: detail, at: new Date().toISOString() };
    console.error(`[BezierLab] ${title}: ${detail}`);
    try {
      showToast(title, detail, "error");
    } catch {}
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
    const controlSelector =
      "a, button, select, summary, [role='button'], [role='checkbox'], [role='radio'], [role='slider'], [role='tab']";
    const eventPath = typeof event.composedPath === "function" ? event.composedPath() : [target];
    const nativeControl = [...eventPath, document.activeElement].some(
      (node) => node instanceof Element && node.closest(controlSelector),
    );
    if (nativeControl && (state.activePathIndex === null || event.key !== "Escape")) return;

    if (event.key === "Shift") {
      setModifier("snapHeld", true);
      return;
    }

    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.shiftKey && event.key.toLowerCase() === "e") {
      event.preventDefault();
      runWorkshopUiAction(() => workshop.exportCustomLevels());
      return;
    }
    if (event.code === "Space" && !modifier) {
      event.preventDefault();
      if (state.drag?.kind === "create" && state.drag.guidedMagnet !== "start") {
        if (!state.drag.spaceReposition) {
          state.drag.spaceReposition = true;
          state.drag.repositionLast = state.drag.lastPointer;
        }
        return;
      }
      if (!event.repeat) setSpacePanning(true);
      return;
    }
    // Un geste en cours reste une seule étape : pas de suppression ni de fin de contour avant le relâchement.
    if (state.drag) return;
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
        showToast(
          "Solution experte active",
          "Terminez ou annulez l’enregistrement avant de lancer une pratique.",
          "info",
        );
      } else if (state.practice?.active) restartPractice();
      else startPractice(currentPenProfileId());
      return;
    }
    if (!modifier && event.key.toLowerCase() === "a") {
      event.preventDefault();
      if (state.authoring?.active)
        showToast("Solution experte active", "Terminez ou annulez l’enregistrement avant d’ouvrir l’atelier.", "info");
      else runWorkshopUiAction(() => workshop.openWorkshopForCurrent());
      return;
    }
    if (!modifier && event.key === "[") {
      event.preventDefault();
      if (!state.advancedMode) document.getElementById("stage-levels-button").click();
      else togglePanel("left");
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
      if (state.activePathIndex !== null) {
        if (!profileIsOrientedPath(currentPenProfileId())) finishActivePath({ reason: "enter" });
      } else if (state.authoring?.active) runWorkshopUiAction(() => workshop.saveAuthoringSolution());
      else if ($.stageResultSheet && !$.stageResultSheet.hidden) $.stageResultNext?.click();
      else if (!$.checkButton.disabled) evaluatePath();
      return;
    }
    if (event.key === "Escape") {
      if ($.stageResultSheet && !$.stageResultSheet.hidden) {
        event.preventDefault();
        hideStageResult();
        if (currentPenProfileId() === "bezier-game") renderScene();
        else setMode("edit");
      } else if (state.activePathIndex !== null) {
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
    if (event.code === "Space") {
      if (state.drag?.spaceReposition) {
        state.drag.releaseGrip = state.drag.lastPointer;
        state.drag.spaceReposition = false;
        state.drag.repositionLast = null;
      }
      setSpacePanning(false);
    }
    if (event.key === "Shift") setModifier("snapHeld", false);
  }

  function bindEvents() {
    document.getElementById("context-frame-toggle").addEventListener("change", (event) => {
      state.contextFraming = event.target.checked;
      fitCameraToTarget();
    });
    document
      .getElementById("advanced-mode-toggle")
      .addEventListener("change", (event) => setAdvancedMode(event.target.checked));
    document.addEventListener("keydown", guardAdvancedShortcut, true);
    document.addEventListener(
      "click",
      (event) => {
        if (!state.advancedMode && event.target.closest?.("[data-advanced-only]")) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      true,
    );
    $.stageLevelPrevious?.addEventListener("click", () => changeLevelByStep(-1));
    $.stageLevelNext?.addEventListener("click", () => changeLevelByStep(1));
    $.stageResultCorrect?.addEventListener("click", () => {
      const first = state.correctionPlan?.[0];
      if (!state.lastScore?.passed && first) {
        focusCorrectionItem(first, { announce: false });
        return;
      }
      restartLevel({ unaided: Boolean(state.lastScore?.passed && currentLevel().pedagogy) });
    });
    $.stageResultNext?.addEventListener("click", () => {
      if ($.stageResultNext.className.includes("danger"))
        (((state.progress.levels[currentLevel().id] ??= {}).skipped = true), saveProgress());
      hideStageResult();
      loadLevel(state.levelIndex < state.levels.length - 1 ? state.levelIndex + 1 : state.levelIndex);
    });
    document.getElementById("stage-result-review").addEventListener("click", async () => {
      const score = state.lastScore;
      if (!score?.passed) return;
      try {
        const review = await window.BezierFeatures.load("trace-review");
        if (state.lastScore !== score || $.stageResultSheet.hidden) return;
        stopComparisonReplay();
        window.BezierContinuation.clearExtrema();
        review.open(state.paths);
      } catch (error) {
        console.warn(error);
      }
    });
    $.stageResultReplay?.addEventListener("click", toggleComparisonReplay);
    $.stageResultCompare?.addEventListener("pointerdown", () => setCompareHold(true));
    ["pointerup", "pointerleave", "pointercancel", "blur"].forEach((type) =>
      $.stageResultCompare?.addEventListener(type, () => setCompareHold(false)),
    );
    $.stageResultCompare?.addEventListener("keydown", (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        setCompareHold(true);
      }
    });
    $.stageResultCompare?.addEventListener("keyup", (event) => {
      if (event.key === " " || event.key === "Enter") setCompareHold(false);
    });
    if ($.rubberBandToggle) {
      $.rubberBandToggle.checked = state.settings.rubberBand !== false;
      $.rubberBandToggle.addEventListener("change", () => setRubberBand($.rubberBandToggle.checked));
    }
    $.stageResultPractice?.addEventListener("click", () => {
      const levelId = $.stageResultPractice.dataset.levelId;
      const levelIndex = state.levels.findIndex((level) => level.id === levelId);
      if (levelIndex < 0) return;
      const skillLabel = $.stageResultPractice.dataset.skillLabel || "ce geste";
      hideStageResult();
      loadLevel(levelIndex);
      showToast("Exercice ciblé", `${currentLevel().title} travaille ${skillLabel}.`, "info");
    });
    $.penProfileButtons.forEach((button) =>
      button.addEventListener("click", () => setPenProfile(button.dataset.penProfile)),
    );
    bindFigmaMirroringEvents();
    bindAffinityNodeEvents();
    $.tutorialButton?.addEventListener("click", () => openTutorial());
    $.profileTutorialButton?.addEventListener("click", () => openTutorial());
    $.tutorialProfileButtons.forEach((button) => {
      button.addEventListener("click", () => renderTutorialProfile(button.dataset.tutorialProfile));
      button.addEventListener("keydown", handleTutorialTabKey);
    });
    $.profilePracticeButton?.addEventListener("click", () => startPractice(currentPenProfileId()));
    $.guidedAutoFinish?.addEventListener("change", () => setGuidedAutoFinish($.guidedAutoFinish.checked));
    $.freePlay?.addEventListener("change", () => setFreePlay($.freePlay.checked));
    $.practiceCloseButton?.addEventListener("click", () => exitPractice());
    $.practiceRestartButton?.addEventListener("click", restartPractice);
    $.practiceFinishButton?.addEventListener("click", () => exitPractice());
    $.tutorialDialog?.addEventListener("close", () => {
      state.settings.tutorialVersion = Math.max(2, state.settings.tutorialVersion || 0);
      saveSettings();
      const target = $.tutorialDialog.returnFocus;
      $.tutorialDialog.returnFocus = null;
      if (target?.isConnected) target.focus({ preventScroll: true });
    });

    $.toolButtons.forEach((button) => button.addEventListener("click", () => setMode(button.dataset.mode)));
    $.layoutButtons.forEach((button) => button.addEventListener("click", () => setLayout(button.dataset.layoutChoice)));
    $.pathStyleButtons.forEach((button) =>
      button.addEventListener("click", () => setPathStyle(button.dataset.pathStyleChoice)),
    );
    $.uiDensityButtons.forEach((button) =>
      button.addEventListener("click", () => setUiDensity(button.dataset.uiDensity)),
    );
    $.performanceModeButtons.forEach((button) =>
      button.addEventListener("click", () => setPerformanceMode(button.dataset.performanceMode)),
    );
    $.undoButton.addEventListener("click", undo);
    $.stageProgressToggle?.addEventListener("click", () => {
      const expanded = $.stageProgressToggle.getAttribute("aria-expanded") !== "true";
      $.stageProgressToggle.setAttribute("aria-expanded", String(expanded));
      $.stageProgressDetail.hidden = !expanded;
      refreshCameraLayout({ preserveView: true });
    });
    $.redoButton.addEventListener("click", redo);
    $.restartLevelButton.addEventListener("click", () => restartLevel());
    document.getElementById("stage-waypoints-button").addEventListener("click", toggleWaypoints);
    $.resetProgressButton.addEventListener("click", resetProgress);
    $.checkButton.addEventListener("click", evaluatePath);
    $.stageFinishButton?.addEventListener("click", () => {
      if (state.drag || state.authoring?.active || state.practice?.active || freePlay()) return;
      if (state.activePathIndex !== null) finishActivePath({ reason: "escape" });
      else if (!$.checkButton.disabled) evaluatePath();
      $.stage.focus({ preventScroll: true });
    });
    // Le navigateur ferme la fenêtre surgissante dès l’appui : sans ce repère, le clic la rouvrirait.
    let pickerOpenOnPress = false;
    document.getElementById("stage-levels-button")?.addEventListener("pointerdown", (event) => {
      pickerOpenOnPress = event.currentTarget.getAttribute("aria-expanded") === "true";
    });
    document.getElementById("stage-levels-button")?.addEventListener("click", async (event) => {
      const wasOpen = pickerOpenOnPress && event.detail > 0;
      pickerOpenOnPress = false;
      if (wasOpen) {
        const picker = document.getElementById("stage-level-picker");
        if (picker?.matches(":popover-open")) picker.hidePopover();
        return;
      }
      if (event.currentTarget.getAttribute("aria-controls") === "stage-level-picker") {
        const button = event.currentTarget;
        button.disabled = true;
        button.setAttribute("aria-busy", "true");
        try {
          await window.BezierFeatures.load("level-demo");
          await window.BezierLevelDemo.openLevelPicker();
        } catch {
          showToast("Exercices indisponibles", "Le catalogue n’a pas pu être chargé. Réessayez.", "warning");
        } finally {
          button.disabled = false;
          button.removeAttribute("aria-busy");
        }
        return;
      }
      if (!state.advancedMode) {
        await window.BezierFeatures.load("learning");
        window.BezierLearning.open("game");
        return;
      }
      if (!isCompactViewport()) {
        state.settings.focusMode = false;
        applyFocusMode();
      }
      setPanelState("left", true);
      requestAnimationFrame(() => {
        $.levelList.querySelector(".is-active button,button.is-active")?.focus({ preventScroll: true });
        $.levelList.scrollIntoView({ block: "nearest" });
      });
    });
    document.getElementById("stage-learning-button")?.addEventListener("click", async () => {
      try {
        await window.BezierFeatures.load("learning");
        window.BezierLearning.open("game");
      } catch {
        showToast("Apprendre indisponible", "Le module n’a pas pu être chargé. Réessayez.", "warning");
      }
    });
    document.querySelectorAll("#dual-challenge-button, #space-exercise-button").forEach((button) =>
      button.addEventListener("click", async () => {
        document.getElementById("stage-help-menu")?.hidePopover?.();
        try {
          const exercises = await window.BezierFeatures.load("continuation");
          if (button.id === "space-exercise-button") await exercises.startSpaceExercise();
          else await exercises.startDualChallenge();
        } catch {
          showToast("Exercice indisponible", "Réessayez depuis le menu Aide.", "warning");
        }
      }),
    );
    document.getElementById("reference-image-button")?.addEventListener("click", async () => {
      document.getElementById("stage-help-menu")?.hidePopover?.();
      try {
        const refLayer = await window.BezierFeatures.load("reference-layer");
        refLayer.open();
      } catch {
        showToast("Calque image indisponible", "Réessayez depuis le menu Aide.", "warning");
      }
    });
    const hasDraggedFiles = (event) => Array.from(event.dataTransfer?.types || []).includes("Files");
    $.stageFrame?.addEventListener("dragover", (event) => {
      if (!hasDraggedFiles(event)) return;
      event.preventDefault();
      $.stageFrame.classList.add("is-drop-reference");
    });
    $.stageFrame?.addEventListener("dragleave", (event) => {
      if (event.relatedTarget && $.stageFrame.contains(event.relatedTarget)) return;
      $.stageFrame.classList.remove("is-drop-reference");
    });
    $.stageFrame?.addEventListener("drop", async (event) => {
      $.stageFrame.classList.remove("is-drop-reference");
      if (!hasDraggedFiles(event)) return;
      const imageFile = Array.from(event.dataTransfer?.files || []).find(
        (file) => /^image\//i.test(file.type || "") || /\.(?:png|jpe?g|webp|gif|svg)$/i.test(file.name || ""),
      );
      // Toujours intercepter : sinon le navigateur quitte l’app pour ouvrir le fichier.
      event.preventDefault();
      if (!imageFile) {
        showToast("Fichier ignoré", "Déposez une image PNG, JPG, WebP, GIF ou SVG pour la décalquer.", "warning");
        return;
      }
      try {
        const refLayer = await window.BezierFeatures.load("reference-layer");
        await refLayer.loadFile(imageFile);
      } catch {
        showToast("Calque image indisponible", "Le fichier n’a pas pu être chargé.", "warning");
      }
    });
    document.querySelectorAll("[data-help-target]").forEach((button) =>
      button.addEventListener("click", () => {
        document.getElementById("stage-help-menu").hidePopover();
        document.getElementById("stage-help-button").focus({ preventScroll: true });
        document.getElementById(button.dataset.helpTarget)?.click();
      }),
    );
    $.showSolutionButton.addEventListener("change", () =>
      setHintLevel(Number($.showSolutionButton.value), { announce: true }),
    );
    document
      .getElementById("stage-hints-select")
      ?.addEventListener("change", (event) => setHintLevel(Number(event.target.value), { announce: true }));
    $.exportResultsButton.addEventListener("click", exportResults);
    $.themeButton.addEventListener("click", toggleTheme);
    $.shortcutsButton.addEventListener("click", () => openDialogWithFocus($.shortcutsDialog, "#shortcuts-title"));
    $.snapButton.addEventListener("click", () => setModifier("snap", !state.modifiers.snap));
    $.breakButton.addEventListener("click", () => setModifier("breakHandles", !state.modifiers.breakHandles));
    $.zoomOutButton.addEventListener("click", () => zoomBy(1 / CAMERA_LIMITS.step));
    $.zoomInButton.addEventListener("click", () => zoomBy(CAMERA_LIMITS.step));
    let zoomDrag = 0;
    $.zoomFitButton.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      zoomDrag = 0;
      $.zoomFitButton.setPointerCapture(event.pointerId);
    });
    $.zoomFitButton.addEventListener("pointermove", (event) => {
      if (!event.buttons) return;
      zoomDrag += Math.abs(event.movementX);
      if (zoomDrag >= 4) setZoom(state.camera.zoom * Math.exp(event.movementX * 0.007));
    });
    $.zoomFitButton.addEventListener("click", () => {
      if (zoomDrag < 4) fitCameraToTarget({ announce: true });
    });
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
        renderDiagnostic(
          state.lastDiagnostic.userSamples,
          state.lastDiagnostic.distances,
          state.lastDiagnostic.diagonal,
        );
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

    $.stage.addEventListener(
      "pointerdown",
      () => {
        $.stage.dataset.pointerFocus = "true";
      },
      true,
    );
    document.addEventListener(
      "keydown",
      () => {
        delete $.stage.dataset.pointerFocus;
      },
      true,
    );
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
      // Bézier Game : un point posé ne se retouche pas, double-clic compris.
      if (!hit || currentPenProfileId() === "bezier-game") return;
      event.preventDefault();
      event.stopPropagation();
      toggleSelectedPointType(Number(hit.dataset.pathIndex), Number(hit.dataset.pointIndex));
    });
    $.handlesLayer.addEventListener("pointerdown", handleHandlePointerDown);

    $.workshopButton?.addEventListener("click", () => runWorkshopUiAction(() => workshop.openWorkshopForCurrent()));
    $.workshopSessionButton?.addEventListener("click", () =>
      runWorkshopUiAction(() => workshop.openWorkshopForCurrent()),
    );
    $.importButton.addEventListener("click", () => $.fileInput.click());
    $.fileInput.addEventListener("change", () =>
      runWorkshopUiAction(() => workshop.handleSvgFile($.fileInput.files?.[0])),
    );
    $.importPackButton?.addEventListener("click", () => $.levelPackFileInput.click());
    $.levelPackFileInput?.addEventListener("change", () =>
      runWorkshopUiAction(() => workshop.handleLevelPackFile($.levelPackFileInput.files?.[0])),
    );
    $.exportLevelsButton?.addEventListener("click", () => runWorkshopUiAction(() => workshop.exportCustomLevels()));
    $.editCustomLevelButton?.addEventListener("click", () => {
      const level = workshop.currentCustomLevel();
      if (level) runWorkshopUiAction(() => workshop.openWorkshop({ level }));
    });
    $.exportCurrentLevelButton?.addEventListener("click", () =>
      runWorkshopUiAction(() => workshop.exportCurrentCustomLevel()),
    );
    $.deleteCustomLevelButton?.addEventListener("click", () => runWorkshopUiAction(() => workshop.deleteCustomLevel()));

    $.authorCancelButton?.addEventListener("click", workshop.cancelAuthoring);
    $.authorSaveButton?.addEventListener("click", () => runWorkshopUiAction(() => workshop.saveAuthoringSolution()));

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    window.addEventListener("resize", scheduleCameraRefit);
    window.addEventListener("blur", () => {
      setSpacePanning(false);
      setModifier("snapHeld", false);
      if (state.drag) {
        const synthetic = { pointerId: state.drag.pointerId };
        endPointerDrag(synthetic);
      }
    });
  }

  // La réfraction attend le premier mouvement : elle ne pèse jamais sur l’ouverture de la page.
  function refractGlass() {
    window.BezierFeatures.load("liquid-glass")
      .then((glass) => {
        glass.start();
      })
      .catch(() => {});
  }

  function initialize() {
    $.root.dataset.authoring = "false";
    if (!isolatedTestState) {
      for (const type of ["pointermove", "pointerdown", "keydown"])
        window.addEventListener(type, refractGlass, { once: true });
    }
    applyAdvancedMode();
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
    let lastHudContextAt = 0;
    let lastHudContext = { domNodes: 0, svgNodes: 0 };
    Perf?.setContextProvider?.(() => {
      const now = performance.now();
      if (now - lastHudContextAt > 800) {
        lastHudContextAt = now;
        lastHudContext = {
          domNodes: document.getElementsByTagName("*").length,
          svgNodes: document.querySelectorAll("svg *").length,
        };
      }
      return {
        ...lastHudContext,
        performanceMode: effectivePerformanceMode(),
        nodeCount: countNodes(state.paths),
        levelId: currentLevel()?.id || null,
      };
    });
    if (Perf) {
      document.addEventListener("visibilitychange", handleAutoPerformanceVisibilityChange);
      for (const type of ["pointerdown", "pointermove", "wheel", "keydown"])
        document.addEventListener(type, noteAutoPerformanceActivity, { capture: true, passive: true });
      syncAutoPerformanceTimer();
    }
    setModifier("snap", false);
    setModifier("breakHandles", false);
    setMode("pen");
    const lastLevelId = state.settings.lastLevelId;
    loadLevel(getLevelIndexById(lastLevelId));
    if (lastLevelId && currentLevel().id !== lastLevelId) expectLevel(lastLevelId);
    $.stage.focus({ preventScroll: true });
    const storageStatus = PersistentStorage?.deferred === true ? PersistentStorage?.status?.() || "invalid" : "eager";
    const workshopStatus =
      window.BezierWorkshop?.deferred === true ? window.BezierWorkshop?.status?.() || "invalid" : "eager";
    window.BezierBootMetrics = {
      storageStatus,
      storageDeferred: storageStatus === "idle",
      storageInitiallyLoaded: storageStatus !== "idle",
      workshopStatus,
      workshopDeferred: workshopStatus === "idle",
      workshopInitiallyLoaded: workshopStatus !== "idle",
    };
    scheduleCustomLevelHydration();
    installRuntimeErrorReporting();
    if (debugRequested) showToast("Debug", "Ctrl+Alt+D copie l’état dans la console.", "info");
    /** API de test et de debug. `dump()` est le résumé unique à inspecter. */
    window.BezierLab = Object.freeze({
      version: APP_VERSION,
      isAdvancedMode: () => state.advancedMode,
      setAdvancedMode,
      registerBuiltInLevels,
      dump: dumpLabState,
      copyDump: copyLabDump,
      getState: () =>
        clone({
          levelId: currentLevel().id,
          advancedMode: state.advancedMode,
          paths: state.paths,
          activePathIndex: state.activePathIndex,
          selected: state.selected,
          progress: state.progress,
          settings: {
            ...state.settings,
            penProfile: currentPenProfileId(),
            freePlay: freePlay(),
            guidedAutoFinish: guidedAutoFinishEnabled(),
          },
          camera: state.camera,
          hintLevel: state.hintLevel,
          hintUsed: state.hintUsed,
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
          practice: state.practice
            ? {
                active: state.practice.active,
                profileId: state.practice.profileId,
                stepIndex: state.practice.stepIndex,
                completedSteps: state.practice.completedSteps,
                completed: state.practice.completed,
              }
            : null,
          authoring: state.authoring ? { active: state.authoring.active, levelId: state.authoring.levelId } : null,
          customLevels: state.customLevels,
          regionPaintPreview: Boolean(state.regionPaintPreview),
        }),
      loadLevel,
      setLevelTrack: (id) => window.applyBezierLevelTrack?.(id),
      restartLevel,
      evaluate: evaluatePath,
      fit: () => fitCameraToTarget(),
      refreshLayout: () => refreshCameraLayout({ preserveView: true }),
      refreshGuidance: () => {
        updateLevelInstruction();
        renderStatus();
        updateScorePanel();
        window.BezierLevelDemo?.syncDrawingUi();
      },
      zoomTo: (value) => setZoom(Number(value) || 1),
      setProfile: (profileId) => setPenProfile(profileId, { announce: false }),
      setMode,
      getCurrentLevel: () => clone(currentLevel()),
      setGuidedAutoFinish: (enabled) => setGuidedAutoFinish(enabled, { announce: false }),
      setFreePlay: (enabled) => setFreePlay(enabled, { announce: false }),
      setMirrorMode: (mode) => setFigmaMirrorMode(mode, { announce: false }),
      setAffinityNodeKind: (kind) => setAffinityNodeKind(kind, { announce: false }),
      smoothPathWithSpline,
      setRubberBand,
      setCompareHold,
      invalidateScore,
      finishActivePath,
      previewFigmaRegion: () => toggleFigmaRegionPreview(),
      applyFigmaRegionPaint: () => applyFigmaRegionPaint(),
      setHintLevel: (level) => setHintLevel(level, { announce: false }),
      markDemoUsed,
      setUiDensity: (density) => setUiDensity(density),
      setPerformanceMode: (mode) => setPerformanceMode(mode),
      getPerformance: () => Perf?.getSnapshot?.() || null,
      getGeometryCache: () => geometryCache?.snapshot?.() || null,
      getPathHealth: () => clone(currentPathHealth()),
      getVectorShadowReport: () => clone(vectorShadowReport()),
      computeVectorIou: (firstPathData, secondPathData, options = {}) =>
        window.BezierGeometry.vectorIou(firstPathData, secondPathData, options),
      setHealthVisible: (visible) => {
        state.settings.healthVisible = Boolean(visible);
        saveSettings();
        renderPathHealth();
      },
      previewHealthAction: (actionId, pathIndex = 0) =>
        beginHealthPreview({
          id: `api:${actionId}:${pathIndex}`,
          path: Math.max(0, Math.trunc(Number(pathIndex) || 0)),
          action: { id: actionId, label: actionId },
        }),
      applyHealthPreview,
      cancelHealthPreview,
      getSelfIntersections: (pathData = null, options = {}) => clone(inspectSelfIntersections(pathData, options)),
      focusSelfIntersection: (index = 0, pathData = null) =>
        focusSelfIntersection(index, pathData, { announce: false }),
      togglePerformanceOverlay: () => Perf?.toggleOverlay?.(),
      focusCorrection: (index = 0) =>
        focusCorrectionItem(state.correctionPlan?.[Number(index) || 0], { announce: false }),
      toggleComparisonReplay,
      openTutorial: (profileId) => openTutorial(profileId),
      startPractice,
      restartPractice,
      exitPractice: () => exitPractice({ announce: false }),
      openWorkshop: async (levelId = null) => {
        await ensureCustomLevelsHydrated();
        const level = levelId ? state.levels[getLevelIndexById(levelId)] : workshop.currentCustomLevel();
        return workshop.openWorkshop(level?.custom ? { level } : {});
      },
      importSvgText: async (svgText, fileName = "niveau.svg") => {
        const analysis = sanitizeSvg(svgText);
        await workshop.openWorkshop({ analysis, fileName });
        return clone(analysis);
      },
      getWorkshopState: workshop.getWorkshopState,
      setWorkshopOperands: workshop.setWorkshopOperands,
      setWorkshopBooleanOperation: workshop.setWorkshopBooleanOperation,
      previewWorkshopBoolean: workshop.previewWorkshopBoolean,
      applyWorkshopBooleanPreview: workshop.applyWorkshopBooleanPreview,
      cancelWorkshopConstructivePreview: workshop.cancelWorkshopConstructivePreview,
      undoWorkshopBooleanApplication: workshop.undoWorkshopBooleanApplication,
      setWorkshopOffsetOperand: workshop.setWorkshopOffsetOperand,
      setWorkshopOffsetDistance: workshop.setWorkshopOffsetDistance,
      previewWorkshopOffset: workshop.previewWorkshopOffset,
      applyWorkshopOffsetPreview: workshop.applyWorkshopOffsetPreview,
      cancelWorkshopOffsetPreview: workshop.cancelWorkshopOffsetPreview,
      exportLevels: workshop.exportCustomLevels,
      startSolutionAuthoring: async (levelId) => {
        await ensureCustomLevelsHydrated();
        return workshop.startAuthoringSolution(levelId);
      },
      saveSolution: workshop.saveAuthoringSolution,
      cancelSolution: workshop.cancelAuthoring,
      readyForStorage: ensureCustomLevelsHydrated,
      runPerformanceBenchmark,
      insertNodeAtParameter: (pathIndex, segmentIndex, t) =>
        insertNodeOnSegment(pathIndex, segmentIndex, t, { announce: false }),
      elevateQuadraticPath: (pathIndex) => elevateQuadraticOnPath(pathIndex, { announce: false }),
      notify: (title, message, tone = "info") => showToast(title, message, tone),
    });
  }

  if (!window.BezierWorkshop?.create) {
    throw new Error("Bézier Lab n’a pas pu charger l’atelier.");
  }
  workshop = window.BezierWorkshop.create({
    state,
    $,
    GeometryCore,
    SVG_NS,
    builtInLevels,
    editorHistory,
    clamp,
    clone,
    countNodes,
    createLevelPack,
    createSvg,
    currentLevel,
    downloadBlob,
    exitPractice,
    expectedContourCount,
    ensureCustomLevelsHydrated,
    finishedPaths,
    getLevelIndexById,
    hideValidationFeedback,
    loadLevel,
    makeId,
    parseLevelPack,
    point,
    renderDiagnostic,
    renderScene,
    round,
    sanitizeLevelDefinition,
    sanitizeSolution,
    sanitizeSvg,
    saveCustomLevels,
    persistFailureDetail,
    saveProgress,
    saveSettings,
    setMode,
    setPenProfile,
    showToast,
    applyCameraViewBox,
    updatePenProfileUi,
    updateScorePanel,
    updateSolutionButton,
    capturePracticeSession,
    appVersion: APP_VERSION,
  });

  initialize();
})();
