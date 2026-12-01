(function attachPear(global) {
  "use strict";

  const { SVG_NS, buildSubpath, clamp } = global.BezierCore;
  const limit = 5;
  const target =
    "M201 74 C230 48 222 112 244 148 C260 176 297 208 286 251 C263 341 69 333 75 235 C78 186 130 166 148 121 C166 76 161 49 201 74 Z";
  const dialog = document.createElement("dialog");
  dialog.id = "pear-dialog";
  dialog.className = "modal contour-exercise";
  dialog.setAttribute("aria-labelledby", "pear-title");
  dialog.setAttribute("aria-describedby", "pear-task");
  dialog.innerHTML = `
    <header><h2 id="pear-title" tabindex="-1">Où poser les nœuds ?</h2><button type="button" data-close aria-label="Fermer l’exercice">×</button></header>
    <p id="pear-task"></p>
    <svg viewBox="0 0 360 360" role="group" aria-label="Poire à tracer" aria-describedby="pear-help" tabindex="0">
      <path class="pear-stem" d="M200 74 Q205 53 219 44" aria-hidden="true"/>
      <path class="pear-target" d="${target}"/>
      <path class="retouche-line"/>
      <g class="pear-before" aria-hidden="true"></g>
      <g class="retouche-handles"></g><g class="retouche-anchors"></g>
      <path class="pear-cursor" d="M-7 0H7 M0 -7V7" aria-hidden="true"/>
    </svg>
    <p id="pear-help" class="retouche-help"></p><p role="status"></p>
    <footer><button class="button button-quiet" data-remove>Retirer ce point</button>
      <button class="button button-secondary" data-retry>Recommencer</button>
      <button class="button button-primary" data-action></button></footer>`;
  document.body.append(dialog);
  const find = (selector) => dialog.querySelector(selector);
  const svg = find("svg"),
    line = find(".retouche-line"),
    anchors = find(".retouche-anchors");
  const handles = find(".retouche-handles"),
    overlay = find(".pear-before"),
    cursorMark = find(".pear-cursor");
  const task = find("#pear-task"),
    help = find("#pear-help"),
    status = find("[role=status]");
  const action = find("[data-action]"),
    remove = find("[data-remove]"),
    retry = find("[data-retry]");
  let points, firstPlacement, phase, selected, drag, cursor;

  function element(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    return el;
  }

  function position(circle, point) {
    circle.setAttribute("cx", point.x);
    circle.setAttribute("cy", point.y);
  }

  function paint() {
    line.setAttribute("d", buildSubpath({ points, closed: points.length === limit }));
    for (const dot of anchors.children) {
      const i = Number(dot.dataset.anchor);
      position(dot, points[i]);
      dot.setAttribute("aria-pressed", String(i === selected));
    }
    if (phase === "trace") {
      const anchor = points[selected];
      for (const dot of handles.querySelectorAll("[data-side]")) {
        const end = anchor[dot.dataset.side],
          guide = dot.previousElementSibling;
        position(dot, end);
        for (const axis of ["x", "y"]) {
          guide.setAttribute(axis + "1", anchor[axis]);
          guide.setAttribute(axis + "2", end[axis]);
        }
      }
    }
    remove.disabled = selected === null;
    action.disabled = points.length < limit;
  }

  function select(index) {
    if (selected === index && handles.childElementCount) return;
    selected = index;
    handles.replaceChildren();
    if (phase === "trace") {
      for (const side of ["in", "out"]) {
        handles.append(
          element("line", {}),
          element("circle", {
            r: 4,
            tabindex: 0,
            role: "button",
            "data-side": side,
            "aria-label": `Poignée ${side === "in" ? "entrante" : "sortante"} du point ${index + 1}`,
          }),
        );
      }
    }
    paint();
  }

  function renderAnchors() {
    anchors.replaceChildren(
      ...points.map((p, i) =>
        element("circle", {
          r: 4.5,
          "data-anchor": i,
          ...(phase === "done" ? {} : { tabindex: 0, role: "button", "aria-label": `Point ${i + 1}` }),
        }),
      ),
    );
    paint();
  }

  function count() {
    status.textContent = `${points.length} / ${limit} points posés`;
  }

  function reset() {
    phase = dialog.dataset.phase = "place";
    points = [];
    firstPlacement = [];
    selected = drag = null;
    cursor = { x: 180, y: 180 };
    cursorMark.style.display = "none";
    overlay.replaceChildren();
    handles.replaceChildren();
    task.textContent = "Où poserais-tu cinq points pour dessiner cette poire ?";
    help.textContent =
      "Fais le tour du fruit dans un sens ou dans l’autre. Glisse un point pour le replacer. Au clavier, déplace le repère avec les flèches et pose un point avec Entrée.";
    remove.hidden = false;
    retry.hidden = true;
    action.textContent = "Afficher les poignées";
    renderAnchors();
    count();
    find("h2").focus({ preventScroll: true });
  }

  function place(point) {
    if (points.length >= limit) return;
    points.push({ ...point });
    selected = points.length - 1;
    renderAnchors();
    count();
  }

  function removeSelected() {
    if (phase !== "place" || selected === null) return;
    points.splice(selected, 1);
    selected = points.length ? Math.min(selected, points.length - 1) : null;
    renderAnchors();
    count();
    (anchors.children[selected] || svg).focus();
  }

  function startTrace() {
    firstPlacement = points.map(({ x, y }) => ({ x, y }));
    // Amorcer les tangentes depuis les seuls voisins choisis par le joueur.
    points.forEach((p, i) => {
      const prev = points[(i + limit - 1) % limit],
        next = points[(i + 1) % limit];
      const dx = (next.x - prev.x) / 6,
        dy = (next.y - prev.y) / 6;
      p.in = { x: clamp(p.x - dx, 0, 360), y: clamp(p.y - dy, 0, 360) };
      p.out = { x: clamp(p.x + dx, 0, 360), y: clamp(p.y + dy, 0, 360) };
    });
    phase = dialog.dataset.phase = "trace";
    task.textContent = "Ajuste tes cinq points et leurs poignées pour suivre le contour en pointillé.";
    help.textContent =
      "Choisis un point pour voir ses deux poignées. Glisse le point ou une poignée. Au clavier, Entrée sur un point donne accès aux poignées. Les flèches déplacent, Maj agrandit le pas.";
    status.textContent = "";
    remove.hidden = true;
    retry.hidden = false;
    action.textContent = "Vérifier le contour";
    cursorMark.style.display = "none";
    select(selected);
    anchors.children[selected].focus();
  }

  function checkTrace() {
    if (!global.BezierGeometryCore.pathsCoincide(line.getAttribute("d"), target, { tolerance: 6 })) {
      status.textContent =
        "Un bord s’écarte encore du pointillé. Si ton point touche déjà le contour, essaie d’allonger ou de tourner sa poignée.";
      return;
    }
    phase = dialog.dataset.phase = "done";
    handles.replaceChildren();
    selected = null;
    renderAnchors();
    firstPlacement.forEach((p, i) => {
      overlay.append(
        element("line", { x1: p.x, y1: p.y, x2: points[i].x, y2: points[i].y }),
        element("circle", { cx: p.x, cy: p.y, r: 7.5 }),
      );
    });
    task.textContent = "Ta poire suit le modèle avec cinq nœuds.";
    help.textContent =
      "Les cercles vides montrent tes premières positions. Les points pleins montrent ton placement final. Où les poignées ont-elles suffi ?";
    status.textContent = "Contour réussi.";
    action.textContent = "Revenir à mon tracé";
    action.focus();
  }

  function pointerPoint(event) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return { x: clamp(p.x, 0, 360), y: clamp(p.y, 0, 360) };
  }

  function move(index, side, dest) {
    const p = points[index],
      origin = side ? p[side] : p;
    const dx = clamp(dest.x, 0, 360) - origin.x,
      dy = clamp(dest.y, 0, 360) - origin.y;
    const moving = !side && p.in ? [p, p.in, p.out] : [origin];
    for (const point of moving) {
      point.x += dx;
      point.y += dy;
    }
    if (!drag && phase === "trace") status.textContent = "";
    paint();
  }

  svg.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0 || phase === "done") return;
    const dot = event.target.closest("[data-anchor],[data-side]");
    if (!dot && (phase !== "place" || points.length >= limit)) return;
    const start = pointerPoint(event);
    cursorMark.style.display = "none";
    const added = !dot;
    const previous = selected;
    if (added) place(start);
    else if (!dot.dataset.side) select(Number(dot.dataset.anchor));
    const side = dot?.dataset.side,
      anchor = points[selected];
    const origin = side ? anchor[side] : anchor;
    drag = {
      id: event.pointerId,
      start,
      origin: { x: origin.x, y: origin.y },
      initial: structuredClone(anchor),
      index: selected,
      side,
      added,
      previous,
    };
    (dot || anchors.children[selected]).focus({ preventScroll: true });
    svg.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  function dragTo(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const p = pointerPoint(event);
    move(drag.index, drag.side, { x: drag.origin.x + p.x - drag.start.x, y: drag.origin.y + p.y - drag.start.y });
  }
  svg.addEventListener("pointermove", dragTo);
  svg.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    dragTo(event);
    drag = null;
    if (phase === "trace") status.textContent = "";
  });
  function cancel() {
    if (!drag) return;
    if (drag.added) {
      points.pop();
      selected = drag.previous;
      count();
    } else points[drag.index] = drag.initial;
    drag = null;
    renderAnchors();
  }
  for (const type of ["pointercancel", "lostpointercapture"])
    svg.addEventListener(type, (event) => {
      if (drag?.id === event.pointerId) cancel();
    });
  global.addEventListener("blur", cancel);
  svg.addEventListener("focusin", (event) => {
    if (phase === "done") return;
    if (event.target.hasAttribute("data-anchor")) select(Number(event.target.dataset.anchor));
    if (event.target === svg && phase === "place" && svg.matches(":focus-visible")) showCursor();
  });
  function showCursor() {
    cursorMark.style.display = "inline";
    cursorMark.setAttribute("transform", `translate(${cursor.x} ${cursor.y})`);
  }
  svg.addEventListener("focusout", () => {
    cursorMark.style.display = "none";
  });
  svg.addEventListener("keydown", (event) => {
    if (drag || phase === "done") return;
    const onCanvas = event.target === svg;
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (onCanvas && phase === "place" && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      if (!event.repeat) place(cursor);
    } else if (phase === "trace" && event.target.hasAttribute("data-anchor") && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      handles.querySelector("[data-side]").focus();
    } else if (!onCanvas && ["Backspace", "Delete"].includes(event.key) && phase === "place") {
      event.preventDefault();
      removeSelected();
    } else if (arrows[event.key] && (!onCanvas || phase === "place")) {
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      const side = event.target.dataset.side;
      const p = onCanvas ? cursor : side ? points[selected][side] : points[selected];
      const [dx, dy] = arrows[event.key];
      const dest = { x: clamp(p.x + dx * step, 0, 360), y: clamp(p.y + dy * step, 0, 360) };
      if (onCanvas) {
        cursor = dest;
        showCursor();
      } else move(selected, side, dest);
    }
  });

  remove.addEventListener("click", removeSelected);
  retry.addEventListener("click", reset);
  action.addEventListener("click", () => {
    if (drag) return;
    if (phase === "place") startTrace();
    else if (phase === "trace") checkTrace();
    else dialog.close();
  });
  find("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", cancel);
  global.BezierPear = Object.freeze({
    open() {
      if (dialog.open) return;
      dialog.showModal();
      reset();
    },
  });
})(window);
