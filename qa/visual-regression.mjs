import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { getComparator } = require(path.join(root, "node_modules", "playwright-core", "lib", "server", "utils", "comparators.js"));
const comparePng = getComparator("image/png");
const baselineDirectory = path.join(root, "qa", "visual-baselines");
const failureDirectory = path.join(root, "qa", "visual-failures");
const update = process.argv.includes("--update");
const only = process.argv.find((argument) => argument.startsWith("--only="))?.slice("--only=".length) || null;
if (process.env.CI && process.env.QA_VISUAL !== "1") {
  console.log("✓ Régressions visuelles ignorées en CI (baselines capturées sous macOS)");
  process.exit(0);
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
  const coordinates = await page.locator("#game-stage").evaluate((stage, stagePoints) => stagePoints.map(([x, y]) => {
    const point = stage.createSVGPoint();
    point.x = x;
    point.y = y;
    const screen = point.matrixTransform(stage.getScreenCTM());
    return { x: screen.x, y: screen.y };
  }), points);
  for (const coordinate of coordinates) await page.mouse.click(coordinate.x, coordinate.y);
}

async function capture(name, viewport, setup = async () => {}) {
  if (only && name !== only) return;
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await context.newPage();
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: `
      *, *::before, *::after {
        animation: none !important;
        caret-color: transparent !important;
        transition: none !important;
      }
    ` });
    await setup(page);
    await page.evaluate(() => document.fonts?.ready);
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
    });
    if (comparison) {
      await mkdir(failureDirectory, { recursive: true });
      await writeFile(path.join(failureDirectory, `${name}.png`), image);
      if (comparison.diff) await writeFile(path.join(failureDirectory, `${name}-diff.png`), comparison.diff);
      throw new Error(`Régression visuelle : ${name}. ${comparison.errorMessage} Capture et diff enregistrées dans qa/visual-failures.`);
    }
    console.log(`✓ Référence stable : ${name}`);
  } finally {
    await context.close();
  }
}

const exactHouse = [[250, 520], [250, 320], [500, 150], [750, 320], [750, 520], [250, 520]];
const distortedHouse = [[250, 520], [250, 320], [650, 250], [750, 320], [750, 520], [250, 520]];

try {
  await capture("desktop-focus-dark", { width: 1440, height: 900 });
  await capture("mobile-focus-dark", { width: 390, height: 844 });
  await capture("sidecar-focus-dark", { width: 280, height: 844 });
  await capture("sidecar-tools-open", { width: 280, height: 844 }, async (page) => {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.locator('html[data-compact-tools="open"]').waitFor({ state: "attached" });
  });
  await capture("desktop-focus-light", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(() => document.getElementById("theme-button")?.click());
  });
  for (const mode of ["precise", "auto", "economy"]) {
    await capture(`desktop-performance-${mode}`, { width: 1440, height: 900 }, async (page) => {
      await page.getByRole("button", { name: "Afficher les outils" }).click();
      await page.evaluate((selectedMode) => window.BezierLab.setPerformanceMode(selectedMode), mode);
      await page.locator(".performance-mode-setting").scrollIntoViewIfNeeded();
    });
  }
  await capture("desktop-result-mastery", { width: 1440, height: 900 }, async (page) => {
    await traceLevel(page, exactHouse);
    await page.locator("#check-button").click();
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
  });
  await capture("desktop-comparison-replay", { width: 1440, height: 900 }, async (page) => {
    await traceLevel(page, distortedHouse);
    await page.locator("#check-button").click();
    await page.locator("#stage-result-replay").click();
    await page.locator("#stage-frame.is-comparison-replay").waitFor({ state: "visible" });
  });
  await capture("desktop-directional-correction", { width: 1440, height: 900 }, async (page) => {
    await traceLevel(page, distortedHouse);
    await page.locator("#check-button").click();
    await page.locator("#stage-result-correct").click();
    await page.locator(".correction-vector-line").waitFor({ state: "visible" });
  });
  await capture("desktop-path-health", { width: 1440, height: 900 }, async (page) => {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.evaluate(() => {
      window.BezierLab.loadLevel("nuage");
      window.BezierLab.setProfile("figma");
    });
    await traceLevel(page, [[300, 250], [700, 550], [300, 550], [700, 250], [300, 250]]);
    await page.evaluate(() => window.BezierLab.setHealthVisible(true));
    await page.locator("#path-health-content").waitFor({ state: "visible" });
    await page.locator("#health-layer .health-intersection").waitFor({ state: "visible" });
    await page.locator("#path-health-list .is-error").first().waitFor({ state: "visible" });
    await page.locator("#path-health-title").scrollIntoViewIfNeeded();
  });
  await capture("desktop-workshop-boolean", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      window.BezierLab.importSvgText(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140"><path d="M10 20H130V120H10Z"/><path d="M80 10H210V100H80Z"/></svg>',
        "booleens.svg",
      );
      window.BezierLab.setWorkshopBooleanOperation("xor");
      await window.BezierLab.previewWorkshopBoolean();
    });
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    await page.locator("#workshop-constructive-layer .workshop-constructive-preview-path").first().waitFor({ state: "visible" });
    await page.locator("#workshop-constructive-card").scrollIntoViewIfNeeded();
  });
  await capture("desktop-workshop-offset", { width: 1440, height: 900 }, async (page) => {
    await page.evaluate(async () => {
      window.BezierLab.importSvgText(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -30 160 160"><path fill-rule="evenodd" d="M0 0H100V100H0Z M25 25V75H75V25Z"/></svg>',
        "marge-composee.svg",
      );
      window.BezierLab.setWorkshopOffsetDistance(10);
      await window.BezierLab.previewWorkshopOffset();
    });
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    await page.locator("#workshop-constructive-layer .workshop-offset-preview-path").waitFor({ state: "visible" });
    await page.locator("#workshop-offset-card").scrollIntoViewIfNeeded();
  });
  await capture("desktop-pen-affinity", { width: 1440, height: 900 }, async (page) => {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
    await page.evaluate(() => window.BezierLab.setProfile("affinity"));
    await page.locator("#affinity-nodes").waitFor({ state: "visible" });
    await page.locator("[data-affinity-node='smart']").click();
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
      window.BezierLab.loadLevel("nuage");
      window.BezierLab.setProfile("figma");
    });
    await traceLevel(page, [[300, 250], [700, 550], [300, 550], [700, 250], [300, 250]]);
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
    await page.locator("#check-button").click();
    await page.locator("#stage-result-correct").click();
    await page.evaluate(() => window.BezierLab.evaluate());
    await page.locator("#stage-result-practice").waitFor({ state: "visible" });
  });
  await capture("mobile-result-mastery", { width: 390, height: 844 }, async (page) => {
    await traceLevel(page, exactHouse);
    await page.locator("#check-button").click();
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
  });
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

console.log(update ? "✓ Références visuelles générées" : "✓ Régressions visuelles absentes");
