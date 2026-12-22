import assert from "node:assert/strict";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    window.__ergCamera = null;
  });
  await page.waitForFunction(
    () => {
      const viewBox = document.getElementById("game-stage").getAttribute("viewBox");
      const last = window.__ergCamera;
      if (!last || last.viewBox !== viewBox) {
        window.__ergCamera = { viewBox, since: performance.now() };
        return false;
      }
      return performance.now() - last.since >= 240;
    },
    null,
    { polling: "raf" },
  );
};
const overlaps = (a, b) =>
  a && b && a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

export async function runErgonomicsChecks(context, url) {
  const failures = [];
  const checks = [];
  const capture = process.argv.includes("--capture");
  const artifacts = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "artifacts", "ergonomie");
  if (capture) await mkdir(artifacts, { recursive: true });
  const shot = async (page, name) => {
    if (capture) await page.screenshot({ path: path.join(artifacts, `${name}.png`), animations: "disabled" });
  };
  async function check(name, run) {
    const only =
      process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
        ? process.argv.find((argument) => argument.startsWith("--only="))?.slice(7)
        : null;
    if (only && !name.includes(only)) return;
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    try {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${url}${url.includes("?") ? "&" : "?"}testState=clean`, { waitUntil: "load" });
      await page.evaluate(async () => {
        await window.BezierFeatures.load("curriculum");
        window.BezierLab.setLevelTrack("academy");
        window.BezierLab.setProfile("bezier-game");
        window.BezierLab.loadLevel("segment-ouvert");
      });
      await settle(page);
      await run(page);
      checks.push(name);
      console.log(`  ✓ ${name}`);
    } catch (error) {
      failures.push(`${name}: ${error.message}`);
      console.error(`  ✗ ${failures.at(-1)}`);
    } finally {
      await page.close();
    }
  }
  await check("Consignes, budget idéal et annulation mobile", async (page) => {
    await page.evaluate(() => window.BezierLab.setLevelTrack("bezier-game"));
    assert.ok(
      (await page.locator("#stage-progress-message").textContent()).trim().length > 0,
      "La consigne Game est vide en Focus",
    );
    await page.evaluate(() => {
      window.BezierLab.setLevelTrack("academy");
      window.BezierLab.loadLevel("pont-courbe");
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    assert.match(
      await page.locator("#stage-node-counter").textContent(),
      /2 conseillés.*4 max/,
      "Le budget idéal disparaît en Focus",
    );
    const summary = await page.locator("#stage-progress-message").textContent();
    assert.ok(summary.trim().length > 0, "La consigne mobile est vide");
    const toggle = page.getByRole("button", { name: "Détails de la consigne" });
    await toggle.click();
    assert.ok(
      await page.locator("#stage-progress-detail").isVisible(),
      "La consigne développée est masquée par les styles Focus",
    );
    assert.ok(
      (await page.locator("#stage-progress-detail").textContent()).toLowerCase().includes("à l’arrivée"),
      "La consigne complète n’est plus consultable",
    );
    for (const width of [390, 280]) {
      await page.setViewportSize({ width, height: 844 });
      await settle(page);
      const detailLayout = await page.locator("#stage-progress-detail").evaluate((detail) => {
        const range = document.createRange();
        range.selectNodeContents(detail);
        const box = detail.getBoundingClientRect();
        return {
          right: box.right,
          width: detail.clientWidth,
          scrollWidth: detail.scrollWidth,
          lines: [...range.getClientRects()].map((rect) => ({ left: rect.left, right: rect.right })),
        };
      });
      assert.ok(
        detailLayout.right <= width && detailLayout.scrollWidth <= detailLayout.width + 1,
        `${width}px : la consigne développée déborde du panneau`,
      );
      assert.ok(
        detailLayout.lines.length > 1 && detailLayout.lines.every((line) => line.left >= 0 && line.right <= width),
        `${width}px : la consigne complète est coupée au lieu de revenir à la ligne`,
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await toggle.click();
    assert.ok(await page.locator("#stage-progress-detail").isHidden());
    const marker = await page.locator(".target-start-marker").boundingBox();
    await page.mouse.click(marker.x + marker.width / 2, marker.y + marker.height / 2);
    const undo = page.getByRole("button", { name: "Annuler", exact: true });
    assert.ok(await undo.isVisible(), "Annuler oblige à ouvrir les outils sur mobile");
    await undo.click();
    assert.equal(
      await page.evaluate(() =>
        window.BezierLab.getState().paths.reduce((count, contour) => count + contour.points.length, 0),
      ),
      0,
    );
    assert.equal(
      await page.locator("#stage-progress-toggle").getAttribute("aria-expanded"),
      "false",
      "Annuler conserve une consigne développée obsolète",
    );
  });
  await check("Cadrage et annotations du segment à 100 %", async (page) => {
    await page.locator("#zoom-fit-button").click();
    await settle(page);
    const measure = await page.evaluate(() => ({
      length: Math.max(
        document.querySelector("#target-layer").getBoundingClientRect().width,
        document.querySelector("#target-layer").getBoundingClientRect().height,
      ),
      labels: [...document.querySelectorAll(".guided-marker-label,.guided-start-instruction")].map(
        (el) => el.getBoundingClientRect().height,
      ),
    }));
    assert.ok(measure.length >= 140, `La patte cadrée avec son contexte est trop petite : ${measure.length}px`);
    assert.ok(
      measure.labels.length && measure.labels.every((height) => height >= 12),
      `Textes minuscules : ${measure.labels}`,
    );
    await shot(page, "desktop-segment");
    for (const zoom of [0.5, 1, 2.5]) {
      await page.evaluate((value) => window.BezierLab.zoomTo(value), zoom);
      const heights = await page
        .locator(".guided-marker-label,.guided-start-instruction")
        .evaluateAll((labels) => labels.map((label) => label.getBoundingClientRect().height));
      assert.ok(
        heights.every((height) => height >= 12 && height <= 20),
        `Annotations liées au zoom ${zoom} : ${heights}`,
      );
    }
  });
  await check("Les flèches et les actions du niveau ne se recouvrent pas", async (page) => {
    await page.evaluate(() => window.BezierLab.loadLevel("angles-nets"));
    for (const width of [390, 760, 761, 815, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await settle(page);
      const buttons = page.locator(
        "#stage-level-previous, #stage-level-next, #stage-levels-button, #academy-demo-button, #stage-learning-button, #stage-help-button",
      );
      const boxes = await buttons.evaluateAll((items) =>
        items
          .filter((item) => item.getClientRects().length)
          .map((item) => {
            const rect = item.getBoundingClientRect();
            return { id: item.id, x: rect.x, y: rect.y, width: rect.width, height: rect.height };
          }),
      );
      assert.ok(
        boxes.some((box) => box.id === "stage-level-next"),
        "La flèche suivante est masquée",
      );
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          assert.ok(!overlaps(boxes[i], boxes[j]), `${width}px : ${boxes[i].id} recouvre ${boxes[j].id}`);
        }
      }
      const navigation = await page.locator(".stage-level-navigation").boundingBox();
      const next = boxes.find((box) => box.id === "stage-level-next");
      assert.ok(
        next.x + next.width <= navigation.x + navigation.width + 0.5,
        `${width}px : la flèche déborde de son groupe`,
      );
    }
    await shot(page, "desktop-navigation-maison");
  });
  await check("Compteur distinct du dock avec panneaux", async (page) => {
    await page.evaluate(() => window.BezierLab.setAdvancedMode(true));
    if ((await page.locator("html").getAttribute("data-focus")) === "true")
      await page.locator("#focus-stage-button").click();
    await settle(page);
    assert.ok(
      !overlaps(
        await page.locator("#stage-node-counter").boundingBox(),
        await page.locator(".bottom-command-row").boundingBox(),
      ),
      "Le compteur chevauche les commandes",
    );
    await shot(page, "desktop-panneaux");
  });
  await check("Fin mobile sans clavier et résultat cohérent", async (page) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    await shot(page, "mobile-segment");
    for (const selector of [".target-start-marker", ".target-end-marker"]) {
      const box = await page.locator(selector).boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    }
    assert.ok(await page.locator("#stage-finish-button").isVisible(), "Aucun bouton Terminer après le repère Fin");
    await page.locator("#stage-finish-button").click();
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    assert.ok(await page.locator("#stage-node-counter").isHidden(), "Le budget restant persiste après réussite");
    assert.ok(
      !(await page.locator("#score-content").textContent()).includes("encore optimiser"),
      "Conseil d’optimisation sur un segment idéal",
    );
    await shot(page, "mobile-resultat");
  });
  await check("Bouton natif, budgets et profils préservés", async (page) => {
    await page.evaluate(() => window.BezierLab.setAdvancedMode(true));
    for (const profile of ["bezier-game", "illustrator", "affinity", "figma"]) {
      await page.evaluate((id) => {
        window.BezierLab.setProfile(id);
        window.BezierLab.loadLevel("segment-ouvert");
      }, profile);
      await settle(page);
      assert.ok(await page.locator("#stage-finish-button").isHidden(), "Action proposée sans tracé");
      const markers = await page.locator(".target-start-marker,.target-end-marker").evaluateAll((items) =>
        items.map((item) => {
          const r = item.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }),
      );
      await page.mouse.click(markers[0].x, markers[0].y);
      assert.ok(await page.locator("#stage-finish-button").isHidden(), "Action proposée sur un point isolé");
      await page.mouse.click(markers[1].x, markers[1].y);
      await page.locator("#stage-finish-button").focus();
      await page.keyboard.press("Enter");
      await settle(page);
      await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
      const score = await page.evaluate(() => window.BezierLab.getState().lastScore);
      assert.equal(score.nodes, 2, profile);
      assert.ok(score.passed && score.mastered, `${profile} : score dégradé`);
    }
    await page.evaluate(() => {
      window.BezierLab.setProfile("bezier-game");
      window.BezierLab.loadLevel("angle-droit");
    });
    await settle(page);
    const points = await page.evaluate(() => {
      const stage = document.getElementById("game-stage");
      const level = window.BEZIER_ACADEMY_LEVELS.find((item) => item.id === "angle-droit");
      return level.solution[0].points.slice(0, 2).map((p) => {
        const r = new DOMPoint(p.x, p.y).matrixTransform(stage.getScreenCTM());
        return { x: r.x, y: r.y };
      });
    });
    for (const p of points) await page.mouse.click(p.x, p.y);
    await page.locator("#stage-finish-button").click();
    assert.ok(
      !(await page.evaluate(() => window.BezierLab.getState().lastScore?.passed)),
      "Un segment manquant valide le niveau",
    );
    assert.equal(
      await page.evaluate(() => window.BezierLab.getState().activePathIndex),
      0,
      "La fin prématurée a fermé le tracé guidé",
    );
  });
  await check("Consigne ouverte et aides explicites", async (page) => {
    assert.ok(
      !(await page.locator("#level-instruction").textContent()).includes("Appuyez ensuite sur Entrée"),
      "Deux consignes de fin concurrentes",
    );
    assert.ok(
      !(await page.locator("#score-placeholder").textContent()).includes("Fermez"),
      "Le score exige la fermeture du segment",
    );
    assert.ok(
      (await page.locator("#show-solution-button").getAttribute("aria-label")).startsWith("Aides"),
      "Les aides sont présentées comme difficulté",
    );
  });
  await check("Navigation directe et noms accessibles mobiles", async (page) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    assert.ok(await page.locator("#stage-levels-button").isVisible(), "Niveaux inaccessible directement");
    assert.ok(await page.locator("#stage-learning-button").isVisible(), "Apprendre inaccessible directement");
    await page.locator("#stage-levels-button").click();
    await page.locator("#stage-level-picker:popover-open").waitFor();
    await page.locator("#stage-level-select").selectOption("chevron-45");
    await page.locator("#stage-level-open").click();
    assert.equal(await page.evaluate(() => window.BezierLab.getState().levelId), "chevron-45");
    assert.ok(await page.locator(".level-panel").isHidden(), "La liste mobile masque encore le niveau choisi");
    await page.locator("#stage-help-button").click();
    await page.getByRole("combobox", { name: "Repères de solution" }).selectOption("1");
    assert.ok(
      await page.evaluate(() => window.BezierLab.getState().hintUsed),
      "Les aides mobiles ne sont pas comptées",
    );
    await page.keyboard.press("Escape");
    await page.locator("#stage-learning-button").click();
    await page.locator("#learning-dialog").waitFor({ state: "visible" });
    assert.ok(await page.getByRole("tab", { name: "Niveaux", exact: true }).isVisible());
    for (const name of ["Évaluation", "Glossaire", "Rapport"]) {
      assert.ok(
        await page.getByRole("button", { name, exact: true }).isHidden(),
        `${name} est exposé hors mode avancé`,
      );
    }
    await shot(page, "mobile-apprendre");
    const jumps = page.locator("[data-learning-block]");
    assert.equal(await jumps.count(), 5);
    await jumps.last().click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "practice-block-defis");
  });
  await check("Démonstration réduite persistante", async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("level-demo");
      window.BezierLab.loadLevel("cadenas-double-ajour");
    });
    await page.locator("#academy-demo-button").click();
    assert.ok(
      await page.locator("#academy-demo-dismiss").isVisible(),
      "Aucun bouton Dessiner pour terminer la lecture",
    );
    await page.waitForTimeout(7200);
    assert.ok(
      await page.locator("#level-demo-layer .academy-lesson-drawing").count(),
      "La vue statique disparaît toute seule",
    );
    await shot(page, "desktop-demo");
    const select = page.getByRole("combobox", { name: "Contour de démonstration" });
    await select.selectOption("1");
    const gestures = page.getByRole("combobox", { name: "Geste à revoir" });
    assert.equal(
      await gestures.locator("option").count(),
      5,
      "Le second contour n’isole pas ses quatre points et sa fermeture",
    );
    await gestures.selectOption("4");
    assert.equal(await page.locator(".academy-lesson-past-node").count(), 4);
    assert.ok(await page.evaluate(() => window.BezierLab.getState().hintUsed), "Choisir un contour a effacé l’aide");
    await shot(page, "desktop-demo-contour");
    await page.locator("#academy-demo-dismiss").click();
    assert.equal(await page.locator("#level-demo-layer .academy-lesson-drawing").count(), 0);
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    await page.locator("#academy-demo-button").click();
    await settle(page);
    assert.equal(await select.inputValue(), "0", "Le mobile n’isole pas le premier contour complexe");
    const controlBounds = await page.locator("#academy-demo-controls").boundingBox();
    const targetBounds = await page.locator("#target-layer").boundingBox();
    assert.ok(
      targetBounds.y >= controlBounds.y + controlBounds.height + 8,
      "La démonstration est masquée par ses commandes mobiles",
    );
    await shot(page, "mobile-demo-contour");
  });
  await check("Reflow du plateau et contrastes dans les trois thèmes", async (page) => {
    for (const width of [280, 320, 390, 600, 820, 1024, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await settle(page);
      const boxes = await page
        .locator(".layout-switcher,.header-track-control,.header-view-controls,.hint-level-control")
        .evaluateAll((items) =>
          items
            .filter((item) => item.getBoundingClientRect().width)
            .map((item) => {
              const r = item.getBoundingClientRect();
              return { name: item.className, x: r.x, y: r.y, width: r.width, height: r.height };
            }),
        );
      for (const [index, box] of boxes.entries()) {
        assert.ok(box.x >= 0 && box.x + box.width <= width + 1, `${width}px : ${box.name} hors écran`);
        for (const other of boxes.slice(index + 1))
          assert.ok(!overlaps(box, other), `${width}px : ${box.name} recouvre ${other.name}`);
      }
      if (width <= 720) {
        await page.evaluate(() => window.BezierLab.setAdvancedMode(true));
        await settle(page);
        await page.locator("#focus-stage-button").click();
        await settle(page);
        const tools = await page.locator("#command-island").boundingBox();
        const history = await page.locator(".header-view-controls").boundingBox();
        assert.ok(
          history.x >= 0 && history.x + history.width <= width + 1,
          `${width}px : historique ouvert hors écran`,
        );
        assert.ok(!overlaps(tools, history), `${width}px : les outils recouvrent Annuler et Rétablir`);
        await page.locator("#focus-stage-button").click();
        await page.evaluate(() => window.BezierLab.setAdvancedMode(false));
        await settle(page);
        const details = await page.locator("#stage-progress-toggle").boundingBox();
        assert.ok(details.x + details.width <= width + 1, `${width}px : Détails hors écran`);
      }
      const labels = await page.locator(".guided-screen-label text").evaluateAll((items) =>
        items.map((item) => {
          const r = item.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height };
        }),
      );
      assert.ok(
        labels.every((r) => r.height >= 12 && r.x >= 0 && r.x + r.width <= width + 1),
        `${width}px : repères illisibles ou coupés`,
      );
      await shot(page, `reflow-${width}`);
    }
    const contrasts = await page.evaluate(() => {
      const root = document.documentElement;
      const previous = root.dataset.theme;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const luminance = (css) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const rgb = [...ctx.getImageData(0, 0, 1, 1).data]
          .slice(0, 3)
          .map((v) => v / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
      };
      const values = ["light", "dark", "bezier"].map((theme) => {
        root.dataset.theme = theme;
        const style = getComputedStyle(root);
        const stage = luminance(style.getPropertyValue("--stage"));
        return { theme, ratio: (luminance(style.getPropertyValue("--help")) + 0.05) / (stage + 0.05) };
      });
      root.dataset.theme = previous;
      return values.map((value) => ({ ...value, ratio: value.ratio < 1 ? 1 / value.ratio : value.ratio }));
    });
    assert.ok(
      contrasts.every((value) => value.ratio >= 4.5),
      `Contraste des repères : ${JSON.stringify(contrasts)}`,
    );

    // Vérifier le rendu, y compris les styles différés et les deux modes Focus.
    await page.evaluate(() => window.BezierLab.setAdvancedMode(true));
    await settle(page);
    for (const focus of [true, false]) {
      if (((await page.locator("html").getAttribute("data-focus")) === "true") !== focus)
        await page.locator("#focus-stage-button").click();
      const sizes = await page
        .locator("#zoom-fit-button,.focus-button-label")
        .evaluateAll((items) =>
          items.map((item) => ({ text: item.textContent.trim(), size: parseFloat(getComputedStyle(item).fontSize) })),
        );
      assert.ok(
        sizes.every((item) => item.size >= 11),
        `Commandes illisibles en Focus ${focus} : ${JSON.stringify(sizes)}`,
      );
    }
    await page.locator("#workshop-button").click();
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    for (const width of [1280, 390, 280]) {
      await page.setViewportSize({ width, height: 844 });
      await settle(page);
      const text = await page.locator("#workshop-dialog *").evaluateAll((items) =>
        items
          .filter(
            (item) =>
              item.getClientRects().length &&
              [...item.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()),
          )
          .map((item) => ({
            text: item.textContent.trim().slice(0, 60),
            size: parseFloat(getComputedStyle(item).fontSize),
          })),
      );
      // Une commande iconique peut masquer son texte à 0px et conserver son nom ARIA.
      assert.ok(
        text.every((item) => item.size === 0 || item.size >= 11),
        `${width}px : textes de l’atelier trop petits : ${JSON.stringify(text.filter((item) => item.size > 0 && item.size < 11))}`,
      );
      const controls = await page
        .locator(
          "#workshop-dialog button,#workshop-dialog input:not([type=checkbox]),#workshop-dialog select,#workshop-dialog textarea",
        )
        .evaluateAll((items) =>
          items
            .filter((item) => item.getClientRects().length)
            .map((item) => {
              const r = item.getBoundingClientRect();
              return { id: item.id, x: r.x, width: r.width };
            }),
        );
      assert.ok(
        controls.every((item) => item.x >= 0 && item.x + item.width <= width + 1),
        `${width}px : commandes de l’atelier hors écran : ${JSON.stringify(controls.filter((item) => item.x < 0 || item.x + item.width > width + 1))}`,
      );
      const actions = await page
        .locator(".workshop-operation-grid button,.workshop-constructive-actions button")
        .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
      assert.ok(
        actions.every((height) => height >= 44),
        `${width}px : actions constructives difficiles à toucher`,
      );
      const clipped = await page
        .locator(".workshop-constructive-actions button")
        .evaluateAll((items) =>
          items.filter((item) => item.scrollWidth > item.clientWidth + 1).map((item) => item.textContent),
        );
      assert.deepEqual(clipped, [], `${width}px : libellés des actions coupés`);
      await shot(page, `atelier-lisible-${width}`);
    }
    await page.locator("#workshop-close-button").click();
    await page.locator("#stage-help-button").click();
    await page.getByRole("button", { name: "Raccourcis clavier", exact: true }).click();
    const shortcuts = await page.locator(".shortcut-list > div").evaluateAll((items) =>
      items.map((item) => ({
        text: item.textContent.slice(0, 60),
        height: item.getBoundingClientRect().height,
        contentHeight: Math.max(...[...item.children].map((child) => child.getBoundingClientRect().height)),
      })),
    );
    assert.ok(
      shortcuts.every((item) => item.height >= item.contentHeight + 16),
      `Les raccourcis multilignes touchent leur séparateur : ${JSON.stringify(shortcuts.filter((item) => item.height < item.contentHeight + 16))}`,
    );
  });
  assert.equal(failures.length, 0, failures.join("\n"));
  return { checks };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  try {
    const context = await browser.newContext();
    await runErgonomicsChecks(context, pathToFileURL(path.join(root, "index.html")).href);
  } finally {
    await browser.close();
  }
}
