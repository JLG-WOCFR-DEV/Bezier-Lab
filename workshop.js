(function exposeBezierWorkshop(global) {
  "use strict";

  // L’Atelier est un contrôleur différé : l’hôte lui prête l’état et les
  // services, mais il ne devient jamais une seconde source de vérité.
  const Catalog = global.BezierPenCatalog;
  if (!Catalog) {
    throw new Error("L’atelier n’a pas pu charger le catalogue des profils Plume.");
  }
  const { HINT_LEVELS, PEN_PROFILE_IDS } = Catalog;
  const BEZIER_GAME_REFERENCES = Object.freeze({
    house: Object.freeze({ label: "Maison", viewBox: [0, 0, 300, 400], path: "M150 0L300 150V400H0V150Z" }),
    circle: Object.freeze({
      label: "Cercle",
      viewBox: [0, 0, 220, 220],
      path: "M0 110C0 50 50 0 110 0S220 50 220 110 170 220 110 220 0 170 0 110Z",
    }),
    heart: Object.freeze({
      label: "Cœur",
      viewBox: [-110, -70, 520, 490],
      path: "M150 60C0-60-100 200 150 300 400 200 300-60 150 60Z",
    }),
  });

  function create(host) {
    if (!host?.state || !host.$) {
      throw new Error("L’atelier n’a pas reçu son hôte.");
    }
    const {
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
      persistFailureDetail: persistErrorDetail = (fallback) => fallback,
      appVersion,
    } = host;
    document.querySelectorAll("[id^='workshop-']").forEach((element) => {
      const key = element.id.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
      $[key] = element;
    });
    $.workshopSteps = Array.from(document.querySelectorAll("[data-workshop-step]"));
    $.workshopMarkerModeButtons = Array.from(document.querySelectorAll("[data-workshop-marker-mode]"));
    $.workshopOperationButtons = Array.from(document.querySelectorAll("[data-workshop-operation]"));
    // Une hydratation lente ne doit jamais rouvrir un ancien niveau au-dessus
    // d’un import plus récent : chaque ouverture capture donc son propre token.
    let workshopOpenRequestToken = 0;

    function referenceCatalogEnabled() {
      const query = new URLSearchParams(new URL(document.baseURI).search);
      return query.get("reference-shapes") === "1" || query.get("debug") === "1";
    }

    function ensureReferenceCatalog() {
      if (!referenceCatalogEnabled() || document.getElementById("workshop-reference-catalog")) return;
      const actions = $.workshopDialog?.querySelector(".workshop-header-actions");
      if (!actions) return;
      const catalog = document.createElement("details");
      catalog.id = "workshop-reference-catalog";
      catalog.className = "workshop-reference-catalog";
      catalog.innerHTML = `<summary>Formes test</summary><div><strong>The Bézier Game</strong><span>Références du tutoriel officiel, pour comparer le comportement.</span>${Object.entries(
        BEZIER_GAME_REFERENCES,
      )
        .map(([id, shape]) => `<button data-reference-shape="${id}" type="button">${shape.label}</button>`)
        .join(
          "",
        )}<a href="https://bezier.method.ac/" rel="noopener noreferrer" target="_blank">Ouvrir l’original</a></div>`;
      catalog.addEventListener("click", (event) => {
        const button = event.target.closest?.("[data-reference-shape]");
        if (!button) return;
        const shape = BEZIER_GAME_REFERENCES[button.dataset.referenceShape];
        if (!shape) return;
        const analysis = sanitizeSvg(workshopSvgText(`<path d="${shape.path}"/>`, shape.viewBox));
        openWorkshopReady({ analysis, fileName: `the-bezier-game-${button.dataset.referenceShape}.svg` });
      });
      actions.prepend(catalog);
      if (!document.getElementById("workshop-reference-style")) {
        const style = document.createElement("style");
        style.id = "workshop-reference-style";
        style.textContent =
          ".workshop-reference-catalog{position:relative}.workshop-reference-catalog summary{min-height:34px;padding:9px 11px;border:1px solid var(--border);border-radius:8px;cursor:pointer;font-size:11px;font-weight:700}.workshop-reference-catalog>div{position:absolute;top:calc(100% + 6px);right:0;z-index:8;display:grid;gap:6px;width:230px;padding:12px;border:1px solid var(--border-strong);border-radius:10px;background:var(--panel-strong);box-shadow:var(--shadow-md)}.workshop-reference-catalog span{color:var(--muted);font-size:10px;line-height:1.4}.workshop-reference-catalog button,.workshop-reference-catalog a{min-height:30px;padding:7px 9px;border:1px solid var(--border);border-radius:7px;background:transparent;color:var(--ink);font:600 10px var(--font-sans);text-align:left;text-decoration:none}";
        document.head.appendChild(style);
      }
    }

    function workshopSvgText(markup, viewBox) {
      const safeViewBox = Array.isArray(viewBox) && viewBox.length === 4 ? viewBox : [0, 0, 1000, 700];
      return `<svg xmlns="${SVG_NS}" viewBox="${safeViewBox.join(" ")}">${markup || ""}</svg>`;
    }

    function currentCustomLevel() {
      const level = currentLevel();
      return level?.custom ? level : null;
    }

    function getWorkshopState() {
      const workshop = state.workshop;
      return workshop
        ? clone({
            fileName: workshop.fileName,
            editLevelId: workshop.editLevelId,
            closed: workshop.closed,
            starts: workshop.starts,
            ends: workshop.ends,
            geometryCount: workshop.analysis?.geometryCount || 0,
            hasSolution: Array.isArray(workshop.solution) && workshop.solution.length > 0,
            constructive: workshop.constructive
              ? {
                  a: workshop.constructive.a,
                  b: workshop.constructive.b,
                  operation: workshop.constructive.operation,
                  selecting: workshop.constructive.selecting,
                  preview: workshop.constructive.preview,
                  offsetOperand: workshop.constructive.offsetOperand,
                  offsetDistance: clamp(Number($.workshopOffsetDistance?.value) || 0, -80, 80),
                  offsetPreview: workshop.constructive.offsetPreview,
                  history: workshop.constructive.history.length,
                  revision: workshop.constructive.revision,
                }
              : null,
          })
        : null;
    }

    function customLevelIndexById(levelId) {
      return state.customLevels.findIndex((level) => level.id === levelId);
    }

    function updateCustomLevelSection() {
      if (!$.customLevelSection) return;
      const level = currentCustomLevel();
      $.customLevelSection.hidden = !level || Boolean(state.authoring?.active);
      if (!level) return;
      const hasSolution = Array.isArray(level.solution) && level.solution.length > 0;
      $.customLevelState.textContent = hasSolution ? "Solution prête" : "Sans solution";
      $.customLevelState.classList.toggle("is-ready", hasSolution);
      $.customLevelNote.textContent = hasSolution
        ? `Solution experte : ${countNodes(level.solution)} nœud${countNodes(level.solution) > 1 ? "s" : ""}. Tolérance ${Math.round((level.toleranceScale || 1) * 100)} %.`
        : `Définissez les repères, la tolérance et, si nécessaire, une solution experte pour ${level.targetContours || 1} contour${(level.targetContours || 1) > 1 ? "s" : ""}.`;
    }

    function workshopRootPoint(element, localPoint) {
      const elementMatrix = element.getScreenCTM();
      const previewMatrix = $.workshopPreview?.getScreenCTM();
      if (!elementMatrix || !previewMatrix) return point(localPoint.x, localPoint.y);
      const screenPoint = new DOMPoint(localPoint.x, localPoint.y).matrixTransform(elementMatrix);
      const rootPoint = screenPoint.matrixTransform(previewMatrix.inverse());
      return point(rootPoint.x, rootPoint.y);
    }

    function workshopEventPoint(event) {
      const matrix = $.workshopPreview?.getScreenCTM();
      if (!matrix) return point(0, 0);
      const value = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      return point(value.x, value.y);
    }

    function sampleWorkshopGeometry() {
      if (!state.workshop?.analysis || !$.workshopTargetLayer) return [];
      const elements = Array.from(
        $.workshopTargetLayer.querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon"),
      ).filter((element) => element.dataset.targetFillSource !== "true");
      const samples = elements
        .map((element, fallbackIndex) => {
          const geometryIndex = Number.isFinite(Number(element.dataset.geometryIndex))
            ? Number(element.dataset.geometryIndex)
            : fallbackIndex;
          let length = 0;
          try {
            length = element.getTotalLength();
          } catch (_error) {
            length = 0;
          }
          const count = Math.max(40, Math.min(360, Math.round(length / 5) || 80));
          const points = [];
          if (Number.isFinite(length) && length > 0) {
            for (let index = 0; index < count; index += 1) {
              const local = element.getPointAtLength((index / Math.max(1, count - 1)) * length);
              points.push(workshopRootPoint(element, local));
            }
          }
          return { index: geometryIndex, element, length, points };
        })
        .sort((a, b) => a.index - b.index);
      state.workshop.geometrySamples = samples;
      return samples;
    }

    function nearestWorkshopSample(candidate) {
      const geometrySamples = state.workshop?.geometrySamples || [];
      let nearest = null;
      let minimum = Number.POSITIVE_INFINITY;
      for (const geometry of geometrySamples) {
        for (const sample of geometry.points) {
          const dx = candidate.x - sample.x;
          const dy = candidate.y - sample.y;
          const squared = dx * dx + dy * dy;
          if (squared < minimum) {
            minimum = squared;
            nearest = { point: sample, contourIndex: geometry.index, distance: Math.sqrt(squared) };
          }
        }
      }
      return nearest;
    }

    function ensureWorkshopMarkers({ reset = false } = {}) {
      const workshop = state.workshop;
      if (!workshop?.analysis) return;
      const samples = workshop.geometrySamples || [];
      const contourCount = Math.max(1, workshop.analysis.geometryCount || samples.length || 1);
      if (reset) {
        workshop.starts = [];
        workshop.ends = [];
      }
      for (let index = 0; index < contourCount; index += 1) {
        const geometry = samples.find((item) => item.index === index) || samples[index];
        if (!workshop.starts[index] && geometry?.points?.length) workshop.starts[index] = clone(geometry.points[0]);
        if (!workshop.closed && !workshop.ends[index] && geometry?.points?.length)
          workshop.ends[index] = clone(geometry.points[geometry.points.length - 1]);
      }
      if (workshop.closed) workshop.ends = [];
      workshop.activeContour = clamp(Number(workshop.activeContour) || 0, 0, contourCount - 1);
    }

    function workshopMarkerRadius() {
      const viewBox = state.workshop?.analysis?.viewBox || [0, 0, 1000, 700];
      return Math.max(0.001, Math.hypot(viewBox[2], viewBox[3]) * 0.009);
    }

    function workshopMarkerLabel(marker, text, radius) {
      const [viewX, viewY, viewWidth, viewHeight] = state.workshop?.analysis?.viewBox || [0, 0, 1000, 700];
      const fontSize = radius * 2.15;
      const offset = radius * 2.2;
      const margin = radius * 1.2;
      const estimatedWidth = fontSize * Math.max(1.25, text.length * 0.72);
      const minX = viewX + margin;
      const maxX = viewX + viewWidth - margin;
      const minY = viewY + margin + fontSize * 0.55;
      const maxY = viewY + viewHeight - margin - fontSize * 0.55;

      let anchor = "start";
      let x = marker.x + offset;
      if (x + estimatedWidth > maxX) {
        anchor = "end";
        x = marker.x - offset;
      }
      if (anchor === "start") x = clamp(x, minX, Math.max(minX, maxX - estimatedWidth));
      else x = clamp(x, Math.min(maxX, minX + estimatedWidth), maxX);

      let y = marker.y - offset;
      if (y < minY) y = marker.y + offset;
      if (y > maxY) y = marker.y - offset;
      y = clamp(y, minY, maxY);

      const label = createSvg("text", {
        x,
        y,
        class: "workshop-marker-label",
        "text-anchor": anchor,
        "font-size": fontSize,
        "stroke-width": fontSize * 0.34,
      });
      label.textContent = text;
      return label;
    }

    function renderWorkshopMarkers() {
      if (!$.workshopMarkerLayer || !state.workshop?.analysis) return;
      $.workshopMarkerLayer.replaceChildren();
      const workshop = state.workshop;
      const radius = workshopMarkerRadius();
      const contourCount = Math.max(1, workshop.analysis.geometryCount || 1);
      for (let index = 0; index < contourCount; index += 1) {
        const start = workshop.starts[index];
        if (start) {
          const halo = createSvg("circle", {
            cx: start.x,
            cy: start.y,
            r: radius * 1.9,
            class: "workshop-marker-halo",
          });
          const dot = createSvg("circle", { cx: start.x, cy: start.y, r: radius * 0.65, class: "workshop-marker-dot" });
          const label = workshopMarkerLabel(start, `D${index + 1}`, radius);
          $.workshopMarkerLayer.append(halo, dot, label);
        }
        const end = !workshop.closed ? workshop.ends[index] : null;
        if (end) {
          const halo = createSvg("circle", {
            cx: end.x,
            cy: end.y,
            r: radius * 1.9,
            class: "workshop-marker-halo is-end",
          });
          const dot = createSvg("circle", {
            cx: end.x,
            cy: end.y,
            r: radius * 0.65,
            class: "workshop-marker-dot is-end",
          });
          const label = workshopMarkerLabel(end, `F${index + 1}`, radius);
          $.workshopMarkerLayer.append(halo, dot, label);
        }
      }

      $.workshopTargetLayer.querySelectorAll(".target-geometry").forEach((element, fallbackIndex) => {
        const index = Number.isFinite(Number(element.dataset.geometryIndex))
          ? Number(element.dataset.geometryIndex)
          : fallbackIndex;
        element.classList.toggle("is-active-contour", index === workshop.activeContour);
      });

      const selected =
        workshop.markerMode === "end" && !workshop.closed
          ? workshop.ends[workshop.activeContour]
          : workshop.starts[workshop.activeContour];
      $.workshopMarkerCoordinates.textContent = selected ? `${round(selected.x, 1)}, ${round(selected.y, 1)}` : "—";
      $.workshopMarkerInstruction.textContent = workshop.closed
        ? `Contour ${workshop.activeContour + 1} : placez le départ ; la fermeture reviendra sur ce même repère.`
        : `Contour ${workshop.activeContour + 1} : placez le repère ${workshop.markerMode === "end" ? "Fin" : "Départ"} directement sur la ligne.`;
    }

    function renderWorkshopContourList() {
      if (!$.workshopContourList) return;
      $.workshopContourList.replaceChildren();
      const workshop = state.workshop;
      if (!workshop?.analysis) return;
      const count = Math.max(1, workshop.analysis.geometryCount || 1);
      for (let index = 0; index < count; index += 1) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "workshop-contour-button";
        button.classList.toggle("is-active", index === workshop.activeContour);
        button.textContent = String(index + 1).padStart(2, "0");
        button.title = `Contour ${index + 1}`;
        button.addEventListener("click", () => {
          workshop.activeContour = index;
          renderWorkshopContourList();
          renderWorkshopMarkers();
        });
        $.workshopContourList.appendChild(button);
      }
      $.workshopContourHelp.textContent =
        count > 1 ? `${count} contours seront dessinés dans cet ordre.` : "Un seul contour détecté.";
    }

    function workshopGeometryElements(root = $.workshopTargetLayer) {
      return Array.from(root?.querySelectorAll?.("path,circle,ellipse,rect,line,polyline,polygon") || []).filter(
        (element) => element.dataset.targetFillSource !== "true",
      );
    }

    function setWorkshopConstructiveStatus(message, tone = "") {
      if (!$.workshopConstructiveStatus) return;
      $.workshopConstructiveStatus.textContent = message;
      $.workshopConstructiveStatus.classList.toggle("is-error", tone === "error");
      $.workshopConstructiveStatus.classList.toggle("is-success", tone === "success");
    }

    function workshopRequestIsCurrent(workshop, constructive, snapshot) {
      return Boolean(
        state.workshop === workshop &&
        workshop.constructive === constructive &&
        constructive.pendingToken === snapshot.token &&
        constructive.revision === snapshot.revision,
      );
    }

    function renderWorkshopConstructiveOverlay() {
      if (!$.workshopConstructiveLayer) return;
      $.workshopConstructiveLayer.replaceChildren();
      const constructive = state.workshop?.constructive;
      const preview = constructive?.preview;
      if (preview?.regions?.length)
        preview.regions.forEach((region) => {
          $.workshopConstructiveLayer.appendChild(
            createSvg("path", {
              d: region.pathData,
              class: "workshop-constructive-preview-path",
              "fill-rule": "evenodd",
            }),
          );
        });
      const offsetPreview = constructive?.offsetPreview;
      if (!offsetPreview?.regions?.length || !$.workshopOffsetSafety?.checked) return;
      offsetPreview.regions.forEach((region) => {
        $.workshopConstructiveLayer.appendChild(
          createSvg("path", {
            d: region.pathData,
            class: `workshop-offset-preview-path${offsetPreview.open ? " is-open" : ""}`,
            "fill-rule": "evenodd",
          }),
        );
      });
    }

    function cancelWorkshopConstructivePreview(message = "Aperçu annulé.") {
      const constructive = state.workshop?.constructive;
      if (!constructive || constructive.busy) return false;
      constructive.preview = null;
      renderWorkshopConstructiveOverlay();
      setWorkshopConstructiveStatus(message);
      renderWorkshopConstructiveControls();
      return true;
    }

    function renderWorkshopConstructiveControls() {
      const workshop = state.workshop;
      const constructive = workshop?.constructive;
      if (!constructive || !$.workshopOperandA || !$.workshopOperandB) return;
      const count = workshop.analysis ? workshopGeometryElements().length : 0;
      const optionsSignature = Array.from({ length: count }, (_, index) => `${index}:${index + 1}`).join("|");
      if (constructive.optionsSignature !== optionsSignature) {
        constructive.optionsSignature = optionsSignature;
        for (const select of [$.workshopOperandA, $.workshopOperandB]) {
          select.replaceChildren();
          for (let index = 0; index < count; index += 1) {
            const option = document.createElement("option");
            option.value = String(index);
            option.textContent = `Forme ${String(index + 1).padStart(2, "0")}`;
            select.appendChild(option);
          }
        }
        constructive.a = clamp(Number(constructive.a) || 0, 0, Math.max(0, count - 1));
        constructive.b = clamp(
          Number.isFinite(Number(constructive.b)) ? Number(constructive.b) : 1,
          0,
          Math.max(0, count - 1),
        );
      }
      $.workshopOperandA.value = String(constructive.a);
      $.workshopOperandB.value = String(constructive.b);
      const available = count >= 2;
      const distinct = available && constructive.a !== constructive.b;
      $.workshopOperandA.disabled = !available || constructive.busy;
      $.workshopOperandB.disabled = !available || constructive.busy;
      $.workshopSwapOperands.disabled = !distinct || constructive.busy;
      $.workshopConstructiveSelect.disabled = !available || constructive.busy;
      $.workshopConstructiveSelect.setAttribute("aria-pressed", String(Boolean(constructive.selecting)));
      $.workshopConstructiveSelect.textContent = constructive.selecting
        ? `Choisir ${constructive.selectionSlot} sur l’aperçu`
        : "Sélectionner sur l’aperçu";
      $.workshopOperandOrder.textContent = distinct
        ? `Ordre : A = forme ${constructive.a + 1}, B = forme ${constructive.b + 1}. La soustraction calcule A − B.`
        : available
          ? "A et B doivent désigner deux formes distinctes."
          : "Importez au moins deux formes pour utiliser les booléens.";
      $.workshopOperationButtons.forEach((button) => {
        const active = button.dataset.workshopOperation === constructive.operation;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
        button.disabled = !available || constructive.busy;
      });
      $.workshopConstructivePreview.disabled = !distinct || constructive.busy;
      $.workshopConstructiveApply.disabled =
        !constructive.preview?.regions?.length ||
        constructive.preview.revision !== constructive.revision ||
        constructive.busy;
      $.workshopConstructiveCancel.disabled = !constructive.preview || constructive.busy;
      $.workshopConstructiveUndo.disabled = !constructive.history.length || constructive.busy;
      $.workshopConstructiveCard?.setAttribute("aria-busy", String(Boolean(constructive.busy)));
      workshopGeometryElements().forEach((element, index) => {
        element.classList.toggle("is-operand-a", index === constructive.a);
        element.classList.toggle("is-operand-b", index === constructive.b);
      });
      renderWorkshopConstructiveOverlay();
      renderWorkshopOffsetControls();
    }

    function setWorkshopOffsetStatus(message, tone = "") {
      if (!$.workshopOffsetStatus) return;
      $.workshopOffsetStatus.textContent = message;
      $.workshopOffsetStatus.classList.toggle("is-error", tone === "error");
      $.workshopOffsetStatus.classList.toggle("is-success", tone === "success");
    }

    function renderWorkshopOffsetControls() {
      const workshop = state.workshop;
      const constructive = workshop?.constructive;
      if (!constructive || !$.workshopOffsetOperand) return;
      const operands = workshop.analysis ? workshopOffsetOperands() : [];
      const count = operands.length;
      const signature = operands.map((operand, index) => `${index}:${operand.contourCount}`).join("|");
      if (constructive.offsetOptionsSignature !== signature) {
        constructive.offsetOptionsSignature = signature;
        $.workshopOffsetOperand.replaceChildren();
        for (let index = 0; index < count; index += 1) {
          const option = document.createElement("option");
          option.value = String(index);
          option.textContent =
            operands[index].contourCount > 1
              ? `Forme composée ${String(index + 1).padStart(2, "0")} · ${operands[index].contourCount} contours`
              : `Forme ${String(index + 1).padStart(2, "0")}`;
          $.workshopOffsetOperand.appendChild(option);
        }
        constructive.offsetOperand = clamp(Number(constructive.offsetOperand) || 0, 0, Math.max(0, count - 1));
      }
      const distanceValue = clamp(Number($.workshopOffsetDistance?.value) || 0, -80, 80);
      $.workshopOffsetOutput.textContent = `${distanceValue > 0 ? "+" : ""}${distanceValue}`;
      $.workshopOffsetOperand.value = String(constructive.offsetOperand);
      $.workshopOffsetOperand.disabled = count < 1 || constructive.busy;
      $.workshopOffsetDistance.disabled = count < 1 || constructive.busy;
      $.workshopOffsetSafety.disabled = count < 1 || constructive.busy;
      $.workshopOffsetPreview.disabled = count < 1 || Math.abs(distanceValue) < 1e-8 || constructive.busy;
      $.workshopOffsetApply.disabled =
        !constructive.offsetPreview?.regions?.length ||
        constructive.offsetPreview.open ||
        constructive.offsetPreview.revision !== constructive.revision ||
        constructive.busy;
      $.workshopOffsetCancel.disabled = !constructive.offsetPreview || constructive.busy;
      $.workshopOffsetUndo.disabled = !constructive.history.length || constructive.busy;
      $.workshopOffsetCard?.setAttribute("aria-busy", String(Boolean(constructive.busy)));
      renderWorkshopConstructiveOverlay();
    }

    function setWorkshopOffsetOperand(index) {
      const constructive = state.workshop?.constructive;
      const count = workshopOffsetOperands().length;
      if (!constructive || constructive.busy || !count) return false;
      constructive.offsetOperand = clamp(Math.trunc(Number(index) || 0), 0, count - 1);
      constructive.offsetPreview = null;
      renderWorkshopConstructiveControls();
      return true;
    }

    function setWorkshopOffsetDistance(distanceValue) {
      const constructive = state.workshop?.constructive;
      if (!constructive || constructive.busy || !$.workshopOffsetDistance) return false;
      $.workshopOffsetDistance.value = String(clamp(Number(distanceValue) || 0, -80, 80));
      constructive.offsetPreview = null;
      renderWorkshopConstructiveControls();
      return true;
    }

    function workshopOffsetOperands() {
      const operands = [];
      const seenGroups = new Set();
      workshopGeometryElements().forEach((element) => {
        const compoundGroup = element.closest?.('g[data-compound-path="true"]');
        if (compoundGroup) {
          if (seenGroups.has(compoundGroup)) return;
          seenGroups.add(compoundGroup);
          const source = compoundGroup.querySelector('[data-target-fill-source="true"]');
          const contourCount = compoundGroup.querySelectorAll(
            ':scope > path:not([data-target-fill-source="true"])',
          ).length;
          if (source) operands.push({ element: source, contourCount: Math.max(1, contourCount) });
          return;
        }
        operands.push({ element, contourCount: 1 });
      });
      return operands;
    }

    function packWorkshopOffsetOperand(index) {
      const element = workshopOffsetOperands()[index]?.element;
      if (!element || element.localName?.toLowerCase() !== "path") {
        throw new Error(`La forme ${index + 1} doit être un chemin SVG pour le décalage.`);
      }
      const flattened = GeometryCore.flattenPathData(element.getAttribute("d") || "", { tolerance: 0.35 });
      const transformed = flattened.map((subpath) => ({
        closed: subpath.closed,
        points: subpath.points.map((vertex) => workshopRootPoint(element, vertex)),
      }));
      const normalized = GeometryCore.normalizeContours(transformed);
      if (normalized.rejected.length || (normalized.contours.length && normalized.openContours.length)) {
        throw new Error("Le chemin mélange des contours ouverts, fermés ou ambigus.");
      }
      if (normalized.openContours.length === 1 && !normalized.contours.length) {
        return {
          open: true,
          contours: [window.BezierGeometry.packContour(normalized.openContours[0].points, { closed: false })],
        };
      }
      if (!normalized.openContours.length && normalized.contours.length) {
        return {
          open: false,
          contours: normalized.contours.map((contour) =>
            window.BezierGeometry.packContour(contour.points, { closed: true }),
          ),
        };
      }
      throw new Error("Le chemin ne contient aucun contour décalable.");
    }

    async function previewWorkshopOffset() {
      const workshop = state.workshop;
      const constructive = workshop?.constructive;
      if (!constructive || constructive.busy) return null;
      const distanceValue = clamp(Number($.workshopOffsetDistance.value) || 0, -80, 80);
      if (Math.abs(distanceValue) < 1e-8) return null;
      const snapshot = Object.freeze({
        token: ++constructive.requestToken,
        revision: constructive.revision,
        operand: constructive.offsetOperand,
        distance: distanceValue,
      });
      const restoreFocus =
        document.activeElement instanceof HTMLElement &&
        ($.workshopOffsetCard?.contains(document.activeElement) || false)
          ? document.activeElement
          : null;
      constructive.pendingToken = snapshot.token;
      constructive.busy = true;
      constructive.preview = null;
      constructive.offsetPreview = null;
      setWorkshopOffsetStatus(`Calcul de la marge ${distanceValue > 0 ? "+" : ""}${distanceValue}…`);
      renderWorkshopConstructiveControls();
      try {
        const packed = packWorkshopOffsetOperand(snapshot.operand);
        const open = packed.open;
        // Cavalier applique un offset positif vers l’intérieur d’un contour CCW.
        // L’interface expose la convention pédagogique inverse : positif = extérieur.
        const engineDistance = open ? snapshot.distance : -snapshot.distance;
        const result = open
          ? await constructive.worker.runLatest("workshop-offset", "open-offset", {
              contour: packed.contours[0],
              distance: engineDistance,
            })
          : await constructive.worker.runLatest("workshop-offset", "offset", {
              contours: packed.contours,
              distance: engineDistance,
            });
        if (!workshopRequestIsCurrent(workshop, constructive, snapshot)) return null;
        const regions = open
          ? (result.contours || []).map((contour, index) => ({
              index,
              pathData: window.BezierGeometry.packedContourToPathData(contour),
              holes: 0,
            }))
          : window.BezierGeometry.workerBooleanResultToRegions(result);
        constructive.offsetPreview = {
          operand: snapshot.operand,
          distance: snapshot.distance,
          revision: snapshot.revision,
          open,
          regions,
        };
        if (!regions.length)
          setWorkshopOffsetStatus(
            "La région disparaît à cette distance. Réduisez le retrait pour retrouver un résultat.",
            "error",
          );
        else if (open)
          setWorkshopOffsetStatus(
            `${regions.length} parallèle${regions.length > 1 ? "s" : ""} en aperçu uniquement ; aucune extrémité ou jointure de trait n’est synthétisée.`,
            "success",
          );
        else
          setWorkshopOffsetStatus(
            `${regions.length} région${regions.length > 1 ? "s" : ""} décalée${regions.length > 1 ? "s" : ""}. La source reste visible comme zone de sécurité.`,
            "success",
          );
        return clone(constructive.offsetPreview);
      } catch (error) {
        if (error?.name !== "AbortError" && workshopRequestIsCurrent(workshop, constructive, snapshot)) {
          setWorkshopOffsetStatus(`Décalage impossible : ${error.message}`, "error");
        }
        return null;
      } finally {
        if (workshopRequestIsCurrent(workshop, constructive, snapshot)) {
          constructive.pendingToken = null;
          constructive.busy = false;
          renderWorkshopConstructiveControls();
          if (restoreFocus?.isConnected && !restoreFocus.disabled) restoreFocus.focus({ preventScroll: true });
        }
      }
    }

    function cancelWorkshopOffsetPreview(message = "Aperçu de marge annulé.") {
      const constructive = state.workshop?.constructive;
      if (!constructive || constructive.busy) return false;
      constructive.offsetPreview = null;
      setWorkshopOffsetStatus(message);
      renderWorkshopConstructiveControls();
      return true;
    }

    function applyWorkshopOffsetPreview() {
      const workshop = state.workshop;
      const constructive = workshop?.constructive;
      const preview = constructive?.offsetPreview;
      if (!preview?.regions?.length || preview.open || preview.revision !== constructive.revision || constructive.busy)
        return false;
      try {
        const container = document.createElementNS(SVG_NS, "svg");
        container.innerHTML = workshop.analysis.markup;
        preview.regions.forEach((region, index) => {
          const path = document.createElementNS(SVG_NS, "path");
          path.setAttribute("d", region.pathData);
          path.setAttribute("fill-rule", "evenodd");
          path.setAttribute(
            "aria-label",
            `Décalage ${preview.distance > 0 ? "+" : ""}${preview.distance} · région ${index + 1}`,
          );
          container.appendChild(path);
        });
        const nextAnalysis = sanitizeSvg(workshopSvgText(container.innerHTML, workshop.analysis.viewBox));
        const expectedCount =
          workshop.analysis.geometryCount +
          preview.regions.reduce((sum, region) => sum + 1 + (Number(region.holes) || 0), 0);
        if (nextAnalysis.geometryCount !== expectedCount)
          throw new Error("La nouvelle géométrie ne conserve pas toutes les régions d’offset.");
        constructive.history.push({
          analysis: clone(workshop.analysis),
          starts: clone(workshop.starts),
          ends: clone(workshop.ends),
          solution: clone(workshop.solution ?? null),
        });
        if (constructive.history.length > 50) constructive.history.shift();
        workshop.analysis = nextAnalysis;
        // L’ancienne solution experte décrivait l’ancienne cible.
        workshop.solution = null;
        workshop.starts = [];
        workshop.ends = [];
        workshop.geometrySamples = [];
        constructive.offsetPreview = null;
        constructive.revision += 1;
        constructive.optionsSignature = "";
        constructive.offsetOptionsSignature = "";
        renderWorkshopPreview();
        setWorkshopOffsetStatus(
          `Décalage ${preview.distance > 0 ? "+" : ""}${preview.distance} créé comme géométrie distincte et annulable.`,
          "success",
        );
        renderWorkshopConstructiveControls();
        return true;
      } catch (error) {
        setWorkshopOffsetStatus(`Création refusée sans modifier le document : ${error.message}`, "error");
        return false;
      }
    }

    function setWorkshopOperands(a, b) {
      const constructive = state.workshop?.constructive;
      const count = workshopGeometryElements().length;
      if (!constructive || constructive.busy || count < 2) return false;
      constructive.a = clamp(Math.trunc(Number(a) || 0), 0, count - 1);
      constructive.b = clamp(Math.trunc(Number(b) || 0), 0, count - 1);
      constructive.preview = null;
      constructive.offsetPreview = null;
      setWorkshopConstructiveStatus(
        constructive.a === constructive.b
          ? "A et B doivent être distinctes."
          : `Formes ${constructive.a + 1} et ${constructive.b + 1} sélectionnées.`,
      );
      renderWorkshopConstructiveControls();
      return constructive.a !== constructive.b;
    }

    function setWorkshopBooleanOperation(operation) {
      const constructive = state.workshop?.constructive;
      if (!constructive || constructive.busy || !new Set(["or", "and", "not", "xor"]).has(operation)) return false;
      constructive.operation = operation;
      constructive.preview = null;
      constructive.offsetPreview = null;
      setWorkshopConstructiveStatus(
        `Opération ${{ or: "Union", and: "Intersection", not: "A − B", xor: "Exclusion" }[operation]} sélectionnée.`,
      );
      renderWorkshopConstructiveControls();
      return true;
    }

    function packWorkshopOperand(index) {
      const element = workshopGeometryElements()[index];
      if (!element || element.localName?.toLowerCase() !== "path") {
        throw new Error(`La forme ${index + 1} doit être un chemin SVG pour cette opération.`);
      }
      const pathData = element.getAttribute("d") || "";
      const flattened = GeometryCore.flattenPathData(pathData, { tolerance: 0.35 });
      const transformed = flattened.map((subpath) => ({
        closed: subpath.closed,
        points: subpath.points.map((vertex) => workshopRootPoint(element, vertex)),
      }));
      const normalized = GeometryCore.normalizeContours(transformed);
      if (
        normalized.openContours.length ||
        normalized.rejected.length ||
        normalized.contours.length !== 1 ||
        normalized.contours[0].role !== "exterior"
      ) {
        throw new Error(`La forme ${index + 1} doit contenir un seul contour fermé, sans trou ni ambiguïté.`);
      }
      return window.BezierGeometry.packContour(normalized.contours[0].points, { closed: true });
    }

    async function previewWorkshopBoolean() {
      const workshop = state.workshop;
      const constructive = workshop?.constructive;
      if (!constructive || constructive.a === constructive.b || constructive.busy) return null;
      const snapshot = Object.freeze({
        token: ++constructive.requestToken,
        revision: constructive.revision,
        a: constructive.a,
        b: constructive.b,
        operation: constructive.operation,
      });
      const restoreFocus =
        document.activeElement instanceof HTMLElement &&
        ($.workshopConstructiveCard?.contains(document.activeElement) || false)
          ? document.activeElement
          : null;
      constructive.pendingToken = snapshot.token;
      constructive.busy = true;
      constructive.preview = null;
      constructive.offsetPreview = null;
      setWorkshopConstructiveStatus("Calcul de l’aperçu…");
      renderWorkshopConstructiveControls();
      try {
        const a = packWorkshopOperand(snapshot.a);
        const b = packWorkshopOperand(snapshot.b);
        const result = await constructive.worker.runLatest("workshop-boolean", "boolean", {
          a,
          b,
          booleanOperation: snapshot.operation,
        });
        if (!workshopRequestIsCurrent(workshop, constructive, snapshot)) return null;
        const regions = window.BezierGeometry.workerBooleanResultToRegions(result);
        constructive.preview = {
          operation: snapshot.operation,
          a: snapshot.a,
          b: snapshot.b,
          revision: snapshot.revision,
          resultInfo: result.resultInfo,
          regions,
        };
        if (!regions.length) setWorkshopConstructiveStatus("Résultat vide : aucune région ne sera appliquée.", "error");
        else
          setWorkshopConstructiveStatus(
            `${regions.length} région${regions.length > 1 ? "s" : ""} produite${regions.length > 1 ? "s" : ""}. Vérifiez l’aperçu avant d’appliquer.`,
            "success",
          );
        return clone(constructive.preview);
      } catch (error) {
        if (error?.name !== "AbortError" && workshopRequestIsCurrent(workshop, constructive, snapshot)) {
          setWorkshopConstructiveStatus(`Aperçu impossible : ${error.message}`, "error");
        }
        return null;
      } finally {
        if (workshopRequestIsCurrent(workshop, constructive, snapshot)) {
          constructive.pendingToken = null;
          constructive.busy = false;
          renderWorkshopConstructiveControls();
          if (restoreFocus?.isConnected && !restoreFocus.disabled) restoreFocus.focus({ preventScroll: true });
        }
      }
    }

    function applyWorkshopBooleanPreview() {
      const workshop = state.workshop;
      const constructive = workshop?.constructive;
      const preview = constructive?.preview;
      if (!preview?.regions?.length || preview.revision !== constructive.revision || constructive.busy) return false;
      try {
        const container = document.createElementNS(SVG_NS, "svg");
        container.innerHTML = workshop.analysis.markup;
        const geometries = workshopGeometryElements(container);
        const indexes = [preview.a, preview.b].sort((a, b) => b - a);
        for (const index of indexes) {
          if (!geometries[index]) throw new Error(`La forme ${index + 1} n’existe plus.`);
          geometries[index].remove();
        }
        preview.regions.forEach((region, index) => {
          const path = document.createElementNS(SVG_NS, "path");
          path.setAttribute("d", region.pathData);
          path.setAttribute("fill-rule", "evenodd");
          path.setAttribute(
            "aria-label",
            `Résultat ${{ or: "union", and: "intersection", not: "soustraction", xor: "exclusion" }[preview.operation]} · région ${index + 1}`,
          );
          container.appendChild(path);
        });
        const nextAnalysis = sanitizeSvg(workshopSvgText(container.innerHTML, workshop.analysis.viewBox));
        const expectedCount =
          geometries.length - 2 + preview.regions.reduce((sum, region) => sum + 1 + (Number(region.holes) || 0), 0);
        if (nextAnalysis.geometryCount !== expectedCount)
          throw new Error("Le résultat importable ne conserve pas toutes les régions attendues.");
        constructive.history.push({
          analysis: clone(workshop.analysis),
          starts: clone(workshop.starts),
          ends: clone(workshop.ends),
          solution: clone(workshop.solution ?? null),
        });
        if (constructive.history.length > 50) constructive.history.shift();
        workshop.analysis = nextAnalysis;
        // L’ancienne solution experte décrivait l’ancienne cible.
        workshop.solution = null;
        workshop.starts = [];
        workshop.ends = [];
        workshop.geometrySamples = [];
        constructive.preview = null;
        constructive.offsetPreview = null;
        constructive.revision += 1;
        constructive.a = 0;
        constructive.b = Math.min(1, Math.max(0, nextAnalysis.geometryCount - 1));
        constructive.optionsSignature = "";
        constructive.offsetOptionsSignature = "";
        renderWorkshopPreview();
        setWorkshopConstructiveStatus(
          `${preview.regions.length} région${preview.regions.length > 1 ? "s" : ""} appliquée${preview.regions.length > 1 ? "s" : ""}. L’application peut être annulée.`,
          "success",
        );
        renderWorkshopConstructiveControls();
        return true;
      } catch (error) {
        setWorkshopConstructiveStatus(`Application refusée sans modifier le document : ${error.message}`, "error");
        return false;
      }
    }

    function undoWorkshopBooleanApplication() {
      const workshop = state.workshop;
      const constructive = workshop?.constructive;
      const previous = constructive?.history.pop();
      if (!previous || constructive.busy) return false;
      workshop.analysis = previous.analysis;
      workshop.solution = previous.solution;
      workshop.starts = previous.starts;
      workshop.ends = previous.ends;
      workshop.geometrySamples = [];
      constructive.preview = null;
      constructive.offsetPreview = null;
      constructive.revision += 1;
      constructive.a = 0;
      constructive.b = Math.min(1, Math.max(0, workshop.analysis.geometryCount - 1));
      constructive.optionsSignature = "";
      constructive.offsetOptionsSignature = "";
      renderWorkshopPreview();
      setWorkshopConstructiveStatus("Application annulée : les formes A et B sont restaurées.", "success");
      setWorkshopOffsetStatus("Création annulée : la géométrie précédente est restaurée.", "success");
      renderWorkshopConstructiveControls();
      return true;
    }

    function workshopToleranceLabel(value) {
      const ratio = Number(value) || 1;
      const label = ratio < 0.86 ? "Strict" : ratio > 1.16 ? "Souple" : "Standard";
      return `${label} · ${Math.round(ratio * 100)} %`;
    }

    function syncWorkshopRules(event) {
      if (!state.workshop) return;
      state.workshop.closed = Boolean($.workshopClosed.checked);
      if (state.workshop.closed) {
        state.workshop.ends = [];
        state.workshop.markerMode = "start";
      } else {
        ensureWorkshopMarkers();
      }
      $.workshopEndModeButton.disabled = state.workshop.closed;
      $.workshopReverseButton.disabled = state.workshop.closed;
      $.workshopMarkerModeButtons.forEach((button) => {
        const active = button.dataset.workshopMarkerMode === state.workshop.markerMode;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      const ideal = clamp(
        Math.round(Number($.workshopIdeal.value) || state.workshop.analysis?.estimatedNodes || 2),
        2,
        160,
      );
      const maximum = clamp(Math.round(Number($.workshopMax.value) || ideal), ideal, 200);
      // Pendant la frappe, « 1 » est le début de « 12 » : on ne corrige qu’à la validation du champ.
      if (event?.type !== "input" || ![$.workshopIdeal, $.workshopMax].includes(event.target)) {
        $.workshopIdeal.value = String(ideal);
        $.workshopMax.value = String(maximum);
      }
      $.workshopToleranceOutput.textContent = workshopToleranceLabel($.workshopTolerance.value);
      renderWorkshopMarkers();
      updateWorkshopValidity();
    }

    function updateWorkshopSteps() {
      const workshop = state.workshop;
      const analysis = workshop?.analysis;
      const contourCount = analysis ? Math.max(1, analysis.geometryCount || 1) : 0;
      const startsReady =
        Boolean(analysis) &&
        Array.from({ length: contourCount }, (_, index) => workshop.starts[index]).every(
          (value) => value && Number.isFinite(value.x) && Number.isFinite(value.y),
        );
      const endsReady =
        !analysis ||
        workshop.closed ||
        Array.from({ length: contourCount }, (_, index) => workshop.ends[index]).every(
          (value) => value && Number.isFinite(value.x) && Number.isFinite(value.y),
        );
      const rulesReady = Boolean(
        analysis &&
        $.workshopTitle.value.trim() &&
        Number($.workshopIdeal.value) >= 2 &&
        Number($.workshopMax.value) >= Number($.workshopIdeal.value),
      );
      const solutionReady = Array.isArray(workshop?.solution) && workshop.solution.length > 0;

      let activeStep = "source";
      if (analysis && (!startsReady || !endsReady)) activeStep = "markers";
      else if (analysis && !rulesReady) activeStep = "rules";
      else if (analysis) activeStep = "solution";

      const complete = {
        source: Boolean(analysis),
        markers: Boolean(analysis && startsReady && endsReady),
        rules: Boolean(analysis && startsReady && endsReady && rulesReady),
        solution: solutionReady,
      };
      $.workshopSteps.forEach((step) => {
        const id = step.dataset.workshopStep;
        step.classList.toggle("is-active", id === activeStep);
        step.classList.toggle("is-complete", Boolean(complete[id]));
        if (id === activeStep) step.setAttribute("aria-current", "step");
        else step.removeAttribute("aria-current");
      });
    }

    function updateWorkshopValidity() {
      const workshop = state.workshop;
      const hasSource = Boolean(workshop?.analysis);
      const contourCount = hasSource ? Math.max(1, workshop.analysis.geometryCount || 1) : 0;
      const startsReady =
        hasSource &&
        Array.from({ length: contourCount }, (_, index) => workshop.starts[index]).every(
          (value) => value && Number.isFinite(value.x) && Number.isFinite(value.y),
        );
      const endsReady =
        !hasSource ||
        workshop.closed ||
        Array.from({ length: contourCount }, (_, index) => workshop.ends[index]).every(
          (value) => value && Number.isFinite(value.x) && Number.isFinite(value.y),
        );
      const titleReady = Boolean($.workshopTitle.value.trim());
      const valid = hasSource && startsReady && endsReady && titleReady;
      const saving = Boolean(workshop?.saving);
      $.workshopSaveButton.disabled = !valid || saving;
      $.workshopRecordButton.disabled = !valid || saving;
      $.workshopForm?.setAttribute("aria-busy", String(saving));
      updateWorkshopSteps();
      return valid;
    }

    function renderWorkshopDiagnostics() {
      $.workshopDiagnostics.replaceChildren();
      const analysis = state.workshop?.analysis;
      if (!analysis) {
        const paragraph = document.createElement("p");
        paragraph.textContent = "Aucun fichier chargé.";
        $.workshopDiagnostics.appendChild(paragraph);
        $.workshopGeometryCount.textContent = "0 contour";
        return;
      }
      $.workshopGeometryCount.textContent = `${analysis.geometryCount} contour${analysis.geometryCount > 1 ? "s" : ""}`;
      analysis.diagnostics.forEach((diagnostic) => {
        const item = document.createElement("div");
        item.className =
          `diagnostic-message ${diagnostic.type === "warning" ? "is-warning" : diagnostic.type === "error" ? "is-error" : ""}`.trim();
        item.textContent = diagnostic.text;
        $.workshopDiagnostics.appendChild(item);
      });
      const workshopPaths = Array.from($.workshopTargetLayer.querySelectorAll("path"))
        .filter((element) => element.dataset.targetFillSource !== "true")
        .map((element) => element.getAttribute("d") || "")
        .filter(Boolean);
      let health = null;
      if (workshopPaths.length && GeometryCore?.diagnoseContours) {
        try {
          const reports = workshopPaths.map((pathData) =>
            GeometryCore.diagnoseContours(GeometryCore.flattenPathData(pathData, { tolerance: 0.35 }), {
              expectedClosed: state.workshop.closed,
            }),
          );
          let intersectionOffset = 0;
          health = { issues: [], intersections: [] };
          reports.forEach((report, pathIndex) => {
            health.issues.push(
              ...report.issues.map((issue) => ({
                ...issue,
                id: `workshop:${pathIndex}:${issue.id}`,
                path: pathIndex,
                ...(Number.isInteger(issue.intersection)
                  ? { intersection: issue.intersection + intersectionOffset }
                  : {}),
              })),
            );
            health.intersections.push(
              ...report.intersections.map((intersection) => ({ ...intersection, path: pathIndex })),
            );
            intersectionOffset += report.intersections.length;
          });
        } catch (_error) {
          health = null;
        }
      }
      state.workshop.healthReport = health;
      if (health) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "button button-quiet button-full workshop-health-toggle";
        toggle.setAttribute("aria-pressed", String(Boolean(state.workshop.healthVisible)));
        toggle.textContent = state.workshop.healthVisible ? "Masquer la santé du tracé" : "Afficher la santé du tracé";
        toggle.addEventListener("click", () => {
          state.workshop.healthVisible = !state.workshop.healthVisible;
          renderWorkshopDiagnostics();
        });
        $.workshopDiagnostics.appendChild(toggle);
        health.issues.slice(0, 8).forEach((issue) => {
          const item = document.createElement(issue.code === "self-intersection" ? "button" : "div");
          if (item instanceof HTMLButtonElement) item.type = "button";
          item.className = `diagnostic-message is-${issue.severity}`;
          item.textContent = `${issue.message} ${issue.recommendation}`;
          if (issue.code === "self-intersection") {
            item.addEventListener("click", () => {
              state.workshop.activeHealthIntersection = issue.intersection;
              renderWorkshopHealthOverlay();
              $.workshopPreview.focus({ preventScroll: true });
            });
          }
          $.workshopDiagnostics.appendChild(item);
        });
      }
      renderWorkshopHealthOverlay();
    }

    function renderWorkshopHealthOverlay() {
      if (!$.workshopPreview || !$.workshopMarkerLayer) return;
      let layer = $.workshopPreview.querySelector("#workshop-health-layer");
      if (!layer) {
        layer = createSvg("g", { id: "workshop-health-layer", "aria-hidden": "true" });
        $.workshopPreview.insertBefore(layer, $.workshopMarkerLayer);
      }
      layer.replaceChildren();
      const report = state.workshop?.healthReport;
      if (!state.workshop?.healthVisible || !report) return;
      report.intersections.forEach((intersection, index) => {
        const active = state.workshop.activeHealthIntersection === index;
        layer.append(
          createSvg("circle", {
            cx: intersection.point.x,
            cy: intersection.point.y,
            r: active ? 18 : 12,
            class: "health-intersection-ring",
          }),
          createSvg("circle", {
            cx: intersection.point.x,
            cy: intersection.point.y,
            r: 4.5,
            class: "health-intersection",
          }),
        );
      });
    }

    function renderWorkshopPreview() {
      const workshop = state.workshop;
      const analysis = workshop?.analysis;
      $.workshopTargetLayer.replaceChildren();
      $.workshopConstructiveLayer?.replaceChildren();
      $.workshopMarkerLayer.replaceChildren();
      $.workshopEmpty.hidden = Boolean(analysis);
      if (!analysis) {
        $.workshopPreview.setAttribute("viewBox", "0 0 1000 700");
        $.workshopPreview.querySelector(".workshop-preview-background")?.setAttribute("width", "1000");
        $.workshopPreview.querySelector(".workshop-preview-background")?.setAttribute("height", "700");
        renderWorkshopContourList();
        renderWorkshopDiagnostics();
        renderWorkshopConstructiveControls();
        updateWorkshopValidity();
        return;
      }

      const [x, y, width, height] = analysis.viewBox;
      $.workshopPreview.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
      const background = $.workshopPreview.querySelector(".workshop-preview-background");
      if (background) {
        background.setAttribute("x", String(x));
        background.setAttribute("y", String(y));
        background.setAttribute("width", String(width));
        background.setAttribute("height", String(height));
      }
      $.workshopTargetLayer.innerHTML = analysis.markup;
      $.workshopTargetLayer
        .querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon")
        .forEach((element, index) => {
          element.classList.add("target-geometry");
          if (!element.dataset.geometryIndex) element.dataset.geometryIndex = String(index);
          element.setAttribute("vector-effect", "non-scaling-stroke");
        });
      renderWorkshopConstructiveControls();
      renderWorkshopDiagnostics();
      window.requestAnimationFrame(() => {
        sampleWorkshopGeometry();
        ensureWorkshopMarkers();
        renderWorkshopContourList();
        renderWorkshopMarkers();
        updateWorkshopValidity();
      });
    }

    function resetWorkshopFields() {
      $.workshopTitle.value = "";
      $.workshopSkill.value = "SVG personnalisé";
      $.workshopDescription.value = "";
      $.workshopInstruction.value = "Reproduisez le contour avec le moins de nœuds possible.";
      $.workshopClosed.checked = true;
      $.workshopIdeal.value = "4";
      $.workshopMax.value = "6";
      $.workshopPassScore.value = "68";
      $.workshopTolerance.value = "1";
      $.workshopProfile.value = "bezier-game";
      $.workshopSolutionState.textContent = "Non enregistrée";
      $.workshopSolutionState.classList.remove("is-ready");
      $.workshopSolutionNote.textContent =
        "Une solution active l’indice visuel, fixe les extrémités exactes et définit le nombre idéal de nœuds.";
      $.workshopSaveButton.textContent = "Créer le niveau";
      $.workshopRecordButton.querySelector("span").textContent = "Créer puis enregistrer la solution";
      $.workshopDeleteButton.hidden = true;
    }

    let workshopConstructiveEventsBound = false;

    function bindWorkshopConstructiveEvents() {
      if (workshopConstructiveEventsBound || !$.workshopConstructiveSelect) return;
      workshopConstructiveEventsBound = true;
      $.workshopConstructiveSelect.addEventListener("click", () => {
        const constructive = state.workshop?.constructive;
        if (!constructive || constructive.busy) return;
        constructive.selecting = !constructive.selecting;
        constructive.selectionSlot = "A";
        setWorkshopConstructiveStatus(
          constructive.selecting
            ? "Cliquez une forme pour A, puis une forme pour B."
            : "Sélection sur l’aperçu désactivée.",
        );
        renderWorkshopConstructiveControls();
      });
      $.workshopOperandA.addEventListener("change", () =>
        setWorkshopOperands($.workshopOperandA.value, $.workshopOperandB.value),
      );
      $.workshopOperandB.addEventListener("change", () =>
        setWorkshopOperands($.workshopOperandA.value, $.workshopOperandB.value),
      );
      $.workshopSwapOperands.addEventListener("click", () => {
        const constructive = state.workshop?.constructive;
        if (!constructive) return;
        setWorkshopOperands(constructive.b, constructive.a);
      });
      $.workshopOperationButtons.forEach((button) =>
        button.addEventListener("click", () => setWorkshopBooleanOperation(button.dataset.workshopOperation)),
      );
      $.workshopConstructivePreview.addEventListener("click", previewWorkshopBoolean);
      $.workshopConstructiveApply.addEventListener("click", applyWorkshopBooleanPreview);
      $.workshopConstructiveCancel.addEventListener("click", () => cancelWorkshopConstructivePreview());
      $.workshopConstructiveUndo.addEventListener("click", undoWorkshopBooleanApplication);
      $.workshopOffsetOperand.addEventListener("change", () => {
        const constructive = state.workshop?.constructive;
        if (!constructive || constructive.busy) return;
        constructive.offsetOperand = clamp(
          Math.trunc(Number($.workshopOffsetOperand.value) || 0),
          0,
          Math.max(0, workshopOffsetOperands().length - 1),
        );
        constructive.offsetPreview = null;
        setWorkshopOffsetStatus(`Forme ${constructive.offsetOperand + 1} sélectionnée pour le décalage.`);
        renderWorkshopConstructiveControls();
      });
      $.workshopOffsetDistance.addEventListener("input", () => {
        const constructive = state.workshop?.constructive;
        if (!constructive || constructive.busy) return;
        constructive.offsetPreview = null;
        const distanceValue = clamp(Number($.workshopOffsetDistance.value) || 0, -80, 80);
        setWorkshopOffsetStatus(`Marge réglée à ${distanceValue > 0 ? "+" : ""}${distanceValue}. Lancez l’aperçu.`);
        renderWorkshopOffsetControls();
      });
      $.workshopOffsetSafety.addEventListener("change", renderWorkshopConstructiveOverlay);
      $.workshopOffsetPreview.addEventListener("click", previewWorkshopOffset);
      $.workshopOffsetApply.addEventListener("click", applyWorkshopOffsetPreview);
      $.workshopOffsetCancel.addEventListener("click", () => cancelWorkshopOffsetPreview());
      $.workshopOffsetUndo.addEventListener("click", undoWorkshopBooleanApplication);
    }

    function hydrateWorkshopConstructiveControls() {
      if (!$.workshopConstructiveCard) {
        const fragment = $.workshopConstructiveTemplate?.content?.cloneNode(true);
        if (!fragment || !$.workshopConstructiveSlot) throw new Error("Interface constructive différée indisponible.");
        $.workshopConstructiveSlot.appendChild(fragment);
        Object.assign($, {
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
        });
      }
      bindWorkshopConstructiveEvents();
    }

    function openWorkshopReady({ analysis = null, fileName = "", level = null } = {}) {
      if (state.practice?.active) exitPractice({ announce: false });
      if (state.authoring?.active) return false;
      hydrateWorkshopConstructiveControls();
      ensureReferenceCatalog();
      state.workshop?.constructive?.worker?.close?.();
      resetWorkshopFields();
      let safeAnalysis = analysis;
      if (level) {
        safeAnalysis = sanitizeSvg(workshopSvgText(level.targetMarkup, level.viewBox));
      }
      state.workshop = {
        analysis: safeAnalysis,
        fileName: fileName || level?.sourceFile || "niveau.svg",
        editLevelId: level?.id || null,
        markerMode: "start",
        activeContour: 0,
        starts: clone(level?.starts || []),
        ends: clone(level?.ends || []),
        geometrySamples: [],
        closed: level ? Boolean(level.closed) : Boolean(safeAnalysis?.closed ?? true),
        solution: clone(level?.solution || null),
        healthVisible: Boolean(state.settings.healthVisible),
        healthReport: null,
        activeHealthIntersection: null,
        constructive: {
          a: 0,
          b: 1,
          operation: "or",
          selecting: false,
          selectionSlot: "A",
          preview: null,
          offsetPreview: null,
          offsetOperand: 0,
          offsetOptionsSignature: "",
          busy: false,
          requestToken: 0,
          pendingToken: null,
          revision: 0,
          history: [],
          optionsSignature: "",
          worker: window.BezierGeometry.createWorkerClient(),
        },
      };

      if (safeAnalysis) {
        const baseName =
          (fileName || level?.sourceFile || "niveau.svg")
            .replace(/\.svg$/i, "")
            .replace(/[-_]+/g, " ")
            .trim() || "Niveau SVG";
        const ideal = clamp(Number(level?.idealNodes) || safeAnalysis.estimatedNodes || 4, 2, 160);
        $.workshopTitle.value = level?.title || baseName.charAt(0).toUpperCase() + baseName.slice(1);
        $.workshopSkill.value = level?.skill || "SVG personnalisé";
        $.workshopDescription.value = level?.description || `Niveau importé depuis ${fileName || "un fichier SVG"}.`;
        $.workshopInstruction.value = level?.instruction || "Reproduisez le contour avec le moins de nœuds possible.";
        $.workshopClosed.checked = state.workshop.closed;
        $.workshopIdeal.value = String(ideal);
        $.workshopMax.value = String(
          clamp(Number(level?.maxNodes) || ideal + Math.max(2, Math.ceil(ideal * 0.25)), ideal, 200),
        );
        $.workshopPassScore.value = String(clamp(Number(level?.passScore) || 68, 40, 100));
        $.workshopTolerance.value = String(clamp(Number(level?.toleranceScale) || 1, 0.6, 1.6));
        $.workshopProfile.value = PEN_PROFILE_IDS.has(level?.recommendedProfile)
          ? level.recommendedProfile
          : "bezier-game";
      }

      const hasSolution = Array.isArray(state.workshop.solution) && state.workshop.solution.length > 0;
      $.workshopHeading.textContent = level ? `Modifier « ${level.title} »` : "Atelier de niveau";
      $.workshopSubtitle.textContent = level
        ? "Ajustez les repères, les règles ou réenregistrez la solution experte."
        : "Importez un SVG, définissez les repères et enregistrez éventuellement une solution experte.";
      $.workshopSaveButton.textContent = level ? "Enregistrer les modifications" : "Créer le niveau";
      $.workshopRecordButton.querySelector("span").textContent = hasSolution
        ? "Réenregistrer la solution"
        : level
          ? "Enregistrer une solution"
          : "Créer puis enregistrer la solution";
      $.workshopSolutionState.textContent = hasSolution
        ? `${countNodes(state.workshop.solution)} nœuds`
        : "Non enregistrée";
      $.workshopSolutionState.classList.toggle("is-ready", hasSolution);
      $.workshopSolutionNote.textContent = hasSolution
        ? "La solution actuelle peut être affichée comme indice. Un nouvel enregistrement la remplacera."
        : "Une solution active l’indice visuel, fixe les extrémités exactes et définit le nombre idéal de nœuds.";
      $.workshopDeleteButton.hidden = !level;
      syncWorkshopRules();
      renderWorkshopPreview();
      if (!$.workshopDialog.open) $.workshopDialog.showModal();
      return true;
    }

    async function openWorkshop(options = {}) {
      const token = ++workshopOpenRequestToken;
      await ensureCustomLevelsHydrated();
      if (token !== workshopOpenRequestToken) return false;
      return openWorkshopReady(options);
    }

    async function openWorkshopForCurrent() {
      const token = ++workshopOpenRequestToken;
      await ensureCustomLevelsHydrated();
      if (token !== workshopOpenRequestToken) return false;
      const level = currentCustomLevel();
      return openWorkshopReady(level ? { level } : {});
    }

    function closeWorkshop() {
      workshopOpenRequestToken += 1;
      state.workshop?.constructive?.worker?.close?.();
      state.workshop = null;
      if ($.workshopDialog?.open) $.workshopDialog.close();
    }

    function setWorkshopMarkerMode(mode) {
      if (!state.workshop || state.workshop.constructive?.busy || !new Set(["start", "end"]).has(mode)) return false;
      if (mode === "end" && state.workshop.closed) return false;
      state.workshop.markerMode = mode;
      syncWorkshopRules();
      return true;
    }

    function handleWorkshopPreviewPointer(event) {
      if (event.button !== 0 || !state.workshop?.analysis) return;
      if (state.workshop.constructive?.busy) return;
      event.preventDefault();
      const candidate = workshopEventPoint(event);
      const nearest = nearestWorkshopSample(candidate);
      if (!nearest) return;
      if (state.workshop.constructive?.selecting) {
        const constructive = state.workshop.constructive;
        if (constructive.selectionSlot === "A") constructive.a = nearest.contourIndex;
        else constructive.b = nearest.contourIndex;
        constructive.selectionSlot = constructive.selectionSlot === "A" ? "B" : "A";
        constructive.preview = null;
        setWorkshopConstructiveStatus(
          `Forme ${nearest.contourIndex + 1} assignée à ${constructive.selectionSlot === "B" ? "A" : "B"}.`,
        );
        renderWorkshopConstructiveControls();
        return;
      }
      state.workshop.activeContour = nearest.contourIndex;
      if (state.workshop.markerMode === "end" && !state.workshop.closed)
        state.workshop.ends[nearest.contourIndex] = clone(nearest.point);
      else state.workshop.starts[nearest.contourIndex] = clone(nearest.point);
      renderWorkshopContourList();
      renderWorkshopMarkers();
      updateWorkshopValidity();
    }

    function reverseWorkshopContour() {
      const workshop = state.workshop;
      if (!workshop?.analysis || workshop.closed || workshop.constructive?.busy) return;
      const index = workshop.activeContour;
      const start = workshop.starts[index];
      const end = workshop.ends[index];
      workshop.starts[index] = end ? clone(end) : start;
      workshop.ends[index] = start ? clone(start) : end;
      renderWorkshopMarkers();
      updateWorkshopValidity();
    }

    function resetWorkshopMarkers() {
      if (!state.workshop?.analysis || state.workshop.constructive?.busy) return;
      ensureWorkshopMarkers({ reset: true });
      renderWorkshopMarkers();
      updateWorkshopValidity();
    }

    function buildWorkshopLevel() {
      if (!updateWorkshopValidity()) return null;
      const workshop = state.workshop;
      const existing = workshop.editLevelId ? state.customLevels[customLevelIndexById(workshop.editLevelId)] : null;
      const raw = {
        ...(existing || {}),
        id: existing?.id || makeId("svg"),
        title: $.workshopTitle.value.trim(),
        skill: $.workshopSkill.value.trim() || "SVG personnalisé",
        description: $.workshopDescription.value.trim() || `Niveau importé depuis ${workshop.fileName}.`,
        instruction: $.workshopInstruction.value.trim() || "Reproduisez le contour avec le moins de nœuds possible.",
        viewBox: workshop.analysis.viewBox,
        targetMarkup: workshop.analysis.markup,
        idealNodes: Number($.workshopIdeal.value),
        maxNodes: Number($.workshopMax.value),
        closed: workshop.closed,
        starts: workshop.starts,
        ends: workshop.closed ? [] : workshop.ends,
        targetContours: workshop.analysis.geometryCount,
        passScore: Number($.workshopPassScore.value),
        toleranceScale: Number($.workshopTolerance.value),
        recommendedProfile: $.workshopProfile.value,
        solution: workshop.solution,
        custom: true,
        sourceFile: workshop.fileName,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return sanitizeLevelDefinition(raw);
    }

    async function upsertWorkshopLevel({ recordSolution = false } = {}) {
      if (state.workshop?.saving) return null;
      await ensureCustomLevelsHydrated();
      const level = buildWorkshopLevel();
      if (!level) return null;
      state.workshop.saving = true;
      updateWorkshopValidity();
      const previousCustomLevels = state.customLevels.slice();
      const existingIndex = customLevelIndexById(state.workshop.editLevelId || level.id);
      if (existingIndex >= 0) state.customLevels.splice(existingIndex, 1, level);
      else state.customLevels.push(level);
      state.levels = builtInLevels.concat(state.customLevels);
      const saved = await saveCustomLevels();
      if (!saved) {
        state.customLevels = previousCustomLevels;
        state.levels = builtInLevels.concat(state.customLevels);
        state.workshop.saving = false;
        showToast(
          "Enregistrement impossible",
          persistErrorDetail(
            "Le niveau n’a pas pu être enregistré. Vérifiez l’espace de stockage disponible, puis réessayez.",
          ),
          "error",
        );
        updateWorkshopValidity();
        return null;
      }
      state.workshop.saving = false;
      const levelIndex = getLevelIndexById(level.id);
      closeWorkshop();
      loadLevel(levelIndex);
      showToast(
        existingIndex >= 0 ? "Niveau mis à jour" : "Niveau créé",
        recordSolution ? "Le mode Solution experte va s’ouvrir." : "Le niveau est enregistré dans ce navigateur.",
        "success",
      );
      if (recordSolution) window.setTimeout(() => startAuthoringSolution(level.id), 80);
      return level;
    }

    function captureAuthoringSession() {
      return capturePracticeSession();
    }

    function authoringReady() {
      if (!state.authoring?.active) return false;
      const level = currentLevel();
      const finished = finishedPaths();
      const expected = expectedContourCount(level);
      if (state.activePathIndex !== null || finished.length < expected) return false;
      if (level.closed && finished.some((pathItem) => !pathItem.closed)) return false;
      return countNodes(finished) >= 2;
    }

    function updateAuthoringUi() {
      const active = Boolean(state.authoring?.active);
      $.root.dataset.authoring = String(active);
      if ($.authorBar) $.authorBar.hidden = !active;
      if (!active) return;
      const level = currentLevel();
      const nodes = countNodes(state.paths);
      const finished = finishedPaths().length;
      const expected = expectedContourCount(level);
      const ready = authoringReady();
      $.authorTitle.textContent = `Solution de « ${level.title} »`;
      $.authorNodeCount.textContent = String(nodes);
      $.authorContourCount.textContent = `${finished} / ${expected} contour${expected > 1 ? "s" : ""}`;
      const saving = Boolean(state.authoring?.saving);
      $.authorSaveButton.disabled = !ready || saving;
      if (saving) {
        $.authorStatus.textContent = "Enregistrement de la solution experte…";
      } else if (ready) {
        $.authorStatus.textContent =
          "Solution complète. L’enregistrement remplacera le budget idéal par ce nombre de nœuds.";
      } else if (state.activePathIndex !== null) {
        $.authorStatus.textContent = "Terminez le contour actif avant d’enregistrer.";
      } else {
        const remaining = Math.max(0, expected - finished);
        $.authorStatus.textContent = `${remaining} contour${remaining > 1 ? "s" : ""} reste${remaining > 1 ? "nt" : ""} à tracer.`;
      }
    }

    function startAuthoringSolution(levelId) {
      const index = getLevelIndexById(levelId);
      const level = state.levels[index];
      if (!level?.custom) return;
      if (state.practice?.active) exitPractice({ announce: false });
      const saved = captureAuthoringSession();
      state.authoring = { active: true, levelId, saved };
      $.root.dataset.authoring = "true";
      setPenProfile("illustrator", { announce: false });
      loadLevel(index);
      setMode("pen");
      hideValidationFeedback({ clearMarker: true, clearReport: true });
      updatePenProfileUi();
      updateAuthoringUi();
      showToast(
        "Solution experte",
        "Tracez chaque contour comme vous souhaitez le montrer aux apprenants. Entrée termine un chemin ouvert.",
        "info",
      );
    }

    function restoreAuthoringSession(saved) {
      setPenProfile(saved.profileId, { announce: false });
      loadLevel(getLevelIndexById(saved.levelId));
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
      if (state.lastDiagnostic && state.settings.diagnosticVisible)
        renderDiagnostic(
          state.lastDiagnostic.userSamples,
          state.lastDiagnostic.distances,
          state.lastDiagnostic.diagonal,
        );
      renderScene();
    }

    function exitAuthoring({ announce = true, savedMessage = false } = {}) {
      if (!state.authoring?.active) return;
      const saved = state.authoring.saved;
      state.authoring = null;
      $.root.dataset.authoring = "false";
      if ($.authorBar) $.authorBar.hidden = true;
      restoreAuthoringSession(saved);
      if (announce)
        showToast(
          savedMessage ? "Solution enregistrée" : "Enregistrement annulé",
          savedMessage
            ? "La solution experte et le budget idéal ont été mis à jour."
            : "Le niveau a été conservé sans modifier sa solution.",
          savedMessage ? "success" : "info",
        );
    }

    async function saveAuthoringSolution() {
      if (!state.authoring?.active) return null;
      if (state.authoring.saving) return null;
      await ensureCustomLevelsHydrated();
      if (!authoringReady()) {
        showToast("Solution incomplète", "Terminez tous les contours avant de l’enregistrer.", "warning");
        return null;
      }
      const solution = sanitizeSolution(finishedPaths());
      if (!solution) return null;
      const index = customLevelIndexById(state.authoring.levelId);
      if (index < 0) return null;
      state.authoring.saving = true;
      updateAuthoringUi();
      const previousCustomLevels = state.customLevels.slice();
      const level = state.customLevels[index];
      const nodes = countNodes(solution);
      const updated = sanitizeLevelDefinition({
        ...level,
        solution,
        idealNodes: nodes,
        maxNodes: Math.max(nodes, Number(level.maxNodes) || nodes),
        starts: solution.map((pathItem) => point(pathItem.points[0].x, pathItem.points[0].y)),
        ends: level.closed
          ? []
          : solution.map((pathItem) => {
              const last = pathItem.points[pathItem.points.length - 1];
              return point(last.x, last.y);
            }),
        updatedAt: new Date().toISOString(),
      });
      state.customLevels.splice(index, 1, updated);
      state.levels = builtInLevels.concat(state.customLevels);
      const saved = await saveCustomLevels();
      if (!saved) {
        state.customLevels = previousCustomLevels;
        state.levels = builtInLevels.concat(state.customLevels);
        state.authoring.saving = false;
        showToast(
          "Enregistrement impossible",
          persistErrorDetail(
            "La solution experte n’a pas pu être enregistrée. Vérifiez l’espace de stockage disponible, puis réessayez.",
          ),
          "error",
        );
        updateAuthoringUi();
        return null;
      }
      state.authoring.saving = false;
      exitAuthoring({ announce: true, savedMessage: true });
      return updated;
    }

    function cancelAuthoring() {
      if (!state.authoring?.active) return;
      const hasGeometry = countNodes(state.paths) > 0;
      if (hasGeometry && !window.confirm("Abandonner l’enregistrement de cette solution experte ?")) return;
      exitAuthoring({ announce: true, savedMessage: false });
    }

    async function deleteCustomLevel(levelId = null) {
      await ensureCustomLevelsHydrated();
      const targetId = levelId || currentCustomLevel()?.id;
      const index = customLevelIndexById(targetId);
      if (index < 0) return false;
      const level = state.customLevels[index];
      if (!window.confirm(`Supprimer définitivement le niveau « ${level.title} » de ce navigateur ?`)) return false;
      const previousCustomLevels = state.customLevels.slice();
      state.customLevels.splice(index, 1);
      state.levels = builtInLevels.concat(state.customLevels);
      const saved = await saveCustomLevels();
      if (!saved) {
        state.customLevels = previousCustomLevels;
        state.levels = builtInLevels.concat(state.customLevels);
        showToast(
          "Suppression impossible",
          persistErrorDetail("Le niveau n’a pas pu être supprimé du stockage local."),
          "error",
        );
        return false;
      }
      delete state.progress.levels[level.id];
      saveProgress();
      if ($.workshopDialog?.open) closeWorkshop();
      loadLevel(Math.min(state.levelIndex, state.levels.length - 1));
      showToast("Niveau supprimé", "Le niveau local et ses scores ont été retirés.", "success");
      return true;
    }

    function levelPackFilename(title = "niveaux") {
      const slug =
        String(title)
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "niveaux";
      return `bezier-lab-${slug}.json`;
    }

    function exportLevelPack(levels, title) {
      if (!Array.isArray(levels) || levels.length === 0) {
        showToast("Aucun niveau local", "Créez ou importez un niveau avant d’exporter un pack.", "warning");
        return;
      }
      const pack = createLevelPack(levels, { appVersion: appVersion || "2.3", title });
      downloadBlob(levelPackFilename(title), new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" }));
      showToast(
        "Pack exporté",
        `${levels.length} niveau${levels.length > 1 ? "x" : ""} et leurs solutions ont été inclus.`,
        "success",
      );
    }

    async function exportCustomLevels() {
      await ensureCustomLevelsHydrated();
      exportLevelPack(state.customLevels, "mes-niveaux");
    }

    async function exportCurrentCustomLevel() {
      await ensureCustomLevelsHydrated();
      const level = currentCustomLevel();
      if (!level) return;
      exportLevelPack([level], level.title);
    }

    async function handleLevelPackFile(file) {
      if (!file) return;
      if (state.authoring?.active || state.practice?.active) {
        $.levelPackFileInput.value = "";
        showToast(
          "Import indisponible",
          state.authoring?.active
            ? "Enregistrez ou annulez d’abord la solution experte en cours."
            : "Quittez d’abord l’entraînement en cours.",
          "warning",
        );
        return;
      }
      if (file.size > 5_000_000) {
        showToast("Pack trop volumineux", "Les packs JSON sont limités à 5 Mo.", "error");
        return;
      }
      try {
        await ensureCustomLevelsHydrated();
        const parsed = parseLevelPack(await file.text());
        const existingIds = new Set(state.levels.map((level) => level.id));
        const imported = parsed.levels.map((level) => {
          const mustRegenerate = existingIds.has(level.id);
          const safe = mustRegenerate ? sanitizeLevelDefinition(level, { regenerateId: true }) : level;
          existingIds.add(safe.id);
          return safe;
        });
        const previousCustomLevels = state.customLevels.slice();
        state.customLevels.push(...imported);
        state.levels = builtInLevels.concat(state.customLevels);
        const saved = await saveCustomLevels();
        if (!saved) {
          state.customLevels = previousCustomLevels;
          state.levels = builtInLevels.concat(state.customLevels);
          showToast(
            "Import non enregistré",
            persistErrorDetail(
              "Les niveaux du pack n’ont pas pu être enregistrés. Vérifiez l’espace de stockage disponible, puis réessayez.",
            ),
            "error",
          );
          return;
        }
        loadLevel(getLevelIndexById(imported[0].id));
        const ignored = parsed.errors.length;
        showToast(
          "Pack importé",
          `${imported.length} niveau${imported.length > 1 ? "x" : ""} ajouté${imported.length > 1 ? "s" : ""}${ignored ? ` · ${ignored} entrée${ignored > 1 ? "s" : ""} ignorée${ignored > 1 ? "s" : ""}` : ""}.`,
          ignored ? "warning" : "success",
        );
      } catch (error) {
        console.error(error);
        showToast("Import impossible", error.message || "Le pack JSON n’a pas pu être lu.", "error");
      } finally {
        $.levelPackFileInput.value = "";
      }
    }

    async function handleSvgFile(file) {
      if (!file) return;
      if (file.size > 2_000_000) {
        showToast("SVG trop volumineux", "Les imports SVG sont limités à 2 Mo.", "error");
        return;
      }

      try {
        const text = await file.text();
        const analysis = sanitizeSvg(text);
        await openWorkshop({ analysis, fileName: file.name });
      } catch (error) {
        console.error(error);
        showToast("Import impossible", error.message || "Le SVG n’a pas pu être analysé.", "error");
      } finally {
        $.fileInput.value = "";
      }
    }

    function runDialogAction(action) {
      Promise.resolve()
        .then(action)
        .catch((error) => {
          console.error(error);
          showToast("Action impossible", error?.message || "L’Atelier n’a pas pu terminer cette action.", "error");
        });
    }

    function bindWorkshopDialogEvents() {
      $.workshopPickSvgButton?.addEventListener("click", () => $.fileInput.click());
      $.workshopEmptyPickButton?.addEventListener("click", () => $.fileInput.click());
      $.workshopForm?.addEventListener("submit", (event) => {
        event.preventDefault();
        runDialogAction(() => upsertWorkshopLevel({ recordSolution: false }));
      });
      $.workshopCloseButton?.addEventListener("click", closeWorkshop);
      $.workshopCancelButton?.addEventListener("click", closeWorkshop);
      $.workshopRecordButton?.addEventListener("click", () =>
        runDialogAction(() => upsertWorkshopLevel({ recordSolution: true })),
      );
      $.workshopDeleteButton?.addEventListener("click", () => {
        const levelId = state.workshop?.editLevelId;
        if (levelId) runDialogAction(() => deleteCustomLevel(levelId));
      });
      $.workshopMarkerModeButtons.forEach((button) =>
        button.addEventListener("click", () => setWorkshopMarkerMode(button.dataset.workshopMarkerMode)),
      );
      $.workshopPreview?.addEventListener("pointerdown", handleWorkshopPreviewPointer);
      bindWorkshopConstructiveEvents();
      $.workshopReverseButton?.addEventListener("click", reverseWorkshopContour);
      $.workshopResetMarkersButton?.addEventListener("click", resetWorkshopMarkers);
      $.workshopClosed?.addEventListener("change", syncWorkshopRules);
      [
        $.workshopIdeal,
        $.workshopMax,
        $.workshopPassScore,
        $.workshopTolerance,
        $.workshopTitle,
        $.workshopSkill,
        $.workshopDescription,
        $.workshopInstruction,
        $.workshopProfile,
      ].forEach((control) => {
        control?.addEventListener("input", syncWorkshopRules);
        control?.addEventListener("change", syncWorkshopRules);
      });
      $.workshopPreviewFrame?.addEventListener("dragover", (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        $.workshopPreviewFrame.classList.add("is-drag-over");
      });
      $.workshopPreviewFrame?.addEventListener("dragleave", () =>
        $.workshopPreviewFrame.classList.remove("is-drag-over"),
      );
      $.workshopPreviewFrame?.addEventListener("drop", (event) => {
        event.preventDefault();
        $.workshopPreviewFrame.classList.remove("is-drag-over");
        const file = Array.from(event.dataTransfer?.files || []).find(
          (item) => item.type === "image/svg+xml" || /\.svg$/i.test(item.name),
        );
        if (file) runDialogAction(() => handleSvgFile(file));
        else showToast("Fichier non reconnu", "Déposez un fichier SVG dans l’atelier.", "warning");
      });
      $.workshopDialog?.addEventListener("close", () => {
        workshopOpenRequestToken += 1;
        if (!state.authoring?.active) {
          state.workshop?.constructive?.worker?.close?.();
          state.workshop = null;
        }
      });
    }

    bindWorkshopDialogEvents();
    return {
      currentCustomLevel,
      getWorkshopState,
      updateCustomLevelSection,
      updateAuthoringUi,
      authoringReady,
      cancelWorkshopConstructivePreview,
      renderWorkshopConstructiveControls,
      workshopOffsetOperands,
      setWorkshopOffsetOperand,
      setWorkshopOffsetDistance,
      previewWorkshopOffset,
      cancelWorkshopOffsetPreview,
      applyWorkshopOffsetPreview,
      setWorkshopOperands,
      setWorkshopBooleanOperation,
      previewWorkshopBoolean,
      applyWorkshopBooleanPreview,
      undoWorkshopBooleanApplication,
      syncWorkshopRules,
      bindWorkshopConstructiveEvents,
      openWorkshop,
      openWorkshopForCurrent,
      closeWorkshop,
      setWorkshopMarkerMode,
      handleWorkshopPreviewPointer,
      reverseWorkshopContour,
      resetWorkshopMarkers,
      upsertWorkshopLevel,
      startAuthoringSolution,
      saveAuthoringSolution,
      cancelAuthoring,
      deleteCustomLevel,
      exportCustomLevels,
      exportCurrentCustomLevel,
      handleLevelPackFile,
      handleSvgFile,
    };
  }

  global.BezierWorkshop = Object.freeze({ create });
})(window);
