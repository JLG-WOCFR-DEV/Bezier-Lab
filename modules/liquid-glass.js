// Réfraction des bords du verre liquide. Chrome et Edge seulement : eux seuls appliquent un filtre SVG à
// l’arrière-plan. Ailleurs, le verre reste flou et teinté par la feuille principale.
(function attachLiquidGlass(global) {
  "use strict";

  const SURFACES =
    ".header-view-controls,.header-track-control,.stage-toolbar>.stage-status,.stage-nav-button,.stage-level-step,.stage-node-counter,.keyboard-dock-menu,.academy-lesson-controls,.stage-result-sheet,.stage-help-menu,.stage-level-picker,.dual-challenge-card,.reference-card";
  const PLAIN_MEDIA = "(prefers-reduced-transparency: reduce), (prefers-contrast: more)";
  const NS = "http://www.w3.org/2000/svg";
  const STRENGTH = 34;
  const MAX_ACTIVE_FILTERS = 40;
  const MAX_CACHED_MAPS = 64;
  const DIMENSION_STEP = 2;
  const dataUrls = new Map();
  const activeFilters = new Map();
  let observed = new WeakSet();
  let filters = null;
  let observer = null;
  let modeObserver = null;
  let plainQuery = null;
  let started = false;

  function isDisabled() {
    if (document.documentElement.dataset.performanceEffective === "economy") return true;
    const query = plainQuery || window.matchMedia?.(PLAIN_MEDIA) || null;
    return Boolean(query?.matches);
  }

  function quantizeDimension(value) {
    return Math.ceil(value / DIMENSION_STEP) * DIMENSION_STEP;
  }

  function quantizeRadius(value, width, height) {
    const clamped = Math.min(value, width / 2, height / 2);
    return Math.max(
      0,
      Math.min(Math.round(clamped / DIMENSION_STEP) * DIMENSION_STEP, Math.floor(Math.min(width, height) / 2)),
    );
  }

  // Une lentille plate au centre, bombée sur les bords : rouge et vert codent le décalage horizontal et vertical.
  function lensMap(width, height, radius) {
    const key = `${width}-${height}-${radius}`;
    if (dataUrls.has(key)) {
      const cached = dataUrls.get(key);
      dataUrls.delete(key);
      dataUrls.set(key, cached);
      return cached;
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const image = context.createImageData(width, height);
    const bezel = Math.min(18, height * 0.34);
    for (let y = 0; y < height; y += 1)
      for (let x = 0; x < width; x += 1) {
        const px = x + 0.5 - width / 2;
        const py = y + 0.5 - height / 2;
        const qx = Math.abs(px) - width / 2 + radius;
        const qy = Math.abs(py) - height / 2 + radius;
        const corner = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
        const depth = radius - corner - Math.min(Math.max(qx, qy), 0);
        const bend = Math.max(0, 1 - Math.max(depth, 0) / bezel) ** 2.2;
        const nx = corner ? (Math.max(qx, 0) / corner) * Math.sign(px) : qx > qy ? Math.sign(px) : 0;
        const ny = corner ? (Math.max(qy, 0) / corner) * Math.sign(py) : qx > qy ? 0 : Math.sign(py);
        const offset = (y * width + x) * 4;
        image.data[offset] = 128 - nx * bend * 127;
        image.data[offset + 1] = 128 - ny * bend * 127;
        image.data[offset + 2] = 128;
        image.data[offset + 3] = 255;
      }
    context.putImageData(image, 0, 0);
    const url = canvas.toDataURL();
    if (dataUrls.size >= MAX_CACHED_MAPS) {
      const oldest = dataUrls.keys().next().value;
      dataUrls.delete(oldest);
    }
    dataUrls.set(key, url);
    return url;
  }

  function element(name, attributes) {
    const node = document.createElementNS(NS, name);
    for (const key in attributes) node.setAttribute(key, attributes[key]);
    return node;
  }

  function ensureFilters() {
    if (filters?.isConnected) return filters;
    filters = element("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" });
    document.body.append(filters);
    return filters;
  }

  function clear() {
    observer?.disconnect();
    observed = new WeakSet();
    activeFilters.clear();
    if (filters) {
      filters.remove();
      filters = null;
    }
    document.querySelectorAll('[style*="--lens"]').forEach((surface) => {
      surface.style.removeProperty("--lens");
    });
  }

  function lensFor(width, height, radius, onCreate) {
    const key = `${width}-${height}-${radius}`;
    if (activeFilters.has(key)) {
      const existing = activeFilters.get(key);
      activeFilters.delete(key);
      activeFilters.set(key, existing);
      return key;
    }
    const href = lensMap(width, height, radius);
    if (!href) return null;
    // Une carte par taille arrondie : au-delà de quarante, la plus ancienne laisse sa place.
    if (activeFilters.size >= MAX_ACTIVE_FILTERS) {
      const oldest = activeFilters.keys().next().value;
      activeFilters.get(oldest)?.remove();
      activeFilters.delete(oldest);
    }
    const filter = element("filter", {
      id: `lens-${key}`,
      x: 0,
      y: 0,
      width,
      height,
      filterUnits: "userSpaceOnUse",
      "color-interpolation-filters": "sRGB",
    });
    filter.append(
      element("feImage", { href, x: 0, y: 0, width, height, result: "map" }),
      element("feDisplacementMap", {
        in: "SourceGraphic",
        in2: "map",
        scale: STRENGTH,
        xChannelSelector: "R",
        yChannelSelector: "G",
      }),
    );
    if (onCreate) onCreate(filter);
    else ensureFilters().append(filter);
    activeFilters.set(key, filter);
    return key;
  }

  function fit(targets) {
    if (isDisabled()) {
      clear();
      return;
    }
    const surfaces = targets && typeof targets[Symbol.iterator] === "function" ? targets : [targets];
    // Passe 1 : lire toutes les géométries avant toute écriture DOM/CSS.
    const measurements = [];
    const seen = new Set();
    for (const surface of surfaces) {
      if (!surface || seen.has(surface) || !surface.isConnected) continue;
      seen.add(surface);
      const rawWidth = Math.round(surface.offsetWidth);
      const rawHeight = Math.round(surface.offsetHeight);
      if (rawWidth < 24 || rawHeight < 24) {
        measurements.push({ surface, valid: false });
        continue;
      }
      const width = quantizeDimension(rawWidth);
      const height = quantizeDimension(rawHeight);
      if (width * height > 400000) {
        measurements.push({ surface, valid: false });
        continue;
      }
      const rawRadius = Number.parseFloat(getComputedStyle(surface).borderTopLeftRadius) || 0;
      const radius = quantizeRadius(rawRadius, width, height);
      measurements.push({ surface, valid: true, width, height, radius });
    }
    // Passe 2 : appliquer les filtres SVG et les variables CSS sans reflow intercalé.
    let pendingFilters = null;
    for (const item of measurements) {
      if (!item.valid) {
        if (item.surface.style.getPropertyValue("--lens")) item.surface.style.removeProperty("--lens");
        continue;
      }
      const key = lensFor(item.width, item.height, item.radius, (filter) => {
        if (!pendingFilters) pendingFilters = document.createDocumentFragment();
        pendingFilters.append(filter);
      });
      if (!key) {
        if (item.surface.style.getPropertyValue("--lens")) item.surface.style.removeProperty("--lens");
        continue;
      }
      const nextValue = `url(#lens-${key})`;
      if (item.surface.style.getPropertyValue("--lens") !== nextValue) {
        item.surface.style.setProperty("--lens", nextValue);
      }
    }
    if (pendingFilters) ensureFilters().append(pendingFilters);
  }

  function ensureObserver() {
    if (observer) return observer;
    observer = new ResizeObserver((entries) => {
      if (isDisabled()) {
        clear();
        return;
      }
      fit(entries.map((entry) => entry.target));
    });
    return observer;
  }

  // Les cartes créées après coup (choix du niveau, calque image) rejoignent la matière à leur ouverture.
  function refresh() {
    if (!started || isDisabled()) return;
    const resizeObserver = ensureObserver();
    document.querySelectorAll(SURFACES).forEach((surface) => {
      if (observed.has(surface)) return;
      observed.add(surface);
      resizeObserver.observe(surface);
    });
  }

  function sync() {
    if (!started) return;
    if (isDisabled()) {
      clear();
      return;
    }
    refresh();
  }

  function start() {
    const chromium = navigator.userAgentData?.brands?.some(({ brand }) => brand === "Chromium");
    if (started || !chromium) return false;
    started = true;
    plainQuery = window.matchMedia?.(PLAIN_MEDIA) || null;
    plainQuery?.addEventListener?.("change", sync);
    modeObserver = new MutationObserver(sync);
    modeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-performance-effective"],
    });
    sync();
    return true;
  }

  document.addEventListener("toggle", refresh, true);

  global.BezierLiquidGlass = Object.freeze({ start, refresh, sync });
})(window);
