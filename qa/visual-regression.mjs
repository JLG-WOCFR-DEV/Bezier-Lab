import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import { traceAcademySolution } from "./academy-curriculum.mjs";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
// Playwright 1.65 bundles its internals; the PNG comparator is exposed through the exported coreBundle entry.
const { getComparator } = require("playwright-core/lib/coreBundle").utils;
const comparePng = getComparator("image/png");
const qaInventory = JSON.parse(await readFile(path.join(root, "qa", "qa-inventory.json"), "utf8"));
const baselineDirectory = path.join(root, "qa", "visual-baselines");
const failureDirectory = path.join(root, "qa", "visual-failures");
const update = process.argv.includes("--update");
const only = process.argv.find((argument) => argument.startsWith("--only="))?.slice("--only=".length) || null;
const selectedNames = new Set(only?.split(",") || []);
const capturedNames = [];
const failures = [];
// `--jobs=4` répartit les captures entre processus ; `--shard=1/4` en exécute une part.
const jobs = Number(process.argv.find((argument) => argument.startsWith("--jobs="))?.slice(7)) || 1;
const [shardIndex, shardCount] = (process.argv.find((argument) => argument.startsWith("--shard="))?.slice(8) || "1/1")
  .split("/")
  .map(Number);
const SHARD_MARK = "@@visual-shard@@";
let captureOrder = 0;

function report() {
  if (shardCount > 1) {
    console.log(`${SHARD_MARK}${JSON.stringify({ capturedNames, failures })}`);
    return;
  }
  if (!only) {
    const actual = [...capturedNames].sort((a, b) => a.localeCompare(b, "en"));
    const expected = [...qaInventory.visualReferences].sort((a, b) => a.localeCompare(b, "en"));
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      const missing = expected.filter((name) => !actual.includes(name));
      const unexpected = actual.filter((name) => !expected.includes(name));
      throw new Error(
        `Matrice visuelle incomplète (absentes: ${missing.join(", ") || "aucune"}; inattendues: ${unexpected.join(", ") || "aucune"}).`,
      );
    }
  }
  if (failures.length) throw new Error(failures.join("\n"));
  console.log(update ? "✓ Références visuelles générées" : "✓ Régressions visuelles absentes");
}

if (jobs > 1 && shardCount === 1) {
  const forwarded = process.argv.slice(2).filter((argument) => !argument.startsWith("--jobs="));
  await Promise.all(
    Array.from(
      { length: jobs },
      (_, index) =>
        new Promise((resolve, reject) => {
          const child = spawn(
            process.execPath,
            [fileURLToPath(import.meta.url), ...forwarded, `--shard=${index + 1}/${jobs}`],
            { cwd: root, stdio: ["ignore", "pipe", "inherit"] },
          );
          let part = null;
          createInterface({ input: child.stdout }).on("line", (line) => {
            if (line.startsWith(SHARD_MARK)) part = JSON.parse(line.slice(SHARD_MARK.length));
            else console.log(line);
          });
          child.once("error", reject);
          child.once("close", (code) => {
            if (!part) return reject(new Error(`La part ${index + 1} s’est arrêtée (code ${code}).`));
            capturedNames.push(...part.capturedNames);
            failures.push(...part.failures);
            resolve();
          });
        }),
    ),
  );
  report();
  process.exit();
}
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const server = http.createServer(async (request, response) => {
  try {
    const requestPath = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    const relative = requestPath === "/" ? "index.html" : requestPath.replace(/^\/+/, "");
    const absolute = path.resolve(root, relative);
    if (!absolute.startsWith(`${root}${path.sep}`)) throw new Error("FORBIDDEN");
    const content = await readFile(absolute);
    response.writeHead(200, { "content-type": mimeTypes[path.extname(absolute)] || "application/octet-stream" });
    response.end(content);
  } catch (error) {
    response.writeHead(error instanceof Error && error.message === "FORBIDDEN" ? 403 : 404);
    response.end("Not found");
  }
});

await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const origin = `http://127.0.0.1:${server.address().port}`;

async function firstExisting(paths) {
  for (const candidate of paths) {
    if (!candidate) continue;
    try {
      await access(candidate);
      return candidate;
    } catch {}
  }
  return null;
}

const executablePath = await firstExisting([
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
]);
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });

async function traceLevel(page, points) {
  if (points === exactHouse || points === distortedHouse) {
    points = await page.evaluate((distorted) => {
      const contour = window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "angles-nets").solution[0];
      const points = [...contour.points, contour.points[0]].map((p) => [p.x, p.y]);
      if (distorted) {
        points[2][0] += 120;
        points[2][1] -= 100;
      }
      return points;
    }, points === distortedHouse);
  }
  const coordinates = await page.locator("#game-stage").evaluate(
    (stage, stagePoints) =>
      stagePoints.map(([x, y]) => {
        const point = stage.createSVGPoint();
        point.x = x;
        point.y = y;
        const screen = point.matrixTransform(stage.getScreenCTM());
        return { x: screen.x, y: screen.y };
      }),
    points,
  );
  for (const coordinate of coordinates) await page.mouse.click(coordinate.x, coordinate.y);
}

async function installChallengeHud(page) {
  await page.evaluate(async () => {
    await window.BezierFeatures.load("level-demo");
  });
}

/** Le réglage reste « Auto », mais le moniteur ne peut plus basculer en économie. */
async function pinAutomaticQuality(page) {
  await page.evaluate(() => {
    if (document.documentElement.dataset.performanceMode === "auto") window.BezierPerf.setMode("precise");
  });
}

async function capture(name, viewport, setup = async () => {}, comparisonLimits = {}) {
  if (only && !selectedNames.has(name)) return;
  if (captureOrder++ % shardCount !== shardIndex - 1) return;
  capturedNames.push(`${name}.png`);
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await context.newPage();
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    // Un message s'efface après 3,6 s : sur un Mac chargé, la capture le
    // montrait ou non. Il reste affiché jusqu'à la fin de la capture.
    await page.addInitScript(() => {
      const nativeTimeout = window.setTimeout;
      window.setTimeout = (callback, delay, ...rest) => (delay === 3600 ? 0 : nativeTimeout(callback, delay, ...rest));
    });
    await page.goto(`${origin}/index.html?advanced=1&testState=clean`, { waitUntil: "networkidle" });
    // Le mode automatique allège le rendu quand le Mac est chargé : verre
    // opaque et moins de repères. Une capture ne doit pas dépendre de la charge.
    await pinAutomaticQuality(page);
    // Les captures historiques utilisent la Maison ; les nouvelles captures
    // du parcours choisissent explicitement leur exercice dans setup.
    await page.evaluate(() => window.BezierLab.loadLevel("angles-nets"));
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.addStyleTag({
      content: `
      *, *::before, *::after {
        animation: none !important;
        caret-color: transparent !important;
        transition: none !important;
      }
    `,
    });
    await setup(page);
    await pinAutomaticQuality(page);
    // La révélation d’une réussite dure 2,4 s : capturer l'état qui reste.
    await page.locator("#stage-frame.is-academy-success").waitFor({ state: "detached" });
    await page.evaluate(() => document.fonts?.ready);
    // Les panneaux et messages peuvent déclencher le recadrage debouncé
    // à 120 ms. Comparer seulement la caméra restée stable au-delà de ce délai.
    await page.waitForFunction(
      () => {
        const viewBox = document.getElementById("game-stage").getAttribute("viewBox");
        const previous = window.__qaStableCamera;
        if (!previous || previous.viewBox !== viewBox) {
          window.__qaStableCamera = { viewBox, since: performance.now() };
          return false;
        }
        return performance.now() - previous.since >= 200;
      },
      null,
      { polling: "raf" },
    );
    // Chrome conserve le calage des glyphes d'un calque selon l'ordre dans lequel
    // il l'a peint : un texte pouvait glisser d'un demi-pixel d'une passe à
    // l'autre. Un passage à l'opacité nulle repart de calques neufs, sans
    // toucher au focus, au défilement ni à la mise en page.
    const twoFrames = () =>
      page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const veil = await page.addStyleTag({ content: "body { opacity: 0 !important; }" });
    await twoFrames();
    await veil.evaluate((style) => style.remove());
    await twoFrames();
    await twoFrames();
    const image = await page.screenshot({ animations: "disabled" });
    const baselinePath = path.join(baselineDirectory, `${name}.png`);
    if (update) {
      await mkdir(baselineDirectory, { recursive: true });
      await writeFile(baselinePath, image);
      console.log(`✓ Référence mise à jour : ${name}`);
      return;
    }
    let baseline = null;
    try {
      baseline = await readFile(baselinePath);
    } catch {
      throw new Error(`Référence absente : ${name}. Lancez npm run update:visual.`);
    }
    const comparison = comparePng(image, baseline, {
      comparator: "pixelmatch",
      threshold: 0.2,
      maxDiffPixels: 100,
      maxDiffPixelRatio: 0.0001,
      ...comparisonLimits,
    });
    if (comparison) {
      await mkdir(failureDirectory, { recursive: true });
      await writeFile(path.join(failureDirectory, `${name}.png`), image);
      if (comparison.diff) await writeFile(path.join(failureDirectory, `${name}-diff.png`), comparison.diff);
      throw new Error(
        `Régression visuelle : ${name}. ${comparison.errorMessage} Capture et diff enregistrées dans qa/visual-failures.`,
      );
    }
    console.log(`✓ Référence stable : ${name}`);
  } catch (error) {
    failures.push(error instanceof Error ? error.message : String(error));
    console.error(`✗ ${failures.at(-1)}`);
  } finally {
    await context.close();
  }
}

const exactHouse = Symbol("current polygon");
const distortedHouse = Symbol("current polygon with a misplaced node");

try {
  for (const [name, theme, viewport] of [
    ["desktop-context-dark", "dark", { width: 1440, height: 900 }],
    ["desktop-context-light", "light", { width: 1440, height: 900 }],
    ["mobile-context-dark", "dark", { width: 390, height: 844 }],
  ])
    await capture(name, viewport, async (page) => {
      await page.evaluate((theme) => {
        window.BezierLab.setAdvancedMode(false);
        window.BezierLab.loadLevel("cercle-equilibre");
        document.documentElement.dataset.theme = theme;
      }, theme);
    });
  await capture("desktop-learning-cards", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      window.BezierLab.setAdvancedMode(false);
      await window.BezierFeatures.open("learning", "game");
    });
  });
  await capture("desktop-academy-ribbon", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("academy");
      window.BezierLab.loadLevel("ruban-mouvement");
    });
  });
  await capture("desktop-academy-coupe", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("academy");
      window.BezierLab.loadLevel("coupe-retro");
    });
  });
  await capture("desktop-academy-swan", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("academy");
      window.BezierLab.loadLevel("cygne-col-de-cygne");
    });
  });
  await capture("desktop-academy-lock", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("academy");
      window.BezierLab.loadLevel("cadenas-double-ajour");
    });
  });
  await capture("mobile-academy-lock", { width: 390, height: 844 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("academy");
      window.BezierLab.loadLevel("cadenas-double-ajour");
      (await window.BezierFeatures.load("level-demo")).start({ force: true });
    });
  });
  await capture("desktop-intro-reduced", { width: 1440, height: 900 }, async (page) => {
    await page.goto(`${origin}/index.html`, { waitUntil: "networkidle" });
    await page.locator("#intro-motion").waitFor();
  });
  await capture("desktop-intro-light", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(() => localStorage.setItem("bezier-lab-settings-v1", JSON.stringify({ theme: "light" })));
    await page.goto(`${origin}/index.html`, { waitUntil: "networkidle" });
    await page.locator("#intro-motion").waitFor();
  });
  await capture("mobile-intro-reduced", { width: 390, height: 844 }, async (page) => {
    await page.goto(`${origin}/index.html`, { waitUntil: "networkidle" });
    await page.locator("#intro-motion").waitFor();
  });
  await capture("desktop-academy-segment", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      window.BezierLab.loadLevel("segment-ouvert");
      (await window.BezierFeatures.load("level-demo")).start({ force: true });
    });
    await page.locator("#academy-demo-dismiss").waitFor();
  });
  await capture("mobile-academy-heart", { width: 390, height: 844 }, async (page) => {
    await page.evaluate(async () => {
      window.BezierLab.loadLevel("coeur-debutant");
      (await window.BezierFeatures.load("level-demo")).start({ force: true });
    });
    await page.locator("#stage-frame[data-level-demo='coeur-debutant']").waitFor();
  });
  await capture("desktop-academy-curriculum", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.open("learning");
      window.BezierLearning.setView("game");
    });
    await page.locator(".learning-level-card").first().waitFor();
  });
  await capture("desktop-academy-challenges", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.open("learning");
      window.BezierLearning.setView("game");
    });
    await page.locator("#practice-block-defis").scrollIntoViewIfNeeded();
  });
  await capture("desktop-academy-ring-demo", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      window.BezierLab.loadLevel("anneau-double");
      (await window.BezierFeatures.load("level-demo")).start({ force: true });
    });
    await page.getByRole("combobox", { name: "Contour de démonstration" }).waitFor();
  });
  await capture(
    "desktop-demo-house",
    { width: 1440, height: 900 },
    async (page) => {
      await page.evaluate(async () => (await window.BezierFeatures.load("level-demo")).start({ force: true }));
      await page.locator("#stage-frame[data-level-demo='angles-nets']").waitFor({ state: "attached" });
    },
    {
      // Après une longue passe Chrome, l’anticrénelage des libellés à 7–10 px
      // peut varier sans déplacer ni masquer aucun élément de la démonstration.
      maxDiffPixels: 300,
      maxDiffPixelRatio: 0.0003,
    },
  );
  await capture("desktop-tutorial-track", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => (await window.BezierFeatures.load("level-demo")).start({ force: true }));
    await page.locator("#academy-demo-controls").waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.locator("#level-list").waitFor({ state: "visible" });
  });
  await capture(
    "desktop-node-guidance",
    { width: 1440, height: 900 },
    async (page) => {
      // Garder le libellé sur une couche explicite pendant stop + clic : Chrome
      // peut sinon alterner deux rasterisations à boîtes et police identiques.
      await page.addStyleTag({ content: ".stage-levels-label { transform: translateZ(0); }" });
      await page.evaluate(async () => {
        const demo = await window.BezierFeatures.load("level-demo");
        demo.start({ force: true });
        demo.stop();
      });
      const start = await page.locator("#game-stage").evaluate((stage) => {
        const point = stage.createSVGPoint();
        const first = window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === window.BezierLab.getState().levelId)
          .solution[0].points[0];
        point.x = first.x;
        point.y = first.y;
        const screen = point.matrixTransform(stage.getScreenCTM());
        return { x: screen.x, y: screen.y };
      });
      await page.mouse.click(start.x, start.y);
      await page.locator(".node-remaining-callout.is-visible").waitFor({ state: "visible" });
    },
    // Seul le mot « Niveaux » (45 × 8 px) alterne entre deux anticrénelages : 107 pixels, un seuil de 100.
    { maxDiffPixels: 300, maxDiffPixelRatio: 0.0003 },
  );
  await capture("mobile-tutorial-track", { width: 390, height: 844 }, async (page) => {
    await page.evaluate(async () => {
      const demo = await window.BezierFeatures.load("level-demo");
      demo.start({ force: true });
      demo.stop();
    });
    await page.locator("#academy-demo-button").waitFor({ state: "visible" });
  });
  await capture("desktop-demo-circle", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      window.BezierLab.loadLevel("cercle-equilibre");
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      (await window.BezierFeatures.load("level-demo")).start({ force: true });
    });
    await page.locator("#stage-frame[data-level-demo='cercle-equilibre']").waitFor({ state: "attached" });
    const start = await page.locator("#game-stage").evaluate((stage) => {
      const point = stage.createSVGPoint();
      point.x = 500;
      point.y = 160;
      const screen = point.matrixTransform(stage.getScreenCTM());
      return { x: screen.x, y: screen.y };
    });
    await page.mouse.click(start.x, start.y);
    await page.locator('#academy-demo-controls[data-lesson-mode="practice"]').waitFor();
    await page.locator("#level-demo-layer .academy-lesson-active-node").waitFor();
    if (await page.locator("#level-demo-layer .academy-lesson-cursor").isVisible())
      throw new Error("La plume animée reste visible pendant la pratique.");
  });
  await capture("desktop-demo-heart", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(() => window.BezierLab.loadLevel("coeur-cuspide"));
    await page.evaluate(async () => (await window.BezierFeatures.load("level-demo")).start({ force: true }));
    await page.locator("#stage-frame[data-level-demo='coeur-cuspide']").waitFor({ state: "attached" });
  });
  await capture("desktop-house-closure-feedback", { width: 1440, height: 900 }, async (page) => {
    await installChallengeHud(page);
    await traceLevel(page, exactHouse);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    await page.locator(".node-remaining-callout.is-challenge").waitFor({ state: "hidden" });
  });
  await capture("desktop-focus-dark", { width: 1440, height: 900 });
  await capture("mobile-focus-dark", { width: 390, height: 844 });
  await capture("sidecar-focus-dark", { width: 280, height: 844 });
  await capture("sidecar-tools-open", { width: 280, height: 844 }, async (page) => {
    await page.keyboard.press("f");
    await page.locator('html[data-compact-tools="open"]').waitFor({ state: "attached" });
  });
  await capture("desktop-focus-light", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(() => document.getElementById("theme-button")?.click());
  });
  await capture("desktop-focus-bezier", { width: 1440, height: 900 }, async (page) => {
    // Le cycle est sombre → clair → bleu Bézier Game.
    await page.evaluate(() => {
      document.getElementById("theme-button")?.click();
      document.getElementById("theme-button")?.click();
    });
    await page.locator('html[data-theme="bezier"]').waitFor({ state: "attached" });
  });
  await capture("desktop-learning-hub", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(() => window.BezierFeatures.open("learning"));
    await page.locator("#learning-dialog[open]").waitFor({ state: "visible" });
    await page.locator("#learning-primary-tabs").waitFor({ state: "visible" });
    await page.locator("#learning-nav [data-learning-view='glossary']").click();
    await page.locator(".learning-glossary-list article").first().waitFor({ state: "visible" });
  });
  await capture("desktop-layout-affinity", { width: 1440, height: 900 }, async (page) => {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.getByRole("radio", { name: "Mode Affinity" }).click();
    await page.locator(".affinity-tool-rail").waitFor({ state: "visible" });
  });
  for (const mode of ["precise", "auto", "economy"]) {
    await capture(`desktop-performance-${mode}`, { width: 1440, height: 900 }, async (page) => {
      await page.getByRole("button", { name: "Afficher les outils" }).click();
      await page.evaluate((selectedMode) => window.BezierLab.setPerformanceMode(selectedMode), mode);
      await page.locator(".performance-mode-setting").scrollIntoViewIfNeeded();
      // Mesure en direct (16,7 ou 16,8 ms selon la passe) : sa place compte, pas sa valeur.
      await page.addStyleTag({ content: "#performance-mode-status { visibility: hidden !important; }" });
      // Le toast change la hauteur réservée sous la cible : ajuster une fois
      // son contenu rendu, au lieu d'hériter du cadrage précédant le message.
      await page.evaluate(() => document.fonts?.ready);
      await page.locator("#zoom-fit-button").click();
    });
  }
  await capture(
    "desktop-result-mastery",
    { width: 1440, height: 900 },
    async (page) => {
      await traceLevel(page, exactHouse);
      await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    },
    {
      // Le libellé d'aide à 7 px varie légèrement après une longue passe Chrome.
      // 600 pixels représentent moins de 0,05 % de la capture entière.
      maxDiffPixels: 600,
      maxDiffPixelRatio: 0.0005,
    },
  );
  await capture("desktop-result-deviation", { width: 1440, height: 900 }, async (page) => {
    await traceLevel(page, distortedHouse);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    await page.locator("#result-quality-layer [data-quality-band='4']").waitFor({ state: "visible" });
  });
  await capture("desktop-comparison-replay", { width: 1440, height: 900 }, async (page) => {
    await traceLevel(page, distortedHouse);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    await page.locator("#stage-result-replay").click();
    await page.locator("#stage-frame.is-comparison-replay").waitFor({ state: "visible" });
  });
  await capture("desktop-directional-correction", { width: 1440, height: 900 }, async (page) => {
    await traceLevel(page, distortedHouse);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    await page.locator("#stage-result-correct").click();
    // Une flèche horizontale a une boîte de hauteur nulle, que Playwright juge invisible.
    await page.waitForFunction(() => document.querySelector(".correction-vector-line")?.checkVisibility());
  });
  await capture("desktop-path-health", { width: 1440, height: 900 }, async (page) => {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.evaluate(() => {
      window.BezierLab.loadLevel("nuage-trois-lobes");
      window.BezierLab.setProfile("figma");
    });
    await traceLevel(page, [
      [300, 250],
      [700, 550],
      [300, 550],
      [700, 250],
      [300, 250],
    ]);
    await page.evaluate(() => window.BezierLab.setHealthVisible(true));
    await page.locator("#path-health-content").waitFor({ state: "visible" });
    await page.locator("#health-layer .health-intersection").waitFor({ state: "visible" });
    await page.locator("#path-health-list .is-error").first().waitFor({ state: "visible" });
    await page.locator("#path-health-title").scrollIntoViewIfNeeded();
  });
  await capture("desktop-stack-dialog", { width: 1440, height: 900 }, async (page) => {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.locator("#stack-button").click();
    await page.locator("#stack-dialog").waitFor({ state: "visible" });
    await page.locator("#stack-title").waitFor({ state: "visible" });
    await page.locator('[data-stack-term="web-worker"]').first().focus();
    await page.locator("#stack-dialog .stack-tooltip").waitFor({ state: "visible" });
  });
  await capture("desktop-workshop-boolean", { width: 1440, height: 900 }, async (page) => {
    const result = await page.evaluate(async () => {
      await window.BezierLab.importSvgText(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140"><path d="M10 20H130V120H10Z"/><path d="M80 10H210V100H80Z"/></svg>',
        "booleens.svg",
      );
      const operation = window.BezierLab.setWorkshopBooleanOperation("xor");
      const preview = await window.BezierLab.previewWorkshopBoolean();
      return {
        operation,
        regions: preview?.regions?.length || 0,
      };
    });
    if (!result.operation || !result.regions)
      throw new Error(`Aperçu booléen visuel indisponible : ${JSON.stringify(result)}`);
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    await page
      .locator("#workshop-constructive-layer .workshop-constructive-preview-path")
      .first()
      .waitFor({ state: "visible" });
    await page.locator("#workshop-constructive-card").scrollIntoViewIfNeeded();
  });
  await capture("desktop-workshop-offset", { width: 1440, height: 900 }, async (page) => {
    const result = await page.evaluate(async () => {
      await window.BezierLab.importSvgText(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -30 160 160"><path fill-rule="evenodd" d="M0 0H100V100H0Z M25 25V75H75V25Z"/></svg>',
        "marge-composee.svg",
      );
      const distance = window.BezierLab.setWorkshopOffsetDistance(10);
      const preview = await window.BezierLab.previewWorkshopOffset();
      return {
        distance,
        regions: preview?.regions?.length || 0,
      };
    });
    if (!result.distance || !result.regions)
      throw new Error(`Aperçu d’offset visuel indisponible : ${JSON.stringify(result)}`);
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    await page.locator("#workshop-constructive-layer .workshop-offset-preview-path").waitFor({ state: "visible" });
    await page.locator("#workshop-offset-card").scrollIntoViewIfNeeded();
  });
  await capture("desktop-pen-affinity", { width: 1440, height: 900 }, async (page) => {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.evaluate(() => window.BezierLab.setProfile("affinity"));
    await page.locator("#affinity-nodes").waitFor({ state: "visible" });
    // L'ouverture des panneaux redimensionne la zone de dessin. Attendre une
    // géométrie stable évite de convertir deux clics identiques en coordonnées
    // SVG différentes selon l'image de transition où ils sont reçus.
    await page.evaluate(async () => {
      const stageElement = document.getElementById("game-stage");
      let previous = "";
      let stableFrames = 0;
      for (let frame = 0; frame < 30 && stableFrames < 3; frame += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const bounds = stageElement?.getBoundingClientRect();
        const signature = bounds
          ? [bounds.x, bounds.y, bounds.width, bounds.height].map((value) => value.toFixed(2)).join(":")
          : "absent";
        stableFrames = signature === previous ? stableFrames + 1 : 0;
        previous = signature;
      }
    });
    const stage = await page.locator("#game-stage").boundingBox();
    if (!stage) throw new Error("Zone de dessin Affinity introuvable.");
    await page.mouse.click(stage.x + stage.width * 0.45, stage.y + stage.height * 0.5);
    await page.mouse.move(stage.x + stage.width * 0.58, stage.y + stage.height * 0.46);
    await page.mouse.down();
    await page.mouse.move(stage.x + stage.width * 0.64, stage.y + stage.height * 0.42, { steps: 4 });
    await page.mouse.up();
    await page.locator("[data-affinity-node='smart']").click();
    // La conversion Smart redessine le segment au prochain rendu. Attendre deux
    // images évite de photographier l'ancien tracé et les nouveaux contrôles.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.locator("#pen-profile-title").scrollIntoViewIfNeeded();
  });
  await capture("desktop-course-casteljau-insert", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("course");
      window.BezierCourse.open("casteljau");
    });
    await page.locator("#course-dialog").waitFor({ state: "visible" });
    await page.locator("[data-course-insert-node]").click();
    await page.locator("[data-course-insert-note='true']").waitFor();
  });
  await capture("desktop-course-mirrors", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("course");
      window.BezierCourse.open("mirrors");
    });
    await page.locator("#course-dialog").waitFor({ state: "visible" });
    await page.locator('[data-mirror-kind="smart"]').click();
    await page.locator("[data-mirror-assist='true']").waitFor();
  });
  await capture("desktop-course-curvature-comb", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("course");
      window.BezierCourse.open("mirrors");
    });
    await page.locator("#course-dialog").waitFor({ state: "visible" });
    await page.locator("#course-g2-split-toggle").click();
    await page.locator("[data-course-g2='true']").waitFor();
    await page.locator("#course-stage [data-course-comb]").waitFor();
  });
  await capture("desktop-course-beyond-overlay", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("course");
      window.BezierCourse.open("beyond");
    });
    await page.locator("#course-dialog").waitFor({ state: "visible" });
    await page.locator("#course-overlay-toggle").waitFor();
    await page.locator("#course-stage [data-course-overlay]").nth(2).waitFor();
    await page.locator("#course-stage .is-phantom").first().waitFor();
  });
  await capture("desktop-course-circle-compare", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("course");
      window.BezierCourse.open("beyond");
    });
    await page.locator("#course-dialog").waitFor({ state: "visible" });
    await page.locator("#course-circle-toggle").click();
    await page.locator("[data-course-circle-note='true']").waitFor();
    await page.locator("#course-stage [data-course-circle='cubic']").waitFor();
  });
  await capture("desktop-academy-intersections", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("intersections");
      window.BezierAcademy.setPhase("practice");
    });
    await page.locator("[data-intersection-y]").fill("150");
    await page.locator(".academy-intersection-point").waitFor({ state: "visible" });
  });
  await capture("desktop-academy-booleans", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("booleans");
      window.BezierAcademy.setPhase("master");
    });
    await page.locator('[data-academy-boolean="xor"]:not([disabled])').click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Exclusion · 2 régions" }).waitFor();
  });
  await capture("desktop-academy-offsets", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("offsets");
      window.BezierAcademy.setPhase("master");
    });
    await page.locator("[data-academy-offset]:not([disabled])").fill("10");
    await page.locator("#academy-canvas-badge").filter({ hasText: "+10 · 1 région" }).waitFor();
  });
  await capture("desktop-academy-strokes", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("strokes");
      window.BezierAcademy.setPhase("understand");
    });
    await page.locator("#academy-canvas-badge").filter({ hasText: "SVG" }).waitFor();
    await page.locator(".academy-stroke-sample").waitFor({ state: "visible" });
  });
  await capture("desktop-academy-strokes-align", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("strokes");
      window.BezierAcademy.setPhase("understand");
    });
    await page.locator('[data-stroke-reference="figma"]').click();
    await page.locator("[data-stroke-align='inside']").click();
    await page.locator("#academy-stroke-align-clip").waitFor({ state: "attached" });
    await page.locator("#academy-live-readout").filter({ hasText: "clip" }).waitFor();
  });
  await capture("desktop-figma-region-preview", { width: 1440, height: 900 }, async (page) => {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.evaluate(() => {
      window.BezierLab.loadLevel("nuage-trois-lobes");
      window.BezierLab.setProfile("figma");
    });
    await traceLevel(page, [
      [300, 250],
      [700, 550],
      [300, 550],
      [700, 250],
      [300, 250],
    ]);
    await page.evaluate(() => window.BezierLab.previewFigmaRegion());
    await page.locator("#user-path.is-region-preview").waitFor({ state: "attached" });
    await page.locator("#figma-region-paint").scrollIntoViewIfNeeded();
  });
  await capture("desktop-academy-builder-preview", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("builder");
      window.BezierAcademy.setPhase("practice");
    });
    await page.locator("#academy-controls [data-builder-id='overlap']").click();
    await page.locator("[data-builder-preview]").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Aperçu" }).waitFor();
    await page.locator(".academy-vector-result.is-preview").waitFor({ state: "visible" });
  });
  await capture("desktop-academy-regions", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("regions");
      window.BezierAcademy.setPhase("practice");
    });
    await page.locator("#academy-controls [data-region-id='couronne']").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "1 / 4 régions peintes" }).waitFor();
  });
  await capture("desktop-academy-builder", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("builder");
      window.BezierAcademy.setPhase("practice");
    });
    await page.locator("#academy-controls [data-builder-id='overlap']").click();
    await page.locator("[data-builder-apply]").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
  });
  await capture("desktop-academy-compare", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("compare");
      window.BezierAcademy.setPhase("practice");
    });
    await page.locator('[data-compare-op="and"]').click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Intersect · 1 région" }).waitFor();
  });
  await capture("desktop-academy-readings", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("readings");
      window.BezierAcademy.setPhase("master");
    });
    await page.locator("#academy-controls [data-reading-id='couronne']").click();
    await page.locator("[data-reading-apply]").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
    await page.locator('[data-hole-reading="nonzero"]').click();
    await page.locator('[data-hole-reading="regions"]').click();
    await page.locator("#academy-live-status").filter({ hasText: "trois lectures" }).waitFor();
  });
  await capture("desktop-academy-topology", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("topology");
      window.BezierAcademy.setPhase("understand");
    });
    await page.locator('[data-assembly-verb="unite"]').click();
    await page.locator("#academy-live-readout").filter({ hasText: "aire" }).waitFor();
  });
  await capture("desktop-adaptive-recommendation", { width: 1440, height: 900 }, async (page) => {
    await traceLevel(page, distortedHouse);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    await page.locator("#stage-result-correct").click();
    await page.evaluate(() => window.BezierLab.evaluate());
    await page.locator("#stage-result-practice").waitFor({ state: "visible" });
  });
  await capture("mobile-trace-review-light", { width: 390, height: 844 }, async (page) => {
    await page.evaluate(async () => {
      document.getElementById("theme-button").click();
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("suite");
      window.BezierLab.loadLevel("suite-croissant-lune");
    });
    const level = await page.evaluate(() => window.BezierLab.getCurrentLevel());
    // Un léger coude sur le flanc permet de lire ses poignées sur le tracé réellement joué.
    level.solution[0].points[1].out.x += 16;
    await traceAcademySolution(page, level);
    await page.getByRole("button", { name: "Examiner mon tracé" }).click();
    await page.getByRole("button", { name: "Peigne de courbure" }).click();
  });
  await capture("mobile-result-mastery", { width: 390, height: 844 }, async (page) => {
    await traceLevel(page, exactHouse);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
  });
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

report();
