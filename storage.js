(function attachBezierStorage(global) {
  "use strict";

  /*
   * IndexedDB est la source persistante. localStorage ne contient qu’un journal
   * de secours versionné : on le supprime seulement après le commit IndexedDB,
   * et son identifiant empêche un ancien onglet d’écraser une écriture récente.
   */
  const DB_NAME = "bezier-lab-v2";
  const DB_VERSION = 1;
  const LEVEL_STORE = "custom-levels";
  const META_STORE = "meta";
  const LEGACY_KEY = "bezier-lab-custom-levels-v1";
  const MIGRATION_KEY = "legacy-custom-levels-migrated";
  const LEVELS_COMMIT_KEY = "custom-levels-commit-v1";
  const LEVELS_COMMIT_VERSION = 1;
  const FALLBACK_JOURNAL_KEY = `${LEGACY_KEY}-fallback-journal-v1`;
  const FALLBACK_JOURNAL_VERSION = 1;

  let databasePromise = null;
  let fallbackReason = null;

  function openDatabase() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in global)) {
        fallbackReason = "IndexedDB indisponible";
        reject(new Error(fallbackReason));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(LEVEL_STORE)) {
          const store = database.createObjectStore(LEVEL_STORE, { keyPath: "id" });
          store.createIndex("updatedAt", "updatedAt", { unique: false });
        }
        if (!database.objectStoreNames.contains(META_STORE)) {
          database.createObjectStore(META_STORE, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        fallbackReason = request.error?.message || "Ouverture IndexedDB impossible";
        reject(request.error || new Error(fallbackReason));
      };
      request.onblocked = () => {
        fallbackReason = "La base locale est bloquée par un autre onglet";
        reject(new Error(fallbackReason));
      };
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
    return databasePromise;
  }

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Opération IndexedDB impossible"));
    });
  }

  async function readMeta(key) {
    const database = await openDatabase();
    const transaction = database.transaction(META_STORE, "readonly");
    return requestResult(transaction.objectStore(META_STORE).get(key));
  }

  async function writeMeta(key, value) {
    const database = await openDatabase();
    const transaction = database.transaction(META_STORE, "readwrite");
    transaction.objectStore(META_STORE).put({ key, value, updatedAt: new Date().toISOString() });
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Écriture des métadonnées impossible"));
      transaction.onabort = () => reject(transaction.error || new Error("Écriture des métadonnées annulée"));
    });
  }

  function isQuotaError(error) {
    return error?.name === "QuotaExceededError" || error?.code === 22;
  }

  function readStoredLevels(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.warn("Lecture des niveaux locaux impossible", error);
      return [];
    }
  }

  function readLegacyLevels() {
    return readStoredLevels(LEGACY_KEY);
  }

  function readBackupLevels() {
    return readStoredLevels(`${LEGACY_KEY}-backup`);
  }

  function hasStoredKey(key) {
    try {
      return localStorage.getItem(key) !== null;
    } catch (_error) {
      return false;
    }
  }

  function createFallbackJournal(levels, options = {}) {
    const writtenAt =
      typeof options.writtenAt === "string" && Number.isFinite(Date.parse(options.writtenAt))
        ? options.writtenAt
        : new Date().toISOString();
    const id =
      typeof options.id === "string" && options.id
        ? options.id
        : global.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return {
      version: FALLBACK_JOURNAL_VERSION,
      id,
      writtenAt,
      levels: Array.isArray(levels) ? levels : [],
    };
  }

  function createLevelsCommit(options = {}) {
    const writtenAt =
      typeof options.writtenAt === "string" && Number.isFinite(Date.parse(options.writtenAt))
        ? options.writtenAt
        : new Date().toISOString();
    const id =
      typeof options.id === "string" && options.id
        ? options.id
        : global.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const source = new Set(["indexeddb", "fallback-journal", "legacy"]).has(options.source)
      ? options.source
      : "indexeddb";
    const commit = {
      version: LEVELS_COMMIT_VERSION,
      id,
      writtenAt,
      source,
    };
    if (typeof options.journalId === "string" && options.journalId) commit.journalId = options.journalId;
    if (typeof options.supersedesJournalId === "string" && options.supersedesJournalId) {
      commit.supersedesJournalId = options.supersedesJournalId;
    }
    if (typeof options.supersedesLegacyToken === "string" && options.supersedesLegacyToken) {
      commit.supersedesLegacyToken = options.supersedesLegacyToken;
    }
    return commit;
  }

  function parseLevelsCommit(value) {
    const parsed = value?.key === LEVELS_COMMIT_KEY ? value.value : value;
    if (!parsed || parsed.version !== LEVELS_COMMIT_VERSION || typeof parsed.id !== "string" || !parsed.id) return null;
    if (!Number.isFinite(Date.parse(parsed.writtenAt))) return null;
    if (!new Set(["indexeddb", "fallback-journal", "legacy"]).has(parsed.source)) return null;
    const commit = {
      version: LEVELS_COMMIT_VERSION,
      id: parsed.id,
      writtenAt: parsed.writtenAt,
      source: parsed.source,
    };
    if (typeof parsed.journalId === "string" && parsed.journalId) commit.journalId = parsed.journalId;
    if (typeof parsed.supersedesJournalId === "string" && parsed.supersedesJournalId) {
      commit.supersedesJournalId = parsed.supersedesJournalId;
    }
    if (typeof parsed.supersedesLegacyToken === "string" && parsed.supersedesLegacyToken) {
      commit.supersedesLegacyToken = parsed.supersedesLegacyToken;
    }
    return commit;
  }

  function planFallbackReconciliation(journal, levelsCommit) {
    const safeJournal = parseFallbackJournal(journal);
    if (!safeJournal) return { action: "ignore", reason: "invalid-journal" };
    const safeCommit = parseLevelsCommit(levelsCommit);
    if (!safeCommit) return { action: "apply", reason: "missing-commit" };
    if (safeCommit.source === "legacy") return { action: "apply", reason: "newer-than-legacy" };
    if (safeCommit.id === safeJournal.id || safeCommit.journalId === safeJournal.id) {
      return { action: "skip", reason: "already-committed" };
    }
    if (safeCommit.supersedesJournalId === safeJournal.id) {
      return { action: "skip", reason: "superseded" };
    }
    const journalTime = Date.parse(safeJournal.writtenAt);
    const commitTime = Date.parse(safeCommit.writtenAt);
    if (journalTime < commitTime) return { action: "skip", reason: "older-than-commit" };
    return { action: "apply", reason: journalTime > commitTime ? "newer-than-commit" : "concurrent-tie" };
  }

  function parseFallbackJournal(value) {
    let parsed = value;
    if (typeof value === "string") {
      try {
        parsed = JSON.parse(value);
      } catch (_error) {
        return null;
      }
    }
    if (!parsed || parsed.version !== FALLBACK_JOURNAL_VERSION || typeof parsed.id !== "string" || !parsed.id)
      return null;
    if (!Number.isFinite(Date.parse(parsed.writtenAt)) || !Array.isArray(parsed.levels)) return null;
    return {
      version: FALLBACK_JOURNAL_VERSION,
      id: parsed.id,
      writtenAt: parsed.writtenAt,
      levels: parsed.levels,
    };
  }

  function readFallbackJournal() {
    try {
      return parseFallbackJournal(localStorage.getItem(FALLBACK_JOURNAL_KEY));
    } catch (error) {
      console.warn("Lecture du journal de secours impossible", error);
      return null;
    }
  }

  function writeFallbackJournal(levels, options = {}) {
    const journal = createFallbackJournal(levels, options);
    try {
      localStorage.setItem(FALLBACK_JOURNAL_KEY, JSON.stringify(journal));
      return { ok: true, quotaExceeded: false, journal };
    } catch (error) {
      const quotaExceeded = isQuotaError(error);
      fallbackReason = quotaExceeded
        ? "Le stockage local est plein"
        : error instanceof Error
          ? error.message
          : "Sauvegarde de secours impossible";
      console.warn("Sauvegarde de secours des niveaux impossible", error);
      return { ok: false, quotaExceeded, journal: null };
    }
  }

  function storedLevelsSignature(levels) {
    try {
      return JSON.stringify(Array.isArray(levels) ? levels : []);
    } catch (_error) {
      return null;
    }
  }

  function storedLevelsToken(levels) {
    const signature = storedLevelsSignature(levels);
    if (signature === null) return null;
    let first = 0x811c9dc5;
    let second = 0x9e3779b9;
    for (let index = 0; index < signature.length; index += 1) {
      const code = signature.charCodeAt(index);
      first = Math.imul(first ^ code, 0x01000193);
      second = Math.imul(second ^ code, 0x85ebca6b);
      second ^= second >>> 13;
    }
    return `${signature.length}:${(first >>> 0).toString(16).padStart(8, "0")}:${(second >>> 0).toString(16).padStart(8, "0")}`;
  }

  function reconcileLegacySnapshotRole({ snapshotRole, commit, legacyLevels, legacyPresent }) {
    if (!legacyPresent) return snapshotRole;
    const legacyToken = storedLevelsToken(legacyLevels);
    const safeCommit = parseLevelsCommit(commit);
    return legacyToken && safeCommit?.supersedesLegacyToken === legacyToken ? "leftover" : snapshotRole;
  }

  function selectFallbackLevels({
    journal,
    legacyLevels,
    legacyPresent,
    backupLevels,
    ignoredJournalId = null,
    ignoredJournalToken = null,
    ignoredLegacyToken = null,
  }) {
    const safeJournal = parseFallbackJournal(journal);
    if (safeJournal && safeJournal.id !== ignoredJournalId) return safeJournal.levels;
    const safeLegacy = Array.isArray(legacyLevels) ? legacyLevels : [];
    const legacyToken = legacyPresent ? storedLevelsToken(safeLegacy) : null;
    if (legacyPresent && (!ignoredLegacyToken || legacyToken !== ignoredLegacyToken)) return safeLegacy;
    const safeBackup = Array.isArray(backupLevels) ? backupLevels : [];
    const backupToken = storedLevelsToken(safeBackup);
    if (
      (ignoredLegacyToken && backupToken === ignoredLegacyToken) ||
      (ignoredJournalToken && backupToken === ignoredJournalToken)
    )
      return [];
    return safeBackup;
  }

  function cleanupLegacySnapshot(expectedToken, backupLevels = null) {
    const currentLevels = readLegacyLevels();
    if (!hasStoredKey(LEGACY_KEY) || storedLevelsToken(currentLevels) !== expectedToken) return false;
    if (Array.isArray(backupLevels)) localStorage.setItem(`${LEGACY_KEY}-backup`, JSON.stringify(backupLevels));
    const latestLevels = readLegacyLevels();
    if (!hasStoredKey(LEGACY_KEY) || storedLevelsToken(latestLevels) !== expectedToken) return false;
    localStorage.removeItem(LEGACY_KEY);
    return true;
  }

  function cleanupFallbackJournal(expectedId, backupLevels = null) {
    const current = readFallbackJournal();
    if (current?.id !== expectedId) return false;
    if (Array.isArray(backupLevels)) localStorage.setItem(`${LEGACY_KEY}-backup`, JSON.stringify(backupLevels));
    const latest = readFallbackJournal();
    if (latest?.id !== expectedId) return false;
    localStorage.removeItem(FALLBACK_JOURNAL_KEY);
    return true;
  }

  function classifyLegacySnapshot({ marker, legacyLevels, legacyPresent, backupLevels, backupPresent }) {
    if (!legacyPresent) return "absent";
    if (marker?.value !== true) return "migration";
    if (!backupPresent) return "fallback";
    const legacySignature = storedLevelsSignature(legacyLevels);
    const backupSignature = storedLevelsSignature(backupLevels);
    if (legacySignature === null || backupSignature === null) return "fallback";
    return legacySignature === backupSignature ? "leftover" : "fallback";
  }

  async function restoreLegacySnapshot({
    marker,
    legacyLevels,
    replaceLevels: replaceSnapshot,
    writeMarker,
    cleanupLegacy,
    existingCount = 0,
    snapshotRole = "leftover",
    legacyPresent,
  }) {
    const safe = Array.isArray(legacyLevels) ? legacyLevels : [];
    const present = typeof legacyPresent === "boolean" ? legacyPresent : safe.length > 0;
    if (marker?.value === true) {
      const recoverFallback = present && snapshotRole === "fallback";
      const recoverEmptyStore = present && safe.length > 0 && existingCount === 0;
      const recovered = recoverFallback || recoverEmptyStore;
      if (recovered) await replaceSnapshot(safe);
      if (present) await cleanupLegacy(safe);
      return { migrated: recovered, count: recovered ? safe.length : 0 };
    }
    if (present) await replaceSnapshot(safe);
    await writeMarker();
    if (present) await cleanupLegacy(safe);
    return { migrated: present, count: present ? safe.length : 0 };
  }

  async function reconcileFallbackJournal({
    journal,
    commit,
    legacyToken = null,
    replaceLevels: replaceSnapshot,
    cleanupJournal,
  }) {
    const safeJournal = parseFallbackJournal(journal);
    if (!safeJournal) return { reconciled: false, count: 0 };
    // L’ordre est volontaire et testable : remplacement atomique, puis
    // nettoyage conditionnel du même journal uniquement après le commit.
    const plan = planFallbackReconciliation(safeJournal, commit);
    if (plan.action === "skip") {
      await cleanupJournal(safeJournal, { applied: false, reason: plan.reason });
      return {
        reconciled: true,
        applied: false,
        count: 0,
        journalId: safeJournal.id,
        reason: plan.reason,
      };
    }
    const journalCommit = createLevelsCommit({
      id: safeJournal.id,
      writtenAt: safeJournal.writtenAt,
      source: "fallback-journal",
      journalId: safeJournal.id,
      supersedesLegacyToken: legacyToken,
    });
    await replaceSnapshot(safeJournal.levels, { commit: journalCommit });
    await cleanupJournal(safeJournal, { applied: true, reason: plan.reason });
    return {
      reconciled: true,
      applied: true,
      count: safeJournal.levels.length,
      journalId: safeJournal.id,
      reason: plan.reason,
    };
  }

  async function replaceLevels(levels, options = {}) {
    const safe = Array.isArray(levels) ? levels.filter((level) => level && typeof level.id === "string") : [];
    const commit = parseLevelsCommit(options.commit) || createLevelsCommit();
    const database = await openDatabase();
    const transaction = database.transaction([LEVEL_STORE, META_STORE], "readwrite");
    const store = transaction.objectStore(LEVEL_STORE);
    store.clear();
    for (const level of safe) store.put(level);
    transaction.objectStore(META_STORE).put({
      key: LEVELS_COMMIT_KEY,
      value: commit,
      updatedAt: commit.writtenAt,
    });
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Sauvegarde IndexedDB impossible"));
      transaction.onabort = () => reject(transaction.error || new Error("Sauvegarde IndexedDB annulée"));
    });
    return safe.length;
  }

  async function readLevelsCommit() {
    return parseLevelsCommit(await readMeta(LEVELS_COMMIT_KEY));
  }

  async function countStoredLevels() {
    const database = await openDatabase();
    const transaction = database.transaction(LEVEL_STORE, "readonly");
    const levels = await requestResult(transaction.objectStore(LEVEL_STORE).getAll());
    return Array.isArray(levels) ? levels.length : 0;
  }

  async function migrateLegacyLevels() {
    try {
      const marker = await readMeta(MIGRATION_KEY);
      const legacyLevels = readLegacyLevels();
      const backupLevels = readBackupLevels();
      const legacyPresent = hasStoredKey(LEGACY_KEY);
      const backupPresent = hasStoredKey(`${LEGACY_KEY}-backup`);
      const existingCommit = await readLevelsCommit();
      const existingCount = await countStoredLevels();
      const snapshotRole = classifyLegacySnapshot({
        marker,
        legacyLevels,
        legacyPresent,
        backupLevels,
        backupPresent,
      });
      const legacyToken = legacyPresent ? storedLevelsToken(legacyLevels) : null;
      const reconciledSnapshotRole = reconcileLegacySnapshotRole({
        snapshotRole,
        commit: existingCommit,
        legacyLevels,
        legacyPresent,
      });
      const legacySuperseded = Boolean(legacyToken && existingCommit?.supersedesLegacyToken === legacyToken);
      const legacyResult = await restoreLegacySnapshot({
        marker,
        legacyLevels,
        legacyPresent,
        snapshotRole: reconciledSnapshotRole,
        existingCount,
        replaceLevels: (levels) =>
          replaceLevels(levels, {
            commit: createLevelsCommit({ source: "legacy" }),
          }),
        writeMarker: () => writeMeta(MIGRATION_KEY, true),
        cleanupLegacy: (levels) => {
          try {
            cleanupLegacySnapshot(legacyToken, legacySuperseded ? null : levels);
          } catch (_error) {
            // The IndexedDB copy is already complete; failure to clean the old key is harmless.
          }
        },
      });
      const journal = readFallbackJournal();
      const ignoredLegacyToken = legacyPresent && !legacyResult.migrated ? legacyToken : null;
      if (!journal)
        return {
          ...legacyResult,
          ignoredLegacyToken,
          ignoredJournalId: null,
          ignoredJournalToken: null,
        };
      const commit = await readLevelsCommit();
      const journalResult = await reconcileFallbackJournal({
        journal,
        commit,
        legacyToken,
        replaceLevels,
        cleanupJournal: async (applied, outcome) => {
          try {
            cleanupFallbackJournal(applied.id, outcome.applied ? applied.levels : null);
          } catch (_error) {
            // Le commit IDB permet de reconnaître ce journal lors de la prochaine reprise.
          }
        },
      });
      return {
        migrated: legacyResult.migrated || journalResult.applied,
        count: journalResult.applied ? journalResult.count : legacyResult.count,
        reconciled: journalResult.reconciled,
        ignoredLegacyToken: journalResult.applied && legacyPresent ? legacyToken : ignoredLegacyToken,
        ignoredJournalId: journalResult.applied ? null : journal.id,
        ignoredJournalToken: journalResult.applied ? null : storedLevelsToken(journal.levels),
      };
    } catch (error) {
      fallbackReason = error instanceof Error ? error.message : String(error);
      return {
        migrated: false,
        count: 0,
        error: fallbackReason,
        pendingFallback: Boolean(readFallbackJournal()) || hasStoredKey(LEGACY_KEY),
      };
    }
  }

  async function loadCustomLevels() {
    let migration = null;
    try {
      migration = await migrateLegacyLevels();
      if (migration.pendingFallback) throw new Error(migration.error || "Journal de secours non réconcilié");
      const database = await openDatabase();
      const transaction = database.transaction(LEVEL_STORE, "readonly");
      const levels = await requestResult(transaction.objectStore(LEVEL_STORE).getAll());
      fallbackReason = null;
      // IndexedDB rend les clés triées : on restitue l’ordre de création.
      return Array.isArray(levels)
        ? levels.sort((a, b) => String(a?.createdAt || "").localeCompare(String(b?.createdAt || "")))
        : [];
    } catch (error) {
      fallbackReason = error instanceof Error ? error.message : String(error);
      const journal = readFallbackJournal();
      const live = readLegacyLevels();
      const legacyPresent = hasStoredKey(LEGACY_KEY);
      return selectFallbackLevels({
        journal,
        legacyLevels: live,
        legacyPresent,
        backupLevels: readBackupLevels(),
        ignoredJournalId: migration?.ignoredJournalId,
        ignoredJournalToken: migration?.ignoredJournalToken,
        ignoredLegacyToken: migration?.ignoredLegacyToken,
      });
    }
  }

  async function saveCustomLevels(levels) {
    const safe = Array.isArray(levels) ? levels : [];
    const pendingJournal = readFallbackJournal();
    const pendingLegacyPresent = hasStoredKey(LEGACY_KEY);
    const pendingLegacyToken = pendingLegacyPresent ? storedLevelsToken(readLegacyLevels()) : null;
    const observedJournalTime = pendingJournal ? Date.parse(pendingJournal.writtenAt) : Number.NEGATIVE_INFINITY;
    const commit = createLevelsCommit({
      writtenAt: new Date(Math.max(Date.now(), observedJournalTime + 1)).toISOString(),
      source: "indexeddb",
      supersedesJournalId: pendingJournal?.id,
      supersedesLegacyToken: pendingLegacyToken,
    });
    try {
      const count = await replaceLevels(safe, { commit });
      if (pendingJournal) {
        try {
          cleanupFallbackJournal(pendingJournal.id, safe);
        } catch (_error) {
          // Le commit transactionnel marque explicitement cet ancien journal comme supersédé.
        }
      }
      if (pendingLegacyToken) {
        try {
          cleanupLegacySnapshot(pendingLegacyToken, safe);
        } catch (_error) {
          // Le token du commit empêche ce snapshot legacy de redevenir autoritatif.
        }
      }
      fallbackReason = null;
      return { backend: "indexeddb", count, persisted: true };
    } catch (error) {
      fallbackReason = error instanceof Error ? error.message : String(error);
      const written = writeFallbackJournal(safe, { id: commit.id, writtenAt: commit.writtenAt });
      return {
        backend: "localstorage",
        count: written.ok ? safe.length : 0,
        persisted: written.ok,
        quotaExceeded: written.quotaExceeded,
        error: fallbackReason,
      };
    }
  }

  async function clearCustomLevels() {
    return saveCustomLevels([]);
  }

  async function estimate() {
    let usage = null;
    let quota = null;
    try {
      const value = await navigator.storage?.estimate?.();
      usage = Number.isFinite(value?.usage) ? value.usage : null;
      quota = Number.isFinite(value?.quota) ? value.quota : null;
    } catch (_error) {}
    return {
      database: DB_NAME,
      backend: fallbackReason ? "fallback" : "indexeddb",
      fallbackReason,
      usage,
      quota,
    };
  }

  async function migrateLocalStorage(key = LEGACY_KEY, validator = null) {
    if (key !== LEGACY_KEY) {
      try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        const levels = Array.isArray(parsed) ? parsed.filter((item) => !validator || validator(item)) : [];
        if (levels.length) await replaceLevels(levels);
        if (levels.length) localStorage.removeItem(key);
        return { migrated: levels.length > 0, count: levels.length };
      } catch (error) {
        return { migrated: false, count: 0, error: error instanceof Error ? error.message : String(error) };
      }
    }
    return migrateLegacyLevels();
  }

  global.BezierStorageCore = Object.freeze({
    classifyLegacySnapshot,
    createFallbackJournal,
    createLevelsCommit,
    parseFallbackJournal,
    parseLevelsCommit,
    planFallbackReconciliation,
    reconcileLegacySnapshotRole,
    reconcileFallbackJournal,
    selectFallbackLevels,
    storedLevelsToken,
    restoreLegacySnapshot,
  });

  global.BezierStorage = Object.freeze({
    ready: () =>
      openDatabase()
        .then(() => migrateLegacyLevels())
        .catch(() => null),
    loadCustomLevels,
    getAllCustomLevels: loadCustomLevels,
    saveCustomLevels,
    replaceCustomLevels: saveCustomLevels,
    migrateLocalStorage,
    clearCustomLevels,
    estimate,
  });
})(window);
