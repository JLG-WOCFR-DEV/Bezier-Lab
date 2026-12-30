import { access, readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const update = process.argv.includes("--update");
const version = "2.3";
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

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

const server = http.createServer(async (request, response) => {
  try {
    const requestPath = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    const relative = requestPath === "/" ? "performance.html" : requestPath.replace(/^\/+/, "");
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

const executablePath = await firstExisting([
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
]);
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
let benchmark;
let budgets;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const runtimeErrors = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  page.on("requestfailed", (request) =>
    runtimeErrors.push(`${request.url()}: ${request.failure()?.errorText || "requête échouée"}`),
  );
  await page.goto(`http://127.0.0.1:${server.address().port}/performance.html`, { waitUntil: "networkidle" });
  await page.waitForFunction(
    () => ["complete", "failed"].includes(document.documentElement.dataset.performanceStatus),
    null,
    { timeout: 120000 },
  );
  const status = await page.locator("html").getAttribute("data-performance-status");
  if (status !== "complete")
    throw new Error(await page.evaluate(() => window.BezierPerformanceError || "Benchmark incomplet"));
  benchmark = await page.evaluate(() => window.BezierPerformanceReport);
  budgets = await page.locator("#budgets .budget").evaluateAll((items) =>
    items.map((item) => ({
      title: item.querySelector("strong")?.textContent || "",
      detail: item.querySelector("small")?.textContent || "",
      value: item.querySelector("code")?.textContent || "",
      passed: item.classList.contains("is-pass"),
    })),
  );
  await page.setViewportSize({ width: 1024, height: 800 });
  const actionAlignment = await page.locator(".actions").evaluate((actions) => {
    const controls = Array.from(actions.children, (element) => element.getBoundingClientRect());
    const [run, exportButton, editor] = controls;
    const centerX = (rect) => (rect.left + rect.right) / 2;
    const centerY = (rect) => (rect.top + rect.bottom) / 2;
    const wrapped = editor.top > run.top + 2;
    return {
      wrapped,
      error: wrapped
        ? Math.abs(
            centerX(editor) - (Math.min(run.left, exportButton.left) + Math.max(run.right, exportButton.right)) / 2,
          )
        : Math.max(...controls.map(centerY)) - Math.min(...controls.map(centerY)),
    };
  });
  if (actionAlignment.error > 1) {
    throw new Error(`Les actions du banc de performance ne sont pas centrées : ${JSON.stringify(actionAlignment)}`);
  }
  if (runtimeErrors.length) throw new Error(runtimeErrors.join("\n"));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

function tagAttribute(tag, name) {
  const pattern = `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\x60]+))`;
  const match = tag.match(new RegExp(pattern, "i"));
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? null;
}

function localAsset(value) {
  const source = String(value || "").trim();
  if (!source || /^(?:[a-z]+:|\/\/|#|data:)/i.test(source)) return null;
  let pathname;
  try {
    pathname = decodeURIComponent(source.split(/[?#]/, 1)[0]);
  } catch {
    throw new Error(`URL locale invalide dans index.html : ${source}`);
  }
  const normalized = path.posix.normalize(`/${pathname.replace(/\\/g, "/")}`).replace(/^\/+/, "");
  return normalized || null;
}

const indexMarkup = await readFile(path.join(root, "index.html"), "utf8");
const initialAssets = [
  "index.html",
  ...Array.from(indexMarkup.matchAll(/<link\b[^>]*>/gi), ([tag]) => {
    const relations = new Set((tagAttribute(tag, "rel") || "").toLowerCase().split(/\s+/).filter(Boolean));
    return ["stylesheet", "preload", "modulepreload", "prefetch"].some((relation) => relations.has(relation))
      ? localAsset(tagAttribute(tag, "href"))
      : null;
  }),
  ...Array.from(indexMarkup.matchAll(/<script\b[^>]*>/gi), ([tag]) => localAsset(tagAttribute(tag, "src"))),
].filter(Boolean);
const uniqueInitialAssets = Array.from(new Set(initialAssets));
const forbiddenInitialAssets = new Set([
  "storage.js",
  "workshop.js",
  "geometry-worker.js",
  "vendor/cavalier-contours/cavalier-contours.iife.js",
  "modules/course.js",
  "modules/academy.js",
  "modules/learning.js",
  "modules/level-demo.js",
  "modules/pen-demo-model.js",
  "modules/academy-lesson.js",
  "modules/feedback-position.js",
  "modules/stack.js",
  "modules/brief.js",
  "modules/scene-reset.js",
  "modules/tutorial-diagrams.js",
  "modules/continuation.js",
  "css/continuation.css",
  "modules/one-less.js",
  "modules/reference-layer.js",
  "css/reference-layer.css",
  "modules/pear.js",
  "modules/liquid-glass.js",
  "css/liquid-glass.css",
  "modules/trace-review.js",
  "css/trace-review.css",
  "modules/campaign.js",
  "css/campaign.css",
  "modules/retouche.js",
  "css/retouche.css",
  "modules/splash.js",
  "css/splash.css",
  "css/advanced.css",
  "css/course.css",
  "css/academy.css",
  "css/learning.css",
  "css/level-demo.css",
  "css/feedback-position.css",
  "css/stack.css",
  "css/brief.css",
  "css/scene-reset.css",
  "css/tutorial.css",
  "css/result.css",
]);
const eagerDeferredAssets = uniqueInitialAssets.filter((file) => forbiddenInitialAssets.has(file));
if (eagerDeferredAssets.length) {
  throw new Error(`Modules différés réintroduits dans index.html : ${eagerDeferredAssets.join(", ")}`);
}
for (const loader of ["storage-loader.js", "workshop-loader.js", "geometry-loader.js", "feature-loader.js"]) {
  if (!uniqueInitialAssets.includes(loader)) throw new Error(`Chargeur initial manquant dans index.html : ${loader}`);
}

const payloadGroups = {
  initial: uniqueInitialAssets,
  storage: ["storage.js"],
  workshop: ["workshop.js", "css/advanced.css"],
  geometryWorker: ["geometry-worker.js", "vendor/cavalier-contours/cavalier-contours.iife.js"],
  geometryLocalWorker: ["vendor/geometry-worker-source.js"],
  course: ["modules/course.js", "css/course.css"],
  academy: ["modules/academy.js", "css/academy.css"],
  learning: ["modules/learning.js", "css/learning.css"],
  levelDemo: ["modules/level-demo.js", "css/level-demo.css"],
  feedbackPosition: ["modules/feedback-position.js", "css/feedback-position.css"],
  resultPresentation: ["css/result.css"],
  tutorialDiagrams: ["modules/tutorial-diagrams.js"],
  pear: ["modules/pear.js"],
  liquidGlass: ["modules/liquid-glass.js", "css/liquid-glass.css"],
  traceReview: ["modules/trace-review.js", "css/trace-review.css"],
  campaign: ["modules/campaign.js", "css/campaign.css"],
  retouche: ["modules/retouche.js", "css/retouche.css"],
  continuation: ["modules/continuation.js", "css/continuation.css"],
  oneLess: ["modules/one-less.js"],
  referenceLayer: ["modules/reference-layer.js", "css/reference-layer.css"],
  standalone: ["bezier-lab-standalone.html"],
};

async function measureFiles(files) {
  const entries = [];
  for (const file of files) {
    const content = await readFile(path.join(root, file));
    entries.push({
      file,
      raw: content.byteLength,
      gzip: gzipSync(content).byteLength,
      brotli: brotliCompressSync(content).byteLength,
    });
  }
  return {
    files: entries,
    raw: entries.reduce((sum, entry) => sum + entry.raw, 0),
    gzip: entries.reduce((sum, entry) => sum + entry.gzip, 0),
    brotli: entries.reduce((sum, entry) => sum + entry.brotli, 0),
  };
}

const payload = {};
for (const [group, files] of Object.entries(payloadGroups)) payload[group] = await measureFiles(files);
budgets.push(
  {
    title: "Transfert initial structuré",
    // ERG : environ 2 Kio d’actions accessibles et de reflow ajoutés au socle.
    // CAMP : plafond relevé à 150 Kio sur décision produit (le poids n’est plus
    // la contrainte prioritaire) ; les nouveautés restent des modules différés.
    detail: "Brotli < 150 Kio",
    value: `${(payload.initial.brotli / 1024).toFixed(1)} Kio`,
    passed: payload.initial.brotli < 150 * 1024,
  },
  {
    title: "Worker géométrique différé",
    detail: "Brotli < 24 Kio et absent du démarrage",
    value: `${(payload.geometryWorker.brotli / 1024).toFixed(1)} Kio`,
    passed: payload.geometryWorker.brotli < 24 * 1024 && !benchmark.geometry.initiallyLoaded,
  },
  {
    title: "Worker local différé",
    detail: "Paquet file: Brotli < 24 Kio, vérifié sans réseau par le smoke HTML direct",
    value: `${(payload.geometryLocalWorker.brotli / 1024).toFixed(1)} Kio`,
    passed: payload.geometryLocalWorker.brotli < 24 * 1024,
  },
  {
    title: "Standalone complet",
    detail: "Taille Brotli mesurée",
    value: `${(payload.standalone.brotli / 1024).toFixed(1)} Kio`,
    passed: payload.standalone.brotli > 0,
  },
);
const generatedAt = new Date().toISOString();
const environment = {
  browser: "Chromium headless",
  userAgent: benchmark.userAgent,
  viewport: benchmark.viewport,
  note: "Mesure locale de non-régression ; les temps ne sont pas des garanties indépendantes du matériel.",
};
const performanceResults = {
  format: "bezier-lab-performance-results",
  version,
  generatedAt,
  benchmark,
  payload,
};
const qaPerformance = {
  format: "bezier-lab-performance-qa",
  version,
  generatedAt,
  environment,
  budgets,
  dom: {
    initial: benchmark.lazyLoading.initialDom,
    budget: 1100,
    constructiveControlsDeferred: true,
  },
  lazyLoading: benchmark.lazyLoading,
  benchmark: {
    stress: benchmark.stress,
    comparison: benchmark.comparison,
  },
  geometry: benchmark.geometry,
  payload,
};

if (update) {
  await writeFile(
    path.join(root, "PERFORMANCE-RESULTS.json"),
    `${JSON.stringify(performanceResults, null, 2)}\n`,
    "utf8",
  );
  await writeFile(path.join(root, "QA-PERFORMANCE.json"), `${JSON.stringify(qaPerformance, null, 2)}\n`, "utf8");
  console.log("✓ Rapports de performance 2.3 mis à jour");
} else {
  const stored = JSON.parse(await readFile(path.join(root, "QA-PERFORMANCE.json"), "utf8"));
  const storedCorpus = (stored.geometry?.corpus || []).map((fixture) => ({
    id: fixture.id,
    family: fixture.family,
    vertices: fixture.vertices,
    estimatedInputBytes: fixture.estimatedInputBytes,
    outputBuffers: fixture.outputBuffers,
  }));
  const currentCorpus = (benchmark.geometry?.corpus || []).map((fixture) => ({
    id: fixture.id,
    family: fixture.family,
    vertices: fixture.vertices,
    estimatedInputBytes: fixture.estimatedInputBytes,
    outputBuffers: fixture.outputBuffers,
  }));
  const synchronized =
    JSON.stringify(stored.payload) === JSON.stringify(payload) &&
    stored.dom?.initial === benchmark.lazyLoading.initialDom &&
    stored.lazyLoading?.workshopInitiallyLoaded === benchmark.lazyLoading.workshopInitiallyLoaded &&
    stored.lazyLoading?.workshopDeferred === benchmark.lazyLoading.workshopDeferred &&
    stored.lazyLoading?.workshopStatus === benchmark.lazyLoading.workshopStatus &&
    stored.lazyLoading?.storageInitiallyLoaded === benchmark.lazyLoading.storageInitiallyLoaded &&
    stored.lazyLoading?.storageDeferred === benchmark.lazyLoading.storageDeferred &&
    stored.lazyLoading?.storageStatus === benchmark.lazyLoading.storageStatus &&
    JSON.stringify(stored.lazyLoading?.featureStatuses) === JSON.stringify(benchmark.lazyLoading.featureStatuses) &&
    stored.geometry?.initialStatus === benchmark.geometry.initialStatus &&
    stored.geometry?.engine === benchmark.geometry.engine &&
    stored.geometry?.version === benchmark.geometry.version &&
    JSON.stringify(storedCorpus) === JSON.stringify(currentCorpus) &&
    JSON.stringify(stored.geometry?.fallbacks) === JSON.stringify(benchmark.geometry.fallbacks) &&
    stored.geometry?.allocationsApprox?.estimatedInputBytes ===
      benchmark.geometry.allocationsApprox?.estimatedInputBytes &&
    stored.geometry?.allocationsApprox?.estimatedOutputBytes ===
      benchmark.geometry.allocationsApprox?.estimatedOutputBytes &&
    JSON.stringify((stored.budgets || []).map(({ title, detail }) => ({ title, detail }))) ===
      JSON.stringify(budgets.map(({ title, detail }) => ({ title, detail })));
  budgets.push({
    title: "Rapport performance synchronisé",
    detail: "métriques structurelles identiques à QA-PERFORMANCE.json",
    value: synchronized ? "à jour" : "dérive détectée",
    passed: synchronized,
  });
}

for (const budget of budgets)
  console.log(`${budget.passed ? "✓" : "✗"} ${budget.title}: ${budget.value} (${budget.detail})`);
const failures = budgets.filter((budget) => !budget.passed);
if (failures.length) process.exitCode = 1;
