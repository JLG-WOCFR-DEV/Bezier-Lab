(function attachRetouche(global) {
  "use strict";

  const { SVG_NS, buildSubpath, compareSampleSets, clamp } = global.BezierCore;
  const dialog = document.createElement("dialog");
  dialog.id = "retouche-dialog";
  dialog.className = "modal contour-exercise";
  dialog.setAttribute("aria-labelledby", "retouche-title");
  dialog.setAttribute("aria-describedby", "retouche-task");
  dialog.innerHTML = `
    <header><h2 id="retouche-title"></h2><button type="button" data-close aria-label="Fermer l’exercice">×</button></header>
    <p id="retouche-step" hidden></p><p id="retouche-task"></p>
    <svg viewBox="85 88 830 510" aria-label="Courbe à retoucher et ancres fixes" role="group">
      <g class="sage-veins" aria-hidden="true"><path d="M164 466 Q205 446 238 416 Q474 283 798 185 M335 363 Q376 322 401 281 M453 304 Q488 268 510 236 M364 348 Q406 347 443 351"/></g>
      <path class="retouche-target"/><g class="retouche-reference"></g><path class="sage-preview"/><path class="retouche-line"/>
      <g class="retouche-anchors"></g><g class="retouche-handles"></g>
      <g class="retouche-bend">
        <path class="bend-line"/>
        <g class="bend-guides" aria-hidden="true">
          <g><line/><circle r="4"/><rect x="-4" y="-4" width="8" height="8"/></g>
          <g><line/><circle r="4"/><rect x="-4" y="-4" width="8" height="8"/></g>
        </g>
        <circle class="bend-grip" r="5" aria-hidden="true"/>
        <path class="bend-hit" tabindex="0" role="button" aria-label="Courber le bord droit avec les flèches"/>
      </g>
    </svg>
    <p class="retouche-help">Choisissez une ancre pour afficher ses poignées. Glissez une poignée ou déplacez-la avec les flèches.</p>
    <details class="retouche-hint" hidden><summary>Indice</summary><p>Le sommet est-il au bon endroit ?</p></details>
    <p role="status"></p>
    <footer><button type="button" class="button button-quiet" data-compare aria-pressed="false">Comparer les poignées</button>
      <button type="button" class="button button-quiet" data-undo-cut hidden>Annuler le retrait</button>
      <button type="button" class="button button-primary" data-cut hidden>Retirer ce nœud</button>
      <button type="button" class="button button-secondary" data-pear hidden>Où poser les nœuds ? · Poire</button>
      <button type="button" class="button button-secondary" data-sage hidden>Un nœud de trop · Feuille de sauge</button>
      <button type="button" class="button button-secondary" data-bend hidden>Essayer le Bend Tool de Figma</button>
      <button type="button" class="button button-primary" data-check>Vérifier</button>
      <button type="button" class="button button-primary" data-next hidden></button></footer>`;
  document.body.append(dialog);
  const find = (selector) => dialog.querySelector(selector);
  const svg = find("svg");
  const compare = find("[data-compare]");
  const check = find("[data-check]");
  const next = find("[data-next]");
  const tryBend = find("[data-bend]");
  const bendHit = find(".bend-hit");
  const bendGuides = [...find(".bend-guides").children];
  const keyboardBendT = 0.3;
  const help = find(".retouche-help");
  const originalHelp = help.textContent;
  const hint = find(".retouche-hint");
  const stepLabel = find("#retouche-step");
  const status = find("[role=status]");
  // Indices des deux pointes dans le contour « suite-baleine ».
  const leftTip = 5,
    rightTip = 2;
  let level, original, drawing, selected, initialError, targetSamples, drag, lobe;

  let illustratorAttempt;
  let sixNodes = null,
    removedIndex = null;
  const cut = find("[data-cut]"),
    undoCut = find("[data-undo-cut]"),
    trySage = find("[data-sage]");
  const tryPear = find("[data-pear]");
  const preview = find(".sage-preview");

  function previewRemoval(index) {
    if (sixNodes && removedIndex === null && index !== null) {
      preview.setAttribute("d", buildSubpath(global.BezierCore.removeEditablePoint(drawing, index)));
    } else preview.removeAttribute("d");
  }

  function rightEdge(path) {
    return buildSubpath({ points: path.points.slice(rightTip, rightTip + 2) });
  }

  function renderBend() {
    const d = rightEdge(drawing);
    bendHit.setAttribute("d", d);
    find(".bend-line").setAttribute("d", d);
    const [start, end] = drawing.points.slice(rightTip, rightTip + 2);
    bendGuides.forEach((group, i) => {
      const anchor = i === 0 ? start : end;
      const handle = i === 0 ? start.out : end.in;
      const dx = handle.x - anchor.x,
        dy = handle.y - anchor.y;
      group.setAttribute("transform", `translate(${anchor.x} ${anchor.y})`);
      group.querySelector("line").setAttribute("x2", dx);
      group.querySelector("line").setAttribute("y2", dy);
      group.querySelector("circle").setAttribute("cx", dx);
      group.querySelector("circle").setAttribute("cy", dy);
    });
    const grip = global.BezierGeometryCore.splitCubic([start, start.out, end.in, end], keyboardBendT).left[3];
    find(".bend-grip").setAttribute("cx", grip.x);
    find(".bend-grip").setAttribute("cy", grip.y);
  }

  function bend(t, dx, dy) {
    global.BezierCore.bendSegment(drawing.points[rightTip], drawing.points[rightTip + 1], t, dx, dy);
  }

  function translate(anchor, dx, dy) {
    for (const point of [anchor, anchor.in, anchor.out]) {
      point.x += dx;
      point.y += dy;
    }
  }

  function element(tag, attributes) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    return el;
  }

  function guides(layer, anchor, index, reference) {
    for (const side of ["in", "out"]) {
      if (lobe === "left" && side !== "in") continue;
      const handle = anchor[side];
      const source = original.points[index];
      if (!sixNodes && source[side].x === source.x && source[side].y === source.y) continue;
      layer.append(element("line", { x1: anchor.x, y1: anchor.y, x2: handle.x, y2: handle.y }));
      const circle = element("circle", { cx: handle.x, cy: handle.y, r: reference ? 5 : 9 });
      if (!reference) {
        circle.dataset.side = side;
        circle.setAttribute("tabindex", "0");
        circle.setAttribute("role", "button");
        circle.setAttribute(
          "aria-label",
          lobe === "left"
            ? "Poignée du bord inférieur"
            : `Poignée ${side === "in" ? "entrante" : "sortante"} de l’ancre ${index + 1}`,
        );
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
    if (sixNodes && removedIndex === null) {
      previewRemoval(index);
      cut.disabled = index === null;
    } else if (index !== null) guides(layer, drawing.points[index], index, false);
  }

  function samples(path) {
    const length = path.getTotalLength();
    return Array.from({ length: 401 }, (_, i) => path.getPointAtLength((length * i) / 400));
  }

  function deviation() {
    return compareSampleSets(samples(find(".retouche-line")), targetSamples).maxError;
  }

  function renderGeometry() {
    find(".retouche-line").setAttribute("d", buildSubpath(drawing));
    if (lobe === "bend") renderBend();
    for (const dot of svg.querySelectorAll("[data-anchor]")) {
      const point = drawing.points[Number(dot.dataset.anchor)];
      dot.setAttribute("cx", point.x);
      dot.setAttribute("cy", point.y);
    }
    for (const circle of svg.querySelectorAll("[data-side]")) {
      const anchor = drawing.points[selected],
        point = anchor[circle.dataset.side];
      circle.setAttribute("cx", point.x);
      circle.setAttribute("cy", point.y);
      const line = circle.previousElementSibling;
      line.setAttribute("x1", anchor.x);
      line.setAttribute("y1", anchor.y);
      line.setAttribute("x2", point.x);
      line.setAttribute("y2", point.y);
    }
  }

  function renderAnchors() {
    const anchors = drawing.points.flatMap((point, i) => {
      if (lobe === "bend" || (lobe === "left" && i !== leftTip)) return [];
      return [
        element("circle", {
          cx: point.x,
          cy: point.y,
          r: 8,
          "data-anchor": i,
          tabindex: 0,
          role: "button",
          "aria-label": lobe === "left" ? "Pointe du lobe gauche" : `Ancre ${i + 1}`,
        }),
      ];
    });
    find(".retouche-anchors").replaceChildren(...anchors);
  }

  function begin(id, challengeLobe = null) {
    sixNodes = null;
    removedIndex = null;
    previewRemoval(null);
    svg.classList.remove("is-sage");
    svg.setAttribute("viewBox", "85 88 830 510");
    cut.hidden = undoCut.hidden = trySage.hidden = tryPear.hidden = true;
    compare.hidden = false;
    const wave = id === "vague-s";
    const levels = wave ? global.BEZIER_ACADEMY_LEVELS : global.BEZIER_SUITE_LEVELS;
    level = levels.find((item) => item.id === id);
    original = level.solution[0];
    if (challengeLobe !== "left") drawing = structuredClone(original);
    lobe = challengeLobe;
    svg.classList.toggle("is-pen", lobe === "left");
    svg.classList.toggle("is-bending", lobe === "bend");
    tryBend.hidden = true;
    drag = null;
    const index = wave ? 0 : rightTip;
    if (lobe === "left") {
      translate(drawing.points[leftTip], 55, 34);
    } else {
      const anchor = drawing.points[index];
      anchor.out.x = anchor.x + (anchor.out.x - anchor.x) * 0.18;
      anchor.out.y = anchor.y + (anchor.out.y - anchor.y) * 0.18;
    }
    find("h2").textContent = lobe ? "Un lobe à corriger" : level.title;
    stepLabel.hidden = !lobe;
    stepLabel.textContent = lobe === "left" ? "2 sur 2 · Lobe gauche" : "1 sur 2 · Lobe droit";
    find("#retouche-task").textContent = lobe
      ? "Faites coïncider le lobe avec la silhouette."
      : wave
        ? "Redonnez de l’amplitude au premier virage pour rejoindre le pointillé. Essayez d’allonger la poignée de départ dans sa direction actuelle."
        : "Un lobe a perdu de l’amplitude. Retrouvez la silhouette pointillée en gardant les ancres en place.";
    svg.setAttribute(
      "aria-label",
      lobe ? "Queue de baleine et silhouette cible en pointillé" : "Courbe à retoucher et ancres fixes",
    );
    help.textContent =
      lobe === "left"
        ? "Posez la pointe gauche et tirez pour tracer le bord inférieur. Au clavier, déplacez l’ancre puis sa poignée avec les flèches."
        : lobe
          ? "Sélectionnez une ancre pour voir ses poignées. Les ancres et les poignées se déplacent par glissement ou avec les flèches."
          : originalHelp;
    hint.hidden = !lobe;
    hint.open = false;
    hint.querySelector("p").textContent =
      lobe === "left"
        ? "Le sommet est-il au bon endroit ? Pendant la pose, maintenez Espace pour le recaler, puis relâchez la touche pour finir la poignée."
        : "Le sommet est-il au bon endroit ?";
    compare.textContent = lobe ? "Superposer les tracés" : "Comparer les poignées";
    find(".retouche-target").setAttribute("d", buildSubpath(original));
    find(".retouche-reference").replaceChildren();
    renderAnchors();
    selectAnchor(wave ? index : null);
    renderGeometry();
    compare.disabled = true;
    compare.setAttribute("aria-pressed", "false");
    check.disabled = true;
    check.hidden = false;
    next.hidden = true;
    status.textContent = "";
    targetSamples = samples(find(".retouche-target"));
    initialError = deviation();
  }

  function resetLeaf() {
    cancelDrag();
    const restoreFocus = removedIndex;
    removedIndex = null;
    drawing = structuredClone(sixNodes);
    stepLabel.textContent = "Feuille de sauge · 6 nœuds";
    help.textContent = "Survolez ou sélectionnez un nœud pour voir la feuille après son retrait.";
    status.textContent = "";
    cut.hidden = false;
    undoCut.hidden = compare.hidden = check.hidden = next.hidden = tryPear.hidden = true;
    compare.setAttribute("aria-pressed", "false");
    find(".retouche-reference").replaceChildren();
    renderAnchors();
    selectAnchor(null);
    renderGeometry();
    if (restoreFocus !== null) find(`[data-anchor="${restoreFocus}"]`).focus();
  }

  function openSage() {
    if (!dialog.open) dialog.showModal();
    level = global.BEZIER_SAGE_EXERCISE;
    original = level.solution[0];
    // Sur le bord supérieur, la courte tangente du sixième nœud crée le méplat.
    sixNodes = structuredClone(original);
    sixNodes.points[1].out = { x: 401, y: 223 };
    sixNodes.points.splice(2, 0, {
      x: 443,
      y: 237,
      in: { x: 423, y: 241 },
      out: { x: 478, y: 230 },
      linked: true,
    });
    removedIndex = lobe = drag = illustratorAttempt = null;
    svg.classList.remove("is-pen", "is-bending");
    svg.classList.add("is-sage");
    svg.setAttribute("viewBox", "130 100 740 410");
    svg.setAttribute("aria-label", "Feuille de sauge à simplifier et silhouette cible en pointillé");
    find("h2").textContent = level.title;
    find("#retouche-task").textContent = level.instruction;
    find(".retouche-target").setAttribute("d", buildSubpath(original));
    stepLabel.hidden = false;
    hint.hidden = tryBend.hidden = trySage.hidden = true;
    compare.textContent = "Superposer le tracé à six nœuds";
    resetLeaf();
    find("h2").tabIndex = -1;
    find("h2").focus({ preventScroll: true });
  }

  function removeSelected() {
    if (!sixNodes || removedIndex !== null || selected === null) return;
    removedIndex = selected;
    drawing = global.BezierCore.removeEditablePoint(drawing, selected);
    stepLabel.textContent = "Feuille de sauge · 5 nœuds";
    help.textContent = "Sélectionnez une ancre, puis ajustez ses poignées par glissement ou avec les flèches.";
    cut.hidden = true;
    undoCut.hidden = check.hidden = check.disabled = false;
    previewRemoval(null);
    renderAnchors();
    const neighbour = (removedIndex + drawing.points.length - 1) % drawing.points.length;
    selectAnchor(neighbour);
    renderGeometry();
    find(`[data-anchor="${neighbour}"]`).focus();
  }

  cut.addEventListener("click", removeSelected);
  undoCut.addEventListener("click", resetLeaf);
  tryPear.addEventListener("click", async () => {
    try {
      const pear = await global.BezierFeatures.load("pear");
      if (dialog.open && !tryPear.hidden) {
        dialog.close();
        pear.open();
      }
    } catch {
      /* Le chargeur permet de réessayer. */
    }
  });
  trySage.addEventListener("click", openSage);
  svg.addEventListener("pointerover", (event) => {
    const index = event.target.dataset.anchor;
    if (sixNodes && index !== undefined) previewRemoval(Number(index));
  });
  svg.addEventListener("pointerout", (event) => {
    if (sixNodes && event.target.hasAttribute("data-anchor")) previewRemoval(selected);
  });
  svg.addEventListener("focusin", (event) => {
    const index = event.target.dataset.anchor;
    if (sixNodes && removedIndex === null && index !== undefined) selectAnchor(Number(index));
  });

  tryBend.addEventListener("click", () => {
    illustratorAttempt = { drawing, lobe };
    begin("suite-baleine", "bend");
    stepLabel.textContent = "Figma · Bend Tool · Lobe droit";
    find("#retouche-task").textContent = "Tirez directement sur le bord droit pour lui rendre son galbe.";
    help.textContent = "Les deux ancres restent fixes. Au clavier, utilisez les flèches pour courber le segment.";
    hint.querySelector("p").textContent =
      "Saisissez le bord là où il s’écarte le plus du pointillé. Observez les deux poignées pendant le glissement.";
    compare.textContent = "Voir mon tracé Illustrator";
    bendHit.focus();
  });

  function edited() {
    trySage.hidden = tryPear.hidden = true;
    if (sixNodes) {
      compare.hidden = true;
      compare.setAttribute("aria-pressed", "false");
      find(".retouche-reference").replaceChildren();
    }
    tryBend.hidden = true;
    renderGeometry();
    compare.disabled = check.disabled = false;
    check.hidden = false;
    next.hidden = true;
    status.textContent = "";
  }

  function moveControl(point, side, x, y) {
    const control = side ? point[side] : point;
    const box = svg.viewBox.baseVal;
    const dx = clamp(x, box.x + 5, box.x + box.width - 5) - control.x;
    const dy = clamp(y, box.y + 6, box.y + box.height - 6) - control.y;
    if (Math.hypot(dx, dy) < 0.01) return;
    if (side) {
      control.x += dx;
      control.y += dy;
    } else translate(point, dx, dy);
    if (drag) {
      drag.changed = true;
      renderGeometry();
    } else edited();
  }

  function svgPosition(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }

  svg.addEventListener("click", (event) => {
    // Une activation produite par une aide technique peut arriver sans pointerdown.
    if (event.detail === 0 && event.target.hasAttribute("data-anchor"))
      selectAnchor(Number(event.target.dataset.anchor));
  });
  svg.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0) return;
    if (lobe === "bend") {
      if (event.target !== bendHit) return;
      const pos = svgPosition(event);
      const hit = global.BezierGeometryCore.closestPointOnPathData(bendHit.getAttribute("d"), pos);
      if (!hit || hit.t < 0.08 || hit.t > 0.92) return;
      event.preventDefault();
      bendHit.focus({ preventScroll: true });
      drag = { id: event.pointerId, t: hit.t, before: structuredClone(drawing), last: pos };
      svg.setPointerCapture(event.pointerId);
      return;
    }
    const side = event.target.dataset.side;
    const index = event.target.dataset.anchor;
    const pose = lobe === "left" && !side;
    if (!pose && index === undefined && !side) return;
    event.preventDefault();
    if (index !== undefined) selectAnchor(Number(index));
    if (index !== undefined && !lobe) {
      event.target.focus();
      return;
    }
    const pos = svgPosition(event);
    // La seconde pose part de la pointe et dessine le segment vers le pied.
    // Dans le chemin fermé du catalogue, ce segment est parcouru en sens inverse.
    if (pose) selectAnchor(leftTip);
    const anchor = drawing.points[selected];
    const control = side ? anchor[side] : anchor;
    drag = {
      id: event.pointerId,
      pose,
      side,
      before: structuredClone(anchor),
      last: pos,
      dx: control.x - pos.x,
      dy: control.y - pos.y,
      space: false,
    };
    if (pose) {
      translate(anchor, pos.x - anchor.x, pos.y - anchor.y);
      anchor.in = { x: pos.x, y: pos.y };
      find(`[data-anchor="${leftTip}"]`).focus({ preventScroll: true });
      renderGeometry();
    } else event.target.focus({ preventScroll: true });
    svg.setPointerCapture(event.pointerId);
  });
  function pointerMove(event) {
    if (drag?.id !== event.pointerId) return;
    const pos = svgPosition(event);
    if (lobe === "bend") {
      const dx = pos.x - drag.last.x,
        dy = pos.y - drag.last.y;
      if (!dx && !dy) return;
      bend(drag.t, dx, dy);
      drag.changed = true;
      drag.last = pos;
      renderGeometry();
      return;
    }
    const anchor = drawing.points[selected];
    if (drag.pose) {
      if (drag.space) translate(anchor, pos.x - drag.last.x, pos.y - drag.last.y);
      else {
        anchor.in.x = pos.x;
        anchor.in.y = pos.y;
      }
      renderGeometry();
    } else moveControl(anchor, drag.side, pos.x + drag.dx, pos.y + drag.dy);
    drag.last = pos;
  }
  function cancelDrag() {
    if (!drag) return;
    if (lobe === "bend") drawing = drag.before;
    else drawing.points[selected] = drag.before;
    drag = null;
    renderGeometry();
  }
  svg.addEventListener("pointermove", pointerMove);
  svg.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    pointerMove(event);
    if (drag.pose || drag.changed) edited();
    drag = null;
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    svg.addEventListener(type, (event) => {
      if (drag?.id === event.pointerId) cancelDrag();
    });
  }
  global.addEventListener("blur", cancelDrag);
  dialog.addEventListener("close", cancelDrag);
  dialog.addEventListener("keydown", (event) => {
    if (event.code === "Space" && drag?.pose) {
      event.preventDefault();
      drag.space = true;
      return;
    }
    if (drag || !svg.contains(event.target)) return;
    const index = event.target.dataset.anchor;
    if (
      sixNodes &&
      removedIndex === null &&
      index !== undefined &&
      ["Delete", "Backspace", "Enter", " "].includes(event.key)
    ) {
      event.preventDefault();
      selectAnchor(Number(index));
      if (event.key === "Delete" || event.key === "Backspace") removeSelected();
      else cut.focus();
      return;
    }
    if (index !== undefined && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      selectAnchor(Number(index));
      find("[data-side]")?.focus();
      return;
    }
    const direction = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
    const step = event.shiftKey ? 15 : 3;
    if (event.target === bendHit && direction) {
      event.preventDefault();
      bend(keyboardBendT, direction[0] * step, direction[1] * step);
      edited();
      return;
    }
    const side = event.target.dataset.side;
    if (!direction || (!side && !(lobe && index !== undefined))) return;
    event.preventDefault();
    if (index !== undefined) selectAnchor(Number(index));
    const point = drawing.points[selected];
    const control = side ? point[side] : point;
    moveControl(point, side, control.x + direction[0] * step, control.y + direction[1] * step);
  });
  dialog.addEventListener("keyup", (event) => {
    if (event.code === "Space" && drag?.pose) {
      event.preventDefault();
      drag.space = false;
    }
  });
  compare.addEventListener("click", () => {
    const visible = compare.getAttribute("aria-pressed") !== "true";
    compare.setAttribute("aria-pressed", String(visible));
    const reference = find(".retouche-reference");
    reference.replaceChildren();
    if (!visible) return;
    if (sixNodes) {
      reference.append(element("path", { d: buildSubpath(sixNodes), class: "sage-before" }));
      for (const p of sixNodes.points) reference.append(element("circle", { cx: p.x, cy: p.y, r: 8 }));
    } else if (lobe === "bend")
      reference.append(element("path", { d: rightEdge(illustratorAttempt.drawing), class: "retouche-overlay" }));
    else if (lobe) reference.append(element("path", { d: buildSubpath(original), class: "retouche-overlay" }));
    else original.points.forEach((point, i) => guides(reference, point, i, true));
  });
  check.addEventListener("click", () => {
    if (drag) return;
    if (sixNodes) {
      const passed =
        drawing.points.length === level.idealNodes &&
        global.BezierGeometryCore.pathsCoincide(buildSubpath(drawing), buildSubpath(original), { tolerance: 6 });
      status.textContent = passed
        ? "De six à cinq nœuds. Votre feuille conserve sa pointe et le galbe du bord."
        : "Le budget est atteint. Suivez le pointillé pour repérer le bord à reprendre, ou annulez le retrait.";
      if (passed) {
        tryPear.hidden = compare.hidden = compare.disabled = false;
        check.hidden = true;
        next.hidden = false;
        next.textContent = "Revenir à mon tracé";
        compare.focus();
      }
      return;
    }
    const error = lobe === "bend" ? 0 : deviation();
    const ratio = error / initialError;
    const tip = lobe === "left" ? leftTip : rightTip;
    const tipError = lobe ? global.BezierCore.distance(drawing.points[tip], original.points[tip]) : 0;
    const passed =
      lobe === "bend"
        ? global.BezierGeometryCore.pathsCoincide(rightEdge(drawing), rightEdge(original), { tolerance: 9 })
        : lobe
          ? error <= 9 && tipError <= 12
          : ratio <= 0.45;
    if (lobe === "bend") {
      status.textContent = passed
        ? "Le bord suit la silhouette. En tirant sur le segment, vous avez ajusté ses deux poignées."
        : "Un écart subsiste. Reprenez le bord à l’endroit où il s’éloigne du pointillé.";
    } else if (lobe) {
      status.textContent = passed
        ? lobe === "right"
          ? "Le sommet était en place. Allonger la poignée a rendu son galbe au bord droit."
          : "Le sommet et le bord gauche suivent la silhouette. Les deux lobes sont corrigés."
        : tipError > 12
          ? "La pointe reste décalée par rapport au pointillé."
          : "La pointe rejoint la silhouette. Regardez l’écart le long du bord.";
    } else {
      status.textContent = passed
        ? "La courbe suit le contour. Vous avez retrouvé son amplitude en gardant les ancres en place."
        : ratio < 1
          ? "La courbe se rapproche. Affinez la longueur ou la direction de la poignée."
          : "L’écart reste visible. Comparez les poignées puis essayez un autre geste.";
    }
    check.hidden = passed;
    next.hidden = !passed;
    if (passed) {
      tryBend.hidden = lobe !== "right" && lobe !== "left";
      trySage.hidden =
        level.id !== "suite-baleine" || lobe === "right" || (lobe === "bend" && illustratorAttempt.lobe === "right");
      const continueFrom = lobe === "bend" ? illustratorAttempt.lobe : lobe;
      next.textContent =
        continueFrom === "right"
          ? "Passer au lobe gauche"
          : level.id === "vague-s"
            ? "Essayer sur la Queue de baleine"
            : "Revenir à mon tracé";
      next.focus();
    }
  });
  next.addEventListener("click", () => {
    if (lobe === "bend") {
      ({ drawing, lobe } = illustratorAttempt);
      illustratorAttempt = null;
    }
    if (lobe === "right") begin("suite-baleine", "left");
    else if (level.id === "vague-s") begin("suite-baleine");
    else {
      dialog.close();
      return;
    }
    find("[data-anchor]").focus();
  });
  find("[data-close]").addEventListener("click", () => dialog.close());
  function openWhaleChallenge() {
    if (dialog.open) return;
    dialog.showModal();
    begin("suite-baleine", "right");
  }
  global.BezierRetouche = Object.freeze({
    openWhaleChallenge,
    openSage,
    open() {
      if (global.BezierLab.getCurrentLevel().id === "suite-baleine") return openWhaleChallenge();
      if (dialog.open) return;
      dialog.showModal();
      begin("vague-s");
    },
  });
})(window);
