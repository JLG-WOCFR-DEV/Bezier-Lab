(function exposeBezierStateCodecs(global) {
  "use strict";

  const SETTINGS_VERSION = 7;
  const PROGRESS_VERSION = 4;
  const LEVELS_VERSION = 1;
  const SAFE_LEVEL_ID = /^[a-z0-9][a-z0-9._:-]{0,127}$/i;
  const RESERVED_LEVEL_IDS = new Set(["__proto__", "constructor", "prototype"]);
  const SETTINGS_ENUMS = Object.freeze({
    theme: new Set(["dark", "light", "bezier"]),
    layout: new Set(["figma", "illustrator", "affinity", "bezier-game"]),
    penProfile: new Set(["figma", "illustrator", "affinity", "bezier-game"]),
    figmaMirrorMode: new Set(["none", "angle", "angle-length"]),
    affinityNodeKind: new Set(["sharp", "smooth", "smart"]),
    uiDensity: new Set(["compact", "auto", "comfortable"]),
    performanceMode: new Set(["precise", "auto", "economy"]),
    pathStyle: new Set(["solid", "gradient"]),
  });

  function record(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function finite(value, fallback, { min = -Infinity, max = Infinity, integer = false } = {}) {
    if (!Number.isFinite(value)) return fallback;
    const bounded = Math.min(max, Math.max(min, value));
    return integer ? Math.round(bounded) : bounded;
  }

  function enumValue(group, value, fallback) {
    return SETTINGS_ENUMS[group].has(value) ? value : fallback;
  }

  function booleanValue(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }

  function decodeSettings(value, { viewportWidth = 1280, defaultLevelId = "" } = {}) {
    const source = record(value);
    const migratedProfile = source.penProfile === "bezier" ? "bezier-game" : source.penProfile;
    const migratedLayout = source.layout === "photoshop" ? "illustrator" : source.layout;
    return {
      version: SETTINGS_VERSION,
      theme: enumValue("theme", source.theme, "dark"),
      layout: enumValue("layout", migratedLayout, "figma"),
      penProfile: enumValue("penProfile", migratedProfile, "bezier-game"),
      guidedAutoFinish: booleanValue(source.guidedAutoFinish, false),
      freePlay: booleanValue(source.freePlay, false),
      rubberBand: booleanValue(source.rubberBand, true),
      figmaMirrorMode: enumValue("figmaMirrorMode", source.figmaMirrorMode, "angle-length"),
      affinityNodeKind: enumValue("affinityNodeKind", source.affinityNodeKind, "sharp"),
      tutorialVersion: finite(source.tutorialVersion, 0, { min: 0, max: 1000, integer: true }),
      focusMode: booleanValue(source.focusMode, true),
      leftPanelOpen: booleanValue(source.leftPanelOpen, viewportWidth > 820),
      rightPanelOpen: booleanValue(source.rightPanelOpen, viewportWidth > 1050),
      targetVisible: booleanValue(source.targetVisible, true),
      handlesVisible: booleanValue(source.handlesVisible, true),
      diagnosticVisible: booleanValue(source.diagnosticVisible, true),
      healthVisible: booleanValue(source.healthVisible, false),
      uiDensity: enumValue("uiDensity", source.uiDensity, "auto"),
      performanceMode: enumValue("performanceMode", source.performanceMode, "auto"),
      // « Uni » était l’ancien réglage par défaut, enregistré sans choix : seul un choix explicite le conserve.
      pathStyle: source.pathStyleChosen === true ? enumValue("pathStyle", source.pathStyle, "gradient") : "gradient",
      pathStyleChosen: booleanValue(source.pathStyleChosen, false),
      waypoints: booleanValue(source.waypoints, false),
      lastLevelId: SAFE_LEVEL_ID.test(source.lastLevelId || "") ? source.lastLevelId : defaultLevelId,
    };
  }

  function decodeMetrics(value) {
    const source = record(value);
    const result = {};
    for (const name of ["contour", "silhouette", "efficiency", "rasterSilhouette", "vectorSilhouette", "vectorScore"]) {
      if (Number.isFinite(source[name])) result[name] = finite(source[name], 0, { min: 0, max: 100 });
    }
    for (const name of ["vectorDelta", "vectorScoreDelta"]) {
      if (Number.isFinite(source[name])) result[name] = finite(source[name], 0, { min: -100, max: 100 });
    }
    for (const name of ["nodes", "hintLevel", "correctionZones"]) {
      if (Number.isFinite(source[name])) result[name] = finite(source[name], 0, { min: 0, max: 100000, integer: true });
    }
    for (const name of ["hintUsed", "mastered", "vectorSupported"]) {
      if (typeof source[name] === "boolean") result[name] = source[name];
    }
    return result;
  }

  function decodeProgressEntry(value) {
    const source = record(value);
    const bestScore =
      source.bestScore == null ? null : finite(source.bestScore, null, { min: 0, max: 100, integer: true });
    const lastScore =
      source.lastScore == null ? null : finite(source.lastScore, null, { min: 0, max: 100, integer: true });
    const result = {
      bestScore,
      lastScore,
      attempts: finite(source.attempts, 0, { min: 0, max: 1000000, integer: true }),
      completed: source.completed === true,
      mastered: source.mastered === true,
      skipped: source.skipped === true,
    };
    if (source.bestUnassistedScore != null) {
      result.bestUnassistedScore = finite(source.bestUnassistedScore, null, { min: 0, max: 100, integer: true });
    }
    // Un ancien meilleur score ne prouve ni la réussite géométrique ni
    // l'absence de démonstration. Aucune certification déduite à la migration.
    if (source.bestUnassistedPassedScore != null) {
      result.bestUnassistedPassedScore = finite(source.bestUnassistedPassedScore, null, {
        min: 0,
        max: 100,
        integer: true,
      });
    }
    // CAMP-01 : record de nœuds d’une réussite et son tracé, pour les badges
    // Par et la planche de fin de parcours. Absents des anciennes sauvegardes.
    if (source.bestNodes != null) {
      const bestNodes = finite(source.bestNodes, null, { min: 1, max: 100000, integer: true });
      if (bestNodes != null) result.bestNodes = bestNodes;
    }
    if (
      typeof source.bestPath === "string" &&
      source.bestPath.length <= 12000 &&
      /^[MCLQZ0-9 .eE+-]+$/.test(source.bestPath)
    ) {
      result.bestPath = source.bestPath;
    }
    if (source.bestPathScore != null) {
      const bestPathScore = finite(source.bestPathScore, null, { min: 0, max: 100, integer: true });
      if (bestPathScore != null) result.bestPathScore = bestPathScore;
    }
    if (source.bestRevision != null) {
      const bestRevision = finite(source.bestRevision, null, { min: 1, max: 1000, integer: true });
      if (bestRevision != null) result.bestRevision = bestRevision;
    }
    if (source.demoSeen === true) result.demoSeen = true;
    if (typeof source.lastPlayedAt === "string" && Number.isFinite(Date.parse(source.lastPlayedAt))) {
      result.lastPlayedAt = source.lastPlayedAt;
    }
    const metrics = decodeMetrics(source.lastMetrics);
    if (Object.keys(metrics).length) result.lastMetrics = metrics;
    return result;
  }

  function decodeSkillErrors(value) {
    const input = record(value);
    const result = {};
    for (const [skillId, entry] of Object.entries(input)) {
      if (!SAFE_LEVEL_ID.test(skillId) || RESERVED_LEVEL_IDS.has(skillId)) continue;
      const source = record(entry);
      const decoded = {
        count: finite(source.count, 0, { min: 0, max: 1000000, integer: true }),
      };
      if (typeof source.lastSeenAt === "string" && Number.isFinite(Date.parse(source.lastSeenAt))) {
        decoded.lastSeenAt = source.lastSeenAt;
      }
      if (SAFE_LEVEL_ID.test(source.recommendedLevelId || "") && !RESERVED_LEVEL_IDS.has(source.recommendedLevelId)) {
        decoded.recommendedLevelId = source.recommendedLevelId;
      }
      result[skillId] = decoded;
    }
    return result;
  }

  function decodeProgress(value) {
    const source = record(value);
    const inputLevels = record(source.levels);
    const levels = {};
    for (const [levelId, entry] of Object.entries(inputLevels)) {
      if (!SAFE_LEVEL_ID.test(levelId) || levelId === "__proto__" || levelId === "constructor") continue;
      levels[levelId] = decodeProgressEntry(entry);
    }
    return { version: PROGRESS_VERSION, levels, skillErrors: decodeSkillErrors(source.skillErrors) };
  }

  function decodeCustomLevels(value, sanitizeLevel) {
    const source = Array.isArray(value)
      ? value
      : record(value).version === LEVELS_VERSION && Array.isArray(value.levels)
        ? value.levels
        : [];
    const levels = [];
    const errors = [];
    const seen = new Set();
    for (const [index, candidate] of source.entries()) {
      try {
        if (!candidate || typeof candidate !== "object") throw new Error("entrée non structurée");
        if (candidate.schemaVersion != null && candidate.schemaVersion !== LEVELS_VERSION) {
          throw new Error(`version ${candidate.schemaVersion} non prise en charge`);
        }
        if (typeof sanitizeLevel !== "function") throw new Error("validateur indisponible");
        const level = sanitizeLevel({ ...candidate, custom: true, schemaVersion: LEVELS_VERSION });
        if (!SAFE_LEVEL_ID.test(level.id || "") || RESERVED_LEVEL_IDS.has(level.id))
          throw new Error("identifiant invalide");
        if (seen.has(level.id)) throw new Error(`identifiant dupliqué ${level.id}`);
        seen.add(level.id);
        levels.push(level);
      } catch (error) {
        errors.push({ index, message: error instanceof Error ? error.message : String(error) });
      }
    }
    return { version: LEVELS_VERSION, levels, errors };
  }

  global.BezierStateCodecs = Object.freeze({
    SETTINGS_VERSION,
    PROGRESS_VERSION,
    LEVELS_VERSION,
    decodeSettings,
    decodeProgress,
    decodeCustomLevels,
  });
})(typeof window === "object" ? window : globalThis);
