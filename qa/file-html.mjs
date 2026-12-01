import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

export async function runFileHtmlChecks(context, root) {
  const inventory = JSON.parse(await readFile(path.join(root, "qa/qa-inventory.json"), "utf8"));
  const errors = [];
  await context.route(/^https?:/, (route) => route.abort());
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => errors.push(`${request.url()}: ${request.failure()?.errorText}`));
  const local = (name) => pathToFileURL(path.join(root, name)).href;
  try {
    await page.goto(local("tests.html"), { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.BezierTestReport, null, { timeout: 30000 });
    const report = await page.evaluate(() => window.BezierTestReport);
    const failures = await page.locator("#results li.is-failed").allTextContents();
    console.log(JSON.stringify({ url: page.url(), ...report, failures }, null, 2));
    assert.equal(report.failed, 0, failures.join("\n"));
    assert.equal(report.total, inventory.browserTests.length, "La suite HTML directe ne doit ignorer aucun test");

    // La vraie page structurée, et non la copie srcdoc des tests DOM.
    await page.goto(`${local("index.html")}?advanced=1&test=1&testState=clean`, { waitUntil: "load" });
    const loading = await page.evaluate(async () => {
      const check = (condition, message) => {
        if (!condition) throw new Error(message);
      };
      const geometry = window.BezierGeometry;
      check(
        !geometry.isLoaded() && !window.BezierGeometryWorkerSource,
        "Le moteur/paquet local est chargé au démarrage",
      );
      const originalAppend = document.head.append;
      const OriginalWorker = window.Worker;
      const originalRevoke = URL.revokeObjectURL;
      const held = [];
      const urls = [];
      const revoked = [];
      // Retarder uniquement le paquet local rend les courses de démarrage
      // déterministes ; le paquet relâché et tous les Workers sont réels.
      document.head.append = function (...nodes) {
        if (nodes.length === 1 && nodes[0].src?.endsWith("/vendor/geometry-worker-source.js")) held.push(nodes[0]);
        else originalAppend.apply(this, nodes);
      };
      window.Worker = class extends OriginalWorker {
        constructor(url, options) {
          super(url, options);
          urls.push(String(url));
        }
      };
      URL.revokeObjectURL = (url) => {
        revoked.push(url);
        originalRevoke.call(URL, url);
      };
      const clients = [];
      const create = () => {
        const client = geometry.createWorkerClient();
        clients.push(client);
        return client;
      };
      try {
        const failed = create();
        const failedRequest = failed.request("ping").catch((error) => error.message);
        check(held.length === 1, "Le chargement local n’est pas différé");
        held.shift().dispatchEvent(new Event("error"));
        check(/Worker local inaccessible/.test(await failedRequest), "Une source manquante ne signale pas son erreur");
        failed.close();

        const closed = create();
        const closedRequest = closed.request("ping").catch((error) => error.name);
        closed.close();
        check((await closedRequest) === "AbortError", "Fermer pendant le chargement ne rejette pas la requête");
        const a = create();
        const b = create();
        const obsolete = a.runLatest("preview", "ping", { value: "périmé" }).catch((error) => error.name);
        const currentPayload = { value: { label: "courant" } };
        const current = a.runLatest("preview", "ping", currentPayload);
        currentPayload.value.label = "mutation extérieure";
        const square = geometry.packContour([
          [0, 0],
          [20, 0],
          [20, 20],
          [0, 20],
        ]);
        const hole = geometry.packContour([
          [5, 5],
          [15, 5],
          [15, 15],
          [5, 15],
        ]);
        const buffer = square.x.buffer;
        const boolean = b.boolean(square, hole, "not");
        check(buffer.byteLength === 0, "Les buffers ne sont pas détachés pendant l’attente");
        check((await obsolete) === "AbortError", "Latest-wins ne fonctionne pas avant la création du Worker");
        check(held.length === 1 && urls.length === 0, "Chargement dupliqué ou Worker créé trop tôt");
        originalAppend.call(document.head, held.shift());
        const [ping, result] = await Promise.all([current, boolean]);
        check(ping.value.label === "courant", "Le premier envoi a perdu son snapshot");
        check(
          result.regions.length === 1 && result.regions[0].negative.length === 1,
          "Le trou du booléen local est perdu",
        );
        check(
          urls.length === 2 && urls.every((url) => url.startsWith("blob:")),
          "Les deux clients n’utilisent pas de vrais Blob Workers",
        );
        check(!geometry.isLoaded(), "Cavalier a été exécuté sur le thread principal");
        check(a.status().pending === 0 && b.status().pending === 0, "Une requête est restée bloquée");
        clients.forEach((client) => client.close());
        check(
          urls.every((url) => revoked.includes(url)),
          "Un Blob URL n’a pas été libéré",
        );
        return {
          workers: urls.length,
          blobUrlsRevoked: revoked.length,
          retry: true,
          startupCancellation: true,
          transferred: true,
          hole: true,
        };
      } finally {
        clients.forEach((client) => client.close());
        document.head.append = originalAppend;
        window.Worker = OriginalWorker;
        URL.revokeObjectURL = originalRevoke;
      }
    });

    // Parcours utilisateur réel jusqu’au laboratoire, puis opération au clavier.
    await page.locator("#stage-learning-button").click();
    await page.locator("#learning-dialog").waitFor({ state: "visible" });
    await page.locator('[data-learning-view="academy"]').click();
    await page.locator('#learning-view-root [data-kind="academy"]').first().click();
    await page.locator("#academy-dialog").waitFor({ state: "visible" });
    await page.evaluate(() => window.BezierAcademy.selectModule("booleans", "master"));
    await page.waitForFunction(() => !document.querySelector('[data-academy-boolean="and"]')?.disabled);
    await page.locator('[data-academy-boolean="and"]').focus();
    await page.keyboard.press("Enter");
    await page.locator("#academy-canvas-badge").filter({ hasText: "Intersection · 1 région" }).waitFor();
    await page.waitForFunction(
      () => document.querySelector("#academy-canvas-frame")?.getAttribute("aria-busy") === "false",
    );
    assert.equal(await page.locator('[data-academy-boolean="and"]').getAttribute("aria-pressed"), "true");

    await page.goto(local("performance.html"), { waitUntil: "load" });
    const performanceReports = [];
    for (let run = 0; run < 2; run += 1) {
      if (run) await page.locator("#run").click();
      await page.waitForFunction(
        () => ["complete", "failed"].includes(document.documentElement.dataset.performanceStatus),
        null,
        { timeout: 120000 },
      );
      const measurement = await page.evaluate(() => ({
        status: document.documentElement.dataset.performanceStatus,
        error: window.BezierPerformanceError,
        report: window.BezierPerformanceReport,
      }));
      assert.equal(measurement.status, "complete", measurement.error);
      assert.ok(measurement.report, "Le banc local n’a pas produit de rapport");
      performanceReports.push(measurement.status);
    }
    assert.deepEqual(errors, [], "Erreurs d’exécution en HTML direct");
    return {
      browserTests: report,
      loading,
      lab: "Intersection · 1 région",
      performance: performanceReports,
      protocol: "file:",
      network: "blocked",
    };
  } finally {
    await page.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  try {
    console.log(JSON.stringify(await runFileHtmlChecks(await browser.newContext(), root), null, 2));
  } finally {
    await browser.close();
  }
}
