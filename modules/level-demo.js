(function attachBezierLevelDemo(global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const guides = global.BezierPenCatalog.VISUAL_GUIDES;
  const TIMING = Object.freeze({ lead: 560, click: 220, drag: 460, release: 120, move: 620 });
  let active = null;
  let academyShortcutsVisible = null;
  let successTimer = 0;

  // Petits traits de finition dans le repère du niveau. Ils ne font partie
  // ni de la cible ni de la solution, y compris pour les chemins ouverts.
  const finishes = {
    "segment-ouvert": "M442 350a58 58 0 0 1 116 0 M466 372h68 M486 393h28",
    "angle-droit": "M651 230v69h69",
    "chevron-45": "M394 448l106-106 106 106",
    "angles-nets": "M391 148v354l109-109 109 109V148",
    "pont-courbe": "M284 448v-94 M393 448V274 M500 448V253 M607 448V274 M716 448v-94",
    "cercle-equilibre": "M539 221a135 135 0 0 1 92 94 M634 355v7",
    "vague-s": "M204 456c63-122 150-120 210-67 M586 311c60 53 147 55 210-67",
    "coeur-debutant": "M612 272v90 M567 317h90 M698 383v42 M677 404h42",
    arche: "M357 536V339a143 143 0 0 1 286 0v197 M574 419h8",
    capsule: "M500 218v264 M246 305q24-40 77-40",
    "bulle-initiation": "M384 326h1 M500 326h1 M616 326h1",
    "goutte-asymetrique": "M369 406q-21 75 37 113 M438 539l8 3",
    "ruban-mouvement": "M395 457Q502 209 645 207 M492 471q18-53 40-77",
    "nuage-trois-lobes":
      "M341 289a30 30 0 1 0 60 0a30 30 0 1 0-60 0 M518 219a21 21 0 1 0 42 0a21 21 0 1 0-42 0 M617 319a33 33 0 1 0 66 0a33 33 0 1 0-66 0",
    "anneau-double": "M356 294a155 155 0 0 1 91-90 M554 496a155 155 0 0 0 90-90",
    "coupe-retro": "M348 202l155-15 M306 483c199-66 315 47 514 18 M450 257l53-12 M466 311l53-15 M493 368l50-24",
    "coeur-cuspide": "M516 554c-102 0-96-93-53-126q-4 42 28 46 72-66 65-147c104 123 61 227-40 227Z",
    "trombone-academy": "M415 306h99 M415 344h99 M415 382h99",
    fusee: "M461 616v35 M500 616v67 M539 616v35 M305 183v70 M270 218h70 M722 115v44 M700 137h44",
    "cygne-col-de-cygne": "M575 155h1 M556 360l46-22 M565 403l57-14 M561 448l54 5",
    "trefle-contour": "M450 350a50 50 0 1 0 100 0a50 50 0 1 0-100 0",
    "cadenas-double-ajour": "M336 382v167h48 M625 549h39V382",
    "mouette-vol": "M610 356q54-50 104 13 43-80 114-65 M229 443q40-36 81 14 31-59 83-46",
    "poire-verger": "M545 105q-3-47 32-76 M546 90q-27-76-125-51 49 69 125 51 M334 425q-21 54 16 93",
    fantome: "M424 285v37 M576 285v37 M463 379q37 44 74 0",
    "raie-manta": "M414 234q-34 62-112 88 M586 234q34 62 112 88 M451 224h1 M549 224h1",
    "cygne-lac": "M735 145h1 M285 458q183 141 306 23 M400 626h349 M256 626h85",
    "chat-assis": "M366 237q23 28 46 0 M492 237q23 28 46 0 M441 279l11 9 11-9 M392 441v129 M485 569c-8-56 14-99 66-110",
  };

  function revealDrawing(level) {
    const drawing = document.getElementById("user-path");
    const detail = finishes[level.id];
    if (!drawing || !detail) return;
    const group = svg("g", { id: "academy-reveal", "aria-hidden": true, "pointer-events": "none" });
    if (level.closed) {
      group.append(svg("path", { d: drawing.getAttribute("d"), "fill-rule": "evenodd", class: "reveal-fill" }));
    }
    group.append(
      svg("path", { d: detail, class: "reveal-detail", "stroke-width": level.id === "bulle-initiation" ? 36 : 12 }),
    );
    drawing.before(group);
  }

  function clearSuccess() {
    global.clearTimeout(successTimer);
    document.getElementById("academy-reveal")?.remove();
    document.getElementById("stage-frame")?.classList.remove("is-academy-success");
  }
  let timer = 0;
  let animationFrame = 0;
  let listObserver = null;
  let nodeCounterObserver = null;
  let nodeCalloutTimer = 0;
  let nodeCallout = null;
  let lastNodeCount = 0;
  let finishObserver = null;

  function syncDrawingUi() {
    const state = global.BezierLab?.getState();
    const level = global.BEZIER_BUILTIN_LEVELS?.find((item) => item.id === state?.levelId);
    if (!level) return;
    const root = document.documentElement;
    const counter = document.getElementById("stage-node-counter");
    const feedback = document.getElementById("stage-feedback");
    const academy = Boolean(
      level.pedagogy && !state.practice?.active && !state.authoring?.active && !state.settings.freePlay,
    );
    root.dataset.academyJourney = String(academy);
    const row = counter?.parentElement;
    const feedbackParent = academy ? row : document.getElementById("stage-message-lane");
    if (feedbackParent && feedback.parentElement !== feedbackParent) feedbackParent.prepend(feedback);
    const initialLevels = global.BEZIER_BUILTIN_LEVELS.filter((item) => item.pedagogy?.block === "segments").slice(
      0,
      2,
    );
    const visible =
      !academy ||
      academyShortcutsVisible === true ||
      (academyShortcutsVisible !== false && initialLevels.includes(level));
    root.dataset.academyShortcuts = visible ? "visible" : "hidden";
    let toggle = document.getElementById("academy-shortcuts-toggle");
    if (!toggle) {
      const menu = document.getElementById("stage-help-menu");
      toggle = document.createElement("button");
      toggle.id = "academy-shortcuts-toggle";
      toggle.type = "button";
      toggle.addEventListener("click", () => {
        academyShortcutsVisible = root.dataset.academyShortcuts !== "visible";
        syncDrawingUi();
        // Revealing help is explicit; fit only if it would cover the drawing.
        global.BezierLab.refreshLayout();
      });
      menu?.append(toggle);
    }
    toggle.hidden = !academy;
    toggle.textContent = visible ? "Masquer la barre de raccourcis" : "Afficher la barre de raccourcis";
    toggle.setAttribute("aria-pressed", String(visible));
    const finishShortcut = document.querySelector(".keyboard-dock-menu .dock-modifiers > span:first-child");
    if (finishShortcut)
      finishShortcut.hidden =
        academy &&
        (level.closed ||
          (state.settings.penProfile === "bezier-game" &&
            (state.settings.guidedAutoFinish || global.BezierAcademyLesson?.autoFinishOnArrival(level.id))));
    const dock = document.querySelector(".bottom-command-row");
    if (dock) {
      dock.id = "stage-keyboard-shortcuts";
      toggle.setAttribute("aria-controls", dock.id);
    }
  }

  function renderAcademyBlockProgress(level) {
    let progress = document.getElementById("academy-block-progress");
    if (!progress) {
      progress = document.createElement("ol");
      progress.id = "academy-block-progress";
      progress.className = "academy-block-progress";
      document.getElementById("stage-result-title").parentElement.append(progress);
    }
    progress.replaceChildren();
    progress.hidden = !level.pedagogy;
    if (!level.pedagogy) return;
    const saved = global.BezierLab.getState().progress.levels;
    const completedFor = (id) => saved[id]?.completed;
    const peers = global.BEZIER_BUILTIN_LEVELS.filter((item) => item.pedagogy?.block === level.pedagogy.block);
    const block = global.BEZIER_ACADEMY_BLOCKS?.find((item) => item.id === level.pedagogy.block);
    const done = peers.filter((item) => completedFor(item.id)).length;
    progress.dataset.count = `${done}/${peers.length}`;
    progress.setAttribute(
      "aria-label",
      `${block?.title || "Progression du bloc"} : ${done} sur ${peers.length} réussis`,
    );
    for (const item of peers) {
      const dot = document.createElement("li");
      const completed = completedFor(item.id);
      dot.classList.toggle("is-complete", Boolean(completed));
      if (item.id === level.id) dot.setAttribute("aria-current", "step");
      dot.title = `${item.title} : ${completed ? "réussi" : "à faire"}`;
      const label = document.createElement("span");
      label.className = "sr-only";
      label.textContent = dot.title;
      dot.append(label);
      progress.append(dot);
    }
  }

  function ensureIntroductionUi() {
    if (document.getElementById("stage-level-picker")) return;
    // Create introductory controls only when choosing a level or showing a result.
    document
      .querySelector(".stage-toolbar")
      .insertAdjacentHTML(
        "beforeend",
        '<div id="stage-level-picker" class="stage-level-picker" popover="auto" aria-label="Choisir un exercice"><label for="stage-track-select">Parcours</label><select id="stage-track-select"></select><label for="stage-level-select">Choisir un exercice</label><div class="stage-level-picker-row"><select id="stage-level-select"></select><button id="stage-level-open" type="button">Ouvrir l’exercice</button></div><div class="stage-level-thumbs" id="stage-level-thumbs" role="list"></div></div>',
      );
    document
      .getElementById("stage-result-title")
      .insertAdjacentHTML("afterend", '<span id="stage-result-intro-summary" hidden></span>');
    document
      .getElementById("stage-result-correct")
      .insertAdjacentHTML(
        "beforebegin",
        '<button class="stage-result-link" id="stage-result-details" type="button" aria-expanded="false" aria-controls="stage-result-summary" hidden>Détails</button>',
      );
    document.getElementById("stage-result-details").addEventListener("click", (event) => {
      const button = event.currentTarget;
      const expanded = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(expanded));
      document.getElementById("stage-result-sheet").classList.toggle("is-expanded", expanded);
      global.BezierLab.refreshLayout();
    });
    document.getElementById("stage-level-open").addEventListener("click", () => {
      const levelId = document.getElementById("stage-level-select").value;
      openPickerLevel(levelId);
    });
    document.getElementById("stage-level-picker").addEventListener("toggle", (event) => {
      document.getElementById("stage-levels-button").setAttribute("aria-expanded", String(event.newState === "open"));
      if (
        event.newState === "closed" &&
        document.getElementById("stage-level-picker").contains(document.activeElement)
      ) {
        document.getElementById("stage-levels-button").focus({ preventScroll: true });
      }
    });
  }

  function configureIntroductionResult(score, level, nextTitle) {
    ensureIntroductionUi();
    const intro = Boolean(
      score.passed && level.pedagogy?.introduction && document.documentElement.dataset.academyFocus === "true",
    );
    const sheet = document.getElementById("stage-result-sheet");
    const scoreValue = document.getElementById("stage-result-score").parentElement;
    scoreValue.hidden = !level.pedagogy;
    scoreValue.classList.add("stage-result-numeric-score");
    sheet.classList.toggle("is-academy-result", Boolean(level.pedagogy));
    document
      .getElementById("stage-result-score")
      .closest(".stage-result-score")
      .setAttribute("aria-label", level.pedagogy ? `Score : ${score.final} sur 100` : "Nœuds utilisés");
    renderAcademyBlockProgress(level);
    clearSuccess();
    if (score.passed && level.pedagogy) {
      document.getElementById("stage-frame").classList.add("is-academy-success");
      revealDrawing(level);
      successTimer = global.setTimeout(clearSuccess, 2400);
    }
    const details = document.getElementById("stage-result-details");
    const summary = document.getElementById("stage-result-intro-summary");
    sheet.classList.toggle("is-academy-intro", intro);
    sheet.classList.remove("is-expanded");
    details.hidden = !intro;
    details.setAttribute("aria-expanded", "false");
    summary.hidden = !intro;
    summary.textContent = `${score.nodes} ${score.nodes > 1 ? "nœuds" : "nœud"} · ${score.hintUsed ? "avec guidage" : "sans aide"}`;
    if (intro) {
      document.getElementById("stage-result-title").textContent = "Exercice réussi";
      if (nextTitle) {
        const next = document.getElementById("stage-result-next");
        next.textContent = "Continuer";
        next.setAttribute("aria-label", `Continuer : ${nextTitle}`);
      }
    }
    return intro;
  }

  async function openLevelPicker() {
    const levelId = global.BezierLab.getState().levelId;
    await global.BezierFeatures.load("curriculum");
    if (global.BezierLab.getState().levelId !== levelId || global.BezierLab.isAdvancedMode()) return;
    ensureIntroductionUi();
    const picker = document.getElementById("stage-level-picker");
    if (picker.matches(":popover-open")) {
      picker.hidePopover();
      return;
    }
    const tracks = global.BEZIER_LEVEL_TRACKS;
    const track = document.getElementById("stage-track-select");
    track.replaceChildren(...Object.values(tracks).map((item) => new Option(item.label, item.id)));
    track.value = document.getElementById("level-track-select").value;
    const render = () => renderPickerLevels(tracks[track.value].levels, levelId);
    track.onchange = render;
    if (!document.getElementById("stage-level-campaign")) {
      const campaign = document.createElement("button");
      campaign.type = "button";
      campaign.id = "stage-level-campaign";
      campaign.className = "stage-level-campaign";
      campaign.textContent = "Bilan du parcours";
      document.getElementById("stage-level-thumbs").before(campaign);
    }
    render();
    picker.showPopover();
    document.getElementById("stage-level-select").focus({ preventScroll: true });
  }

  function openPickerLevel(id) {
    const track = document.getElementById("stage-track-select").value;
    document.getElementById("stage-level-picker").hidePopover();
    global.BezierLab.setLevelTrack(track);
    global.BezierLab.loadLevel(id);
  }

  function renderPickerLevels(list, levelId) {
    const select = document.getElementById("stage-level-select");
    const thumbs = document.getElementById("stage-level-thumbs");
    select.replaceChildren();
    const hasBlocks = list.some((item) => item.pedagogy?.block);
    if (hasBlocks) {
      for (const block of global.BEZIER_ACADEMY_BLOCKS || []) {
        const group = document.createElement("optgroup");
        group.label = block.title;
        for (const level of list.filter((item) => item.pedagogy?.block === block.id)) {
          const option = document.createElement("option");
          option.value = level.id;
          option.textContent = level.title;
          option.selected = level.id === levelId;
          group.append(option);
        }
        if (group.children.length) select.append(group);
      }
    } else {
      for (const level of list) {
        const option = document.createElement("option");
        option.value = level.id;
        option.textContent = level.title;
        option.selected = level.id === levelId;
        select.append(option);
      }
    }
    const suite = document.getElementById("stage-track-select").value === "suite";
    const entries = [];
    for (const key of ["sage", "pear"]) {
      const entryId = `picker-${key}-entry`;
      document.getElementById(entryId)?.remove();
      if (suite) {
        const entry = global.createBezierSuiteExerciseButton(key);
        entry.id = entryId;
        entries.push(entry);
      }
    }
    thumbs.after(...entries);
    if (thumbs) {
      thumbs.replaceChildren();
      const progress = global.BezierLab.getState().progress?.levels || {};
      for (const level of list) {
        // CAMP-02 : ★ au par ou sous le par, ✓ validé, rien tant que c’est à faire.
        const entry = progress[level.id] || {};
        const star = entry.completed && entry.bestNodes <= level.idealNodes;
        const badge = star ? "★" : entry.completed ? "✓" : "";
        const record =
          entry.completed && Number.isFinite(entry.bestNodes)
            ? `${entry.bestNodes} / par ${level.idealNodes}`
            : `Par ${level.idealNodes}`;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `stage-level-thumb${level.id === levelId ? " is-active" : ""}${star ? " is-par" : entry.completed ? " is-complete" : ""}`;
        btn.setAttribute("role", "listitem");
        btn.dataset.levelId = level.id;
        btn.setAttribute(
          "aria-label",
          `${level.title}, ${star ? "par atteint" : entry.completed ? "validé" : "à faire"}, ${record.replace("/", "sur")}`,
        );
        btn.innerHTML = `<svg viewBox="${(level.viewBox || [0, 0, 1000, 700]).join(" ")}" aria-hidden="true">${level.targetMarkup || ""}</svg>${badge ? `<b class="stage-level-badge" aria-hidden="true">${badge}</b>` : ""}<span>${level.title}</span><small>${record}</small>`;
        btn.addEventListener("click", () => {
          openPickerLevel(level.id);
        });
        thumbs.append(btn);
      }
    }
  }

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
    const seenBlocks = new Set();
    let challengeDividerAdded = false;
    for (const item of items) {
      const button = item.querySelector("[data-level-index]");
      const level = levels[Number(button?.dataset.levelIndex)];
      if (!button || !level) continue;
      if (level.pedagogy) {
        const block = global.BEZIER_ACADEMY_BLOCKS?.find((item) => item.id === level.pedagogy.block);
        const challenge = level.pedagogy.role === "challenge";
        button.classList.toggle("is-challenge-stage", challenge);
        button.dataset.academyBlock = level.pedagogy.block;
        if (block && !seenBlocks.has(block.id)) {
          const count = levels.filter((candidate) => candidate.pedagogy?.block === block.id).length;
          item.before(
            trackDivider(block.title, `${count} ${challenge ? "défis" : "niveaux"}`, challenge ? "challenge" : "core"),
          );
          seenBlocks.add(block.id);
        }
        continue;
      }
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
    button.innerHTML =
      '<span class="stage-tutorial-skip-full">Passer les tutoriels</span><span class="stage-tutorial-skip-short">Passer</span><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m7 4 6 6-6 6"></path></svg>';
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
    const anchor = state?.paths?.[selected?.pathIndex]?.points?.[selected?.pointIndex] || lastPath?.points?.[0];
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
    // L’en-tête et la consigne recouvrent le haut de la scène : l’annonce passe alors sous le nœud.
    const covered = [document.querySelector(".topbar"), document.querySelector(".stage-toolbar")]
      .map((bar) => bar?.getBoundingClientRect())
      .filter((bar) => bar && bar.left < bounds.left + localX + 60 && bar.right > bounds.left + localX - 60)
      .map((bar) => bar.bottom - bounds.top + 20);
    const localY = above < Math.max(24, ...covered) ? screen.y - bounds.top + 42 : above;
    callout.style.left = `${localX}px`;
    callout.style.top = `${Math.max(24, Math.min(bounds.height - 24, localY))}px`;
    // À zéro, l'objectif est atteint : « 0 nœuds restants » se lisait comme un manque.
    const plural = remaining !== 1;
    callout.querySelector("strong").textContent = remaining === 0 ? "✓" : String(remaining);
    callout.querySelector("span").textContent =
      remaining === 0 ? "objectif atteint" : `nœud${plural ? "s" : ""} restant${plural ? "s" : ""}`;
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
    const snapshot = global.BezierLab?.getState();
    const level = global.BEZIER_BUILTIN_LEVELS?.find((item) => item.id === snapshot?.levelId);
    if (level?.pedagogy) return Math.max(0, level.idealNodes - editableNodeCount(snapshot));
    const text = document.getElementById("stage-node-counter")?.textContent?.trim() || "";
    if (text.startsWith("Budget")) return 0;
    const remaining = Number(document.getElementById("stage-node-counter")?.dataset.remaining);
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
      const remaining = remainingFromCounter();
      if (count !== lastNodeCount && nodeCallout?.classList.contains("is-challenge")) hideChallengeCallout();
      // À l’arrivée, le repère Fin et le bouton Terminer suffisent : la bulle masquerait le tracé.
      if (counter.dataset.arrived === "true") {
        if (nodeCallout) nodeCallout.hidden = true;
      } else if (count > lastNodeCount && Number.isFinite(remaining)) showNodeCallout(state, remaining);
      lastNodeCount = count;
    });
    nodeCounterObserver.observe(counter, { childList: true, characterData: true, subtree: true });
  }

  function updateTutorialTrack(state) {
    syncDrawingUi();
    const levelId = state?.levelId;
    const academyLevel = (global.BEZIER_BUILTIN_LEVELS || []).find((level) => level.id === levelId && level.pedagogy);
    const reset = document.getElementById("clear-button");
    const resetLabel = academyLevel ? "Recommencer la scène sans aide" : "Recommencer la scène et revoir le tutoriel";
    reset?.setAttribute("title", resetLabel);
    reset?.setAttribute("aria-label", resetLabel);
    const demoButton = installAcademyDemoButton();
    if (demoButton) demoButton.hidden = !academyLevel || Boolean(state?.practice || state?.authoring);
    if (academyLevel) {
      const skip = document.getElementById("skip-tutorial-stages");
      if (skip) skip.hidden = true;
      const role = academyLevel.pedagogy.role;
      const peers = global.BEZIER_BUILTIN_LEVELS.filter((level) => level.pedagogy?.role === role);
      const position = document.getElementById("level-position");
      if (position)
        position.textContent = `${role === "core" ? "Niveau" : "Défi facultatif"} ${peers.indexOf(academyLevel) + 1} sur ${peers.length}`;
      return;
    }
    const tutorials = tutorialLevels();
    const challenges = challengeLevels();
    const tutorialIndex = tutorials.findIndex((level) => level.id === levelId);
    const challengeIndex = challenges.findIndex((level) => level.id === levelId);
    const skip = installSkipButton();
    if (skip) skip.hidden = tutorialIndex < 0;

    const position = document.getElementById("level-position");
    const level = [...tutorials, ...challenges].find((candidate) => candidate.id === levelId);
    if (!level || (tutorialIndex < 0 && challengeIndex < 0)) return;
    const track = tutorialIndex >= 0 ? "Tutoriel" : "Défi";
    const index = tutorialIndex >= 0 ? tutorialIndex : challengeIndex;
    const total = tutorialIndex >= 0 ? tutorials.length : challenges.length;
    if (position) position.textContent = `${track} ${index + 1} sur ${total}`;
  }

  function installAcademyDemoButton() {
    const existing = document.getElementById("academy-demo-button");
    if (existing) return existing;
    const slot = document.getElementById("stage-tutorial-slot");
    if (!slot) return null;
    const button = document.createElement("button");
    button.id = "academy-demo-button";
    button.type = "button";
    button.className = "stage-tutorial-skip";
    button.textContent = "Voir le geste";
    button.title = "Voir la démonstration (tentative avec aide)";
    button.hidden = true;
    button.addEventListener("click", () => {
      const state = global.BezierLab?.getState?.();
      if (!state) return;
      if (
        state.paths?.length &&
        !global.confirm("Recommencer ce niveau pour voir la démonstration ? Le dessin en cours sera effacé.")
      )
        return;
      const frame = document.getElementById("stage-frame");
      if (frame) frame.dataset.replayDemo = "1";
      const level = global.BezierLab.getCurrentLevel();
      global.BezierLab.loadLevel(state.levelId, { variant: level.par ? level : null });
    });
    slot.appendChild(button);
    return button;
  }

  function svg(tag, attributes = {}) {
    const element = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
    return element;
  }

  function stop({ preserveBlueprint = false } = {}) {
    const lessonStopped = global.BezierAcademyLesson?.stop() || false;
    const controls = document.getElementById("academy-demo-controls");
    if (controls) controls.hidden = true;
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
      return lessonStopped;
    }
    const blueprints =
      preserveBlueprint && active.keepBlueprint
        ? Array.from(active.layer.querySelectorAll(".level-demo-blueprint"))
        : [];
    active.layer.replaceChildren();
    active.layer.append(...blueprints);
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

  // La poignée entrante du départ se tire au retour, quand la fermeture est un glisser à part.
  function pressFor(presses, index, side) {
    const closing = side === "in" && index === 0 && presses.find((press) => press.closing && press.drag);
    return closing || presses.find((press) => press.index === index);
  }

  function addPerfectBlueprint(group, points, presses = []) {
    const blueprint = svg("g", {
      class: "level-demo-blueprint",
      "data-demo-blueprint": "perfect",
      "aria-label": "Repères exacts des nœuds et des poignées",
    });

    // En SVG, une « ligne » relie ici le nœud au petit point de poignée.
    // Sa longueur visible est donc la longueur exacte que l'élève doit viser :
    // pas de formule à lire, il suffit de tirer jusqu'au repère.
    points.forEach((anchor, index) => {
      // Chaque modèle n’apparaît qu’une fois son geste montré : le plan ne devance jamais la plume.
      const step = (side) => {
        const delay = (pressFor(presses, index, side)?.time || 0) + TIMING.drag;
        return blueprint.appendChild(
          svg("g", { class: "level-demo-blueprint-step", style: `--demo-delay:${delay}ms` }),
        );
      };
      for (const [side, handle] of [
        ["in", anchor.in],
        ["out", anchor.out],
      ]) {
        if (!handle || Math.hypot(handle.x - anchor.x, handle.y - anchor.y) < 1) continue;
        const length = Math.round(Math.hypot(handle.x - anchor.x, handle.y - anchor.y));
        step(side).append(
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
            r: guides.handleRadius / screenScale(),
            "data-demo-radius": guides.handleRadius,
            class: "level-demo-blueprint-handle-dot",
          }),
        );
      }
      step("out").append(
        svg("circle", {
          cx: anchor.x,
          cy: anchor.y,
          r: guides.waypointRadius / screenScale(),
          "data-demo-radius": guides.waypointRadius,
          class: `level-demo-blueprint-node${index === 0 ? " is-start" : ""}`,
          // Même couleur que le nœud que l’élève posera ici : le repère annonce le tracé.
          style: `--node-color:var(--trace-${index % 5})`,
          "data-demo-blueprint-point": index + 1,
        }),
      );
    });
    group.appendChild(blueprint);
    return blueprint.querySelectorAll("[data-demo-handle-length]").length;
  }

  // La chronologie décrit les gestes comme le ferait une vraie main : le
  // pointeur attend sur le repère 1, appuie (ou glisse une poignée), puis va
  // au point suivant. Les segments ne sont donc jamais révélés à l'avance.
  function buildTimeline(points, kind, closed, { breakClosure = false, academy = false } = {}) {
    const positions = [{ time: 0, point: points[0] }];
    const presses = [];
    const segments = [];
    const count = closed ? points.length : Math.max(0, points.length - 1);
    let time = TIMING.lead;

    function academyPress(anchor, index) {
      const hasIn = !samePoint(anchor.in, anchor);
      const hasOut = !samePoint(anchor.out, anchor);
      const reflectedIn = { x: 2 * anchor.x - anchor.in.x, y: 2 * anchor.y - anchor.in.y };
      const independent = hasIn ? !samePoint(reflectedIn, anchor.out) : hasOut;
      const press = { index, time, drag: hasIn || hasOut, modifier: independent ? "Alt" : null, modifierTime: time };
      presses.push(press);
      if (positions.at(-1).time !== time) positions.push({ time, point: anchor });
      if (hasIn) {
        time += TIMING.drag;
        positions.push({ time, point: reflectedIn });
        press.modifierTime = time;
      }
      if (independent) {
        // Toujours pendant la pression : Alt fige l'entrée, puis déplace
        // (ou rétracte) la sortie. Ce geste fonctionne aussi en mode Jeu.
        time += TIMING.drag;
        positions.push({ time, point: anchor.out });
      }
      time += hasIn || hasOut ? TIMING.release : TIMING.click;
      positions.push({ time, point: hasOut ? anchor.out : anchor });
    }

    for (let index = 0; index < count; index += 1) {
      const anchor = points[index];
      const nextIndex = (index + 1) % points.length;
      const next = points[nextIndex];
      if (academy) {
        academyPress(anchor, index);
      } else if (kind === "handles" && !samePoint(anchor.out, anchor)) {
        presses.push({ index, time, drag: true });
        if (positions.at(-1).time !== time) positions.push({ time, point: anchor });
        time += TIMING.drag;
        positions.push({ time, point: anchor.out });
        time += TIMING.release;
        positions.push({ time, point: anchor.out });
      } else {
        presses.push({ index, time, drag: kind === "handles" });
        if (positions.at(-1).time !== time) positions.push({ time, point: anchor });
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
      const end = points.at(-1);
      if (academy) academyPress(end, points.length - 1);
      else {
        presses.push({ index: points.length - 1, time, drag: kind === "handles" });
        time += TIMING.click;
      }
      positions.push({ time, point: points.at(-1) });
    }
    return { positions, presses, segments, duration: time };
  }

  function academyTimeline(level) {
    const combined = { positions: [], presses: [], segments: [], duration: 0, contours: [] };
    let pointOffset = 0;
    for (const contour of level.solution) {
      const offset = combined.duration;
      const first = contour.points[0];
      const timeline = buildTimeline(contour.points, level.demo, contour.closed, {
        academy: true,
        breakClosure: first.linked === false && !samePoint(first.in, first),
      });
      combined.positions.push(...timeline.positions.map((item) => ({ ...item, time: item.time + offset })));
      combined.presses.push(
        ...timeline.presses.map((item) => ({
          ...item,
          index: item.index + pointOffset,
          time: item.time + offset,
          modifierTime: (item.modifierTime ?? item.time) + offset,
        })),
      );
      combined.segments.push(
        ...timeline.segments.map((item, index) => ({
          ...item,
          from: item.from + pointOffset,
          to: item.to + pointOffset,
          start: item.start + offset,
          command: `${pointOffset && index === 0 ? `M ${first.x} ${first.y} ` : ""}${item.command}`,
        })),
      );
      combined.contours.push({ start: offset, end: offset + timeline.duration, pointOffset, closed: contour.closed });
      combined.duration = offset + timeline.duration + TIMING.move;
      pointOffset += contour.points.length;
    }
    return combined;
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
    const angle = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
    const nearest = Math.round(angle / 45) * 45;
    return Math.abs(angle - nearest) < 0.5;
  }

  function addShortcutPrompts(group, level, points, timeline) {
    const x = points.reduce((sum, item) => sum + item.x, 0) / points.length;
    const y = Math.min(...points.map((item) => item.y));
    let count = 0;
    if (level.pedagogy?.constrainAngles || level.id === "bg-house") {
      for (const segment of timeline.segments) {
        if (!constrainedSegment(points[segment.from], points[segment.to])) continue;
        if (
          level.pedagogy &&
          (!samePoint(points[segment.from].out, points[segment.from]) ||
            !samePoint(points[segment.to].in, points[segment.to]))
        )
          continue;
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
        x: points[0].x,
        y: points[0].y,
        offsetY: 24,
        delay: Math.max(0, closingBreak.time - 90),
        duration: TIMING.drag + TIMING.release + 180,
        label: "DISSOCIER",
        value: "Alt / ⌥",
      });
      count += 1;
    }
    if (level.pedagogy) {
      for (const press of timeline.presses.filter((item) => !item.closing && item.modifier === "Alt")) {
        addKeyPrompt(group, {
          key: "Alt",
          segment: `pointe-${press.index + 1}`,
          x,
          y,
          delay: Math.max(0, press.modifierTime - 90),
          duration: TIMING.drag + TIMING.release + 180,
          label: "DISSOCIER",
          value: "Alt / ⌥",
        });
        count += 1;
      }
      for (const [index, contour] of (timeline.contours || []).entries()) {
        if (index > 0 || !contour.closed) {
          const start = points[contour.pointOffset];
          addKeyPrompt(group, {
            key: contour.closed ? "Contour" : "Escape",
            segment: `contour-${index + 1}`,
            x: contour.closed ? start.x : x,
            y: contour.closed ? start.y : y,
            delay: contour.closed ? contour.start : contour.end,
            duration: 1200,
            label: contour.closed ? "NOUVEAU" : "TERMINER",
            value: contour.closed ? `Contour ${index + 1}` : "Échap",
          });
          count += 1;
        }
      }
    } else if (level.id === "bg-heart") {
      const first = timeline.presses.find((press) => !press.closing);
      if (first) {
        addKeyPrompt(group, {
          key: "Alt",
          segment: "creux-1",
          x: points[0].x,
          y: points[0].y,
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

  function screenScale() {
    return document.getElementById("game-stage")?.getScreenCTM()?.a || 1;
  }

  function positionScreenElement(element, x, y, scale = screenScale()) {
    element.setAttribute("data-demo-screen-x", x);
    element.setAttribute("data-demo-screen-y", y);
    element.setAttribute("transform", `translate(${x} ${y}) scale(${1 / scale})`);
  }

  function refreshViewport() {
    const layer = document.getElementById("level-demo-layer");
    if (!layer) return;
    const scale = screenScale();
    layer.style.setProperty("--demo-scale", scale);
    for (const element of layer.querySelectorAll("[data-demo-screen-x]")) {
      positionScreenElement(
        element,
        Number(element.getAttribute("data-demo-screen-x")),
        Number(element.getAttribute("data-demo-screen-y")),
        scale,
      );
    }
    for (const element of layer.querySelectorAll("[data-demo-radius]")) {
      element.setAttribute("r", Number(element.getAttribute("data-demo-radius")) / scale);
    }
  }

  function addKeyPrompt(group, { key, segment, x, y, offsetY = -44, delay, duration, label, value, repeat = false }) {
    const placement = svg("g");
    positionScreenElement(placement, x, y);
    const caption = key === "Escape" ? "Échap" : key === "Contour" ? value : key;
    const width = Math.max(36, caption.length * 7 + 14);
    const prompt = svg("g", {
      class: `level-demo-key${repeat ? " is-repeat" : ""}`,
      "data-demo-key": key,
      "data-demo-segment": segment,
      transform: `translate(${-width / 2} ${offsetY})`,
      "aria-label": `${label} ${value}`,
      style: `--demo-delay:${delay}ms;--demo-duration:${duration}ms`,
    });
    prompt.append(
      svg("rect", { width, height: 22, rx: 4 }),
      svg("text", { x: width / 2, y: 11, class: "level-demo-key-value" }),
    );
    prompt.children[1].textContent = caption;
    placement.appendChild(prompt);
    group.appendChild(placement);
    return prompt;
  }

  function addHandles(group, points, presses) {
    for (const [index, anchor] of points.entries()) {
      for (const side of ["in", "out"]) {
        const handle = anchor[side];
        if (!handle || Math.hypot(handle.x - anchor.x, handle.y - anchor.y) < 1) continue;
        const delay = pressFor(presses, index, side)?.time || 0;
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
            r: guides.handleRadius / screenScale(),
            "data-demo-radius": guides.handleRadius,
            class: "level-demo-handle-dot",
            style: `--demo-delay:${delay + TIMING.drag * 0.72}ms`,
          }),
        );
      }
    }
  }

  function addNodes(group, points, presses) {
    points.forEach((anchor, index) => {
      const delay = presses.find((press) => press.index === index)?.time || 0;
      const node = svg("g", {
        class: `level-demo-node${index === 0 ? " is-start is-current" : ""}`,
        "data-demo-point": index + 1,
        style: `--demo-delay:${delay}ms`,
      });
      positionScreenElement(node, anchor.x, anchor.y);
      node.append(svg("circle", { r: guides.nodeRadius }), svg("text", { y: 0.5 }));
      node.lastChild.textContent = String(index + 1);
      group.appendChild(node);
    });
  }

  function addPresses(group, points, presses) {
    for (const press of presses) {
      const anchor = points[press.index];
      group.appendChild(
        svg("circle", {
          cx: anchor.x,
          cy: anchor.y,
          r: guides.pressRadius / screenScale(),
          "data-demo-radius": guides.pressRadius,
          class: `level-demo-press${press.drag ? " is-drag" : ""}${press.closing ? " is-closing" : ""}`,
          "data-demo-press": press.index + 1,
          style: `--demo-delay:${press.time}ms`,
        }),
      );
    }
  }

  function animateCursor(cursor, progressPath, timeline) {
    const startedAt = performance.now();
    const positions = timeline.positions;
    const nodes = Array.from(cursor.parentNode.querySelectorAll(".level-demo-node"));
    let highlighted = -1;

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
      positionScreenElement(cursor, x, y);
      const currentIndex = timeline.presses.reduce((index, press) => (press.time <= elapsed ? press.index : index), 0);
      if (highlighted !== currentIndex) {
        nodes.forEach((node) =>
          node.classList.toggle("is-current", Number(node.getAttribute("data-demo-point")) === currentIndex + 1),
        );
        highlighted = currentIndex;
      }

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
    });
    positionScreenElement(cursor, start.x, start.y);
    const pen = getComputedStyle(document.documentElement).getPropertyValue("--pen-tool-cursor").trim();
    const href = pen.startsWith("url(") ? pen.slice(4, -1).replace(/^["']|["']$/g, "") : "";
    cursor.append(svg("image", { x: -1, y: -1, width: 16, height: 16, preserveAspectRatio: "xMidYMid meet", href }));
    group.appendChild(cursor);
    if (!reducedMotion) animateCursor(cursor, progressPath, timeline);
    else progressPath.style.strokeDashoffset = "0";
  }

  function showDemoControls(level, contourIndex) {
    let controls = document.getElementById("academy-demo-controls");
    if (!controls) {
      controls = document.createElement("div");
      controls.id = "academy-demo-controls";
      controls.className = "academy-demo-controls";
      document.querySelector(".stage-toolbar").append(controls);
    }
    controls.replaceChildren();
    controls.hidden = false;
    if (level.solution.length > 1) {
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Contour de démonstration");
      ["Vue d’ensemble", ...level.solution.map((_, index) => `Contour ${index + 1}`)].forEach((title, index) => {
        const option = document.createElement("option");
        option.value = String(index - 1);
        option.textContent = title;
        select.append(option);
      });
      select.value = String(contourIndex);
      select.addEventListener("change", () => {
        start({ force: true, contourIndex: Number(select.value) });
        controls.querySelector("select")?.focus({ preventScroll: true });
      });
      controls.append(select);
    }
    const note = document.createElement("span");
    note.textContent = `Avec aide · ${level.demo === "handles" ? "Glissez pour courber ; Alt dissocie les poignées." : "Cliquez sans glisser aux points numérotés."}`;
    const dismiss = document.createElement("button");
    dismiss.id = "academy-demo-dismiss";
    dismiss.type = "button";
    dismiss.textContent = "À moi";
    dismiss.addEventListener("click", () => {
      stop();
      document.getElementById("game-stage").focus({ preventScroll: true });
    });
    controls.append(note, dismiss);
  }

  function start({ force = false, skipAuto = false, contourIndex = null } = {}) {
    stop();
    hideChallengeCallout();
    const state = global.BezierLab?.getState?.();
    installListObserver();
    installNodeCounterObserver();
    installFinishChallengeObserver();
    decorateLevelLists();
    updateTutorialTrack(state);
    const current = global.BezierLab?.getCurrentLevel?.();
    // « Un point de moins » : la démonstration montre la solution courte.
    const referenceLevel = current?.par
      ? current
      : Array.from(global.BEZIER_BUILTIN_LEVELS || []).find((candidate) => candidate.id === state?.levelId);
    // Un téléphone isole le premier contour. Sur un écran trop court pour la liste des contours,
    // la barre des gestes les parcourt tous.
    if (!Number.isInteger(contourIndex)) {
      const listFits = global.innerHeight > 600 || global.innerWidth > 480;
      contourIndex = global.innerWidth <= 760 && listFits && referenceLevel?.solution?.length > 1 ? 0 : -1;
    }
    const selectedContour =
      referenceLevel?.pedagogy && Number.isInteger(contourIndex) ? referenceLevel.solution?.[contourIndex] : null;
    const level = selectedContour ? { ...referenceLevel, solution: [selectedContour] } : referenceLevel;
    const layer = document.getElementById("level-demo-layer");
    const frame = document.getElementById("stage-frame");
    const emptyState = document.getElementById("empty-state");
    const points = level?.pedagogy ? level.solution.flatMap((contour) => contour.points) : demoPoints(level);
    const title = emptyState?.querySelector("strong");
    const note = emptyState?.querySelector("span:last-child");
    const isolated = new URLSearchParams(new URL(document.baseURI).search).get("testState") === "clean";
    if (
      level?.pedagogy &&
      !force &&
      (skipAuto || level.pedagogy.demoMode !== "auto" || state?.progress?.levels?.[level.id]?.demoSeen)
    )
      return false;
    // Sans demande explicite, seuls les tutoriels montrent leur solution : pas les défis ni la Suite.
    if (!force && !level?.pedagogy && !level?.tutorial) return false;
    if (
      (!force && isolated) ||
      state?.practice ||
      state?.authoring ||
      state?.settings?.freePlay ||
      state?.paths?.length ||
      !level?.demo ||
      !points.length ||
      !layer ||
      !frame ||
      !title ||
      !note
    )
      return false;

    const reducedMotion = global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
    if (level.pedagogy) {
      global.BezierLab.markDemoUsed();
      return global.BezierAcademyLesson.start({
        level,
        referenceLevel,
        contourIndex: selectedContour ? contourIndex : -1,
        layer,
        frame,
      });
    }
    const timeline = level.pedagogy
      ? academyTimeline(level)
      : buildTimeline(points, level.demo, level.closed === true || level.solution?.[0]?.closed === true, {
          breakClosure: level.id === "goutte" || level.id === "bg-heart",
        });
    if (level.pedagogy) global.BezierLab?.markDemoUsed?.();
    if (level.pedagogy) {
      showDemoControls(referenceLevel, selectedContour ? contourIndex : -1);
      global.BezierLab?.fit?.();
    }
    const group = svg("g", {
      class: `level-demo${reducedMotion ? " is-static" : ""}`,
      "data-level-demo-kind": level.demo,
      "data-demo-start": 1,
      "data-academy": String(Boolean(level.pedagogy)),
    });
    const blueprintHandles = level.demo === "handles" ? addPerfectBlueprint(group, points, timeline.presses) : 0;
    const progressPath = addProgressPath(group, timeline, points[0]);
    if (level.demo === "handles") addHandles(group, points, timeline.presses);
    addPresses(group, points, timeline.presses);
    addNodes(group, points, timeline.presses);
    const shortcutPrompts = addShortcutPrompts(group, level, points, timeline);
    addCursor(group, progressPath, timeline, points[0], reducedMotion);
    layer.replaceChildren(group);
    layer.style.setProperty("--demo-scale", screenScale());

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
    // Démo demandée sur un défi : la vue recule pour montrer les poignées entières.
    if (level.demo === "handles" && !level.tutorial) global.BezierLab?.fit?.();
    title.textContent =
      level.demo === "handles" ? "Solution parfaite · suivez les repères" : `Démo · ${points.length} clics de la Plume`;
    note.textContent = level.pedagogy
      ? level.instruction
      : level.id === "angles-nets" || level.id === "bg-house"
        ? "Maintenez Maj sur les murs, les deux pentes à 45° et la base, puis fermez au repère 1."
        : level.id === "coeur-cuspide" || level.id === "bg-heart"
          ? "Les repères numérotés placent les nœuds ; tirez chaque poignée jusqu’au petit point. Alt/Option les dissocie."
          : level.demo === "handles"
            ? level.id === "goutte"
              ? "Tirez jusqu’aux petits points. Au retour sur 1 : maintenez Alt/Option et tirez la poignée gauche."
              : "Repères numérotés = nœuds exacts · petits points = longueur exacte des poignées."
            : "Le pointeur part du repère 1 · cliquez chaque sommet, puis fermez au départ.";

    // Un minuteur retire la démonstration après sa lecture. « timer » signifie
    // simplement qu'une action est programmée pour un peu plus tard.
    if (!reducedMotion) timer = global.setTimeout(() => stop({ preserveBlueprint: true }), timeline.duration + 900);
    return {
      levelId: level.id,
      kind: level.demo,
      points: points.length,
      contours: level.solution?.length || 1,
      startPoint: 1,
      gestures: timeline.presses.length,
      shortcutPrompts,
      blueprintHandles,
      reducedMotion,
    };
  }

  global.BezierLevelDemo = Object.freeze({
    start,
    stop,
    clearSuccess,
    syncDrawingUi,
    refreshViewport,
    openLevelPicker,
    configureIntroductionResult,
    isActive: () => Boolean(active) || Boolean(global.BezierAcademyLesson?.isActive()),
  });
  global.addEventListener("resize", refreshViewport);
  installNodeCounterObserver();
  installFinishChallengeObserver();
  document.addEventListener("bezier:level-loaded", () => {
    const frame = document.getElementById("stage-frame");
    const force = frame?.dataset.replayDemo === "1";
    const skipAuto = frame?.dataset.replayDemo === "skip";
    if (frame) delete frame.dataset.replayDemo;
    // Un chargement signalé en retard ne doit pas couper la démonstration déjà
    // lancée sur ce même niveau (ex. « Voir le geste » juste après le chargement).
    const running = Boolean(active) || Boolean(global.BezierAcademyLesson?.isActive());
    if (!force && running && frame?.dataset.levelDemo === global.BezierLab?.getState?.()?.levelId) return;
    start({ force, skipAuto });
  });
  const stopOnInput = (event) => {
    if (global.BezierAcademyLesson?.isActive()) {
      global.BezierAcademyLesson.onInput(event);
      return;
    }
    if (!event.target.closest?.(".academy-demo-controls")) stop({ preserveBlueprint: true });
  };
  document.addEventListener("pointerdown", stopOnInput, true);
  document.addEventListener("keydown", stopOnInput, true);
})(window);
