(function attachBezierReferenceLayer(global) {
  "use strict";

  // Calque image libre (décalque PNG / JPG / WebP / SVG hors ligne).
  // Module 100 % différé : aucun impact sur le boot, le DOM initial ou le score.
  const SVG_NS = "http://www.w3.org/2000/svg";
  const SAFE_IMAGE_DATA_URL = /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml)(?:;charset=[^;,]+)?(?:;base64)?,/i;
  const MAX_FILE_BYTES = 16 * 1024 * 1024;
  const HIDDEN_LAYERS = ["target-layer", "level-context-layer", "level-overlay-layer", "target-start-layer"];

  const state = {
    open: false,
    collapsed: false,
    dataUrl: "",
    fileName: "",
    naturalWidth: 0,
    naturalHeight: 0,
    opacity: 0.42,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    moving: false,
    visible: true,
    hideTarget: true,
    previousSession: null,
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function createSvg(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function currentViewBox() {
    const level = global.BezierLab?.getCurrentLevel?.();
    const vb = Array.isArray(level?.viewBox) && level.viewBox.length === 4 ? level.viewBox : [0, 0, 1000, 700];
    return vb.map(Number);
  }

  function ensureLayer() {
    let layer = document.getElementById("reference-image-layer");
    if (layer) return layer;
    const stage = document.getElementById("game-stage");
    if (!stage) return null;
    layer = createSvg("g", {
      id: "reference-image-layer",
      class: "reference-image-layer",
      "aria-hidden": "true",
      "pointer-events": "none",
    });
    const image = createSvg("image", {
      id: "reference-image-node",
      preserveAspectRatio: "xMidYMid meet",
    });
    layer.append(image);
    const contextLayer = document.getElementById("level-context-layer");
    if (contextLayer) stage.insertBefore(layer, contextLayer);
    else stage.prepend(layer);
    return layer;
  }

  function syncTargetMask() {
    const mask = Boolean(state.dataUrl && state.hideTarget);
    for (const id of HIDDEN_LAYERS) {
      document.getElementById(id)?.classList.toggle("is-reference-hidden", mask);
    }
  }

  function syncImageElement() {
    const layer = ensureLayer();
    if (!layer) return;
    const node = layer.querySelector("#reference-image-node");
    if (!node) return;
    const shown = Boolean(state.dataUrl && state.visible);
    // « hidden » n’a pas d’effet sur un élément SVG.
    layer.style.display = shown ? "" : "none";
    if (!shown) {
      if (!state.dataUrl) node.removeAttribute("href");
      syncTargetMask();
      return;
    }
    const [vx, vy, vw, vh] = currentViewBox();
    const pad = 0.06;
    const baseW = vw * (1 - pad * 2) * state.scale;
    const baseH = vh * (1 - pad * 2) * state.scale;
    const x = vx + (vw - baseW) / 2 + state.offsetX;
    const y = vy + (vh - baseH) / 2 + state.offsetY;
    // Réécrire la même image la ferait redécoder à chaque cran de réglage.
    if (node.getAttribute("href") !== state.dataUrl) node.setAttribute("href", state.dataUrl);
    node.setAttribute("x", x.toFixed(2));
    node.setAttribute("y", y.toFixed(2));
    node.setAttribute("width", baseW.toFixed(2));
    node.setAttribute("height", baseH.toFixed(2));
    node.setAttribute("opacity", state.opacity.toFixed(2));
    syncTargetMask();
  }

  function ensureCard() {
    let card = document.getElementById("reference-layer-card");
    if (card) return card;
    const frame = document.getElementById("stage-frame");
    if (!frame) return null;
    card = document.createElement("aside");
    card.id = "reference-layer-card";
    card.className = "reference-layer-card";
    card.hidden = true;
    card.setAttribute("aria-label", "Calque image libre");
    card.innerHTML = [
      '<div class="reference-card-head">',
      '  <strong id="reference-card-title">Calque image libre</strong>',
      '  <div class="reference-head-actions">',
      '    <button type="button" id="reference-collapse-button" aria-expanded="true" aria-controls="reference-card-body" aria-label="Réduire le panneau">–</button>',
      '    <button type="button" id="reference-close-button" aria-label="Fermer le calque image">×</button>',
      "  </div>",
      "</div>",
      '<div class="reference-card-body" id="reference-card-body">',
      '  <p class="reference-card-status" id="reference-card-status">Importez un croquis ou une photo (PNG, JPG, WebP, SVG) ou glissez le fichier sur la toile.</p>',
      '  <input type="file" id="reference-file-input" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" hidden/>',
      '  <div class="reference-card-actions">',
      '    <button type="button" class="button button-primary" id="reference-pick-button">Choisir une image…</button>',
      '    <button type="button" class="button button-quiet" id="reference-clear-button" disabled>Retirer</button>',
      "  </div>",
      '  <div class="reference-controls" id="reference-controls" hidden>',
      '    <label class="reference-slider"><span>Opacité <output id="reference-opacity-output">42 %</output></span><input id="reference-opacity" type="range" min="5" max="100" step="1" value="42"/></label>',
      '    <label class="reference-slider"><span>Échelle <output id="reference-scale-output">100 %</output></span><input id="reference-scale" type="range" min="40" max="200" step="2" value="100"/></label>',
      '    <div class="reference-toggles">',
      '      <label><input id="reference-visible" type="checkbox" checked/>Image visible</label>',
      '      <label><input id="reference-hide-target" type="checkbox" checked/>Masquer la cible</label>',
      "    </div>",
      '    <p class="reference-move-hint" id="reference-move-hint" hidden>Glissez l’image sur la toile, ou utilisez les flèches. Échap termine.</p>',
      '    <div class="reference-export-row">',
      '      <button type="button" class="button button-quiet" id="reference-move" aria-pressed="false" aria-describedby="reference-move-hint">Déplacer l’image</button>',
      '      <button type="button" class="button button-quiet" id="reference-export-svg">Exporter mon tracé SVG</button>',
      "    </div>",
      "  </div>",
      "</div>",
    ].join("");
    frame.append(card);

    const fileInput = card.querySelector("#reference-file-input");
    card.querySelector("#reference-pick-button").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      fileInput.value = "";
      if (file) loadFile(file);
    });
    card.querySelector("#reference-clear-button").addEventListener("click", () => clear());
    card.querySelector("#reference-close-button").addEventListener("click", () => close());
    card.querySelector("#reference-collapse-button").addEventListener("click", () => toggleCollapse());
    card.querySelector("#reference-opacity").addEventListener("input", (event) => {
      setOpacity(Number(event.currentTarget.value) / 100);
    });
    card.querySelector("#reference-scale").addEventListener("input", (event) => {
      setScale(Number(event.currentTarget.value) / 100);
    });
    card.querySelector("#reference-visible").addEventListener("change", (event) => {
      setVisible(event.currentTarget.checked);
    });
    card.querySelector("#reference-hide-target").addEventListener("change", (event) => {
      setHideTarget(event.currentTarget.checked);
    });
    card.querySelector("#reference-move").addEventListener("click", () => setMoving(!state.moving));
    card.querySelector("#reference-export-svg").addEventListener("click", () => downloadExportSvg());
    return card;
  }

  function renderCard() {
    const card = ensureCard();
    if (!card) return;
    card.hidden = !state.open;
    card.classList.toggle("is-collapsed", state.collapsed);
    const body = card.querySelector("#reference-card-body");
    const collapseBtn = card.querySelector("#reference-collapse-button");
    if (body) body.hidden = state.collapsed;
    if (collapseBtn) {
      collapseBtn.textContent = state.collapsed ? "+" : "–";
      collapseBtn.setAttribute("aria-expanded", String(!state.collapsed));
      collapseBtn.setAttribute(
        "aria-label",
        state.collapsed ? "Afficher les réglages du calque" : "Réduire le panneau",
      );
    }
    const hasImage = Boolean(state.dataUrl);
    const status = card.querySelector("#reference-card-status");
    const clearBtn = card.querySelector("#reference-clear-button");
    const controls = card.querySelector("#reference-controls");
    if (status) {
      status.textContent = hasImage
        ? `${state.fileName || "Image chargée"} · mode libre actif pour décalquer sans limite de nœuds.`
        : "Importez un croquis ou une photo (PNG, JPG, WebP, SVG) ou glissez le fichier sur la toile.";
    }
    if (clearBtn) clearBtn.disabled = !hasImage;
    if (controls) controls.hidden = !hasImage;
    const opacityInput = card.querySelector("#reference-opacity");
    const opacityOut = card.querySelector("#reference-opacity-output");
    if (opacityInput) opacityInput.value = String(Math.round(state.opacity * 100));
    if (opacityOut) opacityOut.textContent = `${Math.round(state.opacity * 100)} %`;
    const scaleInput = card.querySelector("#reference-scale");
    const scaleOut = card.querySelector("#reference-scale-output");
    if (scaleInput) scaleInput.value = String(Math.round(state.scale * 100));
    if (scaleOut) scaleOut.textContent = `${Math.round(state.scale * 100)} %`;
    const visibleInput = card.querySelector("#reference-visible");
    if (visibleInput) visibleInput.checked = state.visible;
    const hideTargetInput = card.querySelector("#reference-hide-target");
    if (hideTargetInput) hideTargetInput.checked = state.hideTarget;
    card.querySelector("#reference-move").setAttribute("aria-pressed", String(state.moving));
    card.querySelector("#reference-move-hint").hidden = !state.moving;
  }

  function activateFreePlayIfNeeded() {
    const lab = global.BezierLab;
    if (!lab) return;
    const current = lab.getState();
    if (state.previousSession === null) {
      state.previousSession = {
        advancedMode: Boolean(lab.isAdvancedMode?.()),
        freePlay: Boolean(current?.settings?.freePlay),
        penProfile: current?.settings?.penProfile || "bezier-game",
      };
    }
    if (!lab.isAdvancedMode?.()) lab.setAdvancedMode?.(true);
    if (!lab.getState()?.settings?.freePlay) lab.setFreePlay?.(true);
    if (lab.getState()?.settings?.penProfile === "bezier-game") lab.setProfile?.("illustrator");
  }

  // Le mode libre emprunté pour décalquer ne doit pas survivre à un rechargement :
  // l’image n’est jamais conservée, le joueur retrouverait un réglage qu’il n’a pas choisi.
  global.addEventListener("pagehide", () => {
    const prev = state.previousSession;
    if (!prev) return;
    try {
      const key = "bezier-lab-settings-v1";
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved) localStorage.setItem(key, JSON.stringify({ ...saved, ...prev }));
    } catch {
      /* stockage indisponible : rien à rétablir */
    }
  });

  function restoreFreePlayIfNeeded() {
    const lab = global.BezierLab;
    if (!lab || state.previousSession === null) return;
    const prev = state.previousSession;
    state.previousSession = null;
    if (lab.getState()?.settings?.penProfile !== prev.penProfile) lab.setProfile?.(prev.penProfile);
    if (Boolean(lab.getState()?.settings?.freePlay) !== prev.freePlay) lab.setFreePlay?.(prev.freePlay);
    if (Boolean(lab.isAdvancedMode?.()) !== prev.advancedMode) lab.setAdvancedMode?.(prev.advancedMode);
  }

  function loadDataUrl(dataUrl, { fileName = "calque-image", width = 0, height = 0 } = {}) {
    const raw = String(dataUrl || "").trim();
    if (!SAFE_IMAGE_DATA_URL.test(raw)) {
      global.BezierLab?.notify?.(
        "Format non pris en charge",
        "Utilisez une image PNG, JPG, WebP, GIF ou SVG.",
        "warning",
      );
      return false;
    }
    const session = global.BezierLab?.getState?.();
    if (session?.practice?.active || session?.authoring?.active) {
      global.BezierLab.notify("Exercice en cours", "Terminez-le avant d’importer une image à décalquer.", "info");
      return false;
    }
    state.offsetX = 0;
    state.offsetY = 0;
    state.moving = false;
    state.dataUrl = raw;
    state.fileName = String(fileName || "calque-image").slice(0, 80);
    state.naturalWidth = Math.max(0, Number(width) || 0);
    state.naturalHeight = Math.max(0, Number(height) || 0);
    state.visible = true;
    state.open = true;
    // Sur petit écran, les réglages couvriraient la zone à décalquer.
    state.collapsed = global.matchMedia("(max-width: 720px)").matches;
    activateFreePlayIfNeeded();
    syncImageElement();
    renderCard();
    return true;
  }

  function loadFile(file) {
    if (!file) return Promise.resolve(false);
    const name = String(file.name || "image");
    const isImageType = /^image\/(?:png|jpeg|jpg|webp|gif|svg\+xml)$/i.test(file.type || "");
    const isImageExt = /\.(?:png|jpe?g|webp|gif|svg)$/i.test(name);
    if (!isImageType && !isImageExt) {
      global.BezierLab?.notify?.(
        "Fichier ignoré",
        "Déposez une image PNG, JPG, WebP, GIF ou SVG pour décalquer.",
        "warning",
      );
      return Promise.resolve(false);
    }
    if (Number(file.size) > MAX_FILE_BYTES) {
      global.BezierLab?.notify?.("Image trop volumineuse", "Choisissez une image de moins de 16 Mo.", "warning");
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      const reader = new FileReader();
      const fail = () => {
        global.BezierLab?.notify?.("Lecture impossible", "Le fichier image n’a pas pu être lu.", "warning");
        resolve(false);
      };
      reader.onload = () => {
        // Un fichier abîmé doit être signalé avant de masquer la cible et de changer de mode.
        const probe = new Image();
        probe.onload = () =>
          resolve(loadDataUrl(reader.result, { fileName: name, width: probe.width, height: probe.height }));
        probe.onerror = fail;
        probe.src = reader.result;
      };
      reader.onerror = fail;
      reader.readAsDataURL(file);
    });
  }

  function setOpacity(value) {
    state.opacity = clamp(Number(value) || 0.42, 0.05, 1);
    syncImageElement();
    renderCard();
  }

  function setScale(value) {
    state.scale = clamp(Number(value) || 1, 0.4, 2);
    syncImageElement();
    renderCard();
  }

  function moveBy(dx, dy) {
    const [, , vw, vh] = currentViewBox();
    state.offsetX = clamp(state.offsetX + dx, -vw, vw);
    state.offsetY = clamp(state.offsetY + dy, -vh, vh);
    syncImageElement();
  }

  function setMoving(moving) {
    state.moving = Boolean(moving && state.dataUrl);
    if (state.moving && !state.visible) state.visible = true;
    document.getElementById("game-stage")?.classList.toggle("is-moving-reference", state.moving);
    syncImageElement();
    renderCard();
  }

  // Capture avant l’éditeur : déplacer l’image ne pose et ne déplace jamais de point.
  let grab = null;
  document.getElementById("stage-frame")?.addEventListener(
    "pointerdown",
    (event) => {
      const stage = document.getElementById("game-stage");
      if (!state.moving || event.button !== 0 || !stage.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      grab = { id: event.pointerId, x: event.clientX, y: event.clientY };
      stage.setPointerCapture?.(event.pointerId);
    },
    true,
  );
  global.addEventListener(
    "pointermove",
    (event) => {
      if (!grab || event.pointerId !== grab.id) return;
      event.stopPropagation();
      const scale = document.getElementById("game-stage").getScreenCTM()?.a || 1;
      moveBy((event.clientX - grab.x) / scale, (event.clientY - grab.y) / scale);
      grab.x = event.clientX;
      grab.y = event.clientY;
    },
    true,
  );
  for (const type of ["pointerup", "pointercancel"])
    global.addEventListener(type, (event) => event.pointerId === grab?.id && (grab = null), true);

  function setVisible(visible) {
    state.visible = Boolean(visible);
    syncImageElement();
    renderCard();
  }

  function setHideTarget(hidden) {
    state.hideTarget = Boolean(hidden);
    syncTargetMask();
    renderCard();
  }

  function buildExportSvg() {
    const lab = global.BezierLab;
    const core = global.BezierCore;
    if (!lab || !core?.buildCompoundPath) return null;
    const paths = (lab.getState()?.paths || []).filter((contour) => contour?.points?.length >= 2);
    if (!paths.length) return null;
    const d = core.buildCompoundPath(paths);
    if (!d) return null;
    // Un décalque peut déborder du cadre du niveau : l’export l’agrandit au lieu de rogner.
    const [bx, by, bw, bh] = currentViewBox();
    const reach = paths.flatMap((contour) => contour.points.flatMap((p) => [p, p.in || p, p.out || p]));
    const vx = Math.floor(Math.min(bx, ...reach.map((p) => p.x - 2)));
    const vy = Math.floor(Math.min(by, ...reach.map((p) => p.y - 2)));
    const vw = Math.ceil(Math.max(bx + bw, ...reach.map((p) => p.x + 2))) - vx;
    const vh = Math.ceil(Math.max(by + bh, ...reach.map((p) => p.y + 2))) - vy;
    const fillRule = paths.length > 1 ? ' fill-rule="evenodd"' : "";
    return [
      `<svg xmlns="${SVG_NS}" viewBox="${vx} ${vy} ${vw} ${vh}">`,
      `  <path d="${d}"${fillRule} fill="none" stroke="#111111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
      "</svg>",
    ].join("\n");
  }

  function downloadExportSvg() {
    const markup = buildExportSvg();
    if (!markup) {
      global.BezierLab?.notify?.(
        "Aucun tracé à exporter",
        "Posez au moins deux points sur la toile avant d’exporter en SVG.",
        "info",
      );
      return false;
    }
    const base =
      (state.fileName || "bezier-trace").replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-") || "bezier-trace";
    const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${base}-trace.svg`;
    link.click();
    global.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  function clear() {
    state.dataUrl = "";
    state.fileName = "";
    state.naturalWidth = 0;
    state.naturalHeight = 0;
    state.visible = true;
    setMoving(false);
    // Quitter le mode libre relance le niveau : ne jamais effacer un décalque en retirant son modèle.
    if (state.previousSession && global.BezierLab?.getState?.().paths.length) {
      global.BezierLab.notify(
        "Image retirée",
        "Votre tracé reste en mode libre. Changer de niveau ou recommencer rétablit le jeu noté.",
        "info",
      );
    } else restoreFreePlayIfNeeded();
  }

  function open() {
    state.open = true;
    state.collapsed = false;
    ensureLayer();
    renderCard();
    return true;
  }

  function close() {
    state.open = false;
    if (state.moving) setMoving(false);
    renderCard();
  }

  function toggleCollapse() {
    state.collapsed = !state.collapsed;
    renderCard();
  }

  document.addEventListener("bezier:level-loaded", () => {
    if (state.dataUrl) syncImageElement();
    else restoreFreePlayIfNeeded();
  });

  // Sans mode avancé, le mode libre n’existe plus : la cible doit réapparaître.
  document.addEventListener("bezier:advanced-mode", (event) => {
    if (event.detail?.enabled || !state.previousSession) return;
    const { freePlay, penProfile } = state.previousSession;
    state.previousSession = null;
    global.BezierLab.setProfile(penProfile);
    global.BezierLab.setFreePlay(freePlay);
    clear();
  });

  document.addEventListener(
    "keydown",
    (event) => {
      if (state.moving) {
        const step = event.shiftKey ? 20 : 4;
        const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[
          event.key
        ];
        if (event.target instanceof HTMLInputElement || (!move && event.key !== "Escape")) return;
        event.preventDefault();
        event.stopPropagation();
        if (move) moveBy(...move);
        else setMoving(false);
      } else if (event.key === "Escape" && state.open && !state.dataUrl) close();
    },
    true,
  );

  global.BezierReferenceLayer = Object.freeze({
    open,
    close,
    toggleCollapse,
    loadDataUrl,
    loadFile,
    setOpacity,
    setScale,
    moveBy,
    setMoving,
    setVisible,
    setHideTarget,
    buildExportSvg,
    downloadExportSvg,
    clear,
    getState: () => ({
      open: state.open,
      collapsed: state.collapsed,
      hasImage: Boolean(state.dataUrl),
      fileName: state.fileName,
      opacity: state.opacity,
      scale: state.scale,
      visible: state.visible,
      hideTarget: state.hideTarget,
    }),
  });
})(window);
