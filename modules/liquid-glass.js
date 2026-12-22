// Réfraction des bords du verre liquide. Chrome et Edge seulement : eux seuls appliquent un filtre SVG à
// l’arrière-plan. Ailleurs, le verre reste flou et teinté par la feuille principale.
(function attachLiquidGlass(global) {
  "use strict";

  const SURFACES =
    ".header-view-controls,.header-track-control,.stage-toolbar>.stage-status,.stage-nav-button,.stage-level-step,.stage-node-counter,.keyboard-dock-menu,.academy-lesson-controls,.stage-result-sheet,.stage-help-menu,.stage-level-picker,.dual-challenge-card,.reference-card";
  const NS = "http://www.w3.org/2000/svg";
  const STRENGTH = 34;
  const maps = new Map();
  let filters = null;
  let observer = null;

  // Une lentille plate au centre, bombée sur les bords : rouge et vert codent le décalage horizontal et vertical.
  function lensMap(width, height, radius) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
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
    return canvas.toDataURL();
  }

  function element(name, attributes) {
    const node = document.createElementNS(NS, name);
    for (const key in attributes) node.setAttribute(key, attributes[key]);
    return node;
  }

  function lensFor(width, height, radius) {
    const key = `${width}-${height}-${radius}`;
    if (maps.has(key)) return key;
    // Une carte par taille : au-delà de quarante, la plus ancienne laisse sa place.
    if (maps.size >= 40) {
      const oldest = maps.keys().next().value;
      maps.get(oldest).remove();
      maps.delete(oldest);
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
      element("feImage", { href: lensMap(width, height, radius), x: 0, y: 0, width, height, result: "map" }),
      element("feDisplacementMap", {
        in: "SourceGraphic",
        in2: "map",
        scale: STRENGTH,
        xChannelSelector: "R",
        yChannelSelector: "G",
      }),
    );
    filters.append(filter);
    maps.set(key, filter);
    return key;
  }

  function fit(surface) {
    const width = Math.round(surface.offsetWidth);
    const height = Math.round(surface.offsetHeight);
    if (width < 24 || height < 24 || width * height > 400000) return surface.style.removeProperty("--lens");
    const radius = Math.min(
      Number.parseFloat(getComputedStyle(surface).borderTopLeftRadius) || 0,
      width / 2,
      height / 2,
    );
    surface.style.setProperty("--lens", `url(#lens-${lensFor(width, height, Math.round(radius))})`);
  }

  function start() {
    const chromium = navigator.userAgentData?.brands?.some(({ brand }) => brand === "Chromium");
    if (observer || !chromium) return false;
    filters = element("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" });
    document.body.append(filters);
    observer = new ResizeObserver((entries) => entries.forEach(({ target }) => fit(target)));
    refresh();
    return true;
  }

  // Les cartes créées après coup (choix du niveau, calque image) rejoignent la matière à leur ouverture.
  function refresh() {
    document.querySelectorAll(SURFACES).forEach((surface) => observer?.observe(surface));
  }
  document.addEventListener("toggle", refresh, true);

  global.BezierLiquidGlass = Object.freeze({ start, refresh });
})(window);
