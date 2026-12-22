import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

async function openLab(context, origin, query = "advanced=1&skipIntro=1") {
  const page = await context.newPage();
  page.runtimeErrors = [];
  page.on("pageerror", (error) => page.runtimeErrors.push(error.message));
  await page.goto(`${origin}/index.html?${query}`, { waitUntil: "load" });
  await page.waitForFunction(() => Boolean(window.BezierLab && window.BezierFeatures));
  await page.evaluate(async () => {
    await window.BezierFeatures.load("curriculum");
    await window.BezierLab.readyForStorage();
  });
  return page;
}

const stagePoint = (page, x, y) =>
  page.evaluate(
    ([px, py]) => {
      const point = new DOMPoint(px, py).matrixTransform(document.getElementById("game-stage").getScreenCTM());
      return [point.x, point.y];
    },
    [x, y],
  );

async function createLevel(page, title) {
  await page.evaluate(
    ([svg, name]) => window.BezierLab.importSvgText(svg, `${name}.svg`),
    [`<svg ${SVG} viewBox="0 0 400 300"><path d="M50 50H150V150H50Z"/></svg>`, title],
  );
  await page.locator("#workshop-title").fill(title);
  await page.locator("#workshop-save-button").click();
  await page.locator("#workshop-dialog").waitFor({ state: "hidden" });
  return page.evaluate(() => window.BezierLab.getState().levelId);
}

/** Niveau rouvert après rechargement, onglets concurrents et export des trois parcours. */
export async function runResumeChecks(context, origin) {
  let page = await openLab(context, origin);
  await page.evaluate(() => {
    window.BezierLab.setLevelTrack("suite");
    window.BezierLab.loadLevel("suite-tasse");
  });
  await page.close();
  page = await openLab(context, origin);
  await page.waitForFunction(() => window.BezierLab.getState().levelId === "suite-tasse");

  const other = await openLab(context, origin);
  const first = await createLevel(page, "Onglet un");
  const second = await createLevel(other, "Onglet deux");
  await page.close();
  await other.close();
  page = await openLab(context, origin);
  const reopened = await page.evaluate(() => ({
    levels: window.BezierLab.getState().customLevels.map((level) => level.title),
    current: window.BezierLab.getState().levelId,
  }));
  assert.deepEqual(reopened.levels, ["Onglet un", "Onglet deux"], "Un onglet efface les niveaux de l’autre");
  assert.equal(reopened.current, second, "Le niveau local en cours n’est pas rouvert");

  // Une suppression reste une suppression : elle ne doit pas revenir de la base.
  page.once("dialog", (dialog) => dialog.accept());
  await page.evaluate((id) => window.BezierLab.openWorkshop(id), first);
  await page.locator("#workshop-delete-button").click();
  await page.locator("#workshop-dialog").waitFor({ state: "hidden" });
  await page.reload();
  await page.waitForFunction(() => Boolean(window.BezierLab));
  assert.deepEqual(
    await page.evaluate(async () => {
      await window.BezierLab.readyForStorage();
      return window.BezierLab.getState().customLevels.map((level) => level.title);
    }),
    ["Onglet deux"],
    "Un niveau supprimé réapparaît",
  );

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => document.getElementById("export-results-button").click()),
  ]);
  const report = JSON.parse(await readFile(await download.path(), "utf8"));
  const tracks = new Set(report.levels.map((level) => level.track));
  assert.deepEqual([...tracks].sort(), ["academy", "bezier-game", "custom", "suite"], "L’export oublie un parcours");
  assert.deepEqual(page.runtimeErrors, []);
}

export async function runImportChecks(context, origin) {
  const page = await openLab(context, origin, "testState=clean&advanced=1");
  const report = await page.evaluate((ns) => {
    const { sanitizeSvg, sanitizeLevelDefinition, parseLevelPack } = window.BezierCore;
    const bounds = (analysis) => {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", analysis.viewBox.join(" "));
      svg.innerHTML = analysis.markup;
      document.body.append(svg);
      const box = svg.getBBox();
      svg.remove();
      return [box.x, box.y, box.width, box.height].map((value) => Math.round(value * 10) / 10);
    };
    const read = (svg) => {
      const analysis = sanitizeSvg(svg);
      return { bounds: bounds(analysis), viewBox: analysis.viewBox.map((value) => Math.round(value * 10) / 10) };
    };
    const level = { title: "x", targetMarkup: '<path d="M0 0H10V10H0Z"/>', viewBox: [0, 0, 20, 20] };
    return {
      flags: read(`<svg ${ns} viewBox="0 0 24 24"><path d="M12 2a10 10 0 100 20 10 10 0 000-20z"/></svg>`),
      percent: read(`<svg ${ns} viewBox="0 0 400 300"><rect width="100%" height="100%"/></svg>`),
      millimetres: read(`<svg ${ns} width="25.4mm" height="25.4mm"><rect width="0.5in" height="24pt"/></svg>`),
      unframed: read(`<svg ${ns} width="100%" height="100%"><path d="M200 200H350V350H200Z"/></svg>`),
      clipped: read(`<svg ${ns} width="100" height="100"><path d="M50 50H350V150H50Z"/></svg>`),
      line: read(`<svg ${ns} viewBox="0 0 40 40"><line x2="30" y2="20"/></svg>`),
      ring: /fill-rule="evenodd"/.test(
        sanitizeSvg(`<svg ${ns} viewBox="0 0 9 9"><g fill-rule="evenodd"><path d="M0 0H9V9H0Z"/></g></svg>`).markup,
      ),
      profile: sanitizeLevelDefinition({ ...level, recommendedProfile: "affinity" }).recommendedProfile,
      ignored: parseLevelPack({ levels: Array.from({ length: 103 }, () => level) }).errors.length,
    };
  }, SVG);
  assert.deepEqual(report.flags.bounds, [2, 2, 20, 20], "Les drapeaux d’arc collés sont mal lus");
  assert.deepEqual(report.percent.bounds, [0, 0, 400, 300], "Un pourcentage dépend de la caméra");
  assert.deepEqual(report.millimetres, { bounds: [0, 0, 48, 32], viewBox: [0, 0, 96, 96] });
  assert.ok(
    report.unframed.viewBox[0] <= 200 && report.unframed.viewBox[0] + report.unframed.viewBox[2] >= 350,
    `Sans cadre exploitable, le dessin sort du viewBox : ${report.unframed.viewBox}`,
  );
  assert.deepEqual(report.clipped.viewBox, [0, 0, 350, 150]);
  assert.deepEqual(report.line.bounds, [0, 0, 30, 20], "Une ligne sans x1/y1 est rejetée");
  assert.ok(report.ring, "La règle de remplissage du groupe est perdue");
  assert.equal(report.profile, "affinity");
  assert.equal(report.ignored, 3, "Les niveaux au-delà de 100 disparaissent sans être signalés");

  // Budget saisi au clavier : aucune valeur intermédiaire ne doit être corrigée.
  await page.evaluate(
    ([svg]) => window.BezierLab.importSvgText(svg, "budget.svg"),
    [`<svg ${SVG} viewBox="0 0 400 300"><path d="M50 50H150V150H50Z"/></svg>`],
  );
  for (const [id, value] of [
    ["ideal", "12"],
    ["max", "15"],
  ]) {
    await page.locator(`#workshop-${id}`).click({ clickCount: 3 });
    await page.keyboard.type(value);
    assert.equal(await page.locator(`#workshop-${id}`).inputValue(), value, "La saisie du budget est réécrite");
  }
  await page.locator("#workshop-save-button").click();
  await page.locator("#workshop-dialog").waitFor({ state: "hidden" });
  const id = await page.evaluate(() => window.BezierLab.getState().levelId);

  // Un pack importé pendant l’enregistrement d’une solution changerait la cible sous la plume.
  await page.evaluate((levelId) => window.BezierLab.startSolutionAuthoring(levelId), id);
  await page.locator("#level-pack-file-input").setInputFiles({
    name: "pack.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ levels: [{ title: "Autre", targetMarkup: '<path d="M0 0H9V9Z"/>', viewBox: [0, 0, 9, 9] }] }),
    ),
  });
  await page.getByText("Import indisponible").waitFor();
  assert.equal(await page.evaluate(() => window.BezierLab.getState().levelId), id);
  assert.deepEqual(page.runtimeErrors, []);
}

/** Défis comparatifs : rien ne masque la cible ni les commandes, sur les deux formats. */
export async function runDualChallengeChecks(context, origin) {
  const page = await openLab(context, origin, "testState=clean");
  await page.evaluate(() => window.BezierFeatures.load("continuation"));
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    for (const id of ["dual-heart", "dual-ring", "dual-affinity", "dual-curvature"]) {
      await page.evaluate((challenge) => window.BezierContinuation.startDualChallenge(challenge), id);
      await page.waitForFunction(() => !document.getElementById("dual-challenge-card").hidden);
      const layout = await page.evaluate(() => {
        const levelId = window.BezierLab.getState().levelId;
        const level = Object.values(window.BEZIER_LEVEL_TRACKS)
          .flatMap((track) => track.levels)
          .find((item) => item.id === levelId);
        const matrix = document.getElementById("game-stage").getScreenCTM();
        const reachable = (selector) => {
          const element = document.querySelector(selector);
          const box = element.getBoundingClientRect();
          return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        };
        return {
          covered: (level.solution?.flatMap((contour) => contour.points) || level.starts).filter((item) => {
            const point = new DOMPoint(item.x, item.y).matrixTransform(matrix);
            return !document.elementFromPoint(point.x, point.y)?.closest("#game-stage");
          }).length,
          close: reachable("#dual-challenge-close"),
          next: reachable("#dual-challenge-next"),
          bar: document.querySelector(".profile-gimmick-bar").getBoundingClientRect().height > 0,
          instruction: document.querySelector(".stage-instruction-lane").checkVisibility(),
        };
      });
      assert.deepEqual(
        layout,
        { covered: 0, close: true, next: true, bar: true, instruction: false },
        `${id} à ${viewport.width} px`,
      );
    }
  }

  // Échap ferme le tracé ou le bilan, jamais le défi ; l’étape 2 retrouve ses outils.
  const points = await page.evaluate(() =>
    window.BEZIER_ACADEMY_LEVELS.find(
      (level) => level.id === window.BezierLab.getState().levelId,
    ).solution[0].points.map(({ x, y }) => [x, y]),
  );
  for (const [x, y] of [...points, points[0]]) await page.mouse.click(...(await stagePoint(page, x, y)));
  await page.keyboard.press("Escape");
  await page.locator("#dual-challenge-next").click();
  assert.ok(
    await page.locator(".profile-gimmick-bar button", { hasText: "Courbure" }).isVisible(),
    "L’outil demandé à l’étape 2 est masqué",
  );
  await page.locator("#dual-challenge-close").click();
  assert.equal(await page.locator("#dual-challenge-card").isHidden(), true);

  await page.evaluate(() => window.BezierLab.startPractice("figma"));
  assert.equal(
    await page.evaluate(() => window.BezierContinuation.startDualChallenge("dual-heart")),
    null,
    "Un défi démarre pendant un entraînement guidé",
  );
  assert.deepEqual(page.runtimeErrors, []);
}

/** Jeu guidé : bilan refermé, sélecteur de niveaux et solutions jamais montrées sans demande. */
export async function runPlayFlowChecks(context, origin) {
  const page = await openLab(context, origin, "skipIntro=1");
  await page.evaluate(() => window.BezierFeatures.load("level-demo"));
  await page.evaluate(() => {
    window.BezierLab.setLevelTrack("suite");
    window.BezierLab.loadLevel("suite-tasse");
    window.BezierLevelDemo.start();
  });
  assert.equal(await page.locator("#level-demo-layer > *").count(), 0, "La Suite montre sa solution sans demande");

  // Le repère « Départ » ne cache pas la silhouette, et charger un niveau ne remesure pas la cible entière 1 200 fois.
  const guidance = await page.evaluate(async () => {
    const native = SVGGeometryElement.prototype.getPointAtLength;
    let wholeTarget = 0;
    SVGGeometryElement.prototype.getPointAtLength = function (length) {
      if (this.closest("#target-layer")) wholeTarget += 1;
      return native.call(this, length);
    };
    const covered = [];
    window.BezierLab.setLevelTrack("bezier-game");
    for (const id of ["bg-duck", "bg-cap", "bg-clef"]) {
      window.BezierLab.loadLevel(id);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const text = document.querySelector(".guided-screen-label").getBoundingClientRect();
      for (const shape of document.querySelectorAll("#target-layer .target-geometry")) {
        const toShape = shape.getScreenCTM().inverse();
        for (let step = 0; step < 100; step += 1) {
          const x = text.x + (text.width * (step % 20)) / 19;
          const y = text.y + (text.height * Math.floor(step / 20)) / 4;
          if (shape.isPointInStroke(new DOMPoint(x, y).matrixTransform(toShape))) covered.push(id);
        }
      }
    }
    SVGGeometryElement.prototype.getPointAtLength = native;
    window.BezierLab.setLevelTrack("suite");
    window.BezierLab.loadLevel("suite-tasse");
    return { covered: [...new Set(covered)], wholeTarget };
  });
  assert.deepEqual(guidance, { covered: [], wholeTarget: 0 }, "Repère de départ ou échantillonnage de la cible");

  const levels = page.locator("#stage-levels-button");
  await levels.click();
  await page.locator("#stage-level-picker").waitFor({ state: "visible" });
  await levels.click();
  await page.waitForFunction(() => !document.getElementById("stage-level-picker").matches(":popover-open"));
  await page.waitForTimeout(150);
  assert.ok(await page.locator("#stage-level-picker").isHidden(), "Un second clic rouvre le choix des niveaux");

  await page.evaluate(() => {
    window.BezierLab.setLevelTrack("academy");
    window.BezierLab.loadLevel("vague-s");
    window.BezierLevelDemo.stop();
  });
  const points = await page.evaluate(() =>
    window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "vague-s").solution[0].points.map(({ x, y }) => [x, y]),
  );
  for (const [x, y] of points) await page.mouse.click(...(await stagePoint(page, x, y)));
  if (await page.evaluate(() => window.BezierLab.getState().activePathIndex !== null))
    await page.keyboard.press("Escape");
  await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await page.locator("#stage-result-sheet").waitFor({ state: "hidden" });
  await page.keyboard.press("Enter");
  await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
  assert.equal(await page.getByText("Sélection indisponible dans ce mode").count(), 0);

  // Fin atteinte : plus aucun segment ni nœud proposé, et le clic suivant termine.
  await page.evaluate(() => {
    window.BezierLab.setLevelTrack("bezier-game");
    window.BezierLab.loadLevel("bg-angle");
    window.BezierLevelDemo.stop();
  });
  await page.waitForTimeout(150);
  const angle = [
    [0, 0],
    [200, 0],
    [200, 200],
  ];
  const offer = () =>
    page.evaluate(() => ({
      preview: document.getElementById("preview-path").getAttribute("d"),
      action: document.getElementById("game-stage").dataset.penAction,
      callout: Boolean(document.querySelector(".node-remaining-callout")?.checkVisibility()),
      nodes: window.BezierLab.getState().paths[0].points.length,
      open: window.BezierLab.getState().activePathIndex !== null,
    }));
  const aside = await stagePoint(page, 100, 150);
  for (const [x, y] of angle.slice(0, 2)) await page.mouse.click(...(await stagePoint(page, x, y)));
  await page.mouse.move(...aside, { steps: 3 });
  await page.waitForTimeout(50);
  const drawing = await offer();
  assert.ok(drawing.preview && drawing.action === "Ajouter un nœud", "L’aperçu du segment suivant a disparu");
  await page.mouse.click(...(await stagePoint(page, ...angle[2])));
  await page.mouse.move(...aside, { steps: 3 });
  await page.waitForTimeout(50);
  const arrived = { preview: "", action: "Cliquer pour terminer", callout: false, nodes: 3, open: true };
  assert.deepEqual(await offer(), arrived, "Un tracé complet propose encore de tracer");
  await page.mouse.click(...aside);
  await page.locator("#stage-result-sheet.is-success").waitFor({ state: "visible" });
  assert.equal((await offer()).nodes, 3, "Terminer au clic a ajouté un nœud");

  // Un entraînement rend le cadrage et, même interrompu par un rechargement, les réglages.
  const zoom = () => page.evaluate(() => window.BezierLab.getState().camera.zoom);
  await page.evaluate(() => (window.BezierLab.loadLevel("angle-droit"), window.BezierLab.setAdvancedMode(true)));
  await page.waitForTimeout(150);
  await page.evaluate(() => window.BezierLab.zoomTo(2));
  const before = await zoom();
  await page.evaluate(() => (window.BezierLab.startPractice("illustrator"), window.BezierLab.exitPractice()));
  await page.waitForTimeout(150);
  assert.equal(await zoom(), before, "L’entraînement perd le zoom");
  const settings = () => page.evaluate(() => window.BezierLab.getState().settings);
  const { penProfile } = await settings();
  await page.evaluate(() => window.BezierLab.startPractice("figma"));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.BezierLab && window.BezierFeatures));
  assert.equal((await settings()).penProfile, penProfile, "Un rechargement garde le profil de l’entraînement");
  await page.evaluate(() => window.BezierFeatures.load("curriculum"));
  await page.evaluate(() => window.BezierFeatures.load("level-demo"));

  // Page immobile : plus aucune image demandée au navigateur.
  await page.evaluate(() => window.BezierLab.loadLevel("angle-droit"));
  await page.evaluate(() => window.BezierLevelDemo.stop());
  await page.waitForTimeout(4600);
  const frames = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const original = window.requestAnimationFrame;
        let count = 0;
        window.requestAnimationFrame = (callback) => ((count += 1), original.call(window, callback));
        setTimeout(() => {
          window.requestAnimationFrame = original;
          resolve(count);
        }, 800);
      }),
  );
  assert.ok(frames <= 2, `La page au repos demande encore ${frames} images en 0,8 s`);
  assert.deepEqual(page.runtimeErrors, []);
  return { idleFrames: frames };
}

export async function runLearningLabChecks(context, origin) {
  const page = await openLab(context, origin, "testState=clean&advanced=1");
  await page.evaluate(() => window.BezierFeatures.load("academy"));
  const lab = () => page.evaluate(() => window.BezierAcademy.getState().lab);
  const select = async (module, phase) => {
    await page.evaluate(
      ([id, step]) => (window.BezierAcademy.open(id), window.BezierAcademy.selectModule(id, step)),
      [module, phase],
    );
    await page.waitForFunction(() => !window.BezierAcademy.getState().lab.pending);
  };

  for (const [module, selector, minimum] of [
    ["booleans", ".academy-vector-operand.is-a", 200],
    ["offsets", ".academy-offset-skeleton", 300],
  ]) {
    await select(module, "understand");
    const width = await page.locator(selector).evaluate((path) => path.getBBox().width);
    assert.ok(width > minimum, `${module} : la source n’est pas dessinée (${width})`);
  }

  // Un curseur glissé d’un bout à l’autre garde la main et sa valeur finale.
  for (const [module, selector, key, expected] of [
    ["strokes", '[data-stroke-range="width"]', "width", 72],
    ["simplify", "[data-simplify-epsilon]", "epsilon", 30],
  ]) {
    await select(module, "practice");
    await page.locator(selector).scrollIntoViewIfNeeded();
    const box = await page.locator(selector).boundingBox();
    const ratio = await page.locator(selector).evaluate((input) => (input.value - input.min) / (input.max - input.min));
    await page.mouse.move(box.x + 8 + (box.width - 16) * ratio, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width + 20, box.y + box.height / 2, { steps: 12 });
    await page.mouse.up();
    assert.equal((await lab())[key], expected, `${module} : le curseur décroche`);
    await page.locator(selector).press("ArrowLeft");
    await page.locator(selector).press("ArrowLeft");
    assert.ok(
      (await lab())[key] < expected && (await page.locator(selector).evaluate((n) => n === document.activeElement)),
    );
  }

  await select("strokes", "practice");
  const tip = await page.evaluate(() => {
    document.querySelector('[data-stroke-reference="figma"]').click();
    const set = (name, value) => {
      const input = document.querySelector(`[data-stroke-range="${name}"]`);
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    set("figmaThreshold", 10);
    set("angle", 20);
    const path = document.querySelector(".academy-stroke-sample");
    return path.isPointInStroke(new DOMPoint(380, 160 - 60));
  });
  assert.ok(tip, "Une pointe annoncée conservée est peinte en biseau");

  // Clavier : les nœuds du canevas se choisissent, et relier les bouts éloignés n’est pas la réponse.
  await select("topology", "practice");
  const join = async (a, b) => {
    for (const [path, end] of [a, b]) {
      await page.locator(`.academy-topology-endpoint[data-path-id="${path}"][data-endpoint="${end}"]`).focus();
      await page.keyboard.press("Enter");
    }
    assert.equal((await lab()).selectedEndpoints.length, 2, "Entrée ne sélectionne pas l’extrémité");
    await page.locator('[data-topology-action="join"]').click();
    return page.evaluate(() => window.BezierAcademy.validate().success);
  };
  assert.equal(await join(["a", "start"], ["b", "end"]), false, "Raccorder les bouts opposés est validé");
  await page.evaluate(() => window.BezierAcademy.resetCurrent());
  assert.equal(await join(["a", "end"], ["b", "start"]), true);
  await select("offsets", "master");
  assert.equal(await page.evaluate(() => window.BezierAcademy.validate().success), false, "La maîtrise est offerte");
  await page.evaluate(() => window.BezierAcademy.close());

  // κ-Curve : chaque point posé est bien au sommet de courbure de sa quadratique.
  const worst = await page.evaluate(async () => {
    await window.BezierFeatures.load("course");
    const at = ([a, b, c], t, axis) => (1 - t) ** 2 * a[axis] + 2 * t * (1 - t) * b[axis] + t * t * c[axis];
    const peak = ([a, b, c]) => {
      const ux = b.x - a.x;
      const uy = b.y - a.y;
      const vx = c.x - 2 * b.x + a.x;
      const vy = c.y - 2 * b.y + a.y;
      return Math.min(1, Math.max(0, -(ux * vx + uy * vy) / (vx * vx + vy * vy || 1)));
    };
    const cases = [
      {
        closed: false,
        points: [
          [240, 460],
          [120, 380],
          [300, 90],
          [470, 380],
          [640, 160],
        ],
      },
      {
        closed: true,
        points: [
          [460, 240],
          [200, 110],
          [120, 330],
          [380, 420],
        ],
      },
    ];
    let error = 0;
    for (const { closed, points } of cases) {
      const knots = points.map(([x, y]) => ({ x, y }));
      window.BezierCourseCore.solveKappa(knots, { closed }).forEach((quad, index) => {
        const knot = knots[closed ? index : index + 1];
        const t = peak(quad);
        error = Math.max(error, Math.hypot(at(quad, t, "x") - knot.x, at(quad, t, "y") - knot.y));
      });
    }
    return error;
  });
  assert.ok(worst < 0.5, `Un point est à ${worst.toFixed(1)} px du sommet de courbure`);

  // Questionnaire : quitter l’écran ne jette pas les réponses.
  await page.evaluate(async () => {
    await window.BezierFeatures.load("learning");
    window.BezierLearning.open("assessment");
  });
  await page.locator('[data-learning-action="exam-start"]').click();
  await page.locator(".learning-answer").first().click();
  await page.locator('[data-learning-action="exam-exit"]').click();
  const resume = page.locator('[data-learning-action="exam-resume"]');
  assert.match(await resume.textContent(), /1 \/ 12/);
  await resume.click();
  assert.equal(await page.locator(".learning-answer.is-selected").count(), 1, "La réponse donnée est perdue");
  assert.deepEqual(page.runtimeErrors, []);
  return { kappaError: Math.round(worst * 1000) / 1000 };
}
