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
  page.on("requestfailed", (request) => runtimeErrors.push(`${request.url()}: ${request.failure()?.errorText || "requête échouée"}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/performance.html`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => ["complete", "failed"].includes(document.documentElement.dataset.performanceStatus), null, { timeout: 120000 });
  const status = await page.locator("html").getAttribute("data-performance-status");
  if (status !== "complete") throw new Error(await page.evaluate(() => window.BezierPerformanceError || "Benchmark incomplet"));
  benchmark = await page.evaluate(() => window.BezierPerformanceReport);
  budgets = await page.locator("#budgets .budget").evaluateAll((items) => items.map((item) => ({
    title: item.querySelector("strong")?.textContent || "",
    detail: item.querySelector("small")?.textContent || "",
    value: item.querySelector("code")?.textContent || "",
    passed: item.classList.contains("is-pass"),
  })));
  if (runtimeErrors.length) throw new Error(runtimeErrors.join("\n"));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

const payloadGroups = {
  initial: ["index.html", "styles.css", "core.js", "geometry-core.js", "state-codecs.js", "editor-history.js", "levels.js", "storage.js", "perf.js", "pen-catalog.js", "workshop.js", "app.js", "geometry-loader.js", "feature-loader.js"],
  geometryWorker: ["geometry-worker.js", "vendor/cavalier-contours/cavalier-contours.iife.js"],
  course: ["modules/course.js", "css/course.css"],
  academy: ["modules/academy.js", "css/academy.css"],
  learning: ["modules/learning.js", "css/learning.css"],
  standalone: ["bezier-lab-standalone.html"],
};

async function measureFiles(files) {
  const entries = [];
  for (const file of files) {
    const content = await readFile(path.join(root, file));
    entries.push({ file, raw: content.byteLength, gzip: gzipSync(content).byteLength, brotli: brotliCompressSync(content).byteLength });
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
    title: "Standalone complet",
    detail: "Brotli < 230 Kio",
    value: `${(payload.standalone.brotli / 1024).toFixed(1)} Kio`,
    passed: payload.standalone.brotli < 230 * 1024,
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
  geometry: benchmark.geometry,
  payload,
};

if (update) {
  await writeFile(path.join(root, "PERFORMANCE-RESULTS.json"), `${JSON.stringify(performanceResults, null, 2)}\n`, "utf8");
  await writeFile(path.join(root, "QA-PERFORMANCE.json"), `${JSON.stringify(qaPerformance, null, 2)}\n`, "utf8");
  console.log("✓ Rapports de performance 2.3 mis à jour");
}

for (const budget of budgets) console.log(`${budget.passed ? "✓" : "✗"} ${budget.title}: ${budget.value} (${budget.detail})`);
const failures = budgets.filter((budget) => !budget.passed);
if (failures.length) process.exitCode = 1;
