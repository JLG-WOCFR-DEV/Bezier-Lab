(function attachRetouche(global) {
  "use strict";

  const { SVG_NS, buildSubpath, compareSampleSets, clamp } = global.BezierCore;
  const dialog = document.createElement("dialog");
  dialog.id = "retouche-dialog";
  dialog.className = "modal";
  dialog.setAttribute("aria-labelledby", "retouche-title");
  dialog.setAttribute("aria-describedby", "retouche-task");
  dialog.innerHTML = `
    <header><h2 id="retouche-title"></h2><button type="button" data-close aria-label="Fermer l’exercice">×</button></header>
    <p id="retouche-task"></p>
    <svg viewBox="85 88 830 510" aria-label="Courbe à retoucher et ancres fixes" role="group">
      <path class="retouche-target"/><g class="retouche-reference"></g><path class="retouche-line"/>
      <g class="retouche-anchors"></g><g class="retouche-handles"></g>
    </svg>
    <p class="retouche-help">Choisissez une ancre pour afficher ses poignées. Glissez une poignée ou déplacez-la avec les flèches.</p>
    <p role="status"></p>
    <footer><button type="button" class="button button-quiet" data-compare aria-pressed="false">Comparer les poignées</button>
      <button type="button" class="button button-primary" data-check>Vérifier</button>
      <button type="button" class="button button-primary" data-next hidden></button></footer>`;
  document.body.append(dialog);
  const find = (selector) => dialog.querySelector(selector);
  const svg = find("svg");
  const compare = find("[data-compare]");
  const check = find("[data-check]");
  const next = find("[data-next]");
  let level, original, drawing, selected, initialError, targetSamples, drag;

  function element(tag, attributes) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    return el;
  }

  function guides(layer, anchor, index, reference) {
    for (const side of ["in", "out"]) {
      const handle = anchor[side];
      const source = original.points[index];
      if (source[side].x === source.x && source[side].y === source.y) continue;
      layer.append(element("line", { x1: anchor.x, y1: anchor.y, x2: handle.x, y2: handle.y }));
      const circle = element("circle", { cx: handle.x, cy: handle.y, r: reference ? 5 : 9 });
      if (!reference) {
        circle.dataset.side = side;
        circle.setAttribute("tabindex", "0");
        circle.setAttribute("role", "button");
        circle.setAttribute("aria-label", `Poignée ${side === "in" ? "entrante" : "sortante"} de l’ancre ${index + 1}`);
      }
      layer.append(circle);
    }
  }

  function selectAnchor(index) {
    selected = index;
    for (const anchor of svg.querySelectorAll("[data-anchor]")) {
      anchor.setAttribute("aria-pressed", String(Number(anchor.dataset.anchor) === index));
    }
    const layer = find(".retouche-handles");
    layer.replaceChildren();
    if (index !== null) guides(layer, drawing.points[index], index, false);
  }

  function samples(path) {
    const length = path.getTotalLength();
    return Array.from({ length: 401 }, (_, i) => path.getPointAtLength(length * i / 400));
  }

  function deviation() {
    return compareSampleSets(samples(find(".retouche-line")), targetSamples).maxError;
  }

  function begin(id) {
    const wave = id === "vague-s";
    const levels = wave ? global.BEZIER_ACADEMY_LEVELS : global.BEZIER_SUITE_LEVELS;
    level = levels.find((item) => item.id === id);
    original = level.solution[0];
    drawing = structuredClone(original);
    const index = wave ? 0 : 2;
    const anchor = drawing.points[index];
    anchor.out.x = anchor.x + (anchor.out.x - anchor.x) * 0.18;
    anchor.out.y = anchor.y + (anchor.out.y - anchor.y) * 0.18;
    drag = null;
    find("h2").textContent = level.title;
    find("#retouche-task").textContent = wave
      ? "Redonnez de l’amplitude au premier virage pour rejoindre le pointillé. Essayez d’allonger la poignée de départ dans sa direction actuelle."
      : "Un lobe a perdu de l’amplitude. Retrouvez la silhouette pointillée en gardant les ancres en place.";
    find(".retouche-target").setAttribute("d", buildSubpath(original));
    find(".retouche-line").setAttribute("d", buildSubpath(drawing));
    find(".retouche-reference").replaceChildren();
    find(".retouche-anchors").replaceChildren(...drawing.points.map((point, i) =>
      element("circle", { cx: point.x, cy: point.y, r: 8, "data-anchor": i, tabindex: 0, role: "button", "aria-label": `Ancre ${i + 1}` })));
    selectAnchor(wave ? index : null);
    compare.disabled = true;
    compare.setAttribute("aria-pressed", "false");
    check.disabled = true;
    check.hidden = false;
    next.hidden = true;
    find("[role=status]").textContent = "";
    targetSamples = samples(find(".retouche-target"));
    initialError = deviation();
  }

  function moveHandle(side, x, y) {
    const p = drawing.points[selected][side];
    const nx = clamp(x, 90, 910), ny = clamp(y, 94, 592);
    if (Math.hypot(p.x - nx, p.y - ny) < 0.01) return;
    p.x = nx;
    p.y = ny;
    const circle = find(`[data-side="${side}"]`);
    circle.setAttribute("cx", nx);
    circle.setAttribute("cy", ny);
    circle.previousElementSibling.setAttribute("x2", nx);
    circle.previousElementSibling.setAttribute("y2", ny);
    find(".retouche-line").setAttribute("d", buildSubpath(drawing));
    compare.disabled = check.disabled = false;
    check.hidden = false;
    next.hidden = true;
    find("[role=status]").textContent = "";
  }

  svg.addEventListener("click", (event) => {
    if (event.target.hasAttribute("data-anchor")) selectAnchor(Number(event.target.dataset.anchor));
  });
  svg.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0 || !event.target.dataset.side) return;
    event.preventDefault();
    event.target.focus({ preventScroll: true });
    const pos = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const side = event.target.dataset.side;
    const p = drawing.points[selected][side];
    drag = { id: event.pointerId, side, dx: p.x - pos.x, dy: p.y - pos.y };
    svg.setPointerCapture(event.pointerId);
  });
  function pointerMove(event) {
    if (drag?.id !== event.pointerId) return;
    const pos = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    moveHandle(drag.side, pos.x + drag.dx, pos.y + drag.dy);
  }
  svg.addEventListener("pointermove", pointerMove);
  svg.addEventListener("pointerup", (event) => {
    pointerMove(event);
    if (drag?.id === event.pointerId) drag = null;
  });
  svg.addEventListener("lostpointercapture", (event) => {
    if (drag?.id === event.pointerId) drag = null;
  });
  svg.addEventListener("keydown", (event) => {
    const anchor = event.target.dataset.anchor;
    if (anchor !== undefined && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      selectAnchor(Number(anchor));
      find("[data-side]")?.focus();
      return;
    }
    const direction = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
    const side = event.target.dataset.side;
    if (!side || !direction) return;
    event.preventDefault();
    const step = event.shiftKey ? 15 : 3;
    const handle = drawing.points[selected][side];
    moveHandle(side, handle.x + direction[0] * step, handle.y + direction[1] * step);
  });
  compare.addEventListener("click", () => {
    const visible = compare.getAttribute("aria-pressed") !== "true";
    compare.setAttribute("aria-pressed", String(visible));
    const reference = find(".retouche-reference");
    reference.replaceChildren();
    if (visible) original.points.forEach((point, i) => guides(reference, point, i, true));
  });
  check.addEventListener("click", () => {
    const ratio = deviation() / initialError;
    const passed = ratio <= 0.45;
    find("[role=status]").textContent = passed
      ? "La courbe suit le contour. Vous avez retrouvé son amplitude en gardant les ancres en place."
      : ratio < 1 ? "La courbe se rapproche. Affinez la longueur ou la direction de la poignée."
        : "L’écart reste visible. Comparez les poignées puis essayez un autre geste.";
    check.hidden = passed;
    next.hidden = !passed;
    if (passed) {
      next.textContent = level.id === "vague-s" ? "Essayer sur la Queue de baleine" : "Revenir à mon tracé";
      next.focus();
    }
  });
  next.addEventListener("click", () => {
    if (level.id === "suite-baleine") dialog.close();
    else { begin("suite-baleine"); find("[data-anchor]").focus(); }
  });
  find("[data-close]").addEventListener("click", () => dialog.close());
  global.BezierRetouche = Object.freeze({
    open() {
      if (dialog.open) return;
      dialog.showModal();
      begin(global.BezierLab.getCurrentLevel().id === "suite-baleine" ? "suite-baleine" : "vague-s");
    },
  });
})(window);
