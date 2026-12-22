import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

// Unit doubles only: no browser, HTML loading, layout, network or editor engine.
// The real controller receives a mocked editor state and a deterministic clock.
const sources = await Promise.all(
  ["pen-catalog.js", "levels.js", "modules/pen-demo-model.js", "modules/academy-lesson.js"].map((file) =>
    readFile(new URL(`../${file}`, import.meta.url), "utf8"),
  ),
);
const cursorStyles = await readFile(new URL("../css/level-demo.css", import.meta.url), "utf8");
const legacyDemoSource = await readFile(new URL("../modules/level-demo.js", import.meta.url), "utf8");
const appSource = await readFile(new URL("../app.js", import.meta.url), "utf8");
const mainStyles = await readFile(new URL("../styles.css", import.meta.url), "utf8");
const clone = (value) => JSON.parse(JSON.stringify(value));

// Contrat de mise en page, pas un contrôle de rendu : le groupe ne doit plus
// réserver 61 px alors que les deux boutons en occupent au moins 75.
test("Navigation : les deux flèches réservent leur largeur réelle sans rétrécir", () => {
  const navigationRules = [...mainStyles.matchAll(/\.stage-level-navigation\s*\{([^}]+)\}/g)]
    .map((match) => match[1])
    .join("\n");
  assert.match(navigationRules, /flex:\s*0 0 auto\s*;/);
  assert.match(navigationRules, /width:\s*max-content\s*;/);
  assert.doesNotMatch(navigationRules, /(?:width|flex-basis):\s*\d+px\s*;/);
  assert.match(mainStyles, /\.stage-toolbar,\s*html\[data-focus="true"\] \.stage-toolbar\s*\{[^}]*flex-wrap:\s*wrap;/);
});

function fixture({ id = "pont-courbe", reduced = false } = {}) {
  let now = 0,
    nextFrame = 0,
    restarts = 0;
  const callbacks = new Map(),
    documentListeners = new Map(),
    windowListeners = new Map();
  const listen = (map, type, callback) => map.set(type, [...(map.get(type) || []), callback]);
  let document;
  class Element {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.parentNode = null;
      this.attrs = new Map();
      this.dataset = {};
      this.style = { setProperty: () => {} };
      this.hidden = false;
      this.className = "";
      this.textContent = "";
      this.events = new Map();
      this.classList = {
        contains: (name) => this.className.split(" ").includes(name),
        add: (...names) => {
          this.className = [...new Set([...this.className.split(" ").filter(Boolean), ...names])].join(" ");
        },
        remove: (...names) => {
          this.className = this.className
            .split(" ")
            .filter((name) => !names.includes(name))
            .join(" ");
        },
        toggle: (name, on) => (on ? this.classList.add(name) : this.classList.remove(name)),
      };
    }
    setAttribute(name, value) {
      this.attrs.set(name, String(value));
      if (name === "class") this.className = value;
      if (name === "id") this.id = value;
    }
    getAttribute(name) {
      return this.attrs.get(name) ?? null;
    }
    removeAttribute(name) {
      this.attrs.delete(name);
    }
    append(...elements) {
      for (const element of elements) {
        if (element.parentNode)
          element.parentNode.children = element.parentNode.children.filter((child) => child !== element);
        element.parentNode = this;
        this.children.push(element);
      }
    }
    prepend(element) {
      this.append(element);
      this.children.unshift(this.children.pop());
    }
    replaceChildren(...elements) {
      this.children.forEach((child) => {
        child.parentNode = null;
      });
      this.children = [];
      this.append(...elements);
    }
    get lastChild() {
      return this.children.at(-1);
    }
    set innerHTML(value) {
      assert.equal(value, "");
      this.replaceChildren();
    }
    matches(selector) {
      return selector
        .split(",")
        .some((part) =>
          part[0] === "#"
            ? this.id === part.slice(1)
            : part[0] === "."
              ? this.classList.contains(part.slice(1))
              : part[0] === "["
                ? part.includes("=")
                  ? this.getAttribute(part.slice(1).split("=")[0]) === part.match(/="([^"]+)"/)?.[1]
                  : this.attrs.has(part.slice(1, -1))
                : this.tagName === part,
        );
    }
    closest(selector) {
      return this.matches(selector) ? this : this.parentNode?.closest(selector) || null;
    }
    querySelector(selector) {
      return walk(this).find((element) => element.matches(selector)) || null;
    }
    querySelectorAll(selector) {
      return walk(this).filter((element) => element.matches(selector));
    }
    appendChild(element) {
      this.append(element);
      return element;
    }
    addEventListener(type, callback) {
      listen(this.events, type, callback);
    }
    fire(type) {
      this.events.get(type)?.forEach((callback) => callback({ type, target: this }));
    }
    focus() {
      document.activeElement = this;
    }
    getScreenCTM() {
      return { a: 1 };
    }
  }
  const walk = (element) => element.children.flatMap((child) => [child, ...walk(child)]);
  const root = new Element("html"),
    toolbar = new Element("div"),
    stage = new Element("svg"),
    frame = new Element("div"),
    layer = new Element("g");
  toolbar.className = "stage-toolbar";
  stage.id = "game-stage";
  frame.id = "stage-frame";
  layer.id = "level-demo-layer";
  stage.setAttribute("aria-describedby", "existing-instruction");
  root.append(toolbar, frame);
  frame.append(stage);
  stage.append(layer);
  const undo = new Element("button");
  undo.id = "undo-button";
  toolbar.append(undo);
  document = {
    documentElement: root,
    activeElement: stage,
    hidden: false,
    baseURI: "file:///unit-test/index.html?testState=clean",
    getElementById: (name) => walk(root).find((element) => element.id === name) || null,
    createElement: (tag) => new Element(tag),
    createElementNS: (_, tag) => new Element(tag),
    querySelector: (selector) => root.querySelector(selector),
    addEventListener: (type, callback) => listen(documentListeners, type, callback),
  };
  const state = { levelId: id, settings: {}, paths: [], hintUsed: true, lastScore: null };
  const window = {
    document,
    matchMedia: () => ({ matches: reduced }),
    addEventListener: (type, callback) => listen(windowListeners, type, callback),
    BezierLab: {
      getState: () => clone(state),
      fit: () => {},
      restartLevel: () => {
        restarts += 1;
        state.paths = [];
        state.hintUsed = false;
      },
    },
  };
  const context = vm.createContext({
    window,
    document,
    URL,
    URLSearchParams,
    localStorage: { getItem: () => null, setItem: () => {} },
    performance: { now: () => now },
    getComputedStyle: () => ({ getPropertyValue: () => 'url("data:image/svg+xml,unit-test-pen")' }),
    requestAnimationFrame: (callback) => {
      callbacks.set(++nextFrame, callback);
      return nextFrame;
    },
    cancelAnimationFrame: (handle) => callbacks.delete(handle),
  });
  sources.forEach((source) => vm.runInContext(source, context));
  window.requestAnimationFrame = context.requestAnimationFrame;
  window.cancelAnimationFrame = context.cancelAnimationFrame;
  const level = window.BEZIER_ACADEMY_LEVELS.find((candidate) => candidate.id === id);
  const api = window.BezierAcademyLesson,
    model = window.BezierPenDemoModel,
    timeline = model.build(level);
  const emit = (type, target = stage) => documentListeners.get(type)?.forEach((callback) => callback({ type, target }));
  const advance = (milliseconds = 0) => {
    now += milliseconds;
    const pending = [...callbacks.values()];
    callbacks.clear();
    pending.forEach((callback) => callback(now));
  };
  const query = (selector) => root.querySelector(selector);
  const controls = () => document.getElementById("academy-demo-controls");
  const action = (text) =>
    walk(controls()).find((element) => element.tagName === "button" && element.textContent === text);
  const start = () => api.start({ level, layer, frame });
  return {
    state,
    api,
    model,
    timeline,
    level,
    stage,
    frame,
    layer,
    document,
    root,
    query,
    controls,
    action,
    emit,
    advance,
    start,
    context,
    window,
    Element,
    pending: () => callbacks.size,
    restarts: () => restarts,
    down: () => api.onInput({ type: "pointerdown", target: stage }),
    changed: () => {
      emit("click", undo);
      advance();
    },
    hidden: (hidden) => {
      document.hidden = hidden;
      emit("visibilitychange", document);
    },
    resize: () => windowListeners.get("resize")?.forEach((callback) => callback()),
  };
}

test("Un geste n’avance que lorsque l’état de l’éditeur le satisfait", () => {
  const f = fixture();
  f.start();
  f.advance(5000);
  assert.equal(f.controls().dataset.lessonMode, "practice");
  assert.equal(f.controls().dataset.lessonStep, "0");
  assert.deepEqual(f.state.paths, []);
  const first = clone(f.model.sample(f.timeline, f.timeline.steps[0].end - 0.001).paths);
  f.state.paths = clone(first);
  f.state.paths[0].points[0].out = { x: first[0].points[0].x, y: first[0].points[0].y };
  f.changed();
  assert.equal(f.controls().dataset.lessonStep, "0");
  f.state.paths = first;
  f.changed();
  assert.equal(f.controls().dataset.lessonStep, "1");
  assert.equal(f.controls().dataset.lessonMode, "playing");
  f.emit("keyup");
  f.advance();
  assert.equal(f.controls().dataset.lessonMode, "playing", "Le relâchement de touche interrompt le geste suivant");
});

test("Academy : un seul repère actif de 16 px et des poignées de 6 px au zoom", () => {
  const f = fixture();
  let scale = 1;
  f.stage.getScreenCTM = () => ({ a: scale });
  f.start();
  f.advance(1000);
  for (scale of [0.5, 1, 2.45, 16]) {
    f.api.refreshViewport();
    const nodes = f.layer.querySelectorAll(".academy-lesson-active-node");
    assert.equal(nodes.length, 1);
    const inverseScale = Number(nodes[0].getAttribute("transform").match(/scale\(([^)]+)\)/)[1]);
    assert.ok(
      Math.abs(Number(nodes[0].querySelector("circle").getAttribute("r")) * 2 * inverseScale * scale - 16) < 1e-9,
    );
    for (const handle of f.query(".academy-lesson-handles").querySelectorAll("circle")) {
      assert.ok(Math.abs(Number(handle.getAttribute("r")) * 2 * scale - 6) < 1e-9);
    }
  }
});

// Exécute les vrais constructeurs SVG isolés, sans démarrer l'application ni
// simuler son rendu : ce test vérifie les dimensions/transformations produites.
function legacyHelpers(f) {
  const beforeStartup = legacyDemoSource.slice(0, legacyDemoSource.indexOf("  global.BezierLevelDemo ="));
  vm.runInContext(
    `${beforeStartup}\n global.TestGuides = { addPerfectBlueprint, addNodes, addHandles, addPresses, addKeyPrompt, addCursor, refreshViewport }; })(window);`,
    f.context,
  );
  return f.window.TestGuides;
}

const guidePoints = [100, 200].map((x) => ({ x, y: 100, in: { x: x - 30, y: 80 }, out: { x: x + 30, y: 120 } }));

test("Anciennes démos : cercles, plume et touche gardent leurs pixels après zoom", () => {
  const f = fixture(),
    helpers = legacyHelpers(f),
    group = new f.Element("g");
  let scale = 1;
  f.stage.getScreenCTM = () => ({ a: scale });
  f.layer.append(group);
  const presses = [
    { index: 0, time: 0 },
    { index: 1, time: 100 },
  ];
  helpers.addPerfectBlueprint(group, guidePoints);
  helpers.addNodes(group, guidePoints, presses);
  helpers.addHandles(group, guidePoints, presses);
  helpers.addPresses(group, guidePoints, presses);
  helpers.addKeyPrompt(group, {
    key: "Maj",
    segment: "1-2",
    x: 150,
    y: 100,
    delay: 0,
    duration: 100,
    label: "MAINTENIR",
    value: "⇧ Maj",
  });
  helpers.addCursor(group, new f.Element("path"), { positions: [], presses }, guidePoints[0], true);
  for (scale of [0.5, 1, 2.45, 16]) {
    helpers.refreshViewport();
    for (const item of group.querySelectorAll("[data-demo-screen-x]")) {
      const inverseScale = Number(item.getAttribute("transform").match(/scale\(([^)]+)\)/)[1]);
      assert.ok(Math.abs(inverseScale * scale - 1) < 1e-9);
    }
    for (const circle of group.querySelectorAll("[data-demo-radius]")) {
      assert.ok(
        Math.abs(Number(circle.getAttribute("r")) * scale - Number(circle.getAttribute("data-demo-radius"))) < 1e-9,
      );
      assert.ok(Number(circle.getAttribute("r")) * scale <= 6);
    }
  }
  assert.equal(Number(group.querySelector(".level-demo-node").querySelector("circle").getAttribute("r")), 8);
  const key = group.querySelector(".level-demo-key");
  assert.equal(Number(key.querySelector("rect").getAttribute("height")), 22);
  assert.equal(key.querySelector("text").textContent, "Maj");
  assert.equal(key.getAttribute("aria-label"), "MAINTENIR ⇧ Maj");
  assert.equal(Number(group.querySelector(".level-demo-cursor").querySelector("image").getAttribute("width")), 16);
  assert.equal(group.querySelector(".level-demo-cursor-halo"), null);
  // Les repères conservés après la démo doivent aussi rester fixes.
  const blueprint = group.querySelector(".level-demo-blueprint");
  f.layer.replaceChildren(blueprint);
  scale = 3;
  helpers.refreshViewport();
  assert.equal(Number(blueprint.querySelector(".level-demo-blueprint-node").getAttribute("r")), 5 / 3);
});

test("Anciennes démos : l’accent suit un seul nœud à la fois", () => {
  const f = fixture(),
    helpers = legacyHelpers(f),
    group = new f.Element("g");
  f.layer.append(group);
  const presses = [
    { index: 0, time: 0 },
    { index: 1, time: 100 },
  ];
  helpers.addNodes(group, guidePoints, presses);
  const timeline = {
    positions: [
      { point: guidePoints[0], time: 0 },
      { point: guidePoints[1], time: 200 },
    ],
    presses,
    segments: [{ start: 0, duration: 200, length: 100 }],
    duration: 200,
    progressLength: 100,
  };
  helpers.addCursor(group, new f.Element("path"), timeline, guidePoints[0], false);
  f.advance(150);
  const current = group.querySelectorAll(".is-current");
  assert.equal(current.length, 1);
  assert.equal(current[0].getAttribute("data-demo-point"), "2");
});

test("Repères Départ/Fin : 12 px, un seul halo de 20 px et hitboxes inchangées", () => {
  const f = fixture(),
    target = new f.Element("g");
  let scale = 1;
  const state = { settings: { targetVisible: true }, activePathIndex: null, paths: [], hintLevel: 0 };
  const level = {
    closed: false,
    starts: [guidePoints[0]],
    ends: [guidePoints[1]],
    solution: [{ points: guidePoints }],
  };
  Object.assign(f.context, {
    state,
    VISUAL_GUIDES: f.window.BezierPenCatalog.VISUAL_GUIDES,
    $: { targetStartLayer: target },
    createSvg: (tag, attrs) => {
      const el = new f.Element(tag);
      Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
      return el;
    },
    currentLevel: () => level,
    freePlay: () => false,
    currentPenProfileId: () => "bezier-game",
    expectedContourCount: () => 1,
    finishedPaths: () => [],
    guidedStartPoint: () => guidePoints[0],
    guidedEndPoint: () => guidePoints[1],
    arrivedAtGuidedEnd: () => state.paths[0]?.points.length === 2,
    expectedNodesForContour: () => 2,
    appendGuidedLabel: () => {},
    stageUnitsForPixels: (pixels) => pixels / scale,
    clamp: (x, min, max) => Math.max(min, Math.min(max, x)),
    distance: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  });
  const renderer = appSource.slice(
    appSource.indexOf("  function renderTargetHelpers()"),
    appSource.indexOf("  function renderBudget()"),
  );
  vm.runInContext(renderer, f.context);
  for (scale of [0.5, 1, 2.45, 16]) {
    f.context.renderTargetHelpers();
    assert.equal(target.querySelectorAll(".guided-marker-halo").length, 1);
    for (const circle of target.querySelectorAll("circle")) {
      const expected = circle.classList.contains("guided-marker-halo")
        ? 20
        : circle.classList.contains("guided-start-dot")
          ? 8
          : circle.classList.contains("guided-start-bubble")
            ? 26
            : 12;
      assert.ok(Math.abs(Number(circle.getAttribute("r")) * 2 * scale - expected) < 1e-9);
    }
  }
  state.activePathIndex = 0;
  state.paths = [{ points: [guidePoints[0]] }];
  f.context.renderTargetHelpers();
  assert.equal(target.querySelectorAll(".guided-marker-halo").length, 0);
  state.paths[0].points.push(guidePoints[1]);
  f.context.renderTargetHelpers();
  assert.equal(target.querySelectorAll(".guided-marker-halo").length, 1);
  assert.ok(target.querySelector(".guided-marker-halo").classList.contains("is-end"));
  assert.deepEqual(clone(f.window.BezierPenCatalog.GUIDED), { startRadiusPx: 8, endRadiusPx: 8, magnetRadiusPx: 10 });
});

test("Aides sobres : seul le point de départ clignote, sauf mouvement réduit, et commandes tactiles conservées", () => {
  assert.doesNotMatch(
    cursorStyles + mainStyles,
    /animation:\s*(guided-start-marker-breathe|guided-start-halo-breathe|guided-halo-pulse|solution-node-breathe|level-demo-pulse)/,
  );
  assert.match(mainStyles, /animation: guided-marker-cue 900ms ease-out both/);
  assert.match(mainStyles, /prefers-reduced-motion: reduce\)[^}]*\.guided-start-dot \{\s*animation: none/);
  assert.match(
    mainStyles,
    /\.keyboard-dock-menu \.modifier-button \{ min-height: 44px !important; min-width: 44px !important;/,
  );
  assert.match(mainStyles, /\.keyboard-dock-menu \.dock-menu-label svg\s*\{\s*width: 16px;\s*height: 16px;/);
  assert.match(cursorStyles, /\.academy-lesson-copy kbd\s*\{[^}]*height: 22px;/);
  assert.match(
    cursorStyles,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.guided-marker-halo,[\s\S]*animation: none/,
  );
});

test("La vérification attend le relâchement du pointeur, pas celui d’Alt", () => {
  const f = fixture();
  f.start();
  f.down();
  f.state.paths = clone(f.model.sample(f.timeline, f.timeline.steps[0].end - 0.001).paths);
  f.emit("keyup");
  f.advance();
  assert.equal(f.controls().dataset.lessonStep, "0");
  f.emit("pointerup");
  f.advance();
  assert.equal(f.controls().dataset.lessonStep, "1");
});

test("Annuler après la fin restaure les repères ; le redimensionnement ne les ressuscite pas", () => {
  const f = fixture();
  f.start();
  f.state.paths = clone(f.model.sample(f.timeline, f.timeline.duration).paths);
  f.changed();
  assert.equal(f.controls().dataset.lessonMode, "complete");
  assert.equal(f.layer.children.length, 0);
  f.resize();
  f.api.refreshViewport();
  assert.equal(f.layer.children.length, 0);
  f.state.paths[0].finished = false;
  f.changed();
  assert.equal(f.controls().dataset.lessonMode, "practice");
  assert.ok(f.query(".academy-lesson-active-node"));
  f.state.paths[0].finished = true;
  f.changed();
  assert.equal(f.controls().dataset.lessonMode, "complete");
});

test("Annuler après le score automatique reprend la leçon guidée", () => {
  const f = fixture();
  f.start();
  f.state.paths = clone(f.model.sample(f.timeline, f.timeline.duration).paths);
  f.state.lastScore = { passed: true };
  f.changed();
  f.state.lastScore = null;
  f.state.paths[0].finished = false;
  f.changed();
  assert.equal(f.api.isActive(), true);
  assert.equal(f.controls().dataset.lessonMode, "practice");
  assert.ok(f.query(".academy-lesson-active-node"));
});

test("La pause fige le dessin et une reprise du tracé enlève le fantôme", () => {
  const f = fixture();
  f.start();
  f.advance(1000);
  f.action("Pause").fire("click");
  const drawing = f.query(".academy-lesson-path"),
    before = drawing.getAttribute("d");
  assert.ok(before);
  f.advance(5000);
  assert.equal(drawing.getAttribute("d"), before);
  f.down();
  assert.equal(
    drawing.getAttribute("d"),
    "",
    "Un dessin de démonstration recouvre encore le vrai geste pendant la pause",
  );
  assert.equal(f.controls().dataset.lessonMode, "practice");
});

test("L’arrière-plan suspend immédiatement la leçon même sans nouvelle frame", () => {
  const f = fixture();
  f.start();
  f.advance(1000);
  const before = f.query(".academy-lesson-path").getAttribute("d");
  f.hidden(true);
  assert.ok(f.action("Reprendre"), "Le contrôleur attend une frame que le navigateur caché peut suspendre");
  assert.equal(f.pending(), 0);
  f.advance(60_000);
  f.hidden(false);
  f.advance();
  assert.equal(f.query(".academy-lesson-path").getAttribute("d"), before);
  f.action("Reprendre").fire("click");
  f.advance(100);
  assert.equal(f.controls().dataset.lessonMode, "playing");
});

test("Sortir conserve la tentative et restaure la description et le focus du plateau", () => {
  const f = fixture();
  f.start();
  f.state.paths = [{ points: [] }];
  const before = clone(f.state);
  f.action("Sans guidage").fire("click");
  assert.deepEqual(f.state, before);
  assert.equal(f.api.isActive(), false);
  assert.equal(f.document.activeElement, f.stage);
  assert.equal(f.stage.getAttribute("aria-describedby"), "existing-instruction");
  assert.equal(f.root.dataset.academyLesson, undefined);
  assert.equal(f.pending(), 0);
  assert.equal(f.layer.children.length, 0);
});

test("Un bouton quitte la leçon au clic sans déplacer sa cible pendant l’appui", () => {
  const f = fixture();
  f.start();
  const tools = new f.Element("button"),
    icon = new f.Element("svg");
  tools.id = "focus-stage-button";
  tools.append(icon);
  f.root.append(tools);
  f.api.onInput({ type: "pointerdown", target: icon });
  assert.equal(f.api.isActive(), true, "La restauration de l’en-tête déplace le bouton avant le clic");
  assert.equal(f.root.dataset.academyLesson, "true");
  f.emit("click", icon);
  assert.equal(f.api.isActive(), false);
  assert.equal(f.root.dataset.academyLesson, undefined);
});

test("Recommencer sans aide utilise le redémarrage de l’éditeur sans relancer la leçon", () => {
  const f = fixture();
  f.start();
  f.advance(5000);
  f.state.paths = [{ points: [] }];
  f.action("Recommencer sans aide").fire("click");
  assert.equal(f.restarts(), 1);
  assert.deepEqual(f.state.paths, []);
  assert.equal(f.state.hintUsed, false);
  assert.equal(f.api.isActive(), false);
});

test("« À vous » reprend la dernière image de la démonstration, sur chaque geste d’Academy", () => {
  const levels = fixture().window.BEZIER_ACADEMY_LEVELS.filter((level) => level.pedagogy?.guidedSteps);
  assert.ok(levels.length >= 4);
  let compared = 0;
  for (const { id } of levels) {
    const f = fixture({ id });
    const shown = () =>
      f
        .query(".academy-lesson-handles")
        .querySelectorAll("line")
        .map((line) => ["x1", "y1", "x2", "y2"].map((name) => Math.round(Number(line.getAttribute(name)))).join());
    f.start();
    for (const [index, step] of f.timeline.steps.entries()) {
      if (index) {
        f.state.paths = clone(f.model.sample(f.timeline, step.start - 0.001).paths);
        f.changed();
      }
      if (f.controls().dataset.lessonMode === "complete") break;
      assert.equal(f.controls().dataset.lessonStep, String(index), `${id} : geste ${index + 1}`);
      if (f.controls().dataset.lessonMode !== "playing") f.action("Revoir ce geste").fire("click");
      f.advance(step.end - step.start - 2);
      const demo = shown();
      f.advance(10);
      assert.equal(f.controls().dataset.lessonMode, "practice", `${id} : geste ${index + 1}`);
      assert.deepEqual(shown(), demo, `${id}, geste ${index + 1} : le repère ne montre pas les poignées de la démo`);
      compared += 1;
    }
  }
  assert.ok(compared > levels.length);
});

test("Mouvement réduit : repère unique et aucun minuteur d’animation", () => {
  const f = fixture({ id: "cercle-equilibre", reduced: true });
  f.start();
  assert.equal(f.pending(), 0);
  assert.equal(f.controls().dataset.lessonMode, "practice");
  assert.equal(
    f.query(".academy-lesson-handles").children.length,
    4,
    "Le premier geste crée deux poignées : le repère doit montrer les deux",
  );
  assert.equal(f.query(".academy-lesson-cursor").style.display, "none");
  const message = f.query("#academy-lesson-instruction").textContent;
  f.resize();
  assert.equal(f.query("#academy-lesson-instruction").textContent, message);
  f.action("Revoir ce geste").fire("click");
  assert.equal(f.pending(), 0);
});

test("La lecture complète reste disponible jusqu’à une sortie explicite", () => {
  const f = fixture({ id: "arche" });
  f.start();
  f.advance(f.timeline.duration);
  assert.equal(f.controls().dataset.lessonMode, "paused");
  assert.ok(f.layer.children.length);
  const message = f.query("#academy-lesson-instruction").textContent;
  f.advance(60_000);
  f.resize();
  assert.equal(f.query("#academy-lesson-instruction").textContent, message);
  f.action("Dessiner").fire("click");
  assert.equal(f.api.isActive(), false);
});

test("Le cadrage réserve la plume et les poignées réfléchies pour toute la leçon", () => {
  const f = fixture();
  f.start();
  const bounds = f.api.getFramingBounds(f.level.id);
  const end = f.level.solution[0].points.at(-1);
  const reflected = { x: 2 * end.x - end.in.x, y: 2 * end.y - end.in.y };
  assert.ok(
    reflected.y >= bounds.y && reflected.y <= bounds.y + bounds.height,
    "La poignée d’arrivée manque au cadrage",
  );
  for (const phase of f.timeline.phases)
    for (const p of [phase.from, phase.to]) {
      assert.ok(
        p.x >= bounds.x && p.x <= bounds.x + bounds.width && p.y >= bounds.y && p.y <= bounds.y + bounds.height,
      );
    }
  f.advance(5000);
  f.state.paths = clone(f.model.sample(f.timeline, f.timeline.steps[0].end - 0.001).paths);
  f.changed();
  assert.deepEqual(f.api.getFramingBounds(f.level.id), bounds, "Le cadrage saute entre deux gestes");
  assert.equal(f.api.getFramingBounds("segment-ouvert"), null, "Une ancienne leçon cadre le nouveau niveau");
});

test("La fin automatique appartient à la leçon Bézier Game et respecte les autres profils", () => {
  const f = fixture({ id: "segment-ouvert", reduced: true });
  f.start();
  assert.equal(f.api.autoFinishOnArrival(f.level.id), true);
  assert.equal(f.api.autoFinishOnArrival("angle-droit"), false);
  f.api.stop();
  assert.equal(f.api.autoFinishOnArrival(f.level.id), false);
  f.state.settings.penProfile = "figma";
  f.start();
  assert.equal(f.api.autoFinishOnArrival(f.level.id), false);
  assert.equal(f.action("Sans guidage").hidden, false);
});

// Contrats des assets uniquement : ils ne remplacent pas une inspection visuelle.
for (const profile of ["illustrator", "affinity", "figma", "bezier-game"]) {
  test(`Plume ${profile} : SVG vectoriel 16 px, cadré sans étirement ni découpe`, () => {
    const rule = cursorStyles.split(`html[data-pen-profile="${profile}"] {`)[1]?.split("}")[0];
    const encoded = rule?.match(/url\("data:image\/svg\+xml,([^"\n]+)"\)/)?.[1];
    assert.ok(encoded, "Un SVG embarqué doit fonctionner aussi en file: et en standalone");
    const svg = decodeURIComponent(encoded);
    assert.match(svg, /width='16' height='16' viewBox='0 0 16 16'/);
    assert.deepEqual(
      [...svg.matchAll(/<([a-zA-Z][\w:-]*)\b/g)].map((match) => match[1]),
      ["svg", "path", "path", "circle"],
      "Seulement des tracés natifs : ni image matricielle, ni masque, ni filtre",
    );
    const outline = svg.match(/<path d='([^']+)'/)?.[1];
    assert.match(outline, /^M1 1 [\d .]+Z$/, "Une seule silhouette fermée, pointe alignée sur le hotspot");
    const coordinates = outline.match(/[\d.]+/g).map(Number);
    assert.equal(coordinates.length % 2, 0);
    const stroke = Number(svg.match(/stroke-width='([^']+)'/)[1]);
    assert.ok(stroke <= 1, "Contour trop épais à la taille native");
    assert.ok(
      coordinates.every(
        (coordinate) =>
          Number.isFinite(coordinate) && coordinate - stroke / 2 >= 0.5 && coordinate + stroke / 2 <= 15.5,
      ),
      "Le contour déborde sur le bord du canevas",
    );
    assert.match(cursorStyles, /cursor: var\(--pen-tool-cursor\) 1 1, crosshair/);
  });
}

test("La plume de démonstration garde 16 px et sa pointe exacte après redimensionnement", () => {
  const f = fixture();
  let scale = 0.5;
  f.stage.getScreenCTM = () => ({ a: scale });
  f.start();
  const cursor = f.query(".academy-lesson-cursor"),
    pen = cursor.querySelector("image");
  assert.equal(Number(pen.getAttribute("width")), 16);
  assert.equal(Number(pen.getAttribute("height")), 16);
  assert.equal(pen.getAttribute("preserveAspectRatio"), "xMidYMid meet");
  assert.equal(pen.getAttribute("href"), "data:image/svg+xml,unit-test-pen");
  assert.equal(Number(pen.getAttribute("x")) + 1, 0);
  assert.equal(Number(pen.getAttribute("y")) + 1, 0);
  assert.equal(Number(cursor.querySelector("circle").getAttribute("r")), 6);
  for (scale of [0.5, 1, 2.45]) {
    f.resize();
    const inverseScale = Number(cursor.getAttribute("transform").match(/scale\(([^)]+)\)/)[1]);
    assert.ok(Math.abs(16 * inverseScale * scale - 16) < 1e-9, "Le zoom agrandit la plume");
  }
});

test("Le zoom caméra sans resize conserve la plume à 16 px, même en pause", () => {
  const f = fixture();
  let scale = 1;
  f.stage.getScreenCTM = () => ({ a: scale });
  f.start();
  f.advance(100);
  const cursor = f.query(".academy-lesson-cursor");
  for (const paused of [false, true]) {
    if (paused) f.action("Pause").fire("click");
    const frames = f.pending();
    for (scale of [2.45, 0.5, 1]) {
      f.api.refreshViewport();
      const inverseScale = Number(cursor.getAttribute("transform").match(/scale\(([^)]+)\)/)[1]);
      assert.ok(Math.abs(16 * inverseScale * scale - 16) < 1e-9, "Changer le zoom caméra grossit la plume");
      assert.equal(f.pending(), frames, "Le zoom relance la lecture ou ajoute un minuteur");
    }
  }
  f.api.stop();
  assert.doesNotThrow(() => f.api.refreshViewport());
});
