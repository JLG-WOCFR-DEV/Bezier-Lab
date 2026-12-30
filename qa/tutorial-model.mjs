import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

// No browser, server or DOM emulation: exercise the pure gesture model against
// the real catalog, and preserve this independent check in the regular QA gate.
const root = new URL("../", import.meta.url);
const scope = {
  window: {},
  URL,
  URLSearchParams,
  document: {
    baseURI: "file:///academy/index.html?testState=clean",
    getElementById: () => null,
    addEventListener: () => {},
  },
  localStorage: { getItem: () => null, setItem: () => {} },
};
scope.window.document = scope.document;
vm.createContext(scope);
await vm.runInContext(await readFile(new URL("levels.js", root), "utf8"), scope);
await vm.runInContext(await readFile(new URL("modules/pen-demo-model.js", root), "utf8"), scope);
const model = scope.window.BezierPenDemoModel;
const levels = scope.window.BEZIER_ACADEMY_LEVELS;
const local = (value) => JSON.parse(JSON.stringify(value));
const get = (id) => levels.find((level) => level.id === id);
const normalizedPath = (d) =>
  d.replace(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi, (number) => String(Math.round(Number(number) * 1e6) / 1e6));
let checks = 0;
const check = (name, run) => {
  run();
  checks += 1;
  console.log(`✓ ${name}`);
};

check("Identifiants, rangs, blocs, compétences et démos Academy restent stables", () => {
  const expected = [
    ["segment-ouvert", "segments", "Deux clics"],
    ["angle-droit", "segments", "Changer de direction"],
    ["chevron-45", "segments", "Angles contraints"],
    ["angles-nets", "segments", "Fermer un polygone"],
    ["pont-courbe", "courbes", "Premières poignées"],
    ["cercle-equilibre", "courbes", "Tangentes régulières"],
    ["vague-s", "courbes", "Continuité et inflexion"],
    ["coeur-debutant", "courbes", "Poignées dissociées"],
    ["arche", "hybrides", "Raccords droits-courbes"],
    ["capsule", "hybrides", "Raccords tangents"],
    ["bulle-initiation", "hybrides", "Arrondis et pointe"],
    ["goutte-asymetrique", "hybrides", "Poignées inégales"],
    ["ruban-mouvement", "compositions", "Tangentes obliques et rythme"],
    ["nuage-trois-lobes", "compositions", "Courbes de tailles différentes"],
    ["anneau-double", "compositions", "Deux contours et un trou"],
    ["coupe-retro", "compositions", "Silhouette tendue et raccords"],
    ["coeur-cuspide", "defis", "Longues poignées dissociées"],
    ["trombone-academy", "defis", "Retournements ouverts"],
    ["fusee", "defis", "Symétrie hybride"],
    ["cygne-col-de-cygne", "defis", "Contre-courbes et espace négatif"],
    ["trefle-contour", "defis", "Répétition radiale"],
    ["cadenas-double-ajour", "defis", "Trois contours et deux ouvertures"],
    ["mouette-vol", "defis", "Deux ailes, une cassure"],
    ["poire-verger", "defis", "Épaules et ventre"],
    ["fantome", "defis", "Feston et voûte"],
    ["raie-manta", "defis", "Envergure et symétrie"],
    ["cygne-lac", "defis", "Col en S"],
    ["chat-assis", "defis", "Profil et queue enroulée"],
  ];
  assert.deepEqual(local(levels.map((level) => [level.id, level.pedagogy.block, level.skill])), expected);
  assert.deepEqual(
    local(levels.flatMap((level, index) => (level.tutorial ? [index + 1] : []))),
    [1, 2, 4, 5, 6, 7, 8, 15],
  );
});

for (const level of levels)
  check(`${level.title} : solution, nœuds, contours et phases`, () => {
    const sourceBefore = JSON.stringify(level.solution);
    const timeline = model.build(level);
    const result = model.sample(timeline, timeline.duration);
    assert.equal(result.paths.length, level.solution.length);
    assert.equal(
      result.paths.reduce((sum, path) => sum + path.points.length, 0),
      level.idealNodes,
    );
    assert.equal(normalizedPath(model.pathData(result.paths)), normalizedPath(model.pathData(level.solution)));
    assert.equal(model.progress(level, timeline, result.paths).reason, "complete");
    assert.equal(JSON.stringify(level.solution), sourceBefore, "La démo modifie la solution source");
    for (const phase of timeline.phases) {
      const middle = model.sample(timeline, (phase.start + phase.end) / 2);
      assert.ok(!/NaN|Infinity|undefined/.test(middle.pathData + middle.previewData));
      if (["move", "approach"].includes(phase.kind)) {
        assert.equal(middle.pathData, model.pathData(phase.before), "Un déplacement révèle un segment non encore posé");
        assert.equal(
          middle.paths.reduce((sum, path) => sum + path.points.length, 0),
          phase.before.reduce((sum, path) => sum + path.points.length, 0),
        );
      }
      if (phase.kind === "drag" && phase.pointIndex > 0) {
        assert.notEqual(middle.pathData, model.pathData(phase.before), "La courbe ne réagit pas au glisser");
        assert.notEqual(middle.pathData, model.pathData(phase.after), "La courbe saute directement au résultat");
      }
    }
  });

check("Pont : aucun Alt et vraie déformation à l’arrivée", () => {
  const timeline = model.build(get("pont-courbe"));
  assert.ok(timeline.phases.every((phase) => phase.modifier !== "Alt"));
  const arrival = timeline.phases.find((phase) => phase.pointIndex === 1 && phase.kind === "drag");
  const endNode = get("pont-courbe").solution[0].points[1];
  assert.deepEqual(local(arrival.to), { x: 2 * endNode.x - endNode.in.x, y: 2 * endNode.y - endNode.in.y });
  const middle = model.sample(timeline, (arrival.start + arrival.end) / 2);
  const end = model.sample(timeline, timeline.duration);
  assert.notEqual(middle.pathData, end.pathData);
  assert.equal(end.paths[0].closed, false);
  assert.equal(end.paths[0].finished, true);
});

check("Croissant : la fermeture Alt ne déplace jamais la poignée de sortie", () => {
  const timeline = model.build(get("coeur-debutant"));
  const phase = timeline.phases.find((item) => item.kind === "closure-drag");
  assert.equal(phase.modifier, "Alt");
  const middle = model.sample(timeline, (phase.start + phase.end) / 2);
  assert.deepEqual(local(middle.paths[0].points[0].out), local(phase.before[0].points[0].out));
  assert.notDeepEqual(local(middle.paths[0].points[0].in), local(phase.before[0].points[0].in));
  assert.equal(middle.paths[0].closed, true);
});

check("Deux et trois contours : le survol entre contours ne crée pas de liaison", () => {
  for (const id of ["anneau-double", "cadenas-double-ajour"]) {
    const timeline = model.build(get(id));
    for (const phase of timeline.phases.filter((item) => item.kind === "approach" && item.contourIndex)) {
      const middle = model.sample(timeline, (phase.start + phase.end) / 2);
      assert.equal(middle.previewData, "");
      assert.equal(middle.paths.length, phase.contourIndex);
      assert.ok(middle.paths.every((path) => path.closed));
    }
  }
});

check("Les leçons courbes progressent sur les gestes, pas sur le temps écoulé", () => {
  for (const id of ["pont-courbe", "cercle-equilibre"]) {
    const level = get(id),
      timeline = model.build(level);
    assert.ok(level.pedagogy.guidedSteps.length);
    assert.equal(model.progress(level, timeline, []).index, 0);
    for (const [index, step] of timeline.steps.entries()) {
      const state = model.sample(timeline, step.end - 0.001).paths;
      if (step.kind === "node")
        assert.equal(model.progress(level, timeline, state).index, index + 1, `${id}, geste ${index}`);
    }
    const perfect = local(model.sample(timeline, timeline.duration).paths);
    assert.equal(model.progress(level, timeline, perfect).reason, "complete");
    const wrongHandle = local(perfect);
    wrongHandle[0].points[0].out = { x: wrongHandle[0].points[0].x, y: wrongHandle[0].points[0].y };
    assert.equal(model.progress(level, timeline, wrongHandle).reason, "outgoing");
    const wrongAnchor = local(perfect);
    wrongAnchor[0].points[0].x += 100;
    assert.equal(model.progress(level, timeline, wrongAnchor).reason, "anchor");
    const unfinished = local(perfect);
    unfinished[0].closed = false;
    unfinished[0].finished = false;
    assert.notEqual(model.progress(level, timeline, unfinished).reason, "complete");
    const extraNode = local(perfect);
    extraNode[0].points.push(local(extraNode[0].points.at(-1)));
    assert.equal(model.progress(level, timeline, extraNode).reason, "count");
    const extraContour = local(perfect);
    extraContour.push(local(perfect[0]));
    assert.equal(model.progress(level, timeline, extraContour).reason, "count");
  }
});

check("Hybrides : raccords alignés de longueurs inégales et budget de synthèse", () => {
  assert.ok(!get("goutte") && scope.window.BEZIER_ACADEMY_LEGACY_TITLES.goutte);
  const points = get("goutte-asymetrique").solution[0].points;
  assert.ok(
    points.some((p) => {
      const a = { x: p.in.x - p.x, y: p.in.y - p.y },
        b = { x: p.out.x - p.x, y: p.out.y - p.y };
      return (
        Math.abs(a.x * b.y - a.y * b.x) < 0.001 &&
        a.x * b.x + a.y * b.y < 0 &&
        Math.abs(Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)) > 5
      );
    }),
  );
  assert.equal(get("coupe-retro").solution[0].points.length, get("coupe-retro").idealNodes);
  assert.equal(levels.length, 28);
  assert.equal(levels.filter((level) => level.pedagogy.role === "core").at(-1).id, "coupe-retro");
  assert.ok(levels.indexOf(get("anneau-double")) < levels.indexOf(get("coupe-retro")));
});

check("Polygone : Maj accompagne chaque côté, fermeture comprise", () => {
  const timeline = model.build(get("angles-nets"));
  assert.equal(
    timeline.phases.filter((phase) => ["press", "close"].includes(phase.kind) && phase.modifier === "Maj").length,
    get("angles-nets").idealNodes,
  );
});

check("Quatre introductions guidées ; les premiers segments se terminent au relâchement", () => {
  const introductions = levels.filter((level) => level.pedagogy.guidedSteps?.length);
  assert.deepEqual(local(introductions.map((level) => level.id)), [
    "segment-ouvert",
    "angle-droit",
    "pont-courbe",
    "cercle-equilibre",
  ]);
  for (const level of introductions) assert.ok(level.pedagogy.guidedSteps.length);
  for (const level of introductions.filter((level) => level.pedagogy.autoFinishOnArrival)) {
    const timeline = model.build(level);
    assert.equal(timeline.steps.length, level.idealNodes);
    assert.ok(timeline.phases.every((phase) => phase.modifier !== "Échap"));
    const completed = local(model.sample(timeline, timeline.duration).paths);
    assert.equal(model.progress(level, timeline, completed).reason, "complete");
    completed[0].finished = false;
    assert.equal(model.progress(level, timeline, completed).reason, "finish");
    const manual = model.build(level, { autoFinishOnArrival: false });
    assert.equal(manual.steps.at(-1).kind, "finish", "Le profil manuel perd son geste Terminer");
  }
});

check("Goutte asymétrique : contour simple, sans croisement accidentel", () => {
  const points = get("goutte-asymetrique").solution[0].points,
    samples = [];
  for (const [i, a] of points.entries()) {
    const b = points[(i + 1) % points.length];
    for (let j = 0; j < 100; j += 1) {
      const t = j / 100,
        u = 1 - t;
      samples.push(
        Object.fromEntries(
          ["x", "y"].map((axis) => [
            axis,
            u ** 3 * a[axis] + 3 * u ** 2 * t * a.out[axis] + 3 * u * t ** 2 * b.in[axis] + t ** 3 * b[axis],
          ]),
        ),
      );
    }
  }
  const orient = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < samples.length; i += 1)
    for (let j = i + 2; j < samples.length; j += 1) {
      if (i === 0 && j === samples.length - 1) continue;
      const a = samples[i],
        b = samples[(i + 1) % samples.length],
        c = samples[j],
        d = samples[(j + 1) % samples.length];
      assert.ok(
        !(orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0),
        `Croisement près des échantillons ${i} et ${j}`,
      );
    }
});

console.log(`${checks} vérifications du modèle pédagogique réussies.`);
