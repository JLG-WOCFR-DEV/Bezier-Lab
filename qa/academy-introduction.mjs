import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { traceLessonGestures } from "./tutorial-lessons.mjs";

const settle = (page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const directory = new URL("artifacts/academy-introduction/", import.meta.url);

async function framing(page) {
  return page.evaluate(() => {
    const level = window.BEZIER_ACADEMY_LEVELS.find((item) => item.id === window.BezierLab.getState().levelId);
    const timeline = window.BezierPenDemoModel.build(level);
    const stage = document.getElementById("game-stage"),
      matrix = stage.getScreenCTM();
    const top = document.querySelector(".stage-toolbar").getBoundingClientRect().bottom;
    const bottom = document.querySelector(".bottom-command-dock").getBoundingClientRect().top;
    const positions = timeline.phases.flatMap((phase) => [phase.from, phase.to]);
    const points = positions.map((p) => new DOMPoint(p.x, p.y).matrixTransform(matrix));
    return { top, bottom, width: innerWidth, points: points.map((p) => ({ x: p.x, y: p.y })) };
  });
}

function assertFraming(result, label) {
  assert.ok(
    result.points.every(
      (p) => p.x >= 12 && p.x <= result.width - 12 && p.y >= result.top + 8 && p.y <= result.bottom - 8,
    ),
    `${label} : une position de la plume est masquée ou hors écran : ${JSON.stringify(result)}`,
  );
}

export async function runAcademyIntroductionChecks(context, url) {
  await mkdir(directory, { recursive: true });
  const cases = [];
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
    { width: 280, height: 844 },
  ]) {
    const page = await context.newPage();
    try {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${url}?testState=clean&skipIntro=1`, { waitUntil: "load" });
      await page.evaluate(async () => {
        await window.BezierFeatures.load("curriculum");
        await window.BezierFeatures.load("level-demo");
        window.BezierLab.setLevelTrack("academy");
        window.BezierLab.setProfile("bezier-game");
        window.BezierLab.loadLevel("segment-ouvert");
        // The clean harness suppresses automatic demos. Restore the ordinary
        // route once the isolated state is loaded to test real continuation.
        history.replaceState(null, "", `${location.pathname}?skipIntro=1`);
      });
      await settle(page);
      await page.evaluate(() => window.BezierLevelDemo.start({ force: true }));
      await settle(page);
      assert.equal(await page.locator("html").getAttribute("data-academy-focus"), "true");
      const header = await page.locator(".header-view-controls").boundingBox();
      const camera = await page.locator("#game-stage").getAttribute("viewBox");
      assertFraming(await framing(page), `${viewport.width}px Segment`);
      await traceLessonGestures(page, "segment-ouvert", { steps: [0] });
      await settle(page);
      assert.deepEqual(
        await page.locator(".header-view-controls").boundingBox(),
        header,
        "Le premier clic déplace les commandes",
      );
      assert.equal(
        await page.locator("#game-stage").getAttribute("viewBox"),
        camera,
        "Le premier clic déplace la cible",
      );
      assert.ok(await page.locator(".layout-switcher").isHidden(), "Les profils réapparaissent pendant le dessin");
      await traceLessonGestures(page, "segment-ouvert", { steps: [1] });
      await page.locator("#stage-result-sheet.is-academy-intro").waitFor({ state: "visible" });
      await settle(page);
      assert.equal(await page.locator("#game-stage").getAttribute("viewBox"), camera, "La réussite déplace la cible");
      const result = await page.evaluate(() => window.BezierLab.getState());
      assert.ok(result.lastScore.passed && result.lastScore.hintUsed && !result.lastScore.mastered);
      assert.equal(result.settings.guidedAutoFinish, false, "La leçon a changé la préférence de fin automatique");
      assert.equal(result.activePathIndex, null, "Le segment attend encore Terminer");
      assert.ok(await page.locator("#stage-result-summary").isHidden());
      await page.screenshot({ path: new URL(`resultat-${viewport.width}.png`, directory).pathname });
      await page.locator("#stage-result-details").click();
      assert.ok(await page.locator("#stage-result-summary").isVisible());
      assert.ok(await page.locator("#stage-result-replay").isVisible());
      await page.locator("#stage-result-details").click();
      await page.locator("#undo-button").click();
      await settle(page);
      assert.equal(await page.locator("#academy-demo-controls").getAttribute("data-lesson-mode"), "practice");
      if (viewport.width > 760) await page.locator("#redo-button").click();
      else {
        await page.locator("#game-stage").focus();
        await page.keyboard.press("Control+Shift+z");
      }
      await settle(page);
      await page.evaluate(() => window.BezierLab.evaluate());
      await page.locator("#stage-result-next").click();
      await page.locator('#stage-frame[data-level-demo="angle-droit"]').waitFor();
      assert.equal(await page.locator("#academy-demo-controls").getAttribute("data-lesson-step"), "0");
      await traceLessonGestures(page, "angle-droit");
      await page.locator("#stage-result-next").click();
      await page.waitForFunction(() => window.BezierLab.getState().levelId === "chevron-45");
      assert.equal(
        await page.evaluate(() => window.BezierAcademyLesson.isActive()),
        false,
        "Une leçon guidée est imposée au troisième niveau",
      );
      await page.locator("#stage-levels-button").click();
      await page.locator("#stage-level-picker:popover-open").waitFor();
      await settle(page); // The native popover dispatches its toggle event asynchronously.
      assert.equal(await page.locator("#stage-levels-button").getAttribute("aria-expanded"), "true");
      assert.equal(await page.locator("#stage-level-select option").count(), 22);
      assert.ok(
        (await page.locator("#level-panel").isHidden()) && (await page.locator("#inspector-panel").isHidden()),
        "Niveaux ouvre l’atelier complet",
      );
      await page.locator("#stage-level-select").selectOption("pont-courbe");
      assert.equal(
        await page.evaluate(() => window.BezierLab.getState().levelId),
        "chevron-45",
        "La sélection change de niveau avant confirmation",
      );
      await page.locator("#stage-level-open").click();
      await page.locator('#stage-frame[data-level-demo="pont-courbe"]').waitFor();
      await settle(page);
      assert.equal(await page.locator("#stage-levels-button").getAttribute("aria-expanded"), "false");
      assertFraming(await framing(page), `${viewport.width}px Pont`);
      await page.screenshot({ path: new URL(`pont-${viewport.width}.png`, directory).pathname });
      await traceLessonGestures(page, "pont-courbe", { steps: [0] });
      assert.equal(await page.locator("#academy-demo-controls").getAttribute("data-lesson-step"), "1");
      await page.locator("#stage-help-button").click();
      await page.locator("#advanced-mode-toggle").check();
      await page.keyboard.press("Escape");
      await page.locator("#focus-stage-button").click();
      await settle(page);
      assert.equal(await page.locator("html").getAttribute("data-academy-focus"), "false");
      assert.ok(await page.locator(".layout-switcher").isVisible(), "Outils ne révèle plus les profils");
      assert.equal(
        await page.evaluate(() => window.BezierLab.getState().paths[0].points.length),
        1,
        "Outils perd le dessin",
      );
      cases.push({
        ...viewport,
        segmentAutomatic: true,
        stableHeader: true,
        framedHandles: true,
        picker: true,
        undo: true,
      });
    } finally {
      await page.close();
    }
  }
  const page = await context.newPage();
  try {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(`${url}?testState=clean&skipIntro=1`, { waitUntil: "load" });
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      await window.BezierFeatures.load("level-demo");
      window.BezierLab.loadLevel("pont-courbe");
    });
    await settle(page);
    await page.evaluate(() => window.BezierLevelDemo.start({ force: true }));
    await page.waitForTimeout(150);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const before = await page.locator(".academy-lesson-drawing").innerHTML();
    await page.waitForTimeout(150);
    assert.equal(await page.locator(".academy-lesson-drawing").innerHTML(), before);
    assertFraming(await framing(page), "Pont animé");
    await page.screenshot({ path: new URL("pont-animation-pause.png", directory).pathname });
    await page.getByRole("button", { name: "Reprendre", exact: true }).click();
    await page.locator('#academy-demo-controls[data-lesson-mode="practice"]').waitFor();
    assert.equal(
      await page.locator("#academy-demo-controls").getAttribute("data-lesson-step"),
      "0",
      "Le temps valide un geste",
    );
    cases.push({ motion: "normal", pause: true, timeDoesNotAdvancePractice: true });
  } finally {
    await page.close();
  }
  return { cases, artifacts: directory.pathname };
}
