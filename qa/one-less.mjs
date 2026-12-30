// « Un point de moins » : chaque solution courte se trace vraiment, et le défi n’est proposé qu’à bon escient.
import assert from "node:assert/strict";
import { traceAcademySolution } from "./academy-curriculum.mjs";

const settle = (page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

async function openGame(context, origin, viewport) {
  const page = await context.newPage();
  page.runtimeErrors = [];
  page.on("pageerror", (error) => page.runtimeErrors.push(error.message));
  await page.setViewportSize(viewport);
  await page.goto(`${origin}/index.html?testState=clean&skipIntro=1`, { waitUntil: "load" });
  await page.waitForFunction(() => Boolean(window.BezierLab && window.BezierFeatures));
  await page.evaluate(async () => {
    await window.BezierFeatures.load("curriculum");
    await window.BezierFeatures.load("level-demo");
    await window.BezierFeatures.load("continuation");
    await window.BezierLab.readyForStorage();
    window.BezierLab.setProfile("bezier-game");
  });
  return page;
}

async function stable(page) {
  await page.waitForFunction(
    () => {
      const view = document.getElementById("game-stage").getAttribute("viewBox");
      const seen = window.__oneLessView;
      if (seen?.view !== view) window.__oneLessView = { view, since: performance.now() };
      return seen?.view === view && performance.now() - seen.since >= 160;
    },
    null,
    { polling: 40 },
  );
}

async function draw(page) {
  await stable(page);
  await traceAcademySolution(page, await page.evaluate(() => window.BezierLab.getCurrentLevel()));
  await page.evaluate(() => window.BezierLab.evaluate());
  await page.locator("#stage-frame.has-stage-result").waitFor();
  return page.evaluate(() => window.BezierLab.getState().lastScore);
}

async function traceEverySolution(context, origin) {
  const jobs = 4;
  const viewport = { width: 1440, height: 1000 };
  const runs = await Promise.all(
    Array.from({ length: jobs }, async (_, shard) => {
      const page = await openGame(context, origin, viewport);
      const cases = await page.evaluate(() =>
        Object.values(window.BEZIER_LEVEL_TRACKS).flatMap((track) =>
          track.levels.flatMap((level) =>
            (window.BezierOneLess.solutions[level.id] || []).map((_, index) => ({
              id: level.id,
              par: level.idealNodes,
              nodes: level.idealNodes - 1 - index,
            })),
          ),
        ),
      );
      const failures = [];
      const scores = [];
      for (const item of cases.filter((_, index) => index % jobs === shard)) {
        await page.evaluate(({ id, nodes }) => {
          window.BezierLab.loadLevel(id);
          const level = window.BezierLab.getCurrentLevel();
          window.BezierLab.loadLevel(id, { variant: window.BezierOneLess.variant(level, nodes) });
        }, item);
        const score = await draw(page);
        const label = `${item.id} en ${item.nodes} nœuds : ${score?.final}/100`;
        if (!score?.passed || score.nodes !== item.nodes) failures.push(label);
        scores.push(score.final);
      }
      assert.deepEqual(page.runtimeErrors, []);
      await page.close();
      return { total: cases.length, failures, scores };
    }),
  );
  const failures = runs.flatMap((run) => run.failures);
  assert.deepEqual(failures, [], "Solutions courtes refusées par le jeu");
  const scores = runs.flatMap((run) => run.scores);
  assert.equal(scores.length, runs[0].total);
  return { solutions: scores.length, lowest: Math.min(...scores) };
}

const offerButton = (page) => page.locator("#stage-result-one-less");
const entry = (page, id) => page.evaluate((level) => window.BezierLab.getState().progress.levels[level], id);
async function open(page, id) {
  await page.evaluate((level) => {
    window.BezierLab.loadLevel(level);
    window.BezierLevelDemo.stop();
  }, id);
}

async function playChallenge(context, origin, viewport) {
  const page = await openGame(context, origin, viewport);
  const size = `${viewport.width} px`;

  // Une réussite sans aide propose la même forme avec un nœud de moins, puis encore un.
  await open(page, "coeur-cuspide");
  assert.equal((await draw(page)).nodes, 6);
  assert.equal(await offerButton(page).textContent(), "Un point de moins : 5 nœuds");
  const box = await offerButton(page).boundingBox();
  const sheet = await page.locator("#stage-result-sheet").boundingBox();
  assert.ok(box.x >= sheet.x && box.x + box.width <= sheet.x + sheet.width, `${size} : la proposition sort du bilan`);
  await offerButton(page).click();
  await settle(page);
  const playing = await page.evaluate(() => ({
    counter: document.getElementById("stage-node-counter").textContent,
    label: document.getElementById("stage-profile-label").textContent,
    instruction: document.getElementById("level-instruction").textContent,
    maximum: window.BezierLab.getCurrentLevel().maxNodes,
  }));
  assert.equal(playing.maximum, 5);
  assert.ok(playing.counter.includes("5"), `${size} : compteur ${playing.counter}`);
  assert.ok(playing.label.startsWith("Défi 1/12"), `${size} : le niveau perd son rang : ${playing.label}`);
  assert.ok(playing.instruction.includes("5 nœuds au lieu de 6"), playing.instruction);
  const shorter = await draw(page);
  assert.ok(shorter.passed && shorter.nodes === 5);
  assert.equal(await page.locator("#stage-result-kicker").textContent(), "Un point de moins : réussi");
  assert.ok((await page.locator("#stage-result-summary").textContent()).includes("sous le par (−1)"));
  assert.equal((await entry(page, "coeur-cuspide")).bestNodes, 5);
  assert.equal(await offerButton(page).textContent(), "Un point de moins : 4 nœuds");

  // Un essai raté ne retire rien, ne marque pas le niveau comme passé et laisse une sortie.
  await offerButton(page).click();
  await stable(page);
  await page.evaluate(() => {
    const level = window.BezierLab.getCurrentLevel();
    const flat = level.solution.map((contour) => ({
      ...contour,
      points: contour.points.map(({ x, y }) => ({ x, y, in: { x, y }, out: { x, y } })),
    }));
    window.__flat = flat;
  });
  await traceAcademySolution(page, null, { contours: await page.evaluate(() => window.__flat) });
  await page.evaluate(() => window.BezierLab.evaluate());
  await page.locator("#stage-frame.has-stage-result").waitFor();
  assert.ok(await offerButton(page).isHidden(), "Un échec propose un nœud de moins");
  assert.equal(await page.locator("#stage-result-next").textContent(), "Niveau suivant");
  const kept = await entry(page, "coeur-cuspide");
  assert.ok(kept.completed && kept.bestNodes === 5 && !kept.skipped, JSON.stringify(kept));
  await page.locator("#stage-result-one-less-exit").click();
  await settle(page);
  assert.equal(await page.evaluate(() => window.BezierLab.getCurrentLevel().maxNodes), 6);

  // Recommencer reste dans le défi ; changer de niveau en sort.
  await page.evaluate(() => {
    const level = window.BezierLab.getCurrentLevel();
    window.BezierLab.loadLevel(level.id, { variant: window.BezierOneLess.variant(level, 5) });
    window.BezierLab.restartLevel();
  });
  assert.equal(await page.evaluate(() => window.BezierLab.getCurrentLevel().maxNodes), 5);
  await open(page, "angles-nets");
  assert.equal(await page.evaluate(() => window.BezierLab.getCurrentLevel().par), undefined);

  // Le marque-page est au minimum : rien à proposer. Avec un nœud superflu, si.
  await draw(page);
  assert.ok(await offerButton(page).isHidden(), "Le marque-page ne peut pas perdre un nœud");
  await open(page, "angles-nets");
  await stable(page);
  const [extra] = await page.evaluate(() => {
    const [contour] = structuredClone(window.BezierLab.getCurrentLevel().solution);
    const [a, b] = contour.points;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    contour.points.splice(1, 0, { ...middle, in: middle, out: middle });
    return [contour];
  });
  await traceAcademySolution(page, null, { contours: [extra] });
  await page.evaluate(() => window.BezierLab.evaluate());
  await page.locator("#stage-frame.has-stage-result").waitFor();
  assert.equal(await offerButton(page).textContent(), "Un point de moins : 5 nœuds");

  // Premier exercice : le panneau agrandi ne couvre pas le cercle, et la démonstration reste dans le défi.
  await open(page, "cercle-equilibre");
  await draw(page);
  await offerButton(page).waitFor();
  await stable(page);
  const overlap = () =>
    page.evaluate(() => {
      const panel = document.getElementById("stage-result-sheet").getBoundingClientRect();
      const drawing = document.getElementById("target-layer").getBoundingClientRect();
      return panel.bottom - drawing.top > 1 && panel.right - drawing.left > 1;
    });
  assert.equal(await overlap(), false, `${size} : le bilan couvre le cercle`);
  await offerButton(page).click();
  await settle(page);
  await page.locator("#academy-demo-button").click();
  await page.locator("#stage-frame[data-level-demo='cercle-equilibre']").waitFor();
  assert.equal(
    await page.evaluate(() => window.BezierLab.getCurrentLevel().maxNodes),
    3,
    "Voir le geste quitte le défi",
  );
  await page.evaluate(() => window.BezierLevelDemo.stop());
  const circle = await draw(page);
  assert.ok(circle.passed && circle.nodes === 3 && circle.hintUsed);
  assert.equal(await page.locator("#stage-result-title").textContent(), "Un point de moins !");

  // Une réussite aidée se rejoue d’abord sans aide.
  await open(page, "coeur-cuspide");
  await page.evaluate(() => window.BezierLab.markDemoUsed());
  assert.ok((await draw(page)).hintUsed);
  assert.ok(await offerButton(page).isHidden(), "Le défi suit une réussite aidée");
  assert.deepEqual(page.runtimeErrors, []);
  await page.close();
  return size;
}

export async function runOneLessChecks(context, origin) {
  const [solutions, ...sizes] = await Promise.all([
    traceEverySolution(context, origin),
    playChallenge(context, origin, { width: 1280, height: 860 }),
    playChallenge(context, origin, { width: 390, height: 844 }),
  ]);
  return { ...solutions, sizes };
}
