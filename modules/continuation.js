(function attachBezierContinuation(global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const DUAL_CHALLENGES = Object.freeze([
    Object.freeze({
      id: "dual-heart",
      title: "Cœur : Bézier Game → Figma Bend",
      summary: "Observez le rythme 2 nœuds, puis pliez directement un segment au Bend Tool Figma.",
      levelId: "bg-heart",
      track: "bezier-game",
      steps: Object.freeze([
        Object.freeze({
          profile: "bezier-game",
          mode: "pen",
          label: "Étape 1 · Bézier Game",
          instruction:
            "Tracez le lobe gauche. Au creux, glissez vers le haut à gauche. À la pointe, glissez vers le bas à droite. Passez ensuite à Figma.",
        }),
        Object.freeze({
          profile: "figma",
          mode: "edit",
          label: "Étape 2 · Figma Bend Tool",
          instruction:
            "Saisissez le milieu de votre lobe et tirez vers le contour cible. Observez les poignées aux deux extrémités.",
        }),
      ]),
    }),
    Object.freeze({
      id: "dual-ring",
      title: "Anneau : Illustrator → Seau Figma",
      summary: "Comparez un tracé orienté Illustrator puis la peinture de région par cellule en mode Figma.",
      levelId: "anneau-double",
      track: "academy",
      steps: Object.freeze([
        Object.freeze({
          profile: "illustrator",
          mode: "pen",
          label: "Étape 1 · Illustrator",
          instruction:
            "Fermez le contour extérieur en profil Illustrator (essayez Espace pendant un glisser pour déplacer l’ancre).",
        }),
        Object.freeze({
          profile: "figma",
          mode: "pen",
          label: "Étape 2 · Seau Figma",
          instruction:
            "Basculez en profil Figma puis cliquez « Seau » dans la barre Focus pour prévisualiser et peindre la région.",
        }),
      ]),
    }),
    Object.freeze({
      id: "dual-affinity",
      title: "Vague en S : Sharp → Smooth → Smart",
      summary: "Comparez visuellement la morphologie des trois nœuds Affinity (□, ○, ⊙) sur une même courbe.",
      levelId: "vague-s",
      track: "academy",
      steps: Object.freeze([
        Object.freeze({
          profile: "affinity",
          mode: "pen",
          label: "Étape 1 · Poser un Sharp □",
          instruction: "Cliquez sans glisser en profil Affinity : l’ancre devient un carré Sharp (□).",
        }),
        Object.freeze({
          profile: "affinity",
          mode: "edit",
          label: "Étape 2 · Convertir Smooth ○ / Smart ⊙",
          instruction: "Sélectionnez un nœud courbe puis testez Smooth (○) et Smart (⊙) depuis la barre contextuelle.",
        }),
      ]),
    }),
    Object.freeze({
      id: "dual-curvature",
      title: "Cercle : 4 clics → Outil Courbure (Hobby)",
      summary: "Posez un losange de 4 ancres sans poignées, puis laissez la spline Hobby interpoler le cercle exact.",
      levelId: "cercle-equilibre",
      track: "academy",
      steps: Object.freeze([
        Object.freeze({
          profile: "illustrator",
          mode: "pen",
          label: "Étape 1 · 4 clics en losange",
          instruction:
            "En profil Illustrator, cliquez sans glisser sur les 4 points cardinaux du cercle puis fermez sur le départ.",
        }),
        Object.freeze({
          profile: "illustrator",
          mode: "edit",
          label: "Étape 2 · Outil Courbure (Hobby)",
          instruction:
            "Cliquez « Courbure (Hobby) » dans la barre Illustrator : les poignées du cercle se calculent depuis vos 4 ancres et restent retouchables (Ctrl/Cmd+Z pour annuler).",
        }),
      ]),
    }),
  ]);

  let extremaVisible = false;
  let activeChallenge = null;
  let challengeStep = 0;
  let heartBent = false;

  function createSvg(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function cubicAt(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    return {
      x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
      y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
    };
  }

  function solveCubicDerivativeRoots(u0, u1, u2, u3) {
    const a = u3 - 3 * u2 + 3 * u1 - u0;
    const b = u2 - 2 * u1 + u0;
    const c = u1 - u0;
    const roots = [];
    if (Math.abs(a) < 1e-9) {
      if (Math.abs(b) > 1e-9) {
        const t = -c / (2 * b);
        if (t > 0.02 && t < 0.98) roots.push(t);
      }
      return roots;
    }
    const disc = b * b - a * c;
    if (disc < 0) return roots;
    const sq = Math.sqrt(disc);
    for (const t of [(-b - sq) / a, (-b + sq) / a]) {
      if (Number.isFinite(t) && t > 0.02 && t < 0.98) roots.push(t);
    }
    return roots;
  }

  // Résolution exacte des extrema horizontaux (y'=0) et verticaux (x'=0)
  // pour enseigner la règle typographique des extrema H/V (CONT-401).
  function computeExtrema(paths) {
    const extrema = [];
    const pushUnique = (x, y, axis) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (extrema.some((item) => item.axis === axis && Math.hypot(item.x - x, item.y - y) < 8)) return;
      extrema.push({ x, y, axis });
    };
    for (const contour of paths || []) {
      const pts = contour?.points || [];
      if (pts.length < 2) continue;
      const count = contour.closed ? pts.length : pts.length - 1;
      for (let i = 0; i < pts.length; i += 1) {
        const p = pts[i];
        const handles = [p.in, p.out].filter((h) => h && Math.hypot(h.x - p.x, h.y - p.y) > 2);
        for (const h of handles) {
          const dx = Math.abs(h.x - p.x);
          const dy = Math.abs(h.y - p.y);
          if (dy <= dx * 0.06) pushUnique(p.x, p.y, "H");
          else if (dx <= dy * 0.06) pushUnique(p.x, p.y, "V");
        }
      }
      for (let i = 0; i < count; i += 1) {
        const p0 = pts[i];
        const p3 = pts[(i + 1) % pts.length];
        const p1 = p0.out || p0;
        const p2 = p3.in || p3;
        for (const t of solveCubicDerivativeRoots(p0.x, p1.x, p2.x, p3.x)) {
          const pos = cubicAt(p0, p1, p2, p3, t);
          pushUnique(pos.x, pos.y, "V");
        }
        for (const t of solveCubicDerivativeRoots(p0.y, p1.y, p2.y, p3.y)) {
          const pos = cubicAt(p0, p1, p2, p3, t);
          pushUnique(pos.x, pos.y, "H");
        }
      }
    }
    return extrema;
  }

  // Extrait les extrema H/V depuis des contours solution OU directement depuis
  // le balisage SVG cible (pour que Bézier Game et les niveaux personnalisés en profitent).
  function computeExtremaFromMarkup(markup) {
    const extrema = [];
    const pushUnique = (x, y, axis) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (extrema.some((item) => item.axis === axis && Math.hypot(item.x - x, item.y - y) < 8)) return;
      extrema.push({ x, y, axis });
    };
    const core = global.BezierCore;
    const raw = String(markup || "");
    const pathMatches = raw.matchAll(/\bd\s*=\s*"([^"]+)"/g);
    for (const match of pathMatches) {
      const subpaths = core?.splitPathData ? core.splitPathData(match[1]) : [{ d: match[1] }];
      for (const sub of subpaths) {
        const tokens = String(sub.d || "").match(/[A-Za-z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g) || [];
        let idx = 0;
        let cx = 0;
        let cy = 0;
        let sx = 0;
        let sy = 0;
        let cmd = "";
        while (idx < tokens.length) {
          if (/^[A-Za-z]$/.test(tokens[idx])) {
            cmd = tokens[idx];
            idx += 1;
            if (cmd === "Z" || cmd === "z") {
              cx = sx;
              cy = sy;
            }
            continue;
          }
          if (cmd === "M" || cmd === "L") {
            const x = Number(tokens[idx]);
            const y = Number(tokens[idx + 1]);
            idx += 2;
            if (cmd === "M") {
              sx = x;
              sy = y;
              cmd = "L";
            }
            cx = x;
            cy = y;
          } else if (cmd === "C") {
            const p0 = { x: cx, y: cy };
            const p1 = { x: Number(tokens[idx]), y: Number(tokens[idx + 1]) };
            const p2 = { x: Number(tokens[idx + 2]), y: Number(tokens[idx + 3]) };
            const p3 = { x: Number(tokens[idx + 4]), y: Number(tokens[idx + 5]) };
            idx += 6;
            for (const [anchor, handle] of [
              [p0, p1],
              [p3, p2],
            ]) {
              const dx = Math.abs(handle.x - anchor.x);
              const dy = Math.abs(handle.y - anchor.y);
              if (Math.hypot(dx, dy) > 2) {
                if (dy <= dx * 0.06) pushUnique(anchor.x, anchor.y, "H");
                else if (dx <= dy * 0.06) pushUnique(anchor.x, anchor.y, "V");
              }
            }
            for (const t of solveCubicDerivativeRoots(p0.x, p1.x, p2.x, p3.x)) {
              const pos = cubicAt(p0, p1, p2, p3, t);
              pushUnique(pos.x, pos.y, "V");
            }
            for (const t of solveCubicDerivativeRoots(p0.y, p1.y, p2.y, p3.y)) {
              const pos = cubicAt(p0, p1, p2, p3, t);
              pushUnique(pos.x, pos.y, "H");
            }
            cx = p3.x;
            cy = p3.y;
          } else if (cmd === "Q") {
            const p0 = { x: cx, y: cy };
            const q = { x: Number(tokens[idx]), y: Number(tokens[idx + 1]) };
            const p3 = { x: Number(tokens[idx + 2]), y: Number(tokens[idx + 3]) };
            idx += 4;
            const p1 = { x: p0.x + (2 / 3) * (q.x - p0.x), y: p0.y + (2 / 3) * (q.y - p0.y) };
            const p2 = { x: p3.x + (2 / 3) * (q.x - p3.x), y: p3.y + (2 / 3) * (q.y - p3.y) };
            for (const t of solveCubicDerivativeRoots(p0.x, p1.x, p2.x, p3.x)) {
              const pos = cubicAt(p0, p1, p2, p3, t);
              pushUnique(pos.x, pos.y, "V");
            }
            for (const t of solveCubicDerivativeRoots(p0.y, p1.y, p2.y, p3.y)) {
              const pos = cubicAt(p0, p1, p2, p3, t);
              pushUnique(pos.x, pos.y, "H");
            }
            cx = p3.x;
            cy = p3.y;
          } else {
            idx += 1;
          }
        }
      }
    }
    return extrema;
  }

  function computeLevelExtrema(level, fallbackPaths) {
    if (Array.isArray(level?.solution) && level.solution.length) return computeExtrema(level.solution);
    if (level?.targetMarkup) {
      const fromMarkup = computeExtremaFromMarkup(level.targetMarkup);
      if (fromMarkup.length) return fromMarkup;
    }
    return computeExtrema(fallbackPaths || []);
  }

  function ensureExtremaLayer() {
    let layer = document.getElementById("extrema-overlay-layer");
    if (layer) return layer;
    const stage = document.getElementById("game-stage");
    if (!stage) return null;
    layer = createSvg("g", {
      id: "extrema-overlay-layer",
      class: "extrema-overlay-layer",
      "aria-hidden": "true",
      "pointer-events": "none",
    });
    const anchorsLayer = document.getElementById("anchors-layer");
    if (anchorsLayer) stage.insertBefore(layer, anchorsLayer);
    else stage.append(layer);
    return layer;
  }

  function renderExtremaOverlay() {
    const layer = ensureExtremaLayer();
    const button = document.getElementById("stage-result-extrema");
    if (!layer) return { visible: false, total: 0, aligned: 0 };
    layer.replaceChildren();
    if (button) button.setAttribute("aria-pressed", String(extremaVisible));
    if (!extremaVisible) return { visible: false, total: 0, aligned: 0 };

    const lab = global.BezierLab;
    const level = lab?.getCurrentLevel?.();
    const state = lab?.getState?.();
    const extrema = computeLevelExtrema(level, state?.paths || []);
    const userAnchors = (state?.paths || []).flatMap((contour) => contour.points || []);
    const viewBox = level?.viewBox || [0, 0, 1000, 700];
    const diag = Math.hypot(viewBox[2] || 1000, viewBox[3] || 700);
    const tolerance = Math.max(18, diag * 0.032);
    const tick = Math.max(12, diag * 0.018);
    const radius = Math.max(3.5, diag * 0.005);
    let aligned = 0;

    for (const item of extrema) {
      const hit = userAnchors.some((anchor) => Math.hypot(anchor.x - item.x, anchor.y - item.y) <= tolerance);
      if (hit) aligned += 1;
      const cls = `extrema-marker is-${item.axis.toLowerCase()} ${hit ? "is-aligned" : "is-missing"}`;
      const group = createSvg("g", { class: cls });
      const line =
        item.axis === "H"
          ? createSvg("line", {
              x1: item.x - tick,
              y1: item.y,
              x2: item.x + tick,
              y2: item.y,
              class: "extrema-tangent",
            })
          : createSvg("line", {
              x1: item.x,
              y1: item.y - tick,
              x2: item.x,
              y2: item.y + tick,
              class: "extrema-tangent",
            });
      const dot = createSvg("circle", { cx: item.x, cy: item.y, r: radius, class: "extrema-dot" });
      group.append(line, dot);
      layer.append(group);
    }
    if (button) {
      button.title = extrema.length
        ? `${aligned}/${extrema.length} extrema H/V alignés sur vos ancres`
        : "Aucun extremum courbe sur cette forme";
    }
    return { visible: true, total: extrema.length, aligned };
  }

  function setExtremaVisible(visible) {
    extremaVisible = Boolean(visible);
    return renderExtremaOverlay();
  }

  function clearExtrema() {
    extremaVisible = false;
    const layer = document.getElementById("extrema-overlay-layer");
    layer?.replaceChildren();
    const button = document.getElementById("stage-result-extrema");
    if (button) button.setAttribute("aria-pressed", "false");
  }

  function ensureResultExtremaButton() {
    let button = document.getElementById("stage-result-extrema");
    if (button) return button;
    const support = document.querySelector(".stage-result-support");
    if (!support) return null;
    button = document.createElement("button");
    button.id = "stage-result-extrema";
    button.type = "button";
    button.className = "stage-result-link";
    button.textContent = "Extrema H/V";
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => setExtremaVisible(!extremaVisible));
    support.append(button);
    return button;
  }

  function editResult() {
    const lab = global.BezierLab;
    const profile = lab.getState().settings.penProfile;
    lab.invalidateScore();
    if (!lab.isAdvancedMode()) lab.setAdvancedMode(true);
    if (profile === "bezier-game") lab.setProfile("illustrator");
    lab.setMode("edit");
  }

  function syncResultUi(score) {
    const button = ensureResultExtremaButton();
    if (!button) return;
    const level = global.BezierLab?.getCurrentLevel?.();
    let edit = document.getElementById("stage-result-edit");
    if (!edit) {
      edit = document.createElement("button");
      edit.type = "button";
      edit.className = "stage-result-link";
      edit.id = "stage-result-edit";
      edit.addEventListener("click", editResult);
      button.before(edit);
    }
    edit.hidden = !level?.solution?.some((path) =>
      path.points.some((p) => p.x !== p.out?.x || p.y !== p.out?.y || p.x !== p.in?.x || p.y !== p.in?.y),
    );
    edit.textContent =
      global.BezierLab.getState().settings.penProfile === "bezier-game"
        ? "Retoucher avec Illustrator"
        : "Retoucher mon tracé";
    let exercise = document.getElementById("stage-result-retouche");
    if (!exercise) {
      exercise = document.createElement("button");
      exercise.id = "stage-result-retouche";
      exercise.type = "button";
      exercise.className = "stage-result-link";
    }
    if (level?.id === "vague-s" && document.querySelector(".stage-result-sheet.is-academy-intro")) {
      document.getElementById("stage-result-next").after(exercise);
    } else {
      edit.after(exercise);
    }
    const exerciseLevel = level?.id === "vague-s" || level?.id === "suite-baleine";
    exercise.hidden = edit.hidden || (!exerciseLevel && !score?.passed);
    exercise.textContent = level?.id === "suite-baleine" ? "Un lobe à corriger" : "Essayer sur la Vague en S";
    const hasCurves = computeLevelExtrema(level, []).length > 0;
    button.hidden = !hasCurves;
    if (!hasCurves) clearExtrema();
    else renderExtremaOverlay();
  }

  // Le cercle fournit le flanc droit et sa tangente verticale dans le vrai canevas.
  const spaceStart = { x: 614, y: 350 };
  const spaceGoal = { x: 690, y: 350 };
  const spaceExercise = {
    levelId: "cercle-equilibre",
    steps: [
      {
        id: "space-pose",
        title: "Replacer une ancre en vol",
        instruction:
          "Sur la croix, pressez et tirez vers le bas. Gardez le bouton enfoncé. Maintenez Espace et décalez l’ancre sur le cercle. Relâchez Espace, allongez la poignée vers le bas, puis lâchez le bouton.",
        key: "Espace",
        gesture: "Déplacer l’ancre pendant la pose",
      },
    ],
    conclusion:
      "Espace a déplacé l’ancre avec ses deux poignées. En relâchant la touche, vous avez pu finir la tangente depuis sa nouvelle position.",
    draw(layer) {
      const group = createSvg("g", { class: "space-pose-guides", "pointer-events": "none", "aria-hidden": "true" });
      group.append(
        createSvg("path", { d: `M ${spaceStart.x - 11} ${spaceStart.y} h 22 m -11 -11 v 22` }),
        createSvg("circle", { cx: spaceGoal.x, cy: spaceGoal.y, r: 16 }),
      );
      layer.append(group);
    },
    check(drag, p, type) {
      const distance = global.BezierCore.distance;
      if (type !== "pointerup") return "Pose interrompue. Reprenez sur la croix.";
      if (distance(drag.origin, spaceStart) > 20) return "Commencez sur la croix, légèrement à gauche du contour.";
      if (!drag.releaseGrip || drag.spaceReposition || distance(p, spaceGoal) > 16) {
        return "Gardez le bouton enfoncé et déplacez l’ancre dans le cercle avec Espace. Relâchez ensuite la touche.";
      }
      if (
        drag.releaseGrip.y - p.y < 6 ||
        p.out.y - drag.releaseGrip.y < 6 ||
        Math.abs(p.out.x - p.x) > (p.out.y - p.y) * 0.45
      ) {
        return "Tirez d’abord vers le bas. Après avoir relâché Espace, prolongez la poignée dans cette même direction avant de lâcher la souris.";
      }
      return "";
    },
  };

  function syncPracticeAction(practice) {
    let button = document.getElementById("practice-whale-button");
    const available = practice?.exercise === spaceExercise && practice.completed;
    if (available && !button) {
      button = document.createElement("button");
      button.id = "practice-whale-button";
      button.type = "button";
      button.className = "button button-primary";
      button.textContent = "Essayer sur la baleine";
      document.getElementById("practice-finish-button").before(button);
      button.addEventListener("click", async () => {
        const lab = global.BezierLab;
        try {
          const retouche = await global.BezierFeatures.load("retouche");
          if (!lab.getState().practice?.completedSteps.includes("space-pose")) return;
          lab.exitPractice();
          document.getElementById("game-stage").focus({ preventScroll: true });
          retouche.openWhaleChallenge();
        } catch {
          lab.notify("Défi indisponible", "Réessayez pour ouvrir la baleine.", "warning");
        }
      });
    }
    if (button) button.hidden = !available;
  }

  async function startSpaceExercise() {
    await global.BezierFeatures.load("curriculum");
    const lab = global.BezierLab;
    if (!lab.isAdvancedMode() || lab.getState().authoring?.active || lab.getState().practice?.active) return;
    stopDualChallenge();
    lab.startPractice("illustrator", spaceExercise);
  }

  // CONT-304 — Micro-barre contextuelle par logiciel en mode Avancé + Focus
  function ensureProfileBar() {
    let bar = document.getElementById("profile-gimmick-bar");
    if (bar) return bar;
    const dock = document.querySelector(".bottom-command-dock");
    if (!dock) return null;
    bar = document.createElement("div");
    bar.id = "profile-gimmick-bar";
    bar.className = "profile-gimmick-bar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "Commandes rapides du logiciel actif");
    const row = dock.querySelector(".bottom-command-row");
    if (row) dock.insertBefore(bar, row);
    else dock.append(bar);
    bar.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-gimmick]");
      if (!btn || btn.disabled) return;
      const lab = global.BezierLab;
      const action = btn.dataset.gimmick;
      if (action === "space")
        startSpaceExercise().catch(() =>
          lab.notify("Exercice indisponible", "Réessayez depuis le menu Aide.", "warning"),
        );
      else if (action === "affinity") lab?.setAffinityNodeKind?.(btn.dataset.value);
      else if (action === "mirror") lab?.setMirrorMode?.(btn.dataset.value);
      else if (action === "region") {
        if (lab?.getState?.().regionPaintPreview) lab.applyFigmaRegionPaint?.();
        else lab?.previewFigmaRegion?.();
      } else if (action === "rubber") {
        const current = lab?.getState?.().settings?.rubberBand !== false;
        lab?.setRubberBand?.(!current);
      } else if (action === "curvature") {
        applyCurvatureSpline("hobby").catch(() => {});
        return;
      } else if (action === "dual") {
        openDualChallengeMenu();
      }
      syncProfileBar();
      syncDualChallengeState();
    });
    return bar;
  }

  function syncProfileBar() {
    const lab = global.BezierLab;
    if (!lab) return;
    const state = lab.getState();
    const bar = ensureProfileBar();
    if (!bar) return;
    const profile = state.settings?.penProfile || "bezier-game";
    const practiceLocked = Boolean(state.practice?.active || state.authoring?.active);
    document.getElementById("space-exercise-button").disabled = practiceLocked;
    bar.dataset.profile = profile;
    const hasSelection = Boolean(state.selected);
    const hasClosed = (state.paths || []).some((item) => item.closed && item.points?.length >= 3);

    if (profile === "affinity") {
      const current = state.settings?.affinityNodeKind || "sharp";
      bar.innerHTML = [
        '<span class="gimmick-kicker">Affinity</span>',
        ...[
          ["sharp", "□ Sharp"],
          ["smooth", "○ Smooth"],
          ["smart", "⊙ Smart"],
        ].map(
          ([id, label]) =>
            `<button type="button" data-gimmick="affinity" data-value="${id}" aria-pressed="${current === id}"${hasSelection ? "" : " disabled"}>${label}</button>`,
        ),
        '<span class="gimmick-tip">= poignées égales</span>',
      ].join("");
    } else if (profile === "figma") {
      const mirror = state.settings?.figmaMirrorMode || "angle-length";
      const preview = Boolean(state.regionPaintPreview);
      bar.innerHTML = [
        '<span class="gimmick-kicker">Figma</span>',
        ...[
          ["none", "Aucun"],
          ["angle", "Angle"],
          ["angle-length", "Sym."],
        ].map(
          ([id, label]) =>
            `<button type="button" data-gimmick="mirror" data-value="${id}" aria-pressed="${mirror === id}">${label}</button>`,
        ),
        `<button type="button" data-gimmick="region" aria-pressed="${preview}"${hasClosed ? "" : " disabled"}>${preview ? "Peindre région" : "Seau région"}</button>`,
      ].join("");
    } else if (profile === "illustrator") {
      const rubber = state.settings?.rubberBand !== false;
      const canSmooth = !practiceLocked && (state.paths || []).some((item) => item.points?.length >= 3);
      bar.innerHTML = [
        '<span class="gimmick-kicker">Illustrator</span>',
        `<button type="button" data-gimmick="rubber" aria-pressed="${rubber}">Élastique · ${rubber ? "Actif" : "Coupé"}</button>`,
        `<button type="button" data-gimmick="curvature"${canSmooth ? "" : " disabled"}>Courbure (Hobby)</button>`,
        `<button type="button" data-gimmick="space"${practiceLocked ? " disabled" : ""}>Exercice Espace</button>`,
      ].join("");
    } else {
      bar.innerHTML = [
        '<span class="gimmick-kicker">Bézier Game</span>',
        '<span class="gimmick-tip">Départ &amp; fin magnétiques · objectif Par</span>',
        '<button type="button" data-gimmick="dual">Défis 2 logiciels</button>',
      ].join("");
    }
  }

  // CONT-402 — Défis comparatifs « Même forme, 2 logiciels »
  function ensureDualCard() {
    let card = document.getElementById("dual-challenge-card");
    if (card) return card;
    const frame = document.getElementById("stage-frame");
    if (!frame) return null;
    card = document.createElement("aside");
    card.id = "dual-challenge-card";
    card.className = "dual-challenge-card";
    card.hidden = true;
    card.setAttribute("aria-live", "polite");
    card.innerHTML = [
      '<div class="dual-challenge-head"><strong id="dual-challenge-title"></strong><button type="button" id="dual-challenge-close" aria-label="Quitter le défi comparatif">×</button></div>',
      '<div class="dual-challenge-tabs" id="dual-challenge-tabs"></div>',
      '<p id="dual-challenge-step-label"></p>',
      '<p id="dual-challenge-instruction"></p>',
      '<div class="dual-challenge-actions"><button type="button" class="button button-primary" id="dual-challenge-next"></button><button type="button" class="button button-quiet" id="dual-challenge-switch">Changer de défi</button></div>',
    ].join("");
    frame.append(card);
    card.querySelector("#dual-challenge-close").addEventListener("click", stopDualChallenge);
    card.querySelector("#dual-challenge-next").addEventListener("click", advanceDualChallenge);
    card.querySelector("#dual-challenge-switch").addEventListener("click", () => {
      const idx = DUAL_CHALLENGES.findIndex((item) => item.id === activeChallenge?.id);
      startDualChallenge(DUAL_CHALLENGES[(idx + 1) % DUAL_CHALLENGES.length].id);
    });
    return card;
  }

  const narrowStage = global.matchMedia("(max-width: 720px)");

  /** Étroit : la carte prend la place de la consigne, dont la caméra réserve déjà la hauteur. */
  function placeDualCard(card) {
    const host = narrowStage.matches
      ? document.querySelector(".stage-toolbar")
      : document.getElementById("stage-frame");
    if (host && card.parentNode !== host) host.append(card);
  }

  narrowStage.addEventListener("change", () => {
    const card = document.getElementById("dual-challenge-card");
    if (!card) return;
    placeDualCard(card);
    global.BezierLab?.refreshLayout?.();
  });

  function renderDualCard() {
    const card = ensureDualCard();
    if (!card) return;
    placeDualCard(card);
    document.documentElement.toggleAttribute("data-dual-challenge", Boolean(activeChallenge));
    if (!activeChallenge) {
      card.hidden = true;
      return;
    }
    const step = activeChallenge.steps[challengeStep];
    card.hidden = false;
    card.querySelector("#dual-challenge-title").textContent = activeChallenge.title;
    card.querySelector("#dual-challenge-step-label").textContent =
      `${step.label} (${challengeStep + 1}/${activeChallenge.steps.length})`;
    card.querySelector("#dual-challenge-instruction").textContent = step.instruction;
    const nextButton = card.querySelector("#dual-challenge-next");
    const isLast = challengeStep >= activeChallenge.steps.length - 1;
    nextButton.textContent = isLast
      ? "Terminer le défi"
      : `Passer à : ${activeChallenge.steps[challengeStep + 1].label}`;
    const tabs = card.querySelector("#dual-challenge-tabs");
    tabs.innerHTML = activeChallenge.steps
      .map(
        (item, idx) =>
          `<span class="${idx === challengeStep ? "is-active" : idx < challengeStep ? "is-done" : ""}">${item.label}</span>`,
      )
      .join("");
  }

  async function startDualChallenge(id = DUAL_CHALLENGES[0].id) {
    const found = DUAL_CHALLENGES.find((item) => item.id === id) || DUAL_CHALLENGES[0];
    const lab = global.BezierLab;
    if (!lab) return null;
    const session = lab.getState();
    if (session.practice?.active || session.authoring?.active) {
      lab.notify?.(
        "Défi indisponible",
        session.authoring?.active
          ? "Enregistrez ou annulez d’abord la solution experte."
          : "Quittez d’abord l’entraînement guidé.",
        "warning",
      );
      return null;
    }
    const levels = await global.BezierFeatures?.load?.("curriculum");
    if (Array.isArray(levels)) lab.registerBuiltInLevels?.(levels);
    if (!lab.isAdvancedMode()) lab.setAdvancedMode(true);
    lab.setLevelTrack?.(found.track);
    lab.loadLevel?.(found.levelId);
    activeChallenge = found;
    challengeStep = 0;
    heartBent = false;
    const first = found.steps[0];
    lab.setProfile?.(first.profile);
    if (first.mode) lab.setMode?.(first.mode);
    renderDualCard();
    syncProfileBar();
    lab.refreshLayout?.();
    return { id: found.id, step: 0, totalSteps: found.steps.length };
  }

  function advanceDualChallenge() {
    if (!activeChallenge) return null;
    const lab = global.BezierLab;
    if (activeChallenge.id === "dual-heart") {
      const state = lab.getState();
      if (state.levelId !== activeChallenge.levelId) {
        stopDualChallenge();
        return null;
      }
      const ready = challengeStep === 0 ? state.paths.some((path) => path.points.length >= 2) : heartBent;
      if (!ready) {
        document.getElementById("dual-challenge-instruction").textContent =
          challengeStep === 0
            ? "Posez les deux ancres du lobe, au creux puis à la pointe, avant de passer à Figma."
            : "Glissez le milieu du segment pour terminer le défi.";
        return null;
      }
    }
    if (challengeStep + 1 >= activeChallenge.steps.length) {
      stopDualChallenge();
      return { completed: true };
    }
    challengeStep += 1;
    const step = activeChallenge.steps[challengeStep];
    lab?.setProfile?.(step.profile);
    if (activeChallenge.id === "dual-heart") {
      if (lab.getState().activePathIndex !== null) lab.finishActivePath({ reason: "bend" });
    }
    // Un bilan ouvert masquerait les outils de l’étape suivante.
    lab?.invalidateScore?.();
    if (step.mode) lab?.setMode?.(step.mode);
    renderDualCard();
    syncProfileBar();
    return { id: activeChallenge.id, step: challengeStep };
  }

  function stopDualChallenge() {
    activeChallenge = null;
    challengeStep = 0;
    const card = document.getElementById("dual-challenge-card");
    if (card) card.hidden = true;
    document.documentElement.removeAttribute("data-dual-challenge");
    global.BezierLab?.refreshLayout?.();
  }

  function syncDualChallengeState() {
    if (activeChallenge) renderDualCard();
  }

  function openDualChallengeMenu() {
    return startDualChallenge(activeChallenge ? activeChallenge.id : DUAL_CHALLENGES[0].id);
  }

  document.addEventListener("bezier:level-loaded", () => {
    if (activeChallenge && global.BezierLab.getCurrentLevel().id !== activeChallenge.levelId) stopDualChallenge();
  });

  document.addEventListener("keydown", (event) => {
    // Sur la scène, Échap termine d’abord un tracé ou ferme le bilan : elle ne doit pas annuler le défi.
    if (event.key !== "Escape" || !activeChallenge) return;
    if (document.getElementById("dual-challenge-card")?.contains(event.target)) {
      stopDualChallenge();
      document.getElementById("game-stage")?.focus({ preventScroll: true });
    }
  });

  async function applyCurvatureSpline(solver = "hobby") {
    const lab = global.BezierLab;
    if (!lab?.smoothPathWithSpline) return false;
    const state = lab.getState();
    const paths = state.paths || [];
    let targetIndex = Number.isInteger(state.selected?.pathIndex) ? state.selected.pathIndex : paths.length - 1;
    if (!paths[targetIndex] || paths[targetIndex].points.length < 3) {
      targetIndex = paths.findIndex((item) => item.points?.length >= 3);
    }
    if (targetIndex < 0) return false;
    const targetPath = paths[targetIndex];
    await global.BezierFeatures?.load?.("course");
    const core = global.BezierCourseCore;
    if (!core) return false;
    const knots = targetPath.points.map((pt) => ({ x: pt.x, y: pt.y }));
    const segments =
      solver === "cubicc2"
        ? core.solveCubicC2(knots, { closed: Boolean(targetPath.closed) })
        : core.solveHobby(knots, { closed: Boolean(targetPath.closed) });
    const applied = lab.smoothPathWithSpline(targetIndex, segments);
    if (applied) {
      syncProfileBar();
      syncDualChallengeState();
    }
    return applied;
  }

  // Expose API publique et synchronise immédiatement la micro-barre si mode avancé actif.
  global.BezierContinuation = Object.freeze({
    DUAL_CHALLENGES,
    cubicAt,
    solveCubicDerivativeRoots,
    computeExtrema,
    setExtremaVisible,
    clearExtrema,
    syncResultUi,
    editResult,
    syncProfileBar,
    startSpaceExercise,
    applyCurvatureSpline,
    syncPracticeAction,
    startDualChallenge,
    advanceDualChallenge,
    segmentBent() {
      if (
        activeChallenge?.id === "dual-heart" &&
        challengeStep === 1 &&
        global.BezierLab.getState().settings.penProfile === "figma"
      ) {
        heartBent = true;
        document.getElementById("dual-challenge-instruction").textContent =
          "Les ancres sont restées en place. Les deux poignées ont changé pour faire passer le lobe sous votre pointeur.";
      }
    },
    stopDualChallenge,
    getDualChallengeState: () =>
      activeChallenge
        ? { id: activeChallenge.id, step: challengeStep, totalSteps: activeChallenge.steps.length }
        : null,
  });
  syncProfileBar();
})(window);
