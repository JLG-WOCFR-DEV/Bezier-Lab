(function attachBezierFeatureLoader(global) {
  "use strict";

  // Un module différé n’entre dans le DOM qu’à sa première ouverture.
  // Un échec est retiré du cache pour qu’un second clic retente réellement
  // le chargement de ses styles, de son script et de ses dépendances.
  const FEATURES = Object.freeze({
    academy: Object.freeze({
      template: "academy-template",
      css: "css/academy.css",
      script: "modules/academy.js",
      api: "BezierAcademy",
      openButtons: ["academy-session-button"],
      shortcut: "l",
    }),
    course: Object.freeze({
      template: "course-template",
      css: "css/course.css",
      script: "modules/course.js",
      api: "BezierCourse",
      openButtons: ["course-session-button"],
      shortcut: "c",
    }),
    learning: Object.freeze({
      template: "learning-template",
      css: "css/learning.css",
      script: "modules/learning.js",
      api: "BezierLearning",
      dependencies: ["course", "academy"],
      openButtons: ["learning-button", "learning-session-button"],
      shortcut: "j",
    }),
    "level-demo": Object.freeze({
      template: null,
      css: "css/level-demo.css",
      script: "modules/level-demo.js",
      api: "BezierLevelDemo",
      dependencies: ["academy-lesson"],
      openButtons: [],
    }),
    "pen-demo-model": Object.freeze({
      script: "modules/pen-demo-model.js",
      api: "BezierPenDemoModel",
      openButtons: [],
    }),
    "academy-lesson": Object.freeze({
      script: "modules/academy-lesson.js",
      api: "BezierAcademyLesson",
      dependencies: ["pen-demo-model"],
      openButtons: [],
    }),
    "feedback-position": Object.freeze({
      template: null,
      css: "css/feedback-position.css",
      script: "modules/feedback-position.js",
      api: "BezierFeedbackPosition",
      openButtons: [],
    }),
    stack: Object.freeze({
      template: null,
      css: "css/stack.css",
      script: "modules/stack.js",
      api: "BezierStack",
      openButtons: ["stack-button"],
    }),
    brief: Object.freeze({
      template: null,
      css: "css/brief.css",
      script: "modules/brief.js",
      api: "BezierBrief",
      openButtons: ["brief-button"],
      shortcut: "r",
    }),
    "scene-reset": Object.freeze({
      css: "css/scene-reset.css",
      script: "modules/scene-reset.js",
      api: "BezierSceneReset",
      openButtons: ["clear-button"],
    }),
    curriculum: Object.freeze({
      template: null,
      css: null,
      script: "levels.js",
      api: "BEZIER_FULL_CURRICULUM",
      openButtons: [],
    }),
    "tutorial-diagrams": Object.freeze({
      script: "modules/tutorial-diagrams.js",
      api: "BezierTutorialDiagrams",
      openButtons: [],
    }),
    pear: Object.freeze({
      script: "modules/pear.js",
      api: "BezierPear",
      dependencies: ["retouche"],
      openButtons: [],
    }),
    retouche: Object.freeze({
      css: "css/retouche.css",
      script: "modules/retouche.js",
      api: "BezierRetouche",
      dependencies: ["curriculum"],
      openButtons: ["stage-result-retouche"],
    }),
    "trace-review": Object.freeze({
      css: "css/trace-review.css",
      script: "modules/trace-review.js",
      api: "BezierTraceReview",
      dependencies: ["continuation"],
      openButtons: [],
    }),
    campaign: Object.freeze({
      css: "css/campaign.css",
      script: "modules/campaign.js",
      api: "BezierCampaign",
      dependencies: ["curriculum"],
      openButtons: ["campaign-button", "stage-result-campaign", "stage-level-campaign"],
    }),
    continuation: Object.freeze({
      css: "css/continuation.css",
      script: "modules/continuation.js",
      api: "BezierContinuation",
      dependencies: ["one-less"],
      openButtons: [],
    }),
    "one-less": Object.freeze({
      script: "modules/one-less.js",
      api: "BezierOneLess",
      openButtons: [],
    }),
    "reference-layer": Object.freeze({
      css: "css/reference-layer.css",
      script: "modules/reference-layer.js",
      api: "BezierReferenceLayer",
      openButtons: [],
    }),
    "liquid-glass": Object.freeze({
      css: "css/liquid-glass.css",
      script: "modules/liquid-glass.js",
      api: "BezierLiquidGlass",
      openButtons: [],
    }),
  });

  const promises = new Map();
  const cssPromises = new Map();
  const scriptPromises = new Map();
  const preloaded = new Set();

  function retryable(cache, key, factory) {
    if (cache.has(key)) return cache.get(key);
    const promise = Promise.resolve()
      .then(factory)
      .catch((error) => {
        if (cache.get(key) === promise) cache.delete(key);
        throw error;
      });
    cache.set(key, promise);
    return promise;
  }

  function loadStylesheet(href, feature) {
    return retryable(
      cssPromises,
      href,
      () =>
        new Promise((resolve, reject) => {
          const existingInline = document.querySelector(`style[data-feature-style="${feature}"]`);
          if (existingInline) {
            resolve(existingInline);
            return;
          }
          const inlineTemplate = document.getElementById(`${feature}-style-template`);
          if (inlineTemplate instanceof HTMLTemplateElement) {
            const fragment = inlineTemplate.content.cloneNode(true);
            const style = fragment.querySelector("style") || document.createElement("style");
            style.dataset.featureStyle = feature;
            if (!style.textContent) style.textContent = inlineTemplate.textContent || "";
            document.head.appendChild(style);
            inlineTemplate.remove();
            resolve(style);
            return;
          }

          const existing = document.querySelector(`link[data-feature-style="${feature}"]`);
          if (existing) {
            if (existing.dataset.loaded === "true" || existing.sheet) resolve(existing);
            else {
              existing.addEventListener("load", () => resolve(existing), { once: true });
              existing.addEventListener(
                "error",
                () => {
                  existing.remove();
                  reject(new Error(`CSS ${href} inaccessible`));
                },
                { once: true },
              );
            }
            return;
          }
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = href;
          link.dataset.featureStyle = feature;
          link.addEventListener(
            "load",
            () => {
              link.dataset.loaded = "true";
              resolve(link);
            },
            { once: true },
          );
          link.addEventListener(
            "error",
            () => {
              link.remove();
              reject(new Error(`CSS ${href} inaccessible`));
            },
            { once: true },
          );
          document.head.appendChild(link);
        }),
    );
  }

  function loadScript(src, feature) {
    return retryable(
      scriptPromises,
      src,
      () =>
        new Promise((resolve, reject) => {
          const existing = document.querySelector(`script[data-feature-script="${feature}"]`);
          if (existing?.dataset.loaded === "true") {
            resolve(existing);
            return;
          }

          const inlineSource = document.getElementById(`${feature}-script-source`);
          if (inlineSource) {
            try {
              const script = document.createElement("script");
              script.dataset.featureScript = feature;
              script.textContent = inlineSource.textContent || "";
              document.body.appendChild(script);
              script.dataset.loaded = "true";
              inlineSource.remove();
              resolve(script);
            } catch (error) {
              reject(error);
            }
            return;
          }

          const script = document.createElement("script");
          script.src = src;
          script.async = true;
          script.dataset.featureScript = feature;
          script.addEventListener(
            "load",
            () => {
              script.dataset.loaded = "true";
              resolve(script);
            },
            { once: true },
          );
          script.addEventListener(
            "error",
            () => {
              script.remove();
              reject(new Error(`Module ${src} inaccessible`));
            },
            { once: true },
          );
          document.body.appendChild(script);
        }),
    );
  }

  function preloadFeature(feature) {
    const definition = FEATURES[feature];
    if (!definition || preloaded.has(feature) || global[definition.api]) return;
    preloaded.add(feature);
    definition.dependencies?.forEach(preloadFeature);

    // The autonomous build already contains the sources inline.
    if (document.getElementById(`${feature}-script-source`)) return;

    const resources = [
      { href: definition.css, as: "style" },
      { href: definition.script, as: "script" },
    ];
    for (const resource of resources) {
      if (!resource.href) continue;
      if (document.querySelector(`link[data-feature-preload="${feature}-${resource.as}"]`)) continue;
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = resource.as;
      link.href = resource.href;
      link.dataset.featurePreload = `${feature}-${resource.as}`;
      document.head.appendChild(link);
    }
  }

  function materializeTemplate(feature, definition) {
    if (document.getElementById(`${feature}-dialog`)) return;
    // Certains petits modules, comme Stack, construisent eux-mêmes leur DOM.
    if (!definition.template) return;
    const template = document.getElementById(definition.template);
    if (!(template instanceof HTMLTemplateElement)) throw new Error(`Gabarit ${definition.template} introuvable`);
    const fragment = template.content.cloneNode(true);
    template.replaceWith(fragment);
  }

  async function loadFeature(feature) {
    if (!FEATURES[feature]) throw new Error(`Fonction ${feature} inconnue`);
    if (global[FEATURES[feature].api]) return global[FEATURES[feature].api];
    if (promises.has(feature)) return promises.get(feature);

    const definition = FEATURES[feature];
    const promise = (async () => {
      const token = global.BezierPerf?.start?.(`feature.${feature}.load`);
      if (definition.dependencies?.length) {
        await Promise.all(definition.dependencies.map(loadFeature));
      }
      materializeTemplate(feature, definition);
      if (definition.css) await loadStylesheet(definition.css, feature);
      await loadScript(definition.script, feature);
      const api = global[definition.api];
      if (!api) throw new Error(`Le module ${feature} ne s’est pas initialisé`);
      global.BezierPerf?.end?.(token, { feature });
      document.dispatchEvent(new CustomEvent("bezier:feature-loaded", { detail: { feature } }));
      return api;
    })().catch((error) => {
      promises.delete(feature);
      console.error(error);
      global.BezierLab?.notify?.("Module indisponible", error.message || String(error), "warning");
      throw error;
    });
    promises.set(feature, promise);
    return promise;
  }

  async function openFeature(feature, target = null) {
    const api = await loadFeature(feature);
    api.open?.(target || undefined);
    return api;
  }

  function featureForButton(id) {
    return Object.entries(FEATURES).find(([, definition]) => definition.openButtons.includes(id))?.[0] || null;
  }

  document.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest?.("button[id]");
      const feature = button ? featureForButton(button.id) : null;
      if (!feature) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openFeature(feature).catch(() => {});
    },
    true,
  );

  document.addEventListener(
    "pointerover",
    (event) => {
      const button = event.target.closest?.("button[id]");
      const feature = button ? featureForButton(button.id) : null;
      if (feature) preloadFeature(feature);
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "focusin",
    (event) => {
      const button = event.target.closest?.("button[id]");
      const feature = button ? featureForButton(button.id) : null;
      if (feature) preloadFeature(feature);
    },
    true,
  );

  const PROTECTED_ROLES = new Set([
    "textbox",
    "searchbox",
    "combobox",
    "spinbutton",
    "button",
    "link",
    "listbox",
    "option",
    "slider",
    "tab",
    "radio",
    "checkbox",
    "menuitem",
    "menuitemcheckbox",
    "menuitemradio",
    "switch",
  ]);

  function isProtectedKeyboardNode(node) {
    if (!(node instanceof Element)) return false;
    if (
      node instanceof HTMLInputElement ||
      node instanceof HTMLTextAreaElement ||
      node instanceof HTMLSelectElement ||
      node instanceof HTMLButtonElement
    )
      return true;
    if (node instanceof HTMLAnchorElement && node.hasAttribute("href")) return true;
    if (node.tagName === "SUMMARY") return true;
    if (node.isContentEditable) return true;
    const role = node.getAttribute("role");
    if (role && PROTECTED_ROLES.has(role)) return true;
    return Boolean(
      node.closest(
        "button, a[href], input, textarea, select, summary, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='searchbox'], [role='combobox'], [role='spinbutton'], [role='button'], [role='link'], [role='listbox'], [role='option'], [role='slider'], [role='tab'], [role='radio'], [role='checkbox'], [role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio'], [role='switch']",
      ),
    );
  }

  function hasProtectedKeyboardOwner(event) {
    if (!event || event.defaultPrevented || event.isComposing || event.keyCode === 229) return true;
    const path = typeof event.composedPath === "function" ? event.composedPath() : [event.target];
    const candidates = [...path, event.target, global.document?.activeElement];
    return candidates.some(isProtectedKeyboardNode);
  }

  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      if (hasProtectedKeyboardOwner(event)) return;
      const key = event.key.toLowerCase();
      const feature = Object.entries(FEATURES).find(([, definition]) => definition.shortcut === key)?.[0];
      if (!feature) return;
      const openDialog = document.querySelector("dialog[open]");
      if (openDialog && openDialog.id !== `${feature}-dialog`) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const dialog = document.getElementById(`${feature}-dialog`);
      const api = global[FEATURES[feature].api];
      if (dialog?.open && api?.close) api.close();
      else openFeature(feature).catch(() => {});
    },
    true,
  );

  global.BezierFeatureLoaderCore = Object.freeze({
    retryable,
    hasProtectedKeyboardOwner,
  });

  global.BezierFeatures = Object.freeze({
    load: loadFeature,
    open: openFeature,
    preload: preloadFeature,
    loadStyle: (feature, href) => loadStylesheet(href, feature),
    isLoaded: (feature) => Boolean(global[FEATURES[feature]?.api]),
    status: (feature) => {
      if (!FEATURES[feature]) return "invalid";
      if (global[FEATURES[feature].api]) return "loaded";
      if (promises.has(feature) || cssPromises.has(feature) || scriptPromises.has(feature)) return "loading";
      if (preloaded.has(feature)) return "preloaded";
      return "idle";
    },
    loaded: () => Object.keys(FEATURES).filter((feature) => Boolean(global[FEATURES[feature].api])),
  });

  const featureStatuses = Object.fromEntries(
    Object.keys(FEATURES).map((feature) => [feature, global.BezierFeatures.status(feature)]),
  );
  const geometryStatus = global.BezierGeometry?.status?.() || "invalid";
  const storageStatus =
    global.BezierStorage?.deferred === true ? global.BezierStorage?.status?.() || "invalid" : "eager";
  const workshopStatus =
    global.BezierWorkshop?.deferred === true ? global.BezierWorkshop?.status?.() || "invalid" : "eager";
  global.BezierBootMetrics = Object.freeze({
    ...(global.BezierBootMetrics || {}),
    storageStatus,
    storageDeferred: storageStatus === "idle",
    storageInitiallyLoaded: storageStatus !== "idle",
    workshopStatus,
    workshopDeferred: workshopStatus === "idle",
    workshopInitiallyLoaded: workshopStatus !== "idle",
    featureStatuses,
    initiallyLoaded: Object.entries(featureStatuses)
      .filter(([, status]) => status !== "idle")
      .map(([feature]) => feature),
    geometryStatus,
    geometryInitiallyLoaded: geometryStatus !== "idle",
    initialDom: document.getElementsByTagName("*").length,
    finalized: true,
  });

  // Après le snapshot initial, la démonstration peut être chargée sans alourdir ce premier rendu.
  if (
    document.documentElement.dataset.intro !== "on" &&
    new URLSearchParams(new URL(document.baseURI).search).get("testState") !== "clean"
  ) {
    loadFeature("level-demo")
      .then((demo) => demo.start())
      .catch(() => {});
  }
  const loadCurriculum = () =>
    loadFeature("curriculum")
      .then((levels) => global.BezierLab?.registerBuiltInLevels?.(levels))
      .catch((error) => console.error("Le parcours complet n’a pas pu être chargé.", error));
  if ("requestIdleCallback" in global) global.requestIdleCallback(loadCurriculum, { timeout: 800 });
  else global.setTimeout(loadCurriculum, 0);
})(window);
