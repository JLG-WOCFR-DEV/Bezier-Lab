(function attachAcademyLesson(global) {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const guides = global.BezierPenCatalog.VISUAL_GUIDES;
  let session = null,
    frameId = 0,
    checkFrame = 0;
  const model = () => global.BezierPenDemoModel;
  const svg = (tag, attrs = {}) => {
    const element = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
    return element;
  };
  // L’icône est posée par la feuille de style d’après data-icon : le libellé change sans l’effacer.
  const button = (text, icon, action, id) => {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = text;
    element.dataset.icon = icon;
    if (id) element.id = id;
    element.addEventListener("click", action);
    return element;
  };

  function stop() {
    if (!session) return false;
    cancelAnimationFrame(frameId);
    cancelAnimationFrame(checkFrame);
    frameId = checkFrame = 0;
    const { layer, controls, frame, stage, describedBy, layoutObserver } = session;
    layoutObserver?.disconnect();
    layer.replaceChildren();
    controls.hidden = true;
    frame.classList.remove("is-level-demo", "is-academy-lesson");
    frame.removeAttribute("data-level-demo");
    delete document.documentElement.dataset.academyLesson;
    if (describedBy == null) stage.removeAttribute("aria-describedby");
    else stage.setAttribute("aria-describedby", describedBy);
    session = null;
    global.BezierLab?.refreshGuidance?.();
    return true;
  }

  function setCopy(title, detail) {
    if (!session) return;
    session.controls.dataset.lessonMode = session.mode;
    session.controls.dataset.lessonStep = String(session.step);
    if (session.status.textContent !== title) session.status.textContent = title;
    if (session.note.textContent !== detail) session.note.textContent = detail;
    if (session.scrub.value !== String(session.step)) session.scrub.value = String(session.step);
    session.scrub.setAttribute("aria-valuetext", session.seek.children[session.step]?.textContent || "");
    const done = session.mode === "complete" || session.finished;
    session.marks.forEach((mark, index) => {
      mark.className = done || index < session.step ? "is-done" : index === session.step ? "is-current" : "";
    });
  }

  function stepInstruction(step) {
    if (step.kind === "finish") return "Choisissez Terminer ou appuyez sur Échap, sans fermer le chemin.";
    if (step.kind === "close")
      return step.independent
        ? "Revenez au départ. Maintenez Alt pendant le glisser pour régler la seconde poignée du creux."
        : "Cliquez sur le point de départ pour fermer le contour.";
    const p = session.level.solution[step.contourIndex].points[step.pointIndex];
    if (step.independent) return "Tirez d’abord l’entrée, puis maintenez Alt sans relâcher pour orienter la sortie.";
    const d = { x: step.dragTo.x - p.x, y: step.dragTo.y - p.y };
    if (Math.hypot(d.x, d.y) < 1)
      return step.autoFinish
        ? "Cliquez sur l’arrivée : le tracé se termine automatiquement."
        : "Cliquez sur ce point sans glisser.";
    const direction =
      Math.abs(d.y) < 1
        ? d.x > 0
          ? "la droite"
          : "la gauche"
        : Math.abs(d.x) < 1
          ? d.y > 0
            ? "le bas"
            : "le haut"
          : `${d.y > 0 ? "le bas" : "le haut"} et ${d.x > 0 ? "la droite" : "la gauche"}`;
    return `Appuyez sur le point, tirez vers ${direction}, puis relâchez.${step.autoFinish ? " Le tracé se termine automatiquement à l’arrivée." : ""}`;
  }

  function render(frame, hint = false, updateCopy = true) {
    const current = session;
    if (!current) return;
    const { drawing, preview, handles, anchors, cursor, level, scale } = current;
    if (!current.group.parentNode) current.layer.append(current.group);
    current.lastFrame = frame;
    drawing.setAttribute("d", hint ? "" : frame.pathData);
    preview.setAttribute("d", hint ? "" : frame.previewData);
    cursor.style.display = hint ? "none" : "";
    cursor.setAttribute("transform", `translate(${frame.cursor.x} ${frame.cursor.y}) scale(${1 / scale})`);
    cursor.classList.toggle("is-pressed", Boolean(frame.pressed));
    const step = current.timeline.steps[current.step];
    const contourIndex = hint ? step.contourIndex : frame.contourIndex;
    const pointIndex = hint ? step.pointIndex : frame.pointIndex;
    const contour = level.solution[contourIndex];
    // Le repère « À vous » est la dernière image de la démonstration : mêmes poignées, mêmes longueurs.
    const points = frame.paths[contourIndex]?.points || [];
    const anchor = points[pointIndex];
    handles.replaceChildren();
    anchors.replaceChildren();
    if (anchor) {
      for (const side of ["in", "out"]) {
        if (
          !contour.closed &&
          ((pointIndex === 0 && side === "in") || (pointIndex === contour.points.length - 1 && side === "out"))
        )
          continue;
        const handle = anchor[side];
        if (Math.hypot(handle.x - anchor.x, handle.y - anchor.y) < 1) continue;
        handles.append(
          svg("line", { x1: anchor.x, y1: anchor.y, x2: handle.x, y2: handle.y }),
          svg("circle", { cx: handle.x, cy: handle.y, r: guides.handleRadius / scale }),
        );
      }
      if (!hint)
        frame.paths.forEach((path) =>
          path.points.forEach((point, index) => {
            anchors.append(
              svg("circle", {
                cx: point.x,
                cy: point.y,
                r: guides.waypointRadius / scale,
                class: "academy-lesson-past-node",
                style: `--node-color:var(--trace-${index % 5})`,
              }),
            );
          }),
        );
      const node = svg("g", {
        transform: `translate(${anchor.x} ${anchor.y}) scale(${1 / scale})`,
        class: "academy-lesson-active-node",
      });
      node.append(svg("circle", { r: guides.nodeRadius }), svg("text", { y: 0.5 }));
      node.lastChild.textContent = String(pointIndex + 1);
      anchors.append(node);
    }
    current.key.textContent = hint
      ? step.kind === "finish"
        ? "Échap"
        : step.independent
          ? "Alt"
          : level.pedagogy.constrainAngles && current.step > 0
            ? "Maj"
            : ""
      : frame.modifier;
    current.key.hidden = !current.key.textContent;
    if (!hint && updateCopy)
      setCopy(`Démonstration · geste ${frame.stepIndex + 1}/${current.timeline.steps.length}`, frame.label);
  }

  function awaitPractice(reason = "") {
    cancelAnimationFrame(frameId);
    frameId = 0;
    const current = session;
    if (!current) return;
    current.mode = "practice";
    current.frame.classList.remove("is-level-demo");
    current.pause.hidden = true;
    current.retry.hidden = true;
    if (document.activeElement === current.pause) current.replay.focus({ preventScroll: true });
    current.replay.textContent = "Revoir ce geste";
    const step = current.timeline.steps[current.step];
    render(model().sample(current.timeline, step.end - 0.001), true);
    const recovery = {
      anchor: "Placez le nœud près du repère ; annulez s’il est déjà posé ailleurs. ",
      incoming: "La poignée d’entrée ne suit pas encore le repère : annulez et reprenez le geste. ",
      outgoing: "La poignée de sortie ne suit pas encore le repère : annulez et reprenez le geste. ",
      count: "Un nœud en trop ? Annulez le dernier geste. ",
      close: "Le contour doit rejoindre son départ. ",
      finish: "Le tracé doit rester ouvert. ",
    };
    setCopy(
      `À vous · geste ${current.step + 1}/${current.timeline.steps.length}`,
      `${recovery[reason] || ""}${stepInstruction(step)}`,
    );
  }

  function finishPlayback() {
    const current = session;
    if (!current) return;
    if (current.guided) return awaitPractice();
    current.mode = "paused";
    current.pause.hidden = true;
    current.finished = true;
    if (document.activeElement === current.pause) current.replay.focus({ preventScroll: true });
    setCopy("À vous de tracer", "Dessinez directement sur la planche, ou revoyez d’abord un geste.");
  }

  function pausePlayback() {
    if (!session || session.mode !== "playing") return;
    cancelAnimationFrame(frameId);
    frameId = 0;
    session.mode = "paused";
    session.pause.textContent = "Reprendre";
    session.pause.dataset.icon = "play";
    setCopy(`En pause · geste ${session.step + 1}/${session.timeline.steps.length}`, session.note.textContent);
  }

  function playStep(index = session?.step || 0, single = true) {
    cancelAnimationFrame(frameId);
    const current = session;
    if (!current) return;
    current.step = Math.max(0, Math.min(index, current.timeline.steps.length - 1));
    current.shown.add(current.step);
    current.mode = "playing";
    current.frame.classList.add("is-level-demo");
    current.pause.hidden = current.reduced;
    current.retry.hidden = true;
    current.finished = false;
    current.pause.textContent = "Pause";
    current.pause.dataset.icon = "pause";
    current.replay.textContent = "Revoir ce geste";
    current.seek.value = String(current.step);
    current.elapsed = current.playStart = current.timeline.steps[current.step].start;
    current.playEnd = current.guided || single ? current.timeline.steps[current.step].end : current.timeline.duration;
    if (current.reduced) {
      render(model().sample(current.timeline, current.timeline.steps[current.step].end - 0.001));
      if (current.guided) awaitPractice();
      else {
        current.mode = "paused";
        setCopy(
          `Geste ${current.step + 1}/${current.timeline.steps.length}`,
          stepInstruction(current.timeline.steps[current.step]),
        );
      }
      return;
    }
    current.clock = performance.now() - current.elapsed;
    tick(performance.now());
  }

  function tick(now) {
    const current = session;
    if (!current || current.mode !== "playing") return;
    // A hidden tab must not silently consume the demonstration.
    if (document.hidden) {
      pausePlayback();
      return;
    }
    const end = current.playEnd;
    // L’horodatage de l’image précède parfois l’appel : sans plancher, on reverrait la fin du geste d’avant.
    current.elapsed = Math.max(current.playStart, Math.min(end, now - current.clock));
    const frame = model().sample(
      current.timeline,
      current.elapsed === end && end < current.timeline.duration ? end - 0.001 : current.elapsed,
    );
    if (!current.guided) {
      current.step = frame.stepIndex;
      current.seek.value = String(current.step);
    }
    render(frame);
    if (current.elapsed >= end) finishPlayback();
    else frameId = requestAnimationFrame(tick);
  }

  function checkPractice() {
    checkFrame = 0;
    const current = session;
    if (!current?.guided) return;
    const state = global.BezierLab.getState();
    if (state.levelId !== current.level.id || state.practice || state.authoring || state.settings.freePlay) {
      stop();
      return;
    }
    const result = model().progress(current.level, current.timeline, state.paths);
    if (result.index === current.timeline.steps.length) {
      cancelAnimationFrame(frameId);
      current.mode = "complete";
      current.step = current.timeline.steps.length - 1;
      current.seek.value = String(current.step);
      current.layer.replaceChildren();
      current.pause.hidden = true;
      current.retry.hidden = false;
      current.key.hidden = true;
      current.frame.classList.remove("is-level-demo");
      setCopy("Les gestes sont en place", "Vérifiez votre tracé, puis recommencez sans aide pour viser la maîtrise.");
      // Keep the completed lesson dormant so Undo can restore its guidance.
      // Leaving the level or choosing a result action still ends the session.
      return;
    }
    const changed = result.index !== current.step;
    const advancing = result.index > current.step && current.mode !== "complete";
    // The Alt key-up following a successful drag must not skip the next demo.
    if (!changed && current.mode === "playing") return;
    current.step = result.index;
    current.seek.value = String(current.step);
    if (advancing && !current.shown.has(current.step) && current.level.pedagogy.guidedSteps.includes(current.step))
      playStep(current.step);
    else {
      const step = current.timeline.steps[current.step];
      const hasAttempt = state.paths[step.contourIndex]?.points[step.pointIndex];
      awaitPractice(hasAttempt ? result.reason : "");
    }
  }

  function schedulePracticeCheck(event) {
    if (!session?.guided || event?.target?.closest?.(".academy-demo-controls")) return;
    if (event?.type === "pointerup" || event?.type === "pointercancel") session.pointerDown = false;
    if (session.pointerDown) return;
    if (
      event?.type === "pointerup" &&
      !event.target.closest?.("#game-stage,#undo-button,#redo-button,#stage-finish-button,.keyboard-dock-menu")
    )
      return;
    if (event?.type === "keyup" && !event.target.closest?.("#game-stage")) return;
    cancelAnimationFrame(checkFrame);
    checkFrame = requestAnimationFrame(checkPractice);
  }

  function start({ level, referenceLevel = level, contourIndex = -1, layer, frame }) {
    stop();
    const stage = document.getElementById("game-stage");
    let controls = document.getElementById("academy-demo-controls");
    if (!controls) {
      controls = document.createElement("div");
      controls.id = "academy-demo-controls";
      document.querySelector(".stage-toolbar").append(controls);
    }
    controls.className = "academy-demo-controls academy-lesson-controls";
    controls.replaceChildren();
    controls.hidden = false;
    const copy = document.createElement("div");
    copy.className = "academy-lesson-copy";
    const status = document.createElement("strong"),
      note = document.createElement("span"),
      key = document.createElement("kbd");
    status.setAttribute("role", "status");
    note.id = "academy-lesson-instruction";
    key.hidden = true;
    copy.append(status, key, note);
    const actions = document.createElement("div");
    actions.className = "academy-lesson-actions";
    const pause = button("Pause", "pause", () => {
      if (session.mode === "playing") pausePlayback();
      else {
        session.mode = "playing";
        session.clock = performance.now() - session.elapsed;
        pause.textContent = "Pause";
        pause.dataset.icon = "pause";
        tick(performance.now());
      }
    });
    const replay = button("Revoir ce geste", "replay", () => playStep());
    const seek = document.createElement("select");
    seek.setAttribute("aria-label", "Geste à revoir");
    const profile = global.BezierLab.getState().settings.penProfile || "bezier-game";
    const timeline = model().build(level, {
      autoFinishOnArrival:
        profile === "bezier-game" &&
        (level.pedagogy.autoFinishOnArrival === true || global.BezierLab.getState().settings.guidedAutoFinish === true),
    });
    timeline.steps.forEach((step, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${index + 1}. ${step.kind === "node" ? `Point ${step.pointIndex + 1}` : step.kind === "close" ? "Fermer" : "Terminer"}${level.solution.length > 1 ? ` · contour ${step.contourIndex + 1}` : ""}`;
      seek.append(option);
    });
    seek.addEventListener("change", () => playStep(Number(seek.value)));
    // During guided practice, replay only the current gesture: skipping an
    // instruction must never masquerade as a successfully completed gesture.
    const guided = Array.isArray(level.pedagogy.guidedSteps);
    seek.hidden = guided;
    // Au doigt, la barre de progression remplace la liste : on y touche ou glisse jusqu’au geste voulu.
    const scrub = document.createElement("input");
    scrub.type = "range";
    scrub.className = "academy-lesson-scrub";
    scrub.min = "0";
    scrub.max = String(timeline.steps.length - 1);
    scrub.value = "0";
    scrub.setAttribute("aria-label", "Avancer jusqu’au geste");
    scrub.setAttribute("style", `--steps:${timeline.steps.length}`);
    scrub.hidden = guided || timeline.steps.length < 2;
    scrub.addEventListener("input", () => playStep(Number(scrub.value)));
    const dismiss = button(
      guided ? "Sans guidage" : "Dessiner",
      guided ? "unguided" : "pen",
      () => {
        stop();
        stage.focus({ preventScroll: true });
      },
      "academy-demo-dismiss",
    );
    const retry = button("Recommencer sans aide", "retry", () => {
      stop();
      global.BezierLab.restartLevel({ unaided: true });
    });
    actions.append(pause, replay, seek, dismiss, retry);
    if (referenceLevel.solution.length > 1) {
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Contour de démonstration");
      ["Vue d’ensemble", ...referenceLevel.solution.map((_, index) => `Contour ${index + 1}`)].forEach(
        (title, index) => {
          const option = document.createElement("option");
          option.value = String(index - 1);
          option.textContent = title;
          select.append(option);
        },
      );
      select.value = String(contourIndex);
      select.addEventListener("change", () => {
        global.BezierLevelDemo.start({ force: true, contourIndex: Number(select.value) });
        document.querySelector('[aria-label="Contour de démonstration"]')?.focus({ preventScroll: true });
      });
      actions.prepend(select);
    }
    // Une barre par geste : la position se lit d’un coup d’œil, le texte la dit aux lecteurs d’écran.
    const progress = document.createElement("div");
    progress.className = "academy-lesson-progress";
    progress.setAttribute("aria-hidden", "true");
    const marks = timeline.steps.map(() => document.createElement("i"));
    // Un espace plus large sépare les contours.
    timeline.steps.forEach((step, index) => {
      if (index && step.contourIndex !== timeline.steps[index - 1].contourIndex) marks[index].dataset.contour = "";
    });
    progress.append(...marks);
    controls.append(progress, copy, scrub, actions);
    frame.classList.add("is-academy-lesson");
    frame.dataset.levelDemo = level.id;
    document.documentElement.dataset.academyLesson = "true";
    const describedBy = stage.getAttribute("aria-describedby");
    stage.setAttribute("aria-describedby", [describedBy, note.id].filter(Boolean).join(" "));
    const group = svg("g", { class: "academy-lesson-drawing", "aria-hidden": "true" });
    const drawing = svg("path", { class: "academy-lesson-path" });
    const preview = svg("path", { class: "academy-lesson-preview" });
    const handles = svg("g", { class: "academy-lesson-handles" });
    const anchors = svg("g");
    const cursor = svg("g", { class: "academy-lesson-cursor" });
    const pen = getComputedStyle(document.documentElement).getPropertyValue("--pen-tool-cursor").trim();
    const href = pen.startsWith("url(") ? pen.slice(4, -1).replace(/^["']|["']$/g, "") : "";
    // Même canevas que le curseur natif ; la pointe (1, 1) coïncide avec le geste.
    cursor.append(
      svg("circle", { r: guides.pressRadius }),
      svg("image", { x: -1, y: -1, width: 16, height: 16, preserveAspectRatio: "xMidYMid meet", href }),
    );
    group.append(drawing, preview, handles, anchors, cursor);
    layer.replaceChildren(group);
    // Reserve every position used during the whole gesture, including the
    // reflected handle under the pointer. Never reframe between two nodes.
    const framingPoints = timeline.phases.flatMap((phase) => [
      phase.from,
      phase.to,
      ...phase.after.flatMap((path) => path.points.flatMap((point) => [point, point.in, point.out])),
    ]);
    const xs = framingPoints.map((point) => point.x),
      ys = framingPoints.map((point) => point.y);
    const framingBounds = {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
    };
    session = {
      level,
      layer,
      frame,
      stage,
      describedBy,
      controls,
      status,
      note,
      key,
      marks,
      finished: false,
      pause,
      replay,
      seek,
      scrub,
      retry,
      framingBounds,
      timeline,
      guided,
      shown: new Set(),
      group,
      drawing,
      preview,
      handles,
      anchors,
      cursor,
      scale: stage.getScreenCTM()?.a || 1,
      reduced: global.matchMedia("(prefers-reduced-motion: reduce)").matches,
      step: 0,
    };
    pause.hidden = session.reduced;
    retry.hidden = true;
    global.BezierLab?.refreshGuidance?.();
    // Reserve the longest instruction before fitting, so changing gestures or
    // hiding Pause cannot change the camera after the demonstration.
    status.textContent = `Démonstration · geste ${timeline.steps.length}/${timeline.steps.length}`;
    key.textContent = level.pedagogy.constrainAngles ? "Maj" : "Alt";
    key.hidden = !level.pedagogy.constrainAngles && !timeline.steps.some((step) => step.independent);
    const instructions = timeline.steps.map(stepInstruction);
    for (const instruction of instructions) {
      note.textContent = instruction;
      copy.style.minHeight = `${Math.max(copy.offsetHeight, Number.parseFloat(copy.style.minHeight) || 0)}px`;
    }
    actions.style.minHeight = `${actions.offsetHeight}px`;
    actions.style.minWidth = `${actions.offsetWidth}px`;
    playStep(0, false);
    // Fit after the real instruction and visible actions have their height,
    // otherwise the initial target can slip underneath the mobile lesson.
    global.BezierLab.fit();
    refreshViewport();
    if (typeof global.ResizeObserver === "function") {
      let width = controls.getBoundingClientRect().width;
      session.layoutObserver = new global.ResizeObserver(() => {
        const nextWidth = controls.getBoundingClientRect().width;
        if (session && session.mode !== "complete" && Math.abs(nextWidth - width) > 1) {
          width = nextWidth;
          global.BezierLab.refreshLayout?.();
        }
      });
      session.layoutObserver.observe(controls);
    }
    return {
      levelId: level.id,
      kind: level.demo,
      points: level.solution.reduce((sum, contour) => sum + contour.points.length, 0),
      contours: level.solution.length,
      startPoint: 1,
      gestures: timeline.steps.length,
      reducedMotion: session.reduced,
      guided,
    };
  }

  function onInput(event) {
    if (!session || event.target.closest?.(".academy-demo-controls")) return;
    // Replacing a decorative SVG marker during a gesture may retarget click to
    // the frame. That click still belongs to the drawing, not to dismissing help.
    if (event.type === "click" && session.stageGesture) {
      session.stageGesture = false;
      return;
    }
    if (
      event.target.closest?.(
        "#stage-levels-button,#stage-level-picker,#stage-waypoints-button,#stage-help-button,#stage-help-menu,#zoom-in-button,#zoom-out-button,#zoom-fit-button,#stage-result-details,#stage-result-replay",
      )
    )
      return;
    if (session.guided && event.target.closest?.("#game-stage")) {
      if (event.type === "pointerdown") {
        session.pointerDown = true;
        session.stageGesture = true;
      }
      if (event.type === "pointerdown" && ["playing", "paused"].includes(session.mode)) awaitPractice();
      return;
    }
    // Restore the header after a control's click target has been resolved.
    // Restoring it during pointerdown can move the button before pointerup.
    if (event.type === "pointerdown" && event.target.closest?.("button,a,input,select,summary,[role='button']")) return;
    if (event.type === "pointerdown" && event.target.closest?.("#game-stage")) stop();
    else if (
      ["pointerdown", "click"].includes(event.type) &&
      !event.target.closest?.("#undo-button,#redo-button,#stage-finish-button,.keyboard-dock-menu")
    )
      stop();
  }

  document.addEventListener("click", onInput, true);
  document.addEventListener("pointerup", schedulePracticeCheck);
  document.addEventListener("pointercancel", schedulePracticeCheck);
  document.addEventListener("keyup", schedulePracticeCheck);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    // requestAnimationFrame may be suspended before its callback can observe
    // document.hidden. Stop the clock in this event, not only in tick().
    pausePlayback();
    if (session) session.pointerDown = false;
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest?.("#undo-button,#redo-button,#stage-finish-button")) schedulePracticeCheck(event);
  });
  function refreshViewport() {
    if (!session || session.mode === "complete") return;
    session.scale = session.stage.getScreenCTM()?.a || 1;
    if (session.lastFrame) render(session.lastFrame, session.mode === "practice", false);
  }
  global.addEventListener("resize", refreshViewport);
  global.BezierAcademyLesson = Object.freeze({
    start,
    stop,
    onInput,
    refreshViewport,
    isActive: () => Boolean(session),
    getFramingBounds: (levelId) =>
      session && (!levelId || session.level.id === levelId) ? { ...session.framingBounds } : null,
    autoFinishOnArrival: (levelId) =>
      session?.guided === true &&
      session.level.id === levelId &&
      session.timeline.steps.some((step) => step.autoFinish),
  });
})(window);
