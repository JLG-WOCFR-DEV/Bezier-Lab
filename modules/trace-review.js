(function attachTraceReview(global) {
  "use strict";

  const core = global.BezierCore,
    geometry = global.BezierGeometryCore;
  const { cubicAt, solveCubicDerivativeRoots } = global.BezierContinuation;
  const distance = core.distance;
  const copy = {
    kink: ["Petit coude", "Les deux poignées forment un léger angle. Alignez-les si vous cherchez un raccord lisse."],
    redundant: [
      "Nœud à simplifier",
      "Retirer ce point conserverait presque le même bord. Essayez la suppression en retouche, puis comparez.",
    ],
    extremum: [
      "Sommet entre deux nœuds",
      "Le trait court indique une tangente horizontale ou verticale. Y placer le point voisin peut faciliter la retouche.",
    ],
    handle: [
      "Poignée longue",
      "Cette poignée couvre une grande part du segment. Raccourcissez-la si le bord se bombe trop.",
    ],
  };

  function segment(path, i) {
    const { endIndex, control, kind } = core.classifyEditableSegment(path, i);
    const a = path.points[i],
      b = path.points[endIndex];
    const curve =
      kind === "quadratic" ? geometry.elevateQuadraticToCubic([a, control, b]) : [a, a.out || a, b.in || b, b];
    const size = distance(a, curve[1]) + distance(curve[1], curve[2]) + distance(curve[2], b);
    const flat = geometry.flattenCubic(...curve, { tolerance: Math.max(0.0001, size / 500) });
    const length = flat.reduce((sum, p, j) => sum + (j ? distance(flat[j - 1], p) : 0), 0);
    return { i, endIndex, curve, kind, length, flat };
  }

  // Comparaison locale dans les deux sens, y compris si le retrait raccorde deux courbes.
  function removable(path, prev, next) {
    if (path.closed && path.points.length <= 2) return false;
    const local = {
      points: [path.points[prev.i], path.points[next.i], path.points[next.endIndex]],
      segmentKinds: [prev.kind, next.kind],
      closed: false,
    };
    const merged = segment(core.removeEditablePoint(local, 1), 0);
    const tolerance = (prev.length + next.length) * 0.006;
    const before = [...prev.flat, ...next.flat.slice(1)];
    const near = (a, b) =>
      a.every((p) => b.some((end, i) => i > 0 && geometry.distancePointToSegment(p, b[i - 1], end) <= tolerance));
    return tolerance > 0 && near(before, merged.flat) && near(merged.flat, before);
  }

  function analyze(paths) {
    const findings = [],
      curves = [];
    paths.forEach((path, contour) => {
      const pts = path.points;
      if (pts.length < 2) return;
      const incoming = pts.map(() => []);
      const edges = Array.from({ length: pts.length - (path.closed ? 0 : 1) }, (_, i) => segment(path, i));
      for (const edge of edges) incoming[edge.endIndex].push(edge);
      const jointAngles = edges.map(({ i, curve, length }) => {
        if (incoming[i].length !== 1) return null;
        const prev = incoming[i][0];
        if (distance(curve[0], prev.curve[2]) <= prev.length * 0.01 || distance(curve[0], curve[1]) <= length * 0.01)
          return null;
        return geometry.junctionContinuity(prev.curve, curve).tangentError;
      });
      for (const edge of edges) {
        const { curve, length, i, endIndex, kind } = edge;
        const [a, h1, h2, b] = curve;
        const add = (type, index, details = {}) =>
          findings.push({ type, contour, index, point: pts[index], ...details });
        const prev = incoming[i].length === 1 ? incoming[i][0] : null;
        if (prev && prev.length > 0 && length > 0) {
          const angle = jointAngles[i];
          if (angle >= 3 && angle <= 22) {
            add("kink", i, { guides: [prev.curve[2], h1], detail: `Écart de ${Math.round(angle)}°.` });
          }
          if (removable(path, prev, edge)) add("redundant", i);
        }
        if (kind === "line" || length < 1e-8) continue;
        curves.push(edge);
        // Une poignée fait couramment un tiers du segment. Garder une marge avant de la signaler.
        if (kind === "cubic") {
          for (const [index, handle] of [
            [i, h1],
            [endIndex, h2],
          ]) {
            const ratio = distance(pts[index], handle) / length;
            if (ratio > 0.4)
              add("handle", index, {
                guides: [handle],
                detail: `${Math.round(ratio * 100)} % de la longueur du segment.`,
              });
          }
        }
        for (const axis of ["x", "y"]) {
          for (const t of solveCubicDerivativeRoots(...curve.map((p) => p[axis]))) {
            if (Math.abs(geometry.cubicSecondDerivative(curve, t)[axis]) < length * 1e-6) continue;
            const top = cubicAt(...curve, t);
            const index = distance(top, a) <= distance(top, b) ? i : endIndex;
            const gap = distance(top, pts[index]) / length;
            if (jointAngles[index] != null && jointAngles[index] <= 22 && gap > 0.035 && gap < 0.28)
              add("extremum", index, { top, axis });
          }
        }
      }
    });
    // Commencer par un raccord visible ou un retrait vérifié avant les conseils de placement.
    const priority = { kink: 0, redundant: 1, extremum: 2, handle: 3 };
    findings.sort((a, b) => priority[a.type] - priority[b.type]);
    return { findings, curves };
  }

  function comb(curves, scale) {
    const lines = [];
    for (const { curve, length } of curves) {
      const count = Math.max(3, Math.min(24, Math.round(length / (scale * 12))));
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) / count,
          p = cubicAt(...curve, t),
          v = geometry.cubicFirstDerivative(curve, t);
        const speed = Math.hypot(v.x, v.y);
        if (speed < 1e-8) continue;
        const k = geometry.signedCurvature(curve, t);
        const tooth = core.clamp(k * scale * scale * 850, -24 * scale, 24 * scale);
        lines.push(`M${p.x} ${p.y}l${(-v.y * tooth) / speed} ${(v.x * tooth) / speed}`);
      }
    }
    return lines.join(" ");
  }

  const sheet = document.getElementById("stage-result-sheet"),
    stage = document.getElementById("game-stage");
  const entry = document.getElementById("stage-result-review");
  const panel = document.createElement("section");
  panel.className = "trace-review-panel";
  panel.setAttribute("aria-label", "Diagnostic de votre tracé");
  panel.hidden = true;
  panel.innerHTML = `<div aria-live="polite" aria-atomic="true"><strong tabindex="-1"></strong><p></p></div>
    <div class="trace-review-controls"><button type="button" class="button button-quiet" data-cycle>Observation suivante</button>
    <button type="button" class="button button-quiet" data-comb aria-pressed="false">Peigne de courbure</button>
    <button type="button" class="button button-secondary" data-edit>Retoucher</button>
    <button type="button" class="button button-primary" data-back>Retour au résultat</button></div>`;
  sheet.append(panel);
  const title = panel.querySelector("strong"),
    message = panel.querySelector("p");
  const cycle = panel.querySelector("[data-cycle]"),
    toggle = panel.querySelector("[data-comb]");
  function svg(tag, attrs) {
    const el = document.createElementNS(core.SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    return el;
  }
  const layer = svg("g", { id: "trace-review-layer", "aria-hidden": true, "pointer-events": "none" });
  stage.append(layer);
  let analysis,
    index = 0,
    showComb = false;
  function paint() {
    layer.replaceChildren();
    const scale = 1 / (stage.getScreenCTM()?.a || 1);
    const f = analysis.findings[index];
    toggle.setAttribute("aria-pressed", String(showComb));
    if (showComb) layer.append(svg("path", { class: "review-comb", d: comb(analysis.curves, scale) }));
    if (!f) {
      title.textContent = "Tracé examiné";
      message.textContent = "Aucun ajustement suggéré pour ce tracé.";
    } else {
      const { x, y } = f.point;
      title.textContent = copy[f.type][0];
      const location = `Contour ${f.contour + 1}, point ${f.index + 1}.`;
      message.textContent =
        `${index + 1}/${analysis.findings.length} · ${location} ${f.detail || ""} ${copy[f.type][1]}`.replace(
          /  +/g,
          " ",
        );
      for (const p of f.guides || []) {
        layer.append(
          svg("line", { x1: x, y1: y, x2: p.x, y2: p.y }),
          svg("circle", { cx: p.x, cy: p.y, r: 3 * scale }),
        );
      }
      if (f.top) {
        const dx = f.axis === "y" ? 11 * scale : 0,
          dy = f.axis === "x" ? 11 * scale : 0;
        layer.append(svg("line", { x1: f.top.x - dx, y1: f.top.y - dy, x2: f.top.x + dx, y2: f.top.y + dy }));
      }
      layer.append(svg("circle", { cx: x, cy: y, r: 7 * scale, class: "review-point" }));
    }
    if (showComb) message.append(" Les dents s’allongent là où la courbe tourne plus serré.");
  }
  function close() {
    analysis = null;
    layer.replaceChildren();
    sheet.classList.remove("is-trace-review");
    panel.hidden = true;
  }
  function open(paths = global.BezierLab.getState().paths) {
    if (sheet.hidden || entry.hidden) return;
    analysis = analyze(paths);
    index = 0;
    showComb = false;
    cycle.hidden = analysis.findings.length < 2;
    toggle.hidden = !analysis.curves.length;
    sheet.classList.add("is-trace-review");
    panel.hidden = false;
    paint();
    title.focus({ preventScroll: true });
  }
  cycle.addEventListener("click", () => {
    index = (index + 1) % analysis.findings.length;
    paint();
  });
  toggle.addEventListener("click", () => {
    showComb = !showComb;
    paint();
  });
  function back() {
    close();
    entry.focus({ preventScroll: true });
  }
  panel.querySelector("[data-back]").addEventListener("click", back);
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      back();
    } else if (event.target === title && event.key === "Enter") {
      event.stopPropagation();
    }
  });
  panel.querySelector("[data-edit]").addEventListener("click", () => {
    global.BezierContinuation.editResult();
    stage.focus({ preventScroll: true });
  });
  global.BezierTraceReview = Object.freeze({ open, close, analyze });
})(window);
