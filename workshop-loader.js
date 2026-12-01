(function attachBezierWorkshopLoader(global) {
  "use strict";

  const SOURCE = "workshop.js";
  const INLINE_SOURCE_ID = "workshop-script-source";
  const TEMPLATE_ID = "workshop-template";
  let host = null;
  let controller = null;
  let loadPromise = null;
  let loaderApi = null;

  function materializeTemplate() {
    if (document.getElementById("workshop-dialog")) return;
    const template = document.getElementById(TEMPLATE_ID);
    if (!(template instanceof HTMLTemplateElement)) throw new Error(`Gabarit ${TEMPLATE_ID} introuvable.`);
    template.replaceWith(template.content.cloneNode(true));
  }

  function evaluateInlineFactory() {
    const source = document.getElementById(INLINE_SOURCE_ID);
    if (!source) return null;
    const script = document.createElement("script");
    script.dataset.featureScript = "workshop";
    script.textContent = source.textContent || "";
    document.body.appendChild(script);
    const factory = global.BezierWorkshop;
    global.BezierWorkshop = loaderApi;
    if (!factory?.create || factory === loaderApi)
      throw new Error("Le module Atelier autonome ne s’est pas initialisé.");
    script.dataset.loaded = "true";
    source.remove();
    return factory;
  }

  function loadExternalFactory() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SOURCE;
      script.async = true;
      script.dataset.featureScript = "workshop";
      script.addEventListener(
        "load",
        () => {
          const factory = global.BezierWorkshop;
          global.BezierWorkshop = loaderApi;
          if (!factory?.create || factory === loaderApi) {
            script.remove();
            reject(new Error("Le module Atelier ne s’est pas initialisé."));
            return;
          }
          script.dataset.loaded = "true";
          resolve(factory);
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
    if (controller) return Promise.resolve(controller);
    if (loadPromise) return loadPromise;
    if (!host) return Promise.reject(new Error("L’hôte de l’Atelier n’est pas initialisé."));

    loadPromise = Promise.resolve()
      .then(() => {
        materializeTemplate();
        return evaluateInlineFactory() || loadExternalFactory();
      })
      .then((factory) => {
        const nextController = factory.create(host);
        controller = nextController;
        controller.updateCustomLevelSection?.();
        controller.updateAuthoringUi?.();
        document.dispatchEvent(new CustomEvent("bezier:feature-loaded", { detail: { feature: "workshop" } }));
        return controller;
      })
      .catch((error) => {
        loadPromise = null;
        global.BezierLab?.notify?.("Atelier indisponible", error.message || String(error), "warning");
        throw error;
      });
    return loadPromise;
  }

  function invoke(method, args) {
    if (controller) return controller[method]?.(...args);
    return load().then((loaded) => loaded[method]?.(...args));
  }

  const lazyMethods = [
    "openWorkshop",
    "openWorkshopForCurrent",
    "setWorkshopMarkerMode",
    "handleWorkshopPreviewPointer",
    "reverseWorkshopContour",
    "resetWorkshopMarkers",
    "upsertWorkshopLevel",
    "startAuthoringSolution",
    "saveAuthoringSolution",
    "cancelAuthoring",
    "deleteCustomLevel",
    "exportCustomLevels",
    "exportCurrentCustomLevel",
    "handleLevelPackFile",
    "handleSvgFile",
    "setWorkshopOperands",
    "setWorkshopBooleanOperation",
    "previewWorkshopBoolean",
    "applyWorkshopBooleanPreview",
    "undoWorkshopBooleanApplication",
    "previewWorkshopOffset",
    "applyWorkshopOffsetPreview",
    "setWorkshopOffsetOperand",
    "setWorkshopOffsetDistance",
    "syncWorkshopRules",
  ];
  const facade = {
    currentCustomLevel: () => {
      if (controller) return controller.currentCustomLevel();
      const level = host?.currentLevel?.();
      return level?.custom ? level : null;
    },
    getWorkshopState: (...args) => controller?.getWorkshopState?.(...args) || null,
    updateCustomLevelSection: (...args) => controller?.updateCustomLevelSection?.(...args),
    updateAuthoringUi: (...args) => controller?.updateAuthoringUi?.(...args),
    authoringReady: (...args) => controller?.authoringReady?.(...args) || false,
    renderWorkshopConstructiveControls: (...args) => controller?.renderWorkshopConstructiveControls?.(...args),
    workshopOffsetOperands: (...args) => controller?.workshopOffsetOperands?.(...args) || [],
    cancelWorkshopConstructivePreview: (...args) => controller?.cancelWorkshopConstructivePreview?.(...args) || false,
    cancelWorkshopOffsetPreview: (...args) => controller?.cancelWorkshopOffsetPreview?.(...args) || false,
    closeWorkshop: (...args) => controller?.closeWorkshop?.(...args),
  };
  for (const method of lazyMethods) facade[method] = (...args) => invoke(method, args);
  Object.freeze(facade);

  loaderApi = Object.freeze({
    deferred: true,
    create(nextHost) {
      if (!nextHost?.state || !nextHost?.$) throw new Error("L’Atelier n’a pas reçu son hôte.");
      if (host && host !== nextHost) throw new Error("L’Atelier possède déjà un hôte.");
      host = nextHost;
      return facade;
    },
    load,
    isLoaded: () => Boolean(controller),
    status: () => (controller ? "loaded" : loadPromise ? "loading" : "idle"),
  });
  global.BezierWorkshop = loaderApi;
})(window);
