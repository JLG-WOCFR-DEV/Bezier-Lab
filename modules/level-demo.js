(function attachBezierLevelDemo(global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const TIMING = Object.freeze({ lead: 560, click: 220, drag: 460, release: 120, move: 620 });
  let active = null;
  let timer = 0;
  let animationFrame = 0;
  let listObserver = null;
  let nodeCounterObserver = null;
  let nodeCalloutTimer = 0;
  let nodeCallout = null;
  let lastNodeCount = 0;
  let finishObserver = null;

  function tutorialLevels() {
    return Array.from(global.BEZIER_BUILTIN_LEVELS || []).filter((level) => level.tutorial === true);
  }

  function challengeLevels() {
    return Array.from(global.BEZIER_BUILTIN_LEVELS || []).filter((level) => level.tutorial !== true);
  }

  function trackDivider(label, detail, kind) {
    const item = document.createElement("li");
    item.className = `level-track-divider is-${kind}`;
    item.setAttribute("aria-label", `${label}, ${detail}`);
    const title = document.createElement("strong");
    title.textContent = label;
    const count = document.createElement("span");
    count.textContent = detail;
    item.append(title, count);
    return item;
  }

  function decorateLevelList(list) {
    if (!list || list.querySelector(".level-track-divider")) return;
    const levels = Array.from(global.BEZIER_BUILTIN_LEVELS || []);
    const items = Array.from(list.children);
    let challengeDividerAdded = false;
    for (const item of items) {
      const button = item.querySelector("[data-level-index]");
      const level = levels[Number(button?.dataset.levelIndex)];
      if (!button || !level) continue;
      const tutorial = level.tutorial === true;
      button.classList.toggle("is-tutorial-stage", tutorial);
      button.classList.toggle("is-challenge-stage", !tutorial);
      if (tutorial && item === items[0]) {
        item.before(trackDivider("Tutoriels guidés", `${tutorialLevels().length} étapes`, "tutorial"));
      } else if (!tutorial && !challengeDividerAdded) {
        item.before(trackDivider("Défis", `${challengeLevels().length} exercices`, "challenge"));
        challengeDividerAdded = true;
      }
    }
  }

  function decorateLevelLists() {
    decorateLevelList(document.getElementById("level-list"));
  }

  function installListObserver() {
    if (listObserver) return;
    const lists = [document.getElementById("level-list")].filter(Boolean);
    // Un MutationObserver est une alerte du navigateur : il nous prévient
    // quand l'application reconstruit une liste, afin de remettre les séparateurs.
    listObserver = new MutationObserver(() => decorateLevelLists());
    lists.forEach((list) => listObserver.observe(list, { childList: true }));
  }

  function installSkipButton() {
    const existing = document.getElementById("skip-tutorial-stages");
    if (existing) return existing;
    const slot = document.getElementById("stage-tutorial-slot");
    if (!slot) return null;
    const button = document.createElement("button");
    button.id = "skip-tutorial-stages";
    button.type = "button";
    button.className = "stage-tutorial-skip";
    button.innerHTML = '<span class="stage-tutorial-skip-full">Passer les tutoriels</span><span class="stage-tutorial-skip-short">Passer</span><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m7 4 6 6-6 6"></path></svg>';
    button.setAttribute("aria-label", "Passer les tutoriels et commencer le premier défi");
    button.addEventListener("click", () => {
      const firstChallenge = challengeLevels()[0];
      if (!firstChallenge) return;
      global.BezierLab?.loadLevel?.(firstChallenge.id);
      global.BezierLab?.notify?.("Tutoriels passés", `Premier défi : ${firstChallenge.title}.`, "info");
    });
    slot.appendChild(button);
    return button;
  }

  function editableNodeCount(state) {
    return (state?.paths || []).reduce((sum, path) => sum + (path.points?.length || 0), 0);
  }

  function installNodeCallout(frame) {
    if (nodeCallout) return nodeCallout;
    const callout = document.createElement("div");
    callout.className = "node-remaining-callout";
    callout.hidden = true;
    callout.setAttribute("aria-hidden", "true");
    callout.append(document.createElement("strong"), document.createElement("span"));
    frame.appendChild(callout);
    nodeCallout = callout;
    return callout;
  }

  function showNodeCallout(state, remaining, persist) {
    const selected = state?.selected;
    const lastPath = (state?.paths || []).at(-1);
    const anchor = state?.paths?.[selected?.pathIndex]?.points?.[selected?.pointIndex]
      || lastPath?.points?.[0];
    const stage = document.getElementById("game-stage");
    const frame = document.getElementById("stage-frame");
    if (!anchor || !stage || !frame) return;
    const screenPoint = stage.createSVGPoint();
    screenPoint.x = anchor.x;
    screenPoint.y = anchor.y;
    const screen = screenPoint.matrixTransform(stage.getScreenCTM());
    const bounds = frame.getBoundingClientRect();
    const callout = installNodeCallout(frame);
    const localX = Math.max(80, Math.min(bounds.width - 80, screen.x - bounds.left));
    const above = screen.y - bounds.top - 38;
    const localY = above < 24 ? screen.y - bounds.top + 42 : above;
    callout.style.left = `${localX}px`;
    callout.style.top = `${Math.max(24, Math.min(bounds.height - 24, localY))}px`;
    callout.querySelector("strong").textContent = String(remaining);
    const plural = remaining !== 1;
    callout.querySelector("span").textContent = `nœud${plural ? "s" : ""} restant${plural ? "s" : ""}`;
    callout.hidden = false;
    callout.classList.toggle("is-challenge", persist);
    callout.classList.remove("is-visible");
    // Lire la largeur demande au navigateur d'appliquer l'état précédent ;
    // l'ajout de la classe peut alors rejouer proprement la courte animation.
    void callout.offsetWidth;
    callout.classList.add("is-visible");
    global.clearTimeout(nodeCalloutTimer);
    if (persist) return;
    nodeCalloutTimer = global.setTimeout(() => {
      callout.hidden = true;
      callout.classList.remove("is-visible");
    }, 1450);
  }

  function remainingFromCounter() {
    const text = document.getElementById("stage-node-counter")?.textContent?.trim() || "";
    if (text.startsWith("Budget")) return 0;
    const remaining = Number.parseInt(text, 10);
    return Number.isFinite(remaining) ? remaining : null;
  }

  function hideChallengeCallout() {
    if (!nodeCallout?.classList.contains("is-challenge")) return;
    nodeCallout.hidden = true;
    nodeCallout.classList.remove("is-visible", "is-challenge");
  }

  function installFinishChallengeObserver() {
    if (finishObserver) return;
    const frame = document.getElementById("stage-frame");
    if (!frame) return;
    finishObserver = new MutationObserver(() => {
      const remaining = remainingFromCounter();
      if (frame.classList.contains("is-finish-success") && remaining != null) {
        showNodeCallout(global.BezierLab?.getState?.(), remaining, true);
      }
    });
    finishObserver.observe(frame, { attributes: true, attributeFilter: ["class"] });
  }

  function installNodeCounterObserver() {
    if (nodeCounterObserver) return;
    const counter = document.getElementById("stage-node-counter");
    if (!counter) return;
    lastNodeCount = editableNodeCount(global.BezierLab?.getState?.());
    // Le compteur accessible change déjà après chaque nœud. Cette alerte
    // transforme ce changement en retour visuel près du geste, sans doubler l'annonce vocale.
    nodeCounterObserver = new MutationObserver(() => {
      const state = global.BezierLab?.getState?.();
      const count = editableNodeCount(state);
      const remaining = counter.textContent.trim().startsWith("Budget") ? 0 : Number.parseInt(counter.textContent, 10);
      if (count !== lastNodeCount && nodeCallout?.classList.contains("is-challenge")) hideChallengeCallout();
      if (count > lastNodeCount && Number.isFinite(remaining)) showNodeCallout(state, remaining);
      lastNodeCount = count;
    });
    nodeCounterObserver.observe(counter, { childList: true, characterData: true, subtree: true });
  }

  function updateTutorialTrack(state) {
    const levelId = state?.levelId;
    const tutorials = tutorialLevels();
    const challenges = challengeLevels();
    const tutorialIndex = tutorials.findIndex((level) => level.id === levelId);
    const challengeIndex = challenges.findIndex((level) => level.id === levelId);
    const skip = installSkipButton();
    if (skip) skip.hidden = tutorialIndex < 0;

    const position = document.getElementById("level-position");
    const level = [...tutorials, ...challenges].find((candidate) => candidate.id === levelId);
    if (!level || tutorialIndex < 0 && challengeIndex < 0) return;
    const track = tutorialIndex >= 0 ? "Tutoriel" : "Défi";
    const index = tutorialIndex >= 0 ? tutorialIndex : challengeIndex;
    const total = tutorialIndex >= 0 ? tutorials.length : challenges.length;
    if (position) position.textContent = `${track} ${index + 1} sur ${total}`;
  }

  function svg(tag, attributes = {}) {
    const element = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
    return element;
  }

  function stop({ preserveBlueprint = false } = {}) {
    if (timer) global.clearTimeout(timer);
    if (nodeCalloutTimer) global.clearTimeout(nodeCalloutTimer);
    if (animationFrame) global.cancelAnimationFrame(animationFrame);
    timer = 0;
    nodeCalloutTimer = 0;
    animationFrame = 0;
    if (nodeCallout && !nodeCallout.classList.contains("is-challenge")) {
      nodeCallout.hidden = true;
      nodeCallout.classList.remove("is-visible");
    }
    const layer = active?.layer || document.getElementById("level-demo-layer");
    if (!active) {
      if (!preserveBlueprint) layer?.replaceChildren();
      return false;
    }
    const blueprint = preserveBlueprint && active.keepBlueprint
      ? active.layer.querySelector(".level-demo-blueprint")
      : null;
    active.layer.replaceChildren();
    if (blueprint) active.layer.appendChild(blueprint);
    active.frame.classList.remove("is-level-demo");
    active.frame.removeAttribute("data-level-demo");
    active.title.textContent = active.originalTitle;
    active.note.textContent = active.originalNote;
    active = null;
    return true;
  }

  function demoPoints(level) {
    const solved = level?.solution?.[0]?.points;
    if (Array.isArray(solved) && solved.length) return solved;
    return (level?.demoPoints || []).map((row) => ({
      x: row[0],
      y: row[1],
      in: { x: row[2] ?? row[0], y: row[3] ?? row[1] },
      out: { x: row[4] ?? row[0], y: row[5] ?? row[1] },
      linked: row[6] !== 0,
    }));
  }

  function samePoint(a, b) {
    return Math.hypot((a?.x || 0) - (b?.x || 0), (a?.y || 0) - (b?.y || 0)) < 1;
  }

  function segmentCommand(start, end) {
    if (samePoint(start.out, start) && samePoint(end.in, end)) return `L ${end.x} ${end.y}`;
    return `C ${start.out.x} ${start.out.y} ${end.in.x} ${end.in.y} ${end.x} ${end.y}`;
  }

  function segmentData(start, end) {
    return `M ${start.x} ${start.y} ${segmentCommand(start, end)}`;
  }

  function addPerfectBlueprint(group, points) {
    const blueprint = svg("g", {
      class: "level-demo-blueprint",
      "data-demo-blueprint": "perfect",
      "aria-label": "Repères exacts des nœuds et des poignées",
    });

    // En SVG, une « ligne » relie ici le nœud au petit point de poignée.
    // Sa longueur visible est donc la longueur exacte que l'élève doit viser :
    // pas de formule à lire, il suffit de tirer jusqu'au repère.
    points.forEach((anchor, index) => {
      for (const [side, handle] of [["in", anchor.in], ["out", anchor.out]]) {
        if (!handle || Math.hypot(handle.x - anchor.x, handle.y - anchor.y) < 1) continue;
        const length = Math.round(Math.hypot(handle.x - anchor.x, handle.y - anchor.y));
        blueprint.append(
          svg("line", {
            x1: anchor.x,
            y1: anchor.y,
            x2: handle.x,
            y2: handle.y,
            class: "level-demo-blueprint-handle",
            "data-demo-handle-side": side,
            "data-demo-handle-length": length,
          }),
          svg("circle", {
            cx: handle.x,
            cy: handle.y,
            r: 4,
            class: "level-demo-blueprint-handle-dot",
          }),
        );
      }
      blueprint.appendChild(svg("circle", {
        cx: anchor.x,
        cy: anchor.y,
        r: 9,
        class: `level-demo-blueprint-node${index === 0 ? " is-start" : ""}`,
        "data-demo-blueprint-point": index + 1,
      }));
    });
    group.appendChild(blueprint);
    return blueprint.querySelectorAll("[data-demo-handle-length]").length;
  }

  // La chronologie décrit les gestes comme le ferait une vraie main : le
  // pointeur attend sur le repère 1, appuie (ou glisse une poignée), puis va
  // au point suivant. Les segments ne sont donc jamais révélés à l'avance.
  function buildTimeline(points, kind, closed, { breakClosure = false } = {}) {
    const positions = [{ time: 0, point: points[0] }];
    const presses = [];
    const segments = [];
    const count = closed ? points.length : Math.max(0, points.length - 1);
    let time = TIMING.lead;

    for (let index = 0; index < count; index += 1) {
      const anchor = points[index];
      const nextIndex = (index + 1) % points.length;
      const next = points[nextIndex];
      presses.push({ index, time, drag: kind === "handles" });
      if (positions.at(-1).time !== time) positions.push({ time, point: anchor });

      if (kind === "handles" && !samePoint(anchor.out, anchor)) {
        time += TIMING.drag;
        positions.push({ time, point: anchor.out });
        time += TIMING.release;
        positions.push({ time, point: anchor.out });
      } else {
        time += TIMING.click;
        positions.push({ time, point: anchor });
      }

      segments.push({
        from: index,
        to: nextIndex,
        start: time,
        duration: TIMING.move,
        command: segmentCommand(anchor, next),
        d: segmentData(anchor, next),
      });
      time += TIMING.move;
      positions.push({ time, point: next });
    }

    if (closed) {
      // La goutte a une pointe : sa poignée entrante n'est pas le miroir de
      // la sortante. Le vrai geste consiste donc à revenir sur 1, maintenir
      // Alt/Option et tirer cette seconde poignée avant de relâcher.
      const closingDrag = breakClosure && kind === "handles" && !samePoint(points[0].in, points[0]);
      presses.push({ index: 0, time, closing: true, drag: closingDrag, modifier: closingDrag ? "Alt" : null });
      if (closingDrag) {
        time += TIMING.drag;
        positions.push({ time, point: points[0].in });
        time += TIMING.release;
        positions.push({ time, point: points[0].in });
      } else {
        time += TIMING.click;
        positions.push({ time, point: points[0] });
      }
    } else if (count < points.length) {
      presses.push({ index: points.length - 1, time, drag: kind === "handles" });
      time += TIMING.click;
      positions.push({ time, point: points.at(-1) });
    }
    return { positions, presses, segments, duration: time };
  }

  function addProgressPath(group, timeline, start) {
    // Un seul chemin évite l'effet de « demi-traits » : le tiret visible part
    // du repère 1 et ne peut avancer que dans l'ordre des gestes de la Plume.
    const path = svg("path", {
      d: `M ${start.x} ${start.y} ${timeline.segments.map((segment) => segment.command).join(" ")}`,
      class: "level-demo-progress",
      "data-demo-order": [1, ...timeline.segments.map((segment) => segment.to + 1)].join("-"),
      "data-demo-start": 1,
    });
    group.appendChild(path);

    let totalLength = 0;
    for (const segment of timeline.segments) {
      const measuringPath = svg("path", { d: segment.d });
      segment.length = Math.max(1, measuringPath.getTotalLength());
      totalLength += segment.length;
    }
    path.style.setProperty("--demo-length", totalLength);
    path.style.strokeDashoffset = String(totalLength);
    timeline.progressLength = totalLength;
    return path;
  }

  function constrainedSegment(start, end) {
    const angle = Math.atan2(end.y - start.y, end.x - start.x) * 180 / Math.PI;
    const nearest = Math.round(angle / 45) * 45;
    return Math.abs(angle - nearest) < .5;
  }

  function addShortcutPrompts(group, level, points, timeline) {
    const x = points.reduce((sum, item) => sum + item.x, 0) / points.length - 52;
    const y = Math.max(28, Math.min(...points.map((item) => item.y)) - 82);
    let count = 0;
    if (level.id === "angles-nets" || level.id === "bg-house") {
      for (const segment of timeline.segments) {
        if (!constrainedSegment(points[segment.from], points[segment.to])) continue;
        const prompt = addKeyPrompt(group, {
          key: "Maj",
          segment: `${segment.from + 1}-${segment.to + 1}`,
          x,
          y,
          delay: Math.max(0, segment.start - 90),
          duration: segment.duration + 180,
          label: "MAINTENIR",
          value: "⇧  Maj",
          repeat: count > 0,
        });
        if (prompt) count += 1;
      }
    }
    const closingBreak = timeline.presses.find((press) => press.closing && press.modifier === "Alt");
    if (closingBreak) {
      addKeyPrompt(group, {
        key: "Alt",
        segment: "fermeture-1",
        x: points[0].x + 58,
        y: points[0].y + 48,
        delay: Math.max(0, closingBreak.time - 90),
        duration: TIMING.drag + TIMING.release + 180,
        label: "DISSOCIER",
        value: "Alt / ⌥",
      });
      count += 1;
    }
    if (level.id === "bg-heart") {
      const first = timeline.presses.find((press) => !press.closing);
      if (first) {
        addKeyPrompt(group, {
          key: "Alt",
          segment: "creux-1",
          x: points[0].x + 58,
          y: points[0].y - 72,
          delay: Math.max(0, first.time - 90),
          duration: TIMING.drag + TIMING.release + 180,
          label: "DISSOCIER",
          value: "Alt / ⌥",
        });
        count += 1;
      }
    }
    return count;
  }

  function addKeyPrompt(group, { key, segment, x, y, delay, duration, label, value, repeat = false }) {
    const prompt = svg("g", {
      class: `level-demo-key${repeat ? " is-repeat" : ""}`,
      "data-demo-key": key,
      "data-demo-segment": segment,
      transform: `translate(${x} ${y})`,
      style: `--demo-delay:${delay}ms;--demo-duration:${duration}ms`,
    });
    prompt.append(
      svg("rect", { width: 104, height: 56, rx: 8 }),
      svg("text", { x: 52, y: 17, class: "level-demo-key-label" }),
      svg("text", { x: 52, y: 39, class: "level-demo-key-value" }),
    );
    prompt.children[1].textContent = label;
    prompt.children[2].textContent = value;
    group.appendChild(prompt);
    return prompt;
  }

  function addHandles(group, points, presses) {
    for (const [index, anchor] of points.entries()) {
      for (const handle of [anchor.in, anchor.out]) {
        if (!handle || Math.hypot(handle.x - anchor.x, handle.y - anchor.y) < 1) continue;
        const delay = presses.find((press) => press.index === index)?.time || 0;
        const length = Math.hypot(handle.x - anchor.x, handle.y - anchor.y);
        group.append(
          svg("line", {
            x1: anchor.x,
            y1: anchor.y,
            x2: handle.x,
            y2: handle.y,
            class: "level-demo-handle",
            style: `--demo-length:${length};--demo-delay:${delay}ms`,
          }),
          svg("circle", {
            cx: handle.x,
            cy: handle.y,
            r: 5,
            class: "level-demo-handle-dot",
            style: `--demo-delay:${delay + TIMING.drag * .72}ms`,
          }),
        );
      }
    }
  }

  function addNodes(group, points, presses) {
    points.forEach((anchor, index) => {
      const delay = presses.find((press) => press.index === index)?.time || 0;
      const node = svg("g", {
        class: `level-demo-node${index === 0 ? " is-start" : ""}`,
        "data-demo-point": index + 1,
        transform: `translate(${anchor.x} ${anchor.y})`,
        style: `--demo-delay:${delay}ms`,
      });
      node.append(svg("circle", { r: 17 }), svg("text", { y: 1 }));
      node.lastChild.textContent = String(index + 1);
      group.appendChild(node);
    });
  }

  function addPresses(group, points, presses) {
    for (const press of presses) {
      const anchor = points[press.index];
      group.appendChild(svg("circle", {
        cx: anchor.x,
        cy: anchor.y,
        r: 12,
        class: `level-demo-press${press.drag ? " is-drag" : ""}${press.closing ? " is-closing" : ""}`,
        "data-demo-press": press.index + 1,
        style: `--demo-delay:${press.time}ms`,
      }));
    }
  }

  function animateCursor(cursor, progressPath, timeline) {
    const startedAt = performance.now();
    const positions = timeline.positions;

    // requestAnimationFrame demande au navigateur de rappeler « step » juste
    // avant chaque image affichée. On déplace ainsi le pointeur sans minuteur
    // en rafale, et le navigateur peut suspendre proprement l'animation.
    function step(now) {
      const elapsed = Math.min(timeline.duration, now - startedAt);
      let nextIndex = positions.findIndex((position) => position.time >= elapsed);
      if (nextIndex < 0) nextIndex = positions.length - 1;
      const next = positions[nextIndex];
      const previous = positions[Math.max(0, nextIndex - 1)];
      const span = Math.max(1, next.time - previous.time);
      const progress = Math.max(0, Math.min(1, (elapsed - previous.time) / span));
      const x = previous.point.x + (next.point.x - previous.point.x) * progress;
      const y = previous.point.y + (next.point.y - previous.point.y) * progress;
      cursor.setAttribute("transform", `translate(${x} ${y})`);

      // Chaque segment contribue uniquement pendant le déplacement qui lui
      // correspond. Les pauses de clic et de poignée n'inventent donc jamais
      // une portion jaune ailleurs sur le contour.
      const revealed = timeline.segments.reduce((distance, segment) => {
        const segmentProgress = Math.max(0, Math.min(1, (elapsed - segment.start) / segment.duration));
        return distance + segment.length * segmentProgress;
      }, 0);
      progressPath.style.strokeDashoffset = String(Math.max(0, timeline.progressLength - revealed));
      if (elapsed < timeline.duration) animationFrame = global.requestAnimationFrame(step);
      else animationFrame = 0;
    }
    animationFrame = global.requestAnimationFrame(step);
  }

  function addCursor(group, progressPath, timeline, start, reducedMotion) {
    const cursor = svg("g", {
      class: "level-demo-cursor",
      "data-demo-start": 1,
      "data-demo-waypoints": timeline.positions.length,
      transform: `translate(${start.x} ${start.y})`,
    });
    cursor.append(
      svg("circle", { r: 22, class: "level-demo-cursor-halo" }),
      svg("path", { d: "M 0 0 L 0 28 L 7 21 L 14 34 L 20 31 L 13 18 L 24 17 Z" }),
    );
    group.appendChild(cursor);
    if (!reducedMotion) animateCursor(cursor, progressPath, timeline);
    else progressPath.style.strokeDashoffset = "0";
  }

  function start({ force = false } = {}) {
    stop();
    hideChallengeCallout();
    const state = global.BezierLab?.getState?.();
    installListObserver();
    installNodeCounterObserver();
    installFinishChallengeObserver();
    decorateLevelLists();
    updateTutorialTrack(state);
    const level = Array.from(global.BEZIER_BUILTIN_LEVELS || []).find((candidate) => candidate.id === state?.levelId);
    const layer = document.getElementById("level-demo-layer");
    const frame = document.getElementById("stage-frame");
    const emptyState = document.getElementById("empty-state");
    const points = demoPoints(level);
    const title = emptyState?.querySelector("strong");
    const note = emptyState?.querySelector("span:last-child");
    const isolated = new URLSearchParams(location.search).get("testState") === "clean";
    if ((!force && isolated) || state?.practice || state?.authoring || state?.settings?.freePlay || state?.paths?.length || !level?.demo || !points.length || !layer || !frame || !title || !note) return false;

    const reducedMotion = global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
    const timeline = buildTimeline(points, level.demo, level.closed === true || level.solution?.[0]?.closed === true, {
      breakClosure: level.id === "goutte" || level.id === "bg-heart",
    });
    const group = svg("g", {
      class: `level-demo${reducedMotion ? " is-static" : ""}`,
      "data-level-demo-kind": level.demo,
      "data-demo-start": 1,
    });
    const blueprintHandles = level.demo === "handles" ? addPerfectBlueprint(group, points) : 0;
    const progressPath = addProgressPath(group, timeline, points[0]);
    if (level.demo === "handles") addHandles(group, points, timeline.presses);
    addPresses(group, points, timeline.presses);
    addNodes(group, points, timeline.presses);
    const shortcutPrompts = addShortcutPrompts(group, level, points, timeline);
    addCursor(group, progressPath, timeline, points[0], reducedMotion);
    layer.replaceChildren(group);

    active = {
      layer,
      frame,
      title,
      note,
      originalTitle: title.textContent,
      originalNote: note.textContent,
      keepBlueprint: level.tutorial === true && level.demo === "handles",
    };
    frame.classList.add("is-level-demo");
    frame.dataset.levelDemo = level.id;
    title.textContent = level.demo === "handles" ? "Solution parfaite · suivez les repères" : `Démo · ${points.length} clics de la Plume`;
    note.textContent = level.id === "angles-nets" || level.id === "bg-house"
      ? "Maintenez Maj sur les murs, les deux pentes à 45° et la base, puis fermez au repère 1."
      : level.id === "coeur-cuspide" || level.id === "bg-heart"
      ? "Les grands cercles placent les nœuds ; tirez chaque poignée jusqu’au petit point. Alt/Option les dissocie."
      : level.demo === "handles"
        ? level.id === "goutte"
          ? "Tirez jusqu’aux petits points. Au retour sur 1 : maintenez Alt/Option et tirez la poignée gauche."
          : "Grands cercles = nœuds exacts · petits points = longueur exacte des poignées."
        : "Le pointeur part du repère 1 · cliquez chaque sommet, puis fermez au départ.";

    // Un minuteur retire la démonstration après sa lecture. « timer » signifie
    // simplement qu'une action est programmée pour un peu plus tard.
    timer = global.setTimeout(() => stop({ preserveBlueprint: true }), reducedMotion ? 7000 : timeline.duration + 900);
    return { levelId: level.id, kind: level.demo, points: points.length, startPoint: 1, gestures: timeline.presses.length, shortcutPrompts, blueprintHandles, reducedMotion };
  }

  global.BezierLevelDemo = Object.freeze({ start, stop, isActive: () => Boolean(active) });
  installNodeCounterObserver();
  installFinishChallengeObserver();
  document.addEventListener("bezier:level-loaded", () => {
    const frame = document.getElementById("stage-frame");
    const force = frame?.dataset.replayDemo === "1";
    if (frame) delete frame.dataset.replayDemo;
    start({ force });
  });
  document.addEventListener("pointerdown", () => stop({ preserveBlueprint: true }), true);
  document.addEventListener("keydown", () => stop({ preserveBlueprint: true }), true);
})(window);
