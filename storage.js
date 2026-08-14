(function attachBezierStorage(global) {
  "use strict";

  const DB_NAME = "bezier-lab-v2";
  const DB_VERSION = 1;
  const LEVEL_STORE = "custom-levels";
  const META_STORE = "meta";
  const LEGACY_KEY = "bezier-lab-custom-levels-v1";
  const MIGRATION_KEY = "legacy-custom-levels-migrated";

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

  function writeLegacyLevels(levels) {
    try {
      localStorage.setItem(LEGACY_KEY, JSON.stringify(levels));
      return { ok: true, quotaExceeded: false };
    } catch (error) {
      const quotaExceeded = isQuotaError(error);
      fallbackReason = quotaExceeded
        ? "Le stockage local est plein"
        : (error instanceof Error ? error.message : "Sauvegarde de secours impossible");
      console.warn("Sauvegarde de secours des niveaux impossible", error);
      return { ok: false, quotaExceeded };
    }
  }

  async function restoreLegacySnapshot({
    marker,
    legacyLevels,
    replaceLevels: replaceSnapshot,
    writeMarker,
    cleanupLegacy,
    existingCount = 0,
  }) {
    const safe = Array.isArray(legacyLevels) ? legacyLevels : [];
    if (marker?.value === true) {
      const recoverEmptyStore = safe.length > 0 && existingCount === 0;
      if (recoverEmptyStore) await replaceSnapshot(safe);
      if (safe.length) await cleanupLegacy(safe);
      return { migrated: recoverEmptyStore, count: recoverEmptyStore ? safe.length : 0 };
    }
    if (safe.length) await replaceSnapshot(safe);
    await writeMarker();
    if (safe.length) await cleanupLegacy(safe);
    return { migrated: safe.length > 0, count: safe.length };
  }

  async function replaceLevels(levels) {
    const safe = Array.isArray(levels) ? levels.filter((level) => level && typeof level.id === "string") : [];
    const database = await openDatabase();
    const transaction = database.transaction(LEVEL_STORE, "readwrite");
    const store = transaction.objectStore(LEVEL_STORE);
    store.clear();
    for (const level of safe) store.put(level);
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Sauvegarde IndexedDB impossible"));
      transaction.onabort = () => reject(transaction.error || new Error("Sauvegarde IndexedDB annulée"));
    });
    return safe.length;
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
      const existingCount = await countStoredLevels();
      return restoreLegacySnapshot({
        marker,
        legacyLevels,
        existingCount,
        replaceLevels,
        writeMarker: () => writeMeta(MIGRATION_KEY, true),
        cleanupLegacy: (levels) => {
          try {
            localStorage.setItem(`${LEGACY_KEY}-backup`, JSON.stringify(levels));
            localStorage.removeItem(LEGACY_KEY);
          } catch (_error) {
            // The IndexedDB copy is already complete; failure to clean the old key is harmless.
          }
        },
      });
    } catch (error) {
      fallbackReason = error instanceof Error ? error.message : String(error);
      return { migrated: false, count: 0, error: fallbackReason };
    }
  }

  async function loadCustomLevels() {
    try {
      await migrateLegacyLevels();
      const database = await openDatabase();
      const transaction = database.transaction(LEVEL_STORE, "readonly");
      const levels = await requestResult(transaction.objectStore(LEVEL_STORE).getAll());
      return Array.isArray(levels) ? levels : [];
    } catch (error) {
      fallbackReason = error instanceof Error ? error.message : String(error);
      const live = readLegacyLevels();
      if (live.length) return live;
      return readBackupLevels();
    }
  }

  async function saveCustomLevels(levels) {
    const safe = Array.isArray(levels) ? levels : [];
    try {
      const count = await replaceLevels(safe);
      return { backend: "indexeddb", count, persisted: true };
    } catch (error) {
      fallbackReason = error instanceof Error ? error.message : String(error);
      const written = writeLegacyLevels(safe);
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
    restoreLegacySnapshot,
  });

  global.BezierStorage = Object.freeze({
    ready: () => openDatabase().then(() => migrateLegacyLevels()).catch(() => null),
    loadCustomLevels,
    getAllCustomLevels: loadCustomLevels,
    saveCustomLevels,
    replaceCustomLevels: saveCustomLevels,
    migrateLocalStorage,
    clearCustomLevels,
    estimate,
  });
})(window);
