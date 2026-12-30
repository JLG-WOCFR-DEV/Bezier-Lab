import assert from "node:assert/strict";

const settle = (page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

export async function runPenPrecisionChecks(page) {
  await page.evaluate(async () => {
    await window.BezierFeatures.load("curriculum");
    await window.BezierFeatures.load("level-demo");
    window.BezierLab.loadLevel("segment-ouvert");
    window.BezierLab.setProfile("bezier-game");
  });
  await settle(page);
  const start = await page.locator(".target-start-marker").evaluate((circle) => {
    const r = circle.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(start.x, start.y + 22);
  assert.equal(
    await page.evaluate(() => window.BezierLab.getState().paths.length),
    0,
    "Le départ capture encore un clic à 22 px",
  );
  await page.mouse.click(start.x, start.y + 4);
  assert.equal(
    await page.evaluate(() => window.BezierLab.getState().paths[0].points.length),
    1,
    "Le départ précis refuse un clic à 4 px",
  );
  for (const zoom of [1, 2.5]) {
    await page.evaluate((value) => {
      window.BezierLab.setProfile("illustrator");
      window.BezierLab.loadLevel("cercle-equilibre");
      window.BezierLab.zoomTo(value);
    }, zoom);
    await settle(page);
    const center = await page.locator("#game-stage").evaluate((stage) => {
      const p = new DOMPoint(500, 350).matrixTransform(stage.getScreenCTM());
      return { x: p.x, y: p.y };
    });
    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.mouse.move(center.x + 60, center.y, { steps: 5 });
    await page.mouse.up();
    await settle(page);
    const hits = await page
      .locator(".anchor-hit,.handle-hit")
      .evaluateAll((circles) => circles.map((circle) => circle.getBoundingClientRect().width));
    assert.ok(
      hits.every((width) => width <= 14),
      `Hitboxes dilatées au zoom ${zoom} : ${hits}`,
    );
    await page.mouse.click(center.x + 16, center.y + 16);
    assert.equal(
      await page.evaluate(() => window.BezierLab.getState().paths[0].points.length),
      2,
      "Un clic voisin est capturé par le nœud existant",
    );
  }
  await page.evaluate(() => {
    window.BezierLab.loadLevel("segment-ouvert");
    window.BezierLab.setProfile("bezier-game");
    window.BezierLab.zoomTo(2.2);
  });
  await settle(page);
  const markers = await page.evaluate(() => {
    const marker = document.querySelector(".guided-marker-halo").getBoundingClientRect();
    const label = document.querySelector(".guided-start-instruction").getBoundingClientRect();
    // Le libellé passe au-dessus si un panneau ou le bord ne laisse pas
    // assez de place à gauche. Mesurer la séparation, pas une direction fixe.
    return {
      gap: Math.max(
        marker.left - label.right,
        label.left - marker.right,
        marker.top - label.bottom,
        label.top - marker.bottom,
      ),
      fills: [...document.querySelectorAll(".guided-marker-halo,.target-start-marker,.target-end-marker")].map(
        (el) => getComputedStyle(el).fill,
      ),
    };
  });
  assert.ok(markers.gap >= 12, `Marge du libellé insuffisante : ${markers.gap}`);
  assert.ok(
    markers.fills.every((fill) => fill === "none"),
    `Cercles opaques : ${markers.fills}`,
  );
  const cursors = [];
  for (const profile of ["figma", "illustrator", "affinity", "bezier-game"]) {
    await page.evaluate((id) => window.BezierLab.setProfile(id), profile);
    cursors.push(await page.locator("#game-stage").evaluate((stage) => getComputedStyle(stage).cursor));
  }
  assert.equal(new Set(cursors).size, 4, "Les quatre profils partagent encore la même plume");
  assert.ok(
    cursors.every((cursor) => cursor.includes("data:image/svg+xml")),
    "Un profil ne possède pas de curseur plume autonome",
  );
  return { zooms: [1, 2.5], nearMissRejected: true, markers, distinctPens: cursors.length };
}

// De vrais gestes, sans injecter la solution dans l'état de l'éditeur :
// glisser l'entrée réfléchie, puis Alt pendant la même pression pour la sortie.
export async function traceAcademySolution(page, level, { contours = level.solution, finish = true } = {}) {
  const coordinates = await page.locator("#game-stage").evaluate((stage, paths) => {
    const matrix = stage.getScreenCTM();
    const screen = (p) => {
      const result = new DOMPoint(p.x, p.y).matrixTransform(matrix);
      return { x: result.x, y: result.y };
    };
    return paths.map((contour) => ({
      closed: contour.closed,
      points: contour.points.map((p) => ({
        anchor: screen(p),
        incoming: screen(p.in),
        outgoing: screen(p.out),
        reflected: screen({ x: 2 * p.x - p.in.x, y: 2 * p.y - p.in.y }),
        hasIn: Math.hypot(p.in.x - p.x, p.in.y - p.y) > 0.01,
        hasOut: Math.hypot(p.out.x - p.x, p.out.y - p.y) > 0.01,
        independent: Math.hypot(2 * p.x - p.in.x - p.out.x, 2 * p.y - p.in.y - p.out.y) > 0.01,
      })),
    }));
  }, contours);
  for (const contour of coordinates) {
    for (const point of contour.points) {
      await page.mouse.move(point.anchor.x, point.anchor.y);
      await page.mouse.down();
      if (point.hasIn) {
        await page.mouse.move(point.reflected.x, point.reflected.y, { steps: 5 });
        await settle(page);
      }
      if (point.independent) {
        await page.keyboard.down("Alt");
        await page.mouse.move(point.outgoing.x, point.outgoing.y, { steps: 5 });
        await settle(page);
      }
      await page.mouse.up();
      await page.keyboard.up("Alt");
    }
    if (finish) {
      if (contour.closed) await page.mouse.click(contour.points[0].anchor.x, contour.points[0].anchor.y);
      else await page.keyboard.press("Escape");
      await settle(page);
    }
  }
}

// Détails volontairement posés autour de la silhouette : étoiles, feuille, flammes, eau.
const OUTSIDE_FINISHES = new Set(["coeur-debutant", "fusee", "poire-verger", "cygne-lac"]);

/** La révélation habille le tracé de l’élève, sans déborder, et n’entre jamais dans le dessin évalué. */
async function checkReveal(page, level) {
  const reveal = await page.evaluate(() => {
    const group = document.getElementById("academy-reveal");
    const detail = group?.querySelector(".reveal-detail");
    if (!detail) return null;
    const fill = group.querySelector(".reveal-fill");
    const box = detail.getBBox();
    const length = detail.getTotalLength();
    const outside = Array.from({ length: 80 }, (_, i) => detail.getPointAtLength((length * i) / 79)).filter(
      (point) => fill && !fill.isPointInFill(point),
    ).length;
    return {
      outside,
      filled: Boolean(fill),
      sameDrawing: !fill || fill.getAttribute("d") === document.getElementById("user-path").getAttribute("d"),
      framed: box.x >= 0 && box.y >= 0 && box.x + box.width <= 1000 && box.y + box.height <= 700,
      clicks: getComputedStyle(group).pointerEvents,
    };
  });
  assert.ok(reveal, `${level.id} : réussite sans révélation`);
  assert.equal(reveal.filled, level.closed, `${level.id} : un tracé ouvert ne se remplit pas`);
  assert.ok(reveal.sameDrawing && reveal.framed && reveal.clicks === "none", `${level.id} : ${JSON.stringify(reveal)}`);
  if (!OUTSIDE_FINISHES.has(level.id))
    assert.equal(reveal.outside, 0, `${level.id} : le détail de la révélation déborde de la silhouette`);
}

export async function runAcademyDrawingChecks(page) {
  await page.evaluate(async () => {
    await window.BezierFeatures.load("curriculum");
    window.BezierLab.setLevelTrack("academy");
    window.BezierLab.setProfile("bezier-game");
    window.BezierLab.setGuidedAutoFinish(false);
    // La révélation s’efface après 2,4 s : sur un Mac chargé, la mesure arriverait trop tard.
    // Sa disparition est vérifiée à part, avec le vrai délai.
    const nativeTimeout = window.setTimeout;
    window.setTimeout = (callback, delay, ...rest) => (delay === 2400 ? 0 : nativeTimeout(callback, delay, ...rest));
    window.restoreTimeout = () => (window.setTimeout = nativeTimeout);
  });
  const levels = await page.evaluate(() => window.BEZIER_ACADEMY_LEVELS);
  assert.equal(levels.length, 28);
  const scores = [];
  for (const level of levels) {
    await page.evaluate((id) => window.BezierLab.loadLevel(id), level.id);
    await settle(page);
    assert.equal(await page.locator("#academy-reveal").count(), 0, `${level.id} : la révélation précédente reste`);
    await traceAcademySolution(page, level);
    await page.evaluate(() => window.BezierLab.evaluate());
    await settle(page);
    const state = await page.evaluate(() => window.BezierLab.getState());
    assert.ok(
      state.lastScore?.passed,
      `${level.id} non validé : ${JSON.stringify({ score: state.lastScore?.final, paths: state.paths, validation: state.validationReport })}`,
    );
    assert.ok(state.lastScore.mastered, `${level.id} non maîtrisé : ${JSON.stringify(state.lastScore)}`);
    assert.equal(state.lastScore.nodes, level.idealNodes, level.id);
    assert.equal(state.paths.length, level.solution.length, level.id);
    assert.ok(state.progress.levels[level.id].bestUnassistedPassedScore >= 85, level.id);
    await checkReveal(page, level);
    scores.push({ id: level.id, score: state.lastScore.final, nodes: state.lastScore.nodes });
    console.log(`  · ${level.title} : ${state.lastScore.final}/100, ${state.lastScore.nodes} points`);
  }
  await page.evaluate((id) => {
    window.restoreTimeout();
    window.BezierLab.loadLevel(id);
  }, levels[0].id);
  await settle(page);
  await traceAcademySolution(page, levels[0]);
  await page.evaluate(() => window.BezierLab.evaluate());
  await page.locator("#stage-frame.has-stage-result").waitFor();
  await page.locator("#academy-reveal").waitFor({ state: "detached", timeout: 15000 });
  return scores;
}

export async function runAcademyGuidanceChecks(page) {
  await page.evaluate(async () => {
    await window.BezierFeatures.load("level-demo");
    window.BezierLab.loadLevel("segment-ouvert");
  });
  await settle(page);
  const demo = await page.evaluate(() => window.BezierLevelDemo.start({ force: true }));
  assert.equal(demo.points, 2);
  assert.ok(demo.guided);
  const segmentTimeline = await page.evaluate(() => window.BezierPenDemoModel.build(window.BEZIER_ACADEMY_LEVELS[0]));
  assert.ok(segmentTimeline.steps.at(-1).autoFinish);
  assert.equal(segmentTimeline.steps.filter((step) => step.kind === "finish").length, 0);
  assert.equal(await page.locator('[aria-label="Geste à revoir"]').count(), 1);
  assert.ok(await page.locator('[aria-label="Geste à revoir"]').isHidden(), "La leçon permet de sauter un geste");
  assert.ok(await page.locator(".academy-lesson-scrub").isHidden(), "La barre permet de sauter un geste");
  const segment = await page.evaluate(() => window.BEZIER_ACADEMY_LEVELS[0]);
  await traceAcademySolution(page, segment);
  assert.equal(await page.evaluate(() => window.BezierLab.getState().activePathIndex), null);
  await page.evaluate(() => window.BezierLab.evaluate());
  await settle(page);
  let state = await page.evaluate(() => window.BezierLab.getState());
  assert.ok(state.lastScore.passed && state.lastScore.hintUsed && !state.lastScore.mastered);
  await page.locator("#stage-result-correct").click();
  await settle(page);
  assert.equal(await page.locator("#level-demo-layer").evaluate((el) => el.childElementCount), 0);
  assert.equal(await page.evaluate(() => window.BezierLab.getState().paths.length), 0);
  await traceAcademySolution(page, segment);
  await page.evaluate(() => window.BezierLab.evaluate());
  await settle(page);
  state = await page.evaluate(() => window.BezierLab.getState());
  assert.ok(state.lastScore.mastered && !state.lastScore.hintUsed);

  await page.evaluate(() => window.BezierLab.loadLevel("anneau-double"));
  await settle(page);
  const ringDemo = await page.evaluate(() => window.BezierLevelDemo.start({ force: true }));
  assert.equal(ringDemo.contours, 2);
  assert.equal(
    ringDemo.points,
    await page.evaluate(() => window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "anneau-double").idealNodes),
  );
  const ringTimeline = await page.evaluate(() =>
    window.BezierPenDemoModel.build(window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "anneau-double")),
  );
  assert.equal(ringTimeline.steps.filter((step) => step.kind === "close").length, 2);
  assert.ok(
    ringTimeline.phases.some(
      (phase) =>
        phase.kind === "approach" && phase.contourIndex === 1 && phase.label.includes("aucun trait de liaison"),
    ),
  );
  assert.equal(await page.getByRole("combobox", { name: "Contour de démonstration" }).locator("option").count(), 3);
  const groups = await page.locator("#level-list .level-track-divider strong").allTextContents();
  assert.deepEqual(groups, [
    "Les segments",
    "Les courbes",
    "Les formes hybrides",
    "Les compositions",
    "Défis facultatifs",
  ]);
  return { groups, assistedThenMastered: true, ringContours: ringDemo.contours };
}

export async function runAcademyFailureChecks(page) {
  const getLevel = async (id) => {
    await page.evaluate((levelId) => {
      window.BezierLab.loadLevel(levelId);
      window.BezierLab.setProfile("illustrator");
    }, id);
    await settle(page);
    return page.evaluate((levelId) => window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === levelId), id);
  };
  const house = await getLevel("angles-nets");
  const missingCorner = [
    { ...house.solution[0], points: house.solution[0].points.filter((_point, index) => index !== 2) },
  ];
  await traceAcademySolution(page, house, { contours: missingCorner });
  await page.evaluate(() => window.BezierLab.evaluate());
  await settle(page);
  assert.ok(
    !(await page.evaluate(() => window.BezierLab.getState().lastScore?.passed)),
    "Un marque-page privé de son coin inférieur droit est validé",
  );

  const ring = await getLevel("anneau-double");
  await traceAcademySolution(page, ring, { contours: ring.solution.slice(0, 1) });
  await page.evaluate(() => window.BezierLab.evaluate());
  await settle(page);
  assert.ok(
    !(await page.evaluate(() => window.BezierLab.getState().lastScore?.passed)),
    "Un anneau sans trou est validé",
  );

  const lock = await getLevel("cadenas-double-ajour");
  await traceAcademySolution(page, lock, { contours: lock.solution.slice(0, 2) });
  await page.evaluate(() => window.BezierLab.evaluate());
  await settle(page);
  assert.ok(
    !(await page.evaluate(() => window.BezierLab.getState().lastScore?.passed)),
    "Un cadenas sans serrure est validé",
  );

  const heart = await getLevel("coeur-cuspide");
  await traceAcademySolution(page, heart, { finish: false });
  const extra = await page.locator("#game-stage").evaluate((stage) => {
    const p = new DOMPoint(700, 350).matrixTransform(stage.getScreenCTM());
    return { x: p.x, y: p.y };
  });
  await page.mouse.click(extra.x, extra.y);
  const nodes = await page.evaluate(() =>
    window.BezierLab.getState().paths.reduce((sum, path) => sum + path.points.length, 0),
  );
  assert.equal(nodes, heart.idealNodes, "Le budget du défi Flamme laisse poser un point supplémentaire");
  return {
    missingCornerRejected: true,
    missingHoleRejected: true,
    missingKeyholeRejected: true,
    challengeBudgetEnforced: true,
  };
}

/** Un record obtenu sur l’ancien dessin garde ses nœuds, pas son tracé ; à égalité, une réussite le remplace. */
async function checkRedrawnRecords(page) {
  const old = "M 10 10 L 20 20";
  await page.evaluate((bestPath) => {
    const entry = { completed: true, bestScore: 100, bestPathScore: 100, bestPath, demoSeen: true };
    localStorage.setItem(
      "bezier-lab-progress-v1",
      JSON.stringify({
        version: 4,
        levels: { "coeur-debutant": { ...entry, bestNodes: 4 }, "cercle-equilibre": { ...entry, bestNodes: 4 } },
      }),
    );
  }, old);
  await page.reload({ waitUntil: "networkidle" });
  const drawn = () =>
    page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      await window.BezierFeatures.load("campaign");
      return window.BezierCampaign.posterMarkup("academy").split("M 10 10 L 20 20").length - 1;
    });
  assert.equal(await drawn(), 1, "Seul le record du cercle, inchangé, garde son tracé");
  await page.evaluate(() => {
    window.BezierLab.setLevelTrack("academy");
    window.BezierLab.loadLevel("coeur-debutant");
  });
  await settle(page);
  await traceAcademySolution(page, await page.evaluate(() => window.BezierLab.getCurrentLevel()));
  await page.evaluate(() => window.BezierLab.evaluate());
  await settle(page);
  const entry = await page.evaluate(() => window.BezierLab.getState().progress.levels["coeur-debutant"]);
  assert.ok(entry.bestPath !== old && entry.bestRevision === 2 && entry.bestNodes === 4, JSON.stringify(entry));
}

export async function runAcademyPersistenceChecks(page) {
  const url = new URL(page.url());
  url.search = "?skipIntro=1&advanced=1";
  // Les 28 réussites réelles de drawingChecks doivent survivre au rechargement.
  await page.goto(url.href, { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await window.BezierFeatures.load("learning");
  });
  let report = await page.evaluate(() => window.BezierLearning.buildReport());
  assert.equal(report.progress.game.completed, 16);
  assert.equal(report.progress.game.total, 16);
  assert.equal(report.progress.challenges.total, 12);
  assert.ok(report.assessment.practical.every((item) => item.met));
  await page.evaluate(() => {
    window.BezierLearning.open();
    window.BezierLearning.setView("game");
  });
  assert.equal(await page.locator(".learning-level-card").count(), 28);
  assert.ok(await page.getByRole("button", { name: "Découvrir les défis facultatifs", exact: true }).isVisible());

  // Une sauvegarde v3 conserve ses résultats, mais ne fabrique aucune preuve.
  await page.evaluate(() => {
    localStorage.setItem(
      "bezier-lab-progress-v1",
      JSON.stringify({
        version: 3,
        levels: {
          "angles-nets": { completed: true, mastered: true, bestScore: 100, bestUnassistedScore: 100, attempts: 3 },
          "bulle-dialogue": { completed: true, bestScore: 95, attempts: 2 },
          trefle: { completed: true, bestScore: 99, attempts: 4 },
        },
      }),
    );
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await window.BezierFeatures.load("learning");
    await window.BezierFeatures.load("level-demo");
  });
  report = await page.evaluate(() => window.BezierLearning.buildReport());
  assert.equal(report.game.find((item) => item.id === "angles-nets").bestScore, 100);
  assert.ok(report.assessment.practical[0].needsUnassistedAttempt && !report.assessment.practical[0].met);
  assert.deepEqual(report.archivedGame.map((item) => item.id).sort(), ["bulle-dialogue", "trefle"]);
  assert.ok(!report.game.find((item) => item.id === "bulle-initiation").completed);
  assert.ok(!report.game.find((item) => item.id === "trefle-contour").completed);

  // Même une preuve valide v4 appartient à l’ancienne géométrie, pas à sa remplaçante.
  await page.evaluate(() =>
    localStorage.setItem(
      "bezier-lab-progress-v1",
      JSON.stringify({
        version: 4,
        levels: Object.fromEntries(
          ["ruban-ouvert", "petite-voiture", "cygne", "cadenas-ajoure", "goutte"].map((id) => [
            id,
            { completed: true, mastered: true, bestScore: 99, bestUnassistedPassedScore: 99, attempts: 2 },
          ]),
        ),
      }),
    ),
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await window.BezierFeatures.load("learning");
    await window.BezierFeatures.load("level-demo");
  });
  report = await page.evaluate(() => window.BezierLearning.buildReport());
  assert.deepEqual(report.archivedGame.map((item) => item.id).sort(), [
    "cadenas-ajoure",
    "cygne",
    "goutte",
    "petite-voiture",
    "ruban-ouvert",
  ]);
  for (const id of [
    "ruban-mouvement",
    "coupe-retro",
    "cygne-col-de-cygne",
    "cadenas-double-ajour",
    "goutte-asymetrique",
  ]) {
    assert.ok(!report.game.find((item) => item.id === id).completed, `Une ancienne preuve valide à tort ${id}`);
  }

  await page.evaluate(() => window.BezierLab.loadLevel("angle-droit"));
  await page.waitForFunction(() => window.BezierLab.getState().progress.levels["angle-droit"]?.demoSeen);
  assert.equal(await page.locator("#stage-frame").getAttribute("data-level-demo"), "angle-droit");
  await page.evaluate(() => window.BezierLab.loadLevel("capsule"));
  await settle(page);
  assert.equal(
    await page.locator(".level-demo-cursor,.academy-lesson-cursor").count(),
    0,
    "Une démo à la demande se lance seule",
  );
  await page.evaluate(() => window.BezierLab.loadLevel("angle-droit"));
  await settle(page);
  assert.equal(
    await page.locator(".level-demo-cursor,.academy-lesson-cursor").count(),
    0,
    "Une seconde visite relance la démo",
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await window.BezierFeatures.load("level-demo");
    window.BezierLab.loadLevel("angle-droit");
  });
  await settle(page);
  assert.equal(
    await page.locator(".level-demo-cursor,.academy-lesson-cursor").count(),
    0,
    "Le rechargement oublie la démo déjà vue",
  );
  assert.ok(await page.evaluate(() => window.BezierLab.getState().progress.levels["angle-droit"].demoSeen));
  await checkRedrawnRecords(page);
  return { fullCoreResumed: true, optionalChallenges: true, legacyPreserved: true, firstVisitOnly: true };
}
