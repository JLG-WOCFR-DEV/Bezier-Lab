import assert from "node:assert/strict";

const settle = (page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

// Browser coverage, deliberately separate from the browser-free model checks.
export async function checkLessonPresentation(page, id) {
  const details = await page.evaluate((levelId) => {
    const level = window.BEZIER_ACADEMY_LEVELS.find((item) => item.id === levelId);
    const timeline = window.BezierPenDemoModel.build(level);
    const unequalClosures = level.solution.filter((path) => {
      const p = path.points[0];
      return path.closed && Math.hypot(p.in.x + p.out.x - 2 * p.x, p.in.y + p.out.y - 2 * p.y) > 0.01;
    }).length;
    return {
      unequalClosures,
      idealNodes: level.idealNodes,
      constrained: timeline.phases.filter(
        (phase) => ["press", "close"].includes(phase.kind) && phase.modifier === "Maj",
      ).length,
      closingDrags: timeline.phases.filter((phase) => phase.kind === "closure-drag").length,
      cursor: document.querySelector(".academy-lesson-cursor image")?.getAttribute("href"),
      path: document.querySelector(".academy-lesson-path")?.getAttribute("d"),
      final: window.BezierPenDemoModel.pathData(level.solution),
      oldBlueprints: document.querySelectorAll(".level-demo-blueprint").length,
    };
  }, id);
  assert.ok(details.cursor?.startsWith("data:image/svg+xml"), "La démonstration n’utilise pas la plume du profil");
  assert.equal(details.oldBlueprints, 0, "La solution entière reste affichée avant le geste");
  assert.notEqual(details.path, details.final, "Le chemin final est préconstruit dans le DOM");
  assert.equal(await page.locator(".academy-lesson-preview").count(), 1);
  if (id === "angles-nets") assert.equal(details.constrained, details.idealNodes, "Maj manque sur un côté");
  assert.equal(details.closingDrags, details.unequalClosures, "La fermeture ne respecte pas les poignées du niveau");
  // Attente et compte dans la même image : la leçon avance entre deux appels.
  const active = await page.waitForFunction(() => document.querySelectorAll(".academy-lesson-active-node").length);
  assert.equal(await active.jsonValue(), 1, "Plusieurs nœuds futurs sont mis en avant");
  const pause = page.getByRole("button", { name: "Pause", exact: true });
  if (await pause.isVisible()) {
    await pause.click();
    const before = await page.locator(".academy-lesson-drawing").innerHTML();
    await page.waitForTimeout(100);
    assert.equal(await page.locator(".academy-lesson-drawing").innerHTML(), before, "Pause laisse avancer la courbe");
    await page.getByRole("button", { name: "Reprendre", exact: true }).click();
  }
}

// Execute the demonstration recipe with real mouse and key events, never by
// copying its geometry into the editor. This also exercises Alt on closure.
export async function traceLessonGestures(page, id, { steps = null, afterStep } = {}) {
  const timeline = await page.evaluate(
    (levelId) => window.BezierPenDemoModel.build(window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === levelId)),
    id,
  );
  const screen = (point) =>
    page.locator("#game-stage").evaluate((stage, p) => {
      const transformed = new DOMPoint(p.x, p.y).matrixTransform(stage.getScreenCTM());
      return { x: transformed.x, y: transformed.y };
    }, point);
  let held = "";
  for (const phase of timeline.phases) {
    if (steps && !steps.includes(phase.stepIndex)) continue;
    const key = phase.modifier === "Maj" ? "Shift" : phase.modifier === "Alt" ? "Alt" : "";
    if (held !== key) {
      if (held) await page.keyboard.up(held);
      if (key) await page.keyboard.down(key);
      held = key;
    }
    const point = await screen(phase.to);
    if (["approach", "move", "drag", "independent", "closure-drag"].includes(phase.kind))
      await page.mouse.move(point.x, point.y, { steps: 5 });
    else if (["press", "close"].includes(phase.kind)) await page.mouse.down();
    else if (phase.kind === "release") await page.mouse.up();
    else if (phase.kind === "finish") await page.keyboard.press("Escape");
    await settle(page);
    if (["release", "finish"].includes(phase.kind) && afterStep) await afterStep(phase.stepIndex);
  }
  if (held) await page.keyboard.up(held);
  await settle(page);
  // Outside the introductory lesson, profiles retain their manual finish.
  if (
    (!steps || steps.includes(timeline.steps.length - 1)) &&
    timeline.steps.at(-1).autoFinish &&
    (await page.evaluate(() => window.BezierLab.getState().activePathIndex !== null))
  ) {
    await page.keyboard.press("Escape");
    await settle(page);
  }
}

export async function runGuidedLessonChecks(page) {
  for (const id of ["segment-ouvert", "angle-droit", "pont-courbe", "cercle-equilibre"]) {
    await page.evaluate((levelId) => {
      window.BezierLab.loadLevel(levelId);
      window.BezierLab.setProfile("bezier-game");
      window.BezierLab.setGuidedAutoFinish(false);
    }, id);
    await settle(page);
    const demo = await page.evaluate(() => window.BezierLevelDemo.start({ force: true }));
    assert.ok(demo.guided);
    await page.locator('#academy-demo-controls[data-lesson-mode="practice"]').waitFor();
    const controls = page.locator("#academy-demo-controls");
    assert.equal(await controls.getAttribute("data-lesson-step"), "0", "Le temps seul fait avancer le tutoriel");
    const start = await page.locator("#game-stage").evaluate((stage, levelId) => {
      const p = window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === levelId).solution[0].points[0];
      const q = new DOMPoint(p.x, p.y).matrixTransform(stage.getScreenCTM());
      return { x: q.x, y: q.y };
    }, id);
    const curved = await page.evaluate(
      (levelId) => window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === levelId).demo === "handles",
      id,
    );
    if (curved) await page.mouse.click(start.x, start.y);
    else {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + 30, start.y - 30, { steps: 5 });
      await page.mouse.up();
    }
    await settle(page);
    assert.equal(await controls.getAttribute("data-lesson-step"), "0", "Un geste incorrect valide la leçon");
    assert.equal(await page.locator(".academy-lesson-active-node").count(), 1);
    await page.locator("#undo-button").click();
    await settle(page);
    assert.equal(
      await page.evaluate(() => window.BezierLab.getState().paths.reduce((n, p) => n + p.points.length, 0)),
      0,
    );
    await traceLessonGestures(page, id);
    assert.equal(await controls.getAttribute("data-lesson-mode"), "complete");
    // Undo after completion restores the hint layer, not detached SVG nodes.
    await page.locator("#undo-button").click();
    await settle(page);
    assert.equal(await controls.getAttribute("data-lesson-mode"), "practice");
    assert.equal(await page.locator(".academy-lesson-active-node").count(), 1);
    await page.locator("#redo-button").click();
    await settle(page);
    await page.evaluate(() => window.BezierLab.evaluate());
    await settle(page);
    const score = await page.evaluate(() => window.BezierLab.getState().lastScore);
    assert.ok(score.passed && score.hintUsed && !score.mastered, `${id} : aide ou résultat incorrect`);
    await page.locator("#stage-result-correct").click();
    await settle(page);
    assert.equal(await page.evaluate(() => window.BezierAcademyLesson.isActive()), false);
    assert.equal(await page.evaluate(() => window.BezierLab.getState().hintUsed), false);
    await traceLessonGestures(page, id);
    await page.evaluate(() => window.BezierLab.evaluate());
    await settle(page);
    assert.ok(
      await page.evaluate(() => window.BezierLab.getState().lastScore.mastered),
      `${id} : reprise sans aide non maîtrisée`,
    );
  }
}
