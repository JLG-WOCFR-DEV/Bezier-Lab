(function attachBezierStorageLoader(global) {
  "use strict";

  // La façade existe dès le boot, mais storage.js n’est évalué qu’au premier
  // accès. Le standalone fournit la même source dans un bloc inerte : les deux
  // distributions suivent donc exactement le même contrat asynchrone.
  const SOURCE = "storage.js";
  const INLINE_SOURCE_ID = "storage-script-source";
  let implementation = null;
  let loadPromise = null;
  let facade = null;

  function captureImplementation() {
    const candidate = global.BezierStorage;
    global.BezierStorage = facade;
    if (!candidate || candidate === facade || typeof candidate.loadCustomLevels !== "function") {
      throw new Error("Le module de stockage ne s’est pas initialisé.");
    }
    implementation = candidate;
    return candidate;
  }

  function evaluateInlineSource() {
    const source = document.getElementById(INLINE_SOURCE_ID);
    if (!source) return null;
    const script = document.createElement("script");
    script.dataset.featureScript = "storage";
    script.textContent = source.textContent || "";
    document.body.appendChild(script);
    const api = captureImplementation();
    script.dataset.loaded = "true";
    source.remove();
    return api;
  }

  function loadExternalSource() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SOURCE;
      script.async = true;
      script.dataset.featureScript = "storage";
      script.addEventListener(
        "load",
        () => {
          try {
            const api = captureImplementation();
            script.dataset.loaded = "true";
            resolve(api);
          } catch (error) {
            script.remove();
            reject(error);
          }
        },
        { once: true },
      );
      script.addEventListener(
        "error",
        () => {
          script.remove();
          reject(new Error(`Module ${SOURCE} inaccessible.`));
        },
        { once: true },
      );
      document.body.appendChild(script);
    });
  }

  function load() {
    if (implementation) return Promise.resolve(implementation);
    if (loadPromise) return loadPromise;
    const token = global.BezierPerf?.start?.("storage.persistence.load");
    loadPromise = Promise.resolve()
      .then(() => evaluateInlineSource() || loadExternalSource())
      .then((api) => {
        global.BezierPerf?.end?.(token, { backend: "indexeddb" });
        document.dispatchEvent(new CustomEvent("bezier:storage-loaded"));
        return api;
      })
      .catch((error) => {
        loadPromise = null;
        global.BezierPerf?.end?.(token, { error: true });
        throw error;
      });
    return loadPromise;
  }

  function invoke(method, args) {
    return load().then((api) => {
      if (typeof api[method] !== "function") throw new Error(`API de stockage incomplète : ${method}.`);
      return api[method](...args);
    });
  }

  facade = Object.freeze({
    deferred: true,
    load,
    isLoaded: () => Boolean(implementation),
    status: () => (implementation ? "loaded" : loadPromise ? "loading" : "idle"),
    ready: (...args) => invoke("ready", args),
    loadCustomLevels: (...args) => invoke("loadCustomLevels", args),
    getAllCustomLevels: (...args) => invoke("getAllCustomLevels", args),
    saveCustomLevels: (...args) => invoke("saveCustomLevels", args),
    replaceCustomLevels: (...args) => invoke("replaceCustomLevels", args),
    migrateLocalStorage: (...args) => invoke("migrateLocalStorage", args),
    clearCustomLevels: (...args) => invoke("clearCustomLevels", args),
    estimate: (...args) => invoke("estimate", args),
  });
  global.BezierStorage = facade;
})(window);
