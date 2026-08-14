import { access, mkdir, readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifactDirectory = path.join(root, "qa", "artifacts");
const fast = process.argv.includes("--fast");
const FAST_CHECKS = new Set([
  "Suite navigateur intégrée",
  "Flux éditeur, historique, score et modules différés",
  "Le profil Affinity expose Sharp, Smooth et Smart sans lissage inventé",
  "Académie vectorielle : intersections, booléens, offsets et recommandations",
  "Le dump de debug et les raccourcis n’interceptent pas un champ",
  "Version autonome HTTP et file",
]);
const results = [];
let currentCheckName = "";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function check(name, callback) {
  if (fast && !FAST_CHECKS.has(name)) return;
  currentCheckName = name;
  const startedAt = performance.now();
  try {
    const detail = await callback();
    results.push({ name, passed: true, durationMs: Math.round(performance.now() - startedAt), detail });
    console.log(`✓ ${name}`);
  } catch (error) {
    results.push({
      name,
      passed: false,
      durationMs: Math.round(performance.now() - startedAt),
      error: error instanceof Error ? error.message : String(error),
    });
    console.error(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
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

const address = server.address();
const origin = `http://127.0.0.1:${address.port}`;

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
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
]);

const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });

function artifactSlug(name) {
  return String(name || "smoke").normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "smoke";
}

async function captureFailureArtifacts(context) {
  await mkdir(artifactDirectory, { recursive: true });
  const slug = artifactSlug(currentCheckName);
  try {
    await context.tracing.stop({ path: path.join(artifactDirectory, `${slug}.zip`) });
  } catch {}
  for (const [index, page] of context.pages().entries()) {
    try {
      await page.screenshot({ path: path.join(artifactDirectory, `${slug}-${index}.png`), fullPage: true });
    } catch {}
  }
}

async function withContext(options, callback) {
  const context = await browser.newContext(options);
  let tracingActive = false;
  try {
    await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
    tracingActive = true;
    return await callback(context);
  } catch (error) {
    if (tracingActive) {
      tracingActive = false;
      await captureFailureArtifacts(context);
    }
    throw error;
  } finally {
    if (tracingActive) {
      try { await context.tracing.stop(); } catch {}
    }
    await context.close();
  }
}

function collectRuntimeErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => errors.push(`${request.url()}: ${request.failure()?.errorText || "requête échouée"}`));
  return errors;
}

async function showAdvancedTools(page) {
  if (await page.locator("html").getAttribute("data-focus") === "true") {
    await page.getByRole("button", { name: "Afficher les outils" }).click();
  }
}

await check("Suite navigateur intégrée", async () => withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/tests.html`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.BezierTestReport, null, { timeout: 30000 });
  const report = await page.evaluate(() => window.BezierTestReport);
  if (report.failed) {
    const names = await page.evaluate(() => Array.from(document.querySelectorAll("#results li.is-failed")).map((el) => el.textContent.trim()));
    assert(false, `${report.failed} test(s) en échec : ${names.join(" | ")}`);
  }
  assert(report.passed >= 100, `Suite incomplète : ${report.passed} test(s)`);
  assert(errors.length === 0, errors.join("\n"));
  return report;
}));

await check("Flux éditeur, historique, score et modules différés", async () => withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  assert((await page.locator("#level-position").textContent()).includes("sur 8"), "Le compteur n’annonce pas 8 niveaux");
  assert(await page.locator("#level-list [aria-current='step']").count() === 1, "La liste des niveaux n’a pas un seul courant");
  assert(await page.locator("#level-list [aria-current='false']").count() === 0, "aria-current=false pollue l’arbre d’accessibilité");
  const coordinates = await page.locator("#game-stage").evaluate((stage) => {
    const points = [[250, 520], [250, 320], [500, 150], [750, 320], [750, 520], [250, 520]];
    return points.map(([x, y]) => {
      const point = stage.createSVGPoint();
      point.x = x;
      point.y = y;
      const screen = point.matrixTransform(stage.getScreenCTM());
      return { x: screen.x, y: screen.y };
    });
  });
  await page.mouse.click(coordinates[0].x, coordinates[0].y);
  await page.mouse.click(coordinates[1].x, coordinates[1].y);
  await page.locator("#undo-button").click();
  await page.locator("#redo-button").click();
  for (const point of coordinates.slice(2)) await page.mouse.click(point.x, point.y);
  await page.getByRole("button", { name: "Voir le score" }).click();
  await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
  assert(await page.locator("#result-dialog").count() === 0, "L’ancienne modale de résultat est encore dans le DOM");
  const score = Number(await page.locator("#stage-result-score").textContent());
  assert(score === 99, `Score de référence inattendu : ${score}`);
  await page.waitForFunction(() => window.BezierLab.getVectorShadowReport().reports.some((report) => report.levelId === "angles-nets"));
  const vectorShadow = await page.evaluate(() => window.BezierLab.getVectorShadowReport());
  const vectorAngles = vectorShadow.reports.find((report) => report.levelId === "angles-nets");
  assert(vectorAngles.supported && Number.isFinite(vectorAngles.vectorIou), "Le score vectoriel shadow n’est pas calculé sur la forme simple");
  assert(vectorAngles.legacyScore === score && Number(await page.locator("#stage-result-score").textContent()) === score, "Le mode shadow modifie le score utilisateur");
  assert(Math.abs(vectorAngles.iouDelta) <= vectorShadow.calibration.maxIouDelta, "L’écart raster/vectoriel sort de la calibration");
  assert(vectorShadow.summary.byFamily[vectorAngles.family]?.count === 1, "Le rapport shadow n’agrège pas les familles de formes");
  const mastery = await page.evaluate(() => ({
    score: window.BezierLab.getState().lastScore.mastered,
    progress: window.BezierLab.getState().progress.levels["angles-nets"].mastered,
  }));
  assert(mastery.score && mastery.progress, "La réussite sans aide n’est pas enregistrée comme maîtrise");
  assert((await page.locator("#stage-result-kicker").textContent()).includes("Maîtrise"), "La maîtrise n’est pas distinguée dans le résultat");
  assert(await page.locator("#stage-result-replay").isVisible(), "La relecture comparative n’est pas proposée");
  await page.locator("#stage-result-replay").click();
  assert(await page.locator("#stage-frame").evaluate((frame) => frame.classList.contains("is-comparison-replay")), "La relecture comparative ne s’active pas");
  assert(await page.locator("#comparison-replay-solution").getAttribute("d"), "La solution experte n’est pas tracée pendant la relecture");
  assert(await page.locator("#comparison-replay-user").getAttribute("d"), "Le tracé utilisateur n’est pas rejoué");
  await page.locator("#stage-result-replay").click();
  const attemptsBeforeEnter = await page.evaluate(() => window.BezierLab.getState().progress.levels["angles-nets"].attempts);
  await page.locator("#stage-result-next").focus();
  await page.keyboard.press("Enter");
  const attemptsAfterEnter = await page.evaluate(() => window.BezierLab.getState().progress.levels["angles-nets"].attempts);
  assert(attemptsAfterEnter === attemptsBeforeEnter, `Entrée dans le résultat recompte une tentative : ${attemptsBeforeEnter} → ${attemptsAfterEnter}`);
  assert(await page.evaluate(() => window.BezierLab.getState().levelId) !== "angles-nets", "Entrée ne passe pas au niveau suivant depuis le résultat");
  await page.keyboard.press("Escape");

  for (const [key, selector] of [["c", "#course-dialog"], ["l", "#academy-dialog"], ["j", "#learning-dialog"]]) {
    await page.locator("#game-stage").focus();
    await page.keyboard.press(key);
    await page.locator(selector).waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    assert(!await page.locator(selector).evaluate((dialog) => dialog.open), `${selector} ne se ferme pas avec Échap`);
  }
  assert(errors.length === 0, errors.join("\n"));
  return { score, vectorShadow: vectorAngles, features: await page.evaluate(() => window.BezierFeatures.loaded()) };
}));

await check("Santé du tracé, mesures, aperçu et historique", async () => withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);
  await page.evaluate(() => {
    window.BezierLab.loadLevel("nuage");
    window.BezierLab.setProfile("figma");
  });
  const coordinates = await page.locator("#game-stage").evaluate((stage) => {
    const points = [[250, 520], [250, 320], [500, 150], [750, 320], [750, 520], [500, 520], [250, 520]];
    return points.map(([x, y]) => {
      const point = stage.createSVGPoint();
      point.x = x;
      point.y = y;
      const screen = point.matrixTransform(stage.getScreenCTM());
      return { x: screen.x, y: screen.y };
    });
  });
  for (const point of coordinates) await page.mouse.click(point.x, point.y);
  const inserted = await page.evaluate(() => {
    const beforeCount = window.BezierLab.getState().paths[0].points.length;
    const ok = window.BezierLab.insertNodeAtParameter(0, 0, 0.4);
    return { ok, beforeCount, after: window.BezierLab.getState().paths[0].points.length };
  });
  assert(inserted.ok && inserted.after === inserted.beforeCount + 1, "L’insertion à t n’ajoute pas un nœud");
  await page.locator("#undo-button").click();
  assert(await page.evaluate(() => window.BezierLab.getState().paths[0].points.length) === inserted.beforeCount, "L’historique ne retire pas le nœud inséré");
  const before = await page.evaluate(() => {
    window.BezierLab.setHealthVisible(true);
    return { paths: window.BezierLab.getState().paths, report: window.BezierLab.getPathHealth() };
  });
  assert(before.report.summary.area > 0 && before.report.summary.perimeter > 0, "Les mesures de santé ne sont pas calculées");
  const regionPaint = await page.evaluate(() => {
    const pointsBefore = window.BezierLab.getState().paths[0].points.map(({ x, y }) => ({ x, y }));
    const preview = window.BezierLab.previewFigmaRegion();
    const previewState = window.BezierLab.getState().regionPaintPreview;
    const filled = window.BezierLab.applyFigmaRegionPaint();
    const path = window.BezierLab.getState().paths[0];
    return {
      preview,
      previewState,
      filled,
      regionFilled: path.regionFilled,
      pointsUnchanged: JSON.stringify(path.points.map(({ x, y }) => ({ x, y }))) === JSON.stringify(pointsBefore),
    };
  });
  assert(regionPaint.preview && regionPaint.previewState, "L’aperçu de région Figma ne s’active pas");
  assert(regionPaint.filled === false && regionPaint.regionFilled === false, "Peindre/vider ne vide pas la région fermée");
  assert(regionPaint.pointsUnchanged, "La peinture de région mute le tracé");
  await page.locator("#undo-button").click();
  assert(await page.evaluate(() => window.BezierLab.getState().paths[0].regionFilled !== false), "L’historique ne restaure pas le fill de région");
  assert(!await page.locator("#path-health-content").getAttribute("hidden"), "Le panneau de santé reste masqué");
  assert((await page.locator("#health-area").textContent()) !== "—", "L’aire n’est pas affichée");
  assert(await page.evaluate(() => window.BezierLab.previewHealthAction("reverse-contour", 0)), "L’aperçu d’inversion ne démarre pas");
  assert(await page.locator("#path-health-preview").isVisible(), "La confirmation aperçu/appliquer n’est pas visible");
  assert(await page.locator("#health-layer .health-preview-path").count() === 1, "Le contour prévisualisé n’est pas superposé");
  await page.locator("#path-health-apply").click();
  const reversed = await page.evaluate(() => window.BezierLab.getState().paths[0].points.map(({ x, y }) => ({ x, y })));
  const expectedReverse = before.paths[0].points.slice().reverse().map(({ x, y }) => ({ x, y }));
  assert(JSON.stringify(reversed) === JSON.stringify(expectedReverse), "Le sens du contour n’est pas inversé");
  await page.locator("#undo-button").click();
  const restored = await page.evaluate(() => window.BezierLab.getState().paths);
  assert(JSON.stringify(restored) === JSON.stringify(before.paths), "L’historique ne restaure pas l’inversion");
  assert(before.report.issues.some((issue) => issue.code === "redundant-segment"), "Le sommet aligné n’est pas proposé à la simplification");
  assert(await page.evaluate(() => window.BezierLab.previewHealthAction("remove-redundant", 0)), "L’aperçu de simplification ne démarre pas");
  await page.locator("#path-health-apply").click();
  const simplifiedCount = await page.evaluate(() => window.BezierLab.getState().paths[0].points.length);
  assert(simplifiedCount === before.paths[0].points.length - 1, "La simplification ne retire pas exactement le sommet redondant");
  await page.locator("#undo-button").click();
  assert(JSON.stringify(await page.evaluate(() => window.BezierLab.getState().paths)) === JSON.stringify(before.paths), "L’historique ne restaure pas la simplification");

  await page.evaluate(() => window.BezierLab.importSvgText(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0L100 100L0 100L100 0Z"/></svg>',
    "croisement.svg",
  ));
  await page.locator("#workshop-dialog").waitFor({ state: "visible" });
  assert(await page.locator("#workshop-health-layer .health-intersection").count() === 1, "L’Atelier ne superpose pas l’auto-intersection");
  assert(await page.locator("#workshop-diagnostics .diagnostic-message.is-error").count() >= 1, "L’Atelier n’annonce pas l’erreur géométrique");
  assert(errors.length === 0, errors.join("\n"));
  return { area: before.report.summary.area, perimeter: before.report.summary.perimeter, issues: before.report.issues.length };
}));

await check("Booléens Atelier, ordre, aperçu, régions et historique", async () => withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  const overlapping = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140"><path d="M10 20H130V120H10Z"/><path d="M80 10H210V100H80Z"/></svg>';
  await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "booleens.svg"), overlapping);
  await page.locator("#workshop-dialog").waitFor({ state: "visible" });
  assert(await page.locator("#workshop-operand-a option").count() === 2, "Les deux formes ne sont pas proposées comme opérandes");
  assert((await page.locator("#workshop-operand-a").getAttribute("aria-label")) === "Forme A", "L’opérande A n’a pas de nom accessible");

  await page.locator("#workshop-constructive-select").click();
  const operandClicks = await page.locator("#workshop-preview").evaluate((preview) => [[200, 50], [20, 60]].map(([x, y]) => {
    const point = preview.createSVGPoint();
    point.x = x;
    point.y = y;
    const screen = point.matrixTransform(preview.getScreenCTM());
    return { x: screen.x, y: screen.y };
  }));
  for (const click of operandClicks) await page.mouse.click(click.x, click.y);
  let selection = await page.evaluate(() => window.BezierLab.getWorkshopState().constructive);
  assert(selection.a === 1 && selection.b === 0, "La sélection pointeur n’établit pas clairement A puis B");
  await page.locator("#workshop-swap-operands").click();
  selection = await page.evaluate(() => window.BezierLab.getWorkshopState().constructive);
  assert(selection.a === 0 && selection.b === 1, "L’inversion A/B ne change pas l’ordre visible");

  let preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
  assert(preview?.operation === "or" && preview.regions.length === 1, "L’union ne produit pas une région prévisualisable");
  assert(await page.locator("#workshop-constructive-layer .workshop-constructive-preview-path").count() === 1, "L’union n’est pas superposée sans mutation");
  assert(await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount) === 2, "L’aperçu d’union modifie la source");
  await page.locator("#workshop-constructive-cancel").click();
  assert(await page.locator("#workshop-constructive-layer path").count() === 0, "Annuler laisse l’aperçu booléen affiché");

  await page.getByRole("button", { name: "Intersection", exact: true }).click();
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
  assert(preview?.regions.length === 1, "L’intersection chevauchante est vide");
  assert(await page.evaluate(() => window.BezierLab.applyWorkshopBooleanPreview()), "L’intersection n’est pas appliquée");
  let applied = await page.evaluate(() => window.BezierLab.getWorkshopState());
  assert(applied.geometryCount === 1 && applied.constructive.history === 1, "L’application ne crée pas un objet importable et une entrée d’historique");
  assert(await page.evaluate(() => window.BezierLab.undoWorkshopBooleanApplication()), "L’application booléenne ne s’annule pas");
  assert(await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount) === 2, "L’historique ne restaure pas les deux opérandes");

  await page.evaluate(() => {
    window.BezierLab.setWorkshopOperands(0, 1);
    window.BezierLab.setWorkshopBooleanOperation("not");
  });
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
  assert(preview?.regions.length === 1, "A − B ne produit pas la région attendue");
  await page.evaluate(() => window.BezierLab.setWorkshopBooleanOperation("xor"));
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
  assert(preview?.regions.length === 2, "L’exclusion ne décompose pas les régions indépendantes");

  const disjoint = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100"><path d="M10 10H90V90H10Z"/><path d="M150 10H230V90H150Z"/></svg>';
  await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "vide.svg"), disjoint);
  await page.evaluate(() => window.BezierLab.setWorkshopBooleanOperation("and"));
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
  assert(preview && preview.regions.length === 0, "L’intersection disjointe n’expose pas un état vide explicite");
  assert(await page.locator("#workshop-constructive-apply").isDisabled(), "Un résultat vide peut être appliqué");
  assert((await page.locator("#workshop-constructive-status").textContent()).includes("Résultat vide"), "L’état vide n’est pas expliqué");

  const ambiguous = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140"><path d="M10 10L130 130L10 130L130 10Z"/><path d="M90 20H220V120H90Z"/></svg>';
  await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "ambigu.svg"), ambiguous);
  const beforeAmbiguous = await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount);
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
  assert(preview === null, "Une topologie ambiguë produit un résultat partiel");
  assert(await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount) === beforeAmbiguous, "L’échec numérique modifie le document");
  assert((await page.locator("#workshop-constructive-status").textContent()).includes("Aperçu impossible"), "L’échec n’est pas actionnable");
  assert(errors.length === 0, errors.join("\n"));
  return { unionRegions: 1, xorRegions: 2, emptyRegions: 0, restoredContours: 2 };
}));

await check("Offsets Atelier, formes composées, disparition, aperçu ouvert et historique", async () => withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  const compound = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -30 160 160"><path fill-rule="evenodd" d="M0 0H100V100H0Z M25 25V75H75V25Z"/></svg>';
  await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "marge-composee.svg"), compound);
  await page.locator("#workshop-dialog").waitFor({ state: "visible" });
  assert(await page.locator("#workshop-offset-operand option").count() === 1, "Les contours d’une forme composée ne sont pas dissociés en opérandes d’offset");
  assert((await page.locator("#workshop-offset-operand option").textContent()).includes("2 contours"), "La forme composée n’est pas nommée explicitement");

  await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(10));
  let preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
  assert(preview?.distance === 10 && !preview.open && preview.regions.length === 1, "La marge extérieure ne produit pas une région fermée");
  assert(preview.regions[0].holes === 1, "La marge extérieure perd la relation extérieur/trou");
  assert((await page.locator("#workshop-offset-output").textContent()) === "+10", "La distance numérique signée n’est pas affichée");
  assert(await page.locator("#workshop-constructive-layer .workshop-offset-preview-path").count() === 1, "La zone de sécurité n’est pas superposée");
  assert(await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount) === 2, "L’aperçu d’offset modifie la source");
  await page.locator("#workshop-offset-safety").uncheck();
  assert(await page.locator("#workshop-constructive-layer .workshop-offset-preview-path").count() === 0, "Désactiver la zone de sécurité laisse l’overlay visible");
  await page.locator("#workshop-offset-safety").check();

  await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(-10));
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
  assert(preview?.regions.length === 1 && preview.regions[0].holes === 1, "Le retrait modéré brise la topologie composée");
  await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(-60));
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
  assert(preview && preview.regions.length === 0, "Le retrait extrême n’expose pas la disparition de région");
  assert(await page.locator("#workshop-offset-apply").isDisabled(), "Une région disparue peut être créée");
  assert((await page.locator("#workshop-offset-status").textContent()).includes("disparaît"), "La disparition n’est pas expliquée");

  await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(10));
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
  assert(preview?.regions[0]?.holes === 1, "La marge à créer n’est plus composée");
  assert(await page.evaluate(() => window.BezierLab.applyWorkshopOffsetPreview()), "La marge fermée n’est pas créée comme nouvelle géométrie");
  let applied = await page.evaluate(() => window.BezierLab.getWorkshopState());
  assert(applied.geometryCount === 4 && applied.constructive.history === 1, "La création ne conserve pas source, région, trou et historique");
  assert(await page.evaluate(() => window.BezierLab.undoWorkshopBooleanApplication()), "La création d’offset ne s’annule pas");
  applied = await page.evaluate(() => window.BezierLab.getWorkshopState());
  assert(applied.geometryCount === 2 && applied.constructive.history === 0, "L’annulation ne restaure pas la forme composée source");

  const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 100"><path d="M10 50H210"/></svg>';
  await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "chemin-ouvert.svg"), open);
  await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(12));
  preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
  assert(preview?.open && preview.regions.length === 1, "Le chemin ouvert n’offre pas son aperçu parallèle");
  assert(!/Z\s*$/i.test(preview.regions[0].pathData), "L’aperçu ouvert invente une fermeture");
  assert(await page.locator("#workshop-constructive-layer .workshop-offset-preview-path.is-open").count() === 1, "L’aperçu ouvert n’est pas distingué visuellement");
  assert(await page.locator("#workshop-offset-apply").isDisabled(), "Un offset ouvert sans caps peut être converti en géométrie");
  assert((await page.locator(".workshop-offset-limit").textContent()).includes("caps"), "La limite sur caps, onglets et biseaux n’est pas documentée dans l’interface");
  assert(errors.length === 0, errors.join("\n"));
  return { outwardHoles: 1, inwardHoles: 1, disappeared: true, openPreview: true };
}));

await check("Académie vectorielle : intersections, booléens, offsets et recommandations", async () => withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  const gameProgressBeforeAcademy = await page.evaluate(() => JSON.stringify(window.BezierLab.getState().progress));
  await page.evaluate(async () => {
    await window.BezierFeatures.load("academy");
    window.BezierAcademy.open("intersections");
    window.BezierAcademy.setPhase("practice");
  });
  await page.locator("#academy-dialog").waitFor({ state: "visible" });
  assert(await page.locator("#academy-module-list .academy-module-button").count() === 12, "L’Académie n’expose pas les douze laboratoires");

  await page.locator("[data-intersection-y]").fill("150");
  assert(await page.locator(".academy-intersection-point").count() === 1, "Déplacer la branche ne fait pas apparaître le croisement");
  const provenance = await page.locator("#academy-live-readout").textContent();
  assert(provenance.includes("segment 0") && provenance.includes("segment 2") && provenance.includes("t "), "Le croisement n’affiche pas ses deux provenances segment/t");
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Le défi d’auto-intersection ne reconnaît pas le croisement localisé");
  await page.locator("#academy-primary-action").click();
  assert(await page.evaluate(() => window.BezierAcademy.getState().progress.intersections.practice), "Le résultat d’intersection n’alimente pas la progression");

  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator("#academy-primary-action").click();
  let adaptive = await page.evaluate(() => window.BezierAcademy.getState());
  assert(adaptive.recommendation?.id === "intersections" && adaptive.recommendation.phase === "master", "Un échec ne recommande pas l’exercice Académie concerné");
  await page.locator("[data-intersection-y]").fill("430");
  assert(await page.locator(".academy-intersection-point").count() === 0, "Le croisement ne disparaît pas après déplacement de la branche");
  await page.locator("#academy-primary-action").click();
  adaptive = await page.evaluate(() => window.BezierAcademy.getState());
  assert(adaptive.progress.intersections.master && adaptive.recommendation === null, "La maîtrise ne clôt pas la recommandation adaptative");

  await page.evaluate(() => {
    window.BezierAcademy.selectModule("booleans", "practice");
  });
  await page.locator('[data-academy-boolean="and"]:not([disabled])').click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Intersection · 1 région" }).waitFor();
  assert(await page.locator(".academy-vector-role").count() === 3, "Les rôles A, B et R ne sont pas visibles");
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Le laboratoire ne reconnaît pas l’intersection booléenne");
  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator('[data-academy-boolean="xor"]:not([disabled])').click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Exclusion · 2 régions" }).waitFor();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Le laboratoire ne reconnaît pas les deux régions XOR");

  await page.evaluate(() => window.BezierAcademy.selectModule("offsets", "practice"));
  await page.locator("[data-academy-offset]").fill("-60");
  await page.locator("#academy-canvas-badge").filter({ hasText: "-60 · 0 région" }).waitFor();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Le laboratoire d’offset ne reconnaît pas la disparition");
  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator("#academy-canvas-badge").filter({ hasText: "+10 · 1 région" }).waitFor();
  const offsetReadout = await page.locator("#academy-live-readout").textContent();
  assert(offsetReadout.includes("Trous résultat1"), "La marge pédagogique ne conserve pas le trou dans son alternative textuelle");
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Le laboratoire ne reconnaît pas la marge extérieure trouée");

  await page.evaluate(() => window.BezierAcademy.selectModule("strokes", "understand"));
  assert(await page.locator("#academy-stroke-align-clip").count() === 0, "Le défaut SVG affiche encore un clip d’alignement");
  assert(await page.locator("[data-stroke-align='inside']").isDisabled(), "SVG ouvert ou verrouillé propose encore un alignement intérieur");
  await page.locator("[data-stroke-closed]").check();
  await page.locator('[data-stroke-reference="figma"]').click();
  await page.locator("[data-stroke-align='inside']").click();
  const strokeReadout = await page.locator("#academy-live-readout").textContent();
  assert(strokeReadout.includes("Intérieur") && strokeReadout.includes("clip"), "L’alignement intérieur n’est pas lu au clavier");
  assert(await page.locator("#academy-stroke-align-clip").count() === 1, "L’alignement intérieur n’active pas le clip de peinture");
  assert(await page.evaluate(() => window.BezierAcademy.getState().lab.align === "inside"), "Figma fermé n’applique pas l’alignement intérieur");

  await page.evaluate(() => window.BezierAcademy.selectModule("compound", "practice"));
  await page.locator("[data-fill-closed]").uncheck();
  assert(!(await page.evaluate(() => window.BezierAcademy.validate())).success, "Un sous-chemin ouvert est accepté comme trou structurel");
  await page.locator("[data-fill-closed]").check();
  await page.locator('[data-fill-direction="opposite"]').click();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "L’exercice sens/règle/fermeture ne reconnaît pas le trou nonzero");
  await page.locator("[data-compound-island]").check();
  await page.locator('[data-compound-probe="island"]').click();
  const islandReadout = await page.locator("#academy-live-readout").textContent();
  assert(islandReadout.includes("Îlot") && islandReadout.includes("Winding"), "L’îlot et le winding ne sont pas lisibles au clavier");
  assert(await page.locator("[data-winding-ray]").count() === 1, "Le rayon de winding n’est pas dessiné");
  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator('[data-fill-rule="evenodd"]').click();
  await page.locator('[data-fill-direction="same"]').click();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "L’exercice evenodd dépend encore à tort du sens");

  await page.evaluate(() => window.BezierAcademy.selectModule("regions", "practice"));
  await page.locator("#academy-controls [data-region-id='couronne']").click();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Peindre la couronne et laisser le trou vide ne reproduit pas l’anneau nonzero");
  await page.locator("#academy-primary-action").click();
  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator("#academy-controls [data-region-id='chevauchement']").click();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Le seau ne peint pas le chevauchement qu’evenodd laisse vide");

  await page.evaluate(() => window.BezierAcademy.selectModule("topology", "understand"));
  await page.locator('[data-assembly-verb="unite"]').click();
  const topologyReadout = await page.locator("#academy-live-readout").textContent();
  assert(topologyReadout.includes("aire"), "Unite n’est pas lu comme une fusion d’aires");
  await page.evaluate(() => window.BezierAcademy.setPhase("practice"));
  await page.locator('.academy-topology-endpoint[data-path-id="a"][data-endpoint="end"]').click();
  await page.locator('.academy-topology-endpoint[data-path-id="b"][data-endpoint="start"]').click();
  await page.locator('[data-topology-action="join"]').click();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Joindre deux chemins n’est plus reconnu");
  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator('.academy-topology-node[data-path-id="diamond"][data-node-index="1"]').click();
  await page.locator('[data-topology-action="open"]').click();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Ouvrir le losange n’est plus reconnu");

  await page.evaluate(() => window.BezierAcademy.selectModule("builder", "practice"));
  await page.locator("#academy-controls [data-builder-id='overlap']").click();
  await page.locator("[data-builder-preview]").click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Aperçu" }).waitFor();
  assert(await page.locator(".academy-vector-result.is-preview").count() >= 1, "L’aperçu Shape Builder n’est pas superposé");
  assert(!(await page.evaluate(() => window.BezierAcademy.validate())).success, "Un aperçu Shape Builder est accepté comme application");
  await page.locator("[data-builder-apply]").click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
  assert(await page.locator(".academy-vector-result.is-preview").count() === 0, "Appliquer laisse l’overlay d’aperçu");
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Garder le chevauchement puis appliquer n’est pas reconnu comme Shape Builder");
  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator("#academy-controls [data-builder-id='a-only']").click();
  await page.locator("#academy-controls [data-builder-id='overlap']").click();
  await page.locator("[data-builder-merge]").click();
  await page.locator("[data-builder-apply]").click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "La fusion A + chevauchement n’est pas reconnue");

  await page.evaluate(() => window.BezierAcademy.selectModule("readings", "practice"));
  await page.locator("#academy-controls [data-reading-id='couronne']").click();
  await page.locator("[data-reading-apply]").click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Assembler l’anneau par Shape Builder n’est pas reconnu");
  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator("#academy-controls [data-reading-id='couronne']").click();
  await page.locator("[data-reading-apply]").click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
  await page.locator('[data-hole-reading="nonzero"]').click();
  await page.locator('[data-hole-reading="regions"]').click();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Les trois lectures du même trou ne valident pas la maîtrise");

  await page.evaluate(() => window.BezierAcademy.selectModule("compare", "practice"));
  await page.locator('[data-compare-op="and"]').click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Intersect · 1 région" }).waitFor();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Intersect n’aligne pas les trois lectures sur une région");
  await page.evaluate(() => window.BezierAcademy.setPhase("master"));
  await page.locator('[data-compare-op="xor"]').click();
  await page.locator("#academy-canvas-badge").filter({ hasText: "Exclude · 2 régions" }).waitFor();
  await page.locator('[data-compare-layer="figma"]').click();
  assert((await page.evaluate(() => window.BezierAcademy.validate())).success, "Le calque résultat Figma n’est pas identifié");
  assert(await page.evaluate(() => JSON.stringify(window.BezierLab.getState().progress)) === gameProgressBeforeAcademy, "Les laboratoires modifient les scores ou la progression des niveaux");
  assert(errors.length === 0, errors.join("\n"));
  return { modules: 12, localizedIntersection: true, xorRegions: 2, offsetDisappeared: true, adaptiveRecommendation: true, regionNonzeroHole: true, shapeBuilder: true, compareReadings: true, joinUniteMerge: true, holeReadings: true };
}));

await check("Géométrie identique en modes précis, auto et économie sur desktop et mobile", async () => {
  const cases = [
    { mode: "precise", viewport: { width: 1440, height: 900 }, device: "desktop" },
    { mode: "auto", viewport: { width: 390, height: 844 }, device: "mobile" },
    { mode: "economy", viewport: { width: 1280, height: 820 }, device: "desktop" },
  ];
  const reports = [];
  for (const testCase of cases) {
    const detail = await withContext({ viewport: testCase.viewport, isMobile: testCase.device === "mobile", hasTouch: testCase.device === "mobile" }, async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?test=1&testState=clean&quality=${testCase.mode}`, { waitUntil: "networkidle" });
      await showAdvancedTools(page);
      const result = await page.evaluate(async (mode) => {
        window.BezierLab.setPerformanceMode(mode);
        const client = window.BezierGeometry.createWorkerClient();
        try {
          const booleanResult = await client.boolean(
            window.BezierGeometry.packContour([[0, 0], [100, 0], [100, 100], [0, 100]]),
            window.BezierGeometry.packContour([[50, -20], [120, -20], [120, 60], [50, 60]]),
            "xor",
          );
          const offsetResult = await client.offset([
            window.BezierGeometry.packContour([[0, 0], [100, 0], [100, 100], [0, 100]]),
          ], -10);
          const score = await window.BezierLab.computeVectorIou("M0 0H100V100H0Z", "M50 -20H120V60H50Z");
          return {
            selected: window.BezierLab.getState().settings.performanceMode,
            dataset: document.documentElement.dataset.performanceMode,
            boolean: window.BezierGeometry.workerBooleanResultToRegions(booleanResult),
            offset: window.BezierGeometry.workerBooleanResultToRegions(offsetResult),
            score: {
              supported: score.supported,
              vectorIou: score.vectorIou,
              intersectionArea: score.intersectionArea,
              unionArea: score.unionArea,
            },
            intersections: window.BezierLab.getSelfIntersections("M0 0L100 100L0 100L100 0Z").length,
          };
        } finally {
          client.close();
        }
      }, testCase.mode);
      const checked = await page.locator(`#performance-mode-switcher [data-performance-mode="${testCase.mode}"]`).getAttribute("aria-checked");
      assert(result.selected === testCase.mode && result.dataset === testCase.mode && checked === "true", `Le mode ${testCase.mode} n’est pas sélectionné de façon accessible : ${JSON.stringify({ selected: result.selected, dataset: result.dataset, checked })}`);
      assert(result.score.supported && result.intersections === 1, `Le mode ${testCase.mode} altère le diagnostic ou le score`);
      assert(errors.length === 0, errors.join("\n"));
      return { ...testCase, result };
    });
    reports.push(detail);
  }
  const signatures = reports.map(({ result }) => JSON.stringify({ boolean: result.boolean, offset: result.offset, score: result.score, intersections: result.intersections }));
  assert(new Set(signatures).size === 1, "Les résultats géométriques diffèrent entre précis, auto et économie");
  return reports.map(({ mode, device, result }) => ({ mode, device, regions: result.boolean.length, vectorIou: result.score.vectorIou }));
});

await check("Accessibilité WCAG des laboratoires et contrôles constructifs", async () => withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);

  const academyTrigger = page.locator("#academy-button");
  await academyTrigger.focus();
  await page.keyboard.press("Enter");
  await page.locator("#academy-dialog").waitFor({ state: "visible" });
  assert(await page.locator("#academy-module-list [aria-current='step']").count() === 1, "L’Académie n’a pas un seul module courant");
  assert(await page.locator("#academy-module-list [aria-current='false']").count() === 0, "Les modules inactifs exposent encore aria-current=false");
  assert(await page.evaluate(() => document.activeElement?.id === "academy-canvas"), "L’Académie ne place pas le focus dans le laboratoire");
  assert(await page.locator('.academy-phase-switcher[role="group"] [aria-pressed="true"]').count() === 1, "La phase active n’est pas exposée comme bouton bascule");
  const phaseBeforeEditableEnter = await page.evaluate(() => {
    const editor = document.createElement("div");
    editor.contentEditable = "true";
    editor.innerHTML = '<span id="academy-editable-child" tabindex="0">Zone éditable imbriquée</span>';
    document.querySelector("#academy-dialog")?.append(editor);
    editor.querySelector("span")?.focus();
    return window.BezierAcademy.getState().phase;
  });
  await page.keyboard.press("Enter");
  assert(await page.evaluate(() => {
    document.querySelector("#academy-editable-child")?.parentElement?.remove();
    return window.BezierAcademy.getState().phase;
  }) === phaseBeforeEditableEnter, "Entrée est volée à un descendant contenteditable");

  await page.evaluate(() => window.BezierAcademy.selectModule("intersections", "master"));
  const intersectionHandle = page.getByRole("slider", { name: "Déplacer la branche" });
  await intersectionHandle.focus();
  const before = Number(await intersectionHandle.getAttribute("aria-valuenow"));
  await page.keyboard.press("ArrowUp");
  const after = Number(await page.getByRole("slider", { name: "Déplacer la branche" }).getAttribute("aria-valuenow"));
  assert(after === before - 10, "Le slider SVG d’auto-intersection ne répond pas au clavier");
  const intersectionDescription = await page.locator("#academy-live-readout").textContent();
  assert(intersectionDescription.includes("Branche 1") && intersectionDescription.includes("Branche 2"), "Le schéma d’intersection n’a pas d’alternative textuelle complète");

  await page.evaluate(() => window.BezierAcademy.selectModule("booleans", "master"));
  const intersectionOperation = page.locator('[data-academy-boolean="and"]');
  await intersectionOperation.waitFor({ state: "visible" });
  await page.waitForFunction(() => !document.querySelector('[data-academy-boolean="and"]')?.disabled);
  await intersectionOperation.focus();
  await page.keyboard.press("Enter");
  await page.locator("#academy-canvas-badge").filter({ hasText: "Intersection · 1 région" }).waitFor();
  await page.waitForFunction(() => document.querySelector("#academy-canvas-frame")?.getAttribute("aria-busy") === "false");
  assert(await page.locator('[data-academy-boolean="and"]').getAttribute("aria-pressed") === "true", "L’opération booléenne active n’est pas annoncée");
  assert(await page.evaluate(() => document.activeElement?.dataset.academyBoolean === "and"), "Le focus booléen est perdu après le calcul Worker");

  await page.evaluate(() => window.BezierAcademy.selectModule("offsets", "master"));
  await page.waitForFunction(() => document.querySelector("#academy-canvas-frame")?.getAttribute("aria-busy") === "false");
  const academyOffset = page.getByRole("slider", { name: "Distance signée de l’offset" });
  assert((await academyOffset.getAttribute("aria-describedby")) === "academy-live-readout", "Le curseur d’offset n’est pas relié à sa lecture textuelle");
  await academyOffset.focus();
  const offsetBefore = Number(await academyOffset.inputValue());
  await page.keyboard.press("ArrowDown");
  await page.waitForFunction(() => document.querySelector("#academy-canvas-frame")?.getAttribute("aria-busy") === "false");
  assert(Number(await page.getByRole("slider", { name: "Distance signée de l’offset" }).inputValue()) < offsetBefore, "Le curseur d’offset ne répond pas au clavier");
  assert(await page.evaluate(() => document.activeElement?.matches?.("[data-academy-offset]")), "Le focus offset est perdu après le calcul Worker");

  const academyContrast = await page.evaluate(() => {
    function rgb(value) {
      const srgb = value.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
      if (srgb) return srgb.slice(1).map((part) => Number(part) * 255);
      const legacy = value.match(/rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
      if (legacy) return legacy.slice(1).map(Number);
      throw new Error(`Couleur non résolue : ${value}`);
    }
    function luminance(value) {
      return rgb(value).map((channel) => channel / 255).map((channel) => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
        .reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
    }
    function background(element) {
      for (let node = element; node; node = node.parentElement) {
        const value = getComputedStyle(node).backgroundColor;
        const legacyAlpha = value.match(/^rgba\([^)]*[,\s]([\d.]+)\)$/)?.[1];
        const modernAlpha = value.match(/\/\s*([\d.]+)\s*\)$/)?.[1];
        const alpha = legacyAlpha ?? modernAlpha;
        if (value && value !== "transparent" && (alpha === undefined || Number(alpha) >= .999)) return value;
      }
      return getComputedStyle(document.body).backgroundColor;
    }
    return ["#academy-live-status", ".academy-control-note span", ".academy-compute-button"].map((selector) => {
      const element = document.querySelector(selector);
      const foreground = getComputedStyle(element).color;
      const values = [luminance(foreground), luminance(background(element))].sort((a, b) => b - a);
      return { selector, ratio: (values[0] + .05) / (values[1] + .05) };
    });
  });
  for (const sample of academyContrast) assert(sample.ratio >= 4.5, `${sample.selector} contraste insuffisant : ${sample.ratio.toFixed(2)}:1`);

  await page.keyboard.press("Escape");
  await page.locator("#academy-dialog").waitFor({ state: "hidden" });
  assert(await page.evaluate(() => document.activeElement?.id === "academy-button"), "Fermer l’Académie ne restaure pas le focus au déclencheur");

  await page.evaluate(() => window.BezierLab.importSvgText(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140"><path d="M10 20H130V120H10Z"/><path d="M80 10H210V100H80Z"/></svg>',
    "accessibilite.svg",
  ));
  await page.locator("#workshop-dialog").waitFor({ state: "visible" });
  assert(await page.evaluate(() => document.querySelector("#workshop-dialog")?.contains(document.activeElement)), "L’Atelier n’établit pas le focus dans la modale");
  assert(await page.locator('#workshop-constructive-status[role="status"][aria-live="polite"]').count() === 1, "Le statut booléen n’est pas annoncé");
  assert(await page.locator('#workshop-offset-status[role="status"][aria-live="polite"]').count() === 1, "Le statut d’offset n’est pas annoncé");
  assert((await page.getByRole("slider", { name: "Distance signée" }).getAttribute("aria-describedby"))?.includes("workshop-offset-limit"), "Le curseur de marge ne décrit pas sa limite sur les chemins ouverts");
  assert(await page.locator("#workshop-constructive-layer").getAttribute("aria-hidden") === "true", "L’overlay constructif est exposé comme contenu redondant");
  assert(await page.locator("#workshop-constructive-layer").evaluate((element) => getComputedStyle(element).pointerEvents) === "none", "L’overlay constructif intercepte le pointeur");
  const workshopXor = page.locator('[data-workshop-operation="xor"]');
  await workshopXor.focus();
  await page.keyboard.press("Enter");
  assert(await workshopXor.getAttribute("aria-pressed") === "true", "L’opération Atelier active n’est pas exposée");
  assert(errors.length === 0, errors.join("\n"));
  return { academyContrast, focusRestored: true, liveRegions: 3, overlayAlternative: true };
}));

await check("Coaching après répétition d’un même écart", async () => withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
  const coordinates = await page.locator("#game-stage").evaluate((stage) => {
    const points = [[250, 520], [250, 320], [650, 250], [750, 320], [750, 520], [250, 520]];
    return points.map(([x, y]) => {
      const point = stage.createSVGPoint();
      point.x = x;
      point.y = y;
      const screen = point.matrixTransform(stage.getScreenCTM());
      return { x: screen.x, y: screen.y };
    });
  });
  for (const point of coordinates) await page.mouse.click(point.x, point.y);
  await page.locator("#check-button").click();
  let coaching = await page.evaluate(() => window.BezierLab.getState().coaching);
  assert(coaching.count === 1 && !coaching.message, "Le coaching intervient avant la répétition");
  await page.locator("#stage-result-correct").click();
  await page.evaluate(() => window.BezierLab.evaluate());
  coaching = await page.evaluate(() => window.BezierLab.getState().coaching);
  assert(coaching.count === 2 && coaching.message, "Le coaching précis n’apparaît pas au second écart identique");
  assert(await page.locator("#stage-result-coach").isVisible(), "Le conseil répété n’est pas affiché dans le résultat");
  let recommendation = await page.evaluate(() => window.BezierLab.getState().lastScore.recommendation);
  assert(recommendation?.levelId, "Le parcours adaptatif ne recommande aucun exercice après deux difficultés liées");
  assert(await page.locator("#stage-result-practice").isVisible(), "L’exercice ciblé n’est pas proposé dans le résultat");
  const localizedCorrection = await page.evaluate(() => window.BezierLab.getState().lastScore.correctionPlan.find((item) => item.userLocation || item.targetLocation));
  const parametricLocation = localizedCorrection?.userLocation || localizedCorrection?.targetLocation;
  assert(Number.isInteger(parametricLocation?.segment) && parametricLocation.t >= 0 && parametricLocation.t <= 1, "La correction n’est pas ramenée au segment Bézier et à t");
  await page.locator("#stage-result-correct").click();
  assert(await page.locator(".correction-vector-line").isVisible(), "La flèche de correction directionnelle n’est pas affichée");
  assert(await page.locator(".correction-vector-label").isVisible(), "L’amplitude de correction n’est pas affichée");
  assert((await page.locator("#stage-feedback-message").textContent()).includes("px"), "La correction ne précise pas l’amplitude du geste");
  await page.evaluate(() => window.BezierLab.evaluate());
  recommendation = await page.evaluate(() => window.BezierLab.getState().lastScore.recommendation);
  await page.locator("#stage-result-practice").click();
  assert(await page.evaluate(() => window.BezierLab.getState().levelId) === recommendation.levelId, "L’exercice conseillé n’ouvre pas le niveau ciblé");
  assert(errors.length === 0, errors.join("\n"));
  return { count: coaching.count, message: coaching.message, recommendation };
}));

await check("Validation assistée distincte de la maîtrise", async () => withContext({ viewport: { width: 1280, height: 820 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
  await page.evaluate(() => window.BezierLab.setHintLevel(1));
  const coordinates = await page.locator("#game-stage").evaluate((stage) => {
    const points = [[250, 520], [250, 320], [500, 150], [750, 320], [750, 520], [250, 520]];
    return points.map(([x, y]) => {
      const point = stage.createSVGPoint();
      point.x = x;
      point.y = y;
      const screen = point.matrixTransform(stage.getScreenCTM());
      return { x: screen.x, y: screen.y };
    });
  });
  for (const point of coordinates) await page.mouse.click(point.x, point.y);
  await page.locator("#check-button").click();
  const state = await page.evaluate(() => window.BezierLab.getState());
  assert(state.lastScore.passed, "Le tracé assisté de référence devrait être validé");
  assert(!state.lastScore.mastered, "Un tracé avec aide est marqué comme maîtrisé");
  assert(!state.progress.levels["angles-nets"].mastered, "La progression confond validation assistée et maîtrise");
  assert((await page.locator("#stage-result-kicker").textContent()).includes("avec aide"), "Le résultat n’indique pas l’usage d’une aide");
  assert(await page.locator("#diagnostic-layer .diagnostic-dot").count() > 0, "Le diagnostic de la maison n’est pas rendu avant le changement de niveau");
  await page.evaluate(() => window.BezierLab.loadLevel("cercle-equilibre"));
  assert(await page.locator("#diagnostic-layer .diagnostic-dot").count() === 0, "Le diagnostic de la maison reste visible sous le cercle du niveau suivant");
  assert(errors.length === 0, errors.join("\n"));
  return { score: state.lastScore.final, hintLevel: state.lastScore.hintLevel };
}));

await check("Navigation clavier, noms accessibles et reflow 400 %", async () => withContext({ viewport: { width: 1280, height: 900 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });

  const dockCommands = await page.locator(".bottom-command-row button").evaluateAll((buttons) => buttons.map((button) => ({
    label: button.querySelector("span:not([aria-hidden='true'])")?.textContent?.trim() || "",
    shortcut: button.querySelector("kbd")?.textContent?.trim() || "",
    labelVisible: button.querySelector("span:not([aria-hidden='true'])")?.getBoundingClientRect().width > 0,
    shortcutVisible: button.querySelector("kbd")?.getBoundingClientRect().width > 0,
  })));
  const expectedDockCommands = [
    ["Plume", "P"],
    ["Sélection directe", "V"],
    ["Angles à 45°", "Maj"],
    ["Poignées dissociées", "Alt"],
    ["Aide progressive", "H"],
    ["Vérifier", "Entrée"],
  ];
  assert(dockCommands.length === expectedDockCommands.length, `Nombre de commandes inattendu : ${dockCommands.length}`);
  expectedDockCommands.forEach(([label, shortcut], index) => {
    const command = dockCommands[index];
    assert(command.label === label, `Libellé d’outil incomplet : ${command.label || "absent"}`);
    assert(command.shortcut === shortcut, `Raccourci absent pour ${label} : ${command.shortcut || "absent"}`);
    assert(command.labelVisible && command.shortcutVisible, `Libellé ou raccourci masqué pour ${label}`);
  });
  const dockGeometry = await page.locator(".bottom-command-row").evaluate((row) => ({
    clientWidth: row.clientWidth,
    scrollWidth: row.scrollWidth,
  }));
  assert(dockGeometry.scrollWidth <= dockGeometry.clientWidth + 1, `La barre d’outils est tronquée sur ordinateur : ${dockGeometry.scrollWidth}px pour ${dockGeometry.clientWidth}px`);

  const headerBefore = await page.evaluate(() => {
    const bounds = (selector) => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return { top: rect.top, left: rect.left, right: rect.right, width: rect.width, height: rect.height };
    };
    return {
      viewportWidth: innerWidth,
      position: getComputedStyle(document.querySelector(".topbar")).position,
      topbar: bounds(".topbar"),
      brand: bounds(".brand-cluster"),
      layout: bounds(".layout-switcher"),
      command: bounds(".command-island"),
    };
  });
  assert(headerBefore.position === "fixed", "La barre supérieure n’est pas fixe");
  assert(headerBefore.topbar.top === 0 && Math.abs(headerBefore.topbar.width - headerBefore.viewportWidth) <= 1, "La barre supérieure n’ancre pas toute la largeur");
  const layoutChoices = await page.locator(".layout-choice").evaluateAll((buttons) => buttons.map((button) => ({
    name: button.getAttribute("aria-label"),
    width: button.getBoundingClientRect().width,
    hasAppIcon: Boolean(button.querySelector(".layout-app-icon")),
    hasVisibleName: Boolean(button.querySelector(":scope > span:not(.sr-only)")),
  })));
  assert(layoutChoices.map((choice) => choice.name).join("|") === "Disposition Photoshop|Disposition Figma", "Les icônes de disposition ont perdu leur nom accessible");
  assert(layoutChoices.every((choice) => choice.hasAppIcon && !choice.hasVisibleName), "Le sélecteur affiche encore les noms Photoshop/Figma");
  assert(Math.abs(layoutChoices[0].width - layoutChoices[1].width) <= 1, "La disposition active déplace encore l’en-tête");

  assert(!await page.locator("#tutorial-dialog").evaluate((dialog) => dialog.open), "Le tutoriel bloque encore le premier geste");
  assert(await page.locator("html").getAttribute("data-focus") === "true", "Le mode Focus n’est pas actif au démarrage");
  assert(await page.locator(".level-panel").evaluate((panel) => panel.hidden && panel.inert && panel.getAttribute("aria-hidden") === "true"), "Le panneau des niveaux reste accessible derrière le mode Focus");
  assert(await page.locator(".inspector-panel").evaluate((panel) => panel.hidden && panel.inert && panel.getAttribute("aria-hidden") === "true"), "Le panneau des propriétés reste accessible derrière le mode Focus");
  await page.locator("#stage-status").click();
  await page.locator("#stage-level-popover").waitFor({ state: "visible" });
  await page.keyboard.press("ArrowDown");
  assert(await page.evaluate(() => document.activeElement?.dataset?.levelIndex === "1"), "La flèche bas ne parcourt pas les niveaux");
  await page.keyboard.press("Escape");
  assert(await page.locator("#stage-level-popover").isHidden(), "Échap ne ferme pas le sélecteur de niveaux");
  assert(await page.evaluate(() => document.activeElement?.id === "stage-status"), "Le focus ne revient pas au sélecteur de niveaux");
  await page.keyboard.press("t");
  assert(await page.locator("#tutorial-dialog").evaluate((dialog) => dialog.open), "Le raccourci T n’ouvre plus le tutoriel à la demande");
  assert(await page.evaluate(() => document.activeElement?.id === "tutorial-title"), "Le titre du tutoriel ne reçoit pas le focus initial");
  const selectedTab = page.locator('[role="tab"][aria-selected="true"]');
  await selectedTab.focus();
  await page.keyboard.press("ArrowRight");
  assert(await page.locator('[role="tab"][aria-selected="true"]').getAttribute("data-tutorial-profile") === "figma", "Les flèches ne pilotent pas les onglets du tutoriel");
  await page.locator("#tutorial-later-button").click();

  await page.getByRole("button", { name: "Afficher les outils" }).click();
  assert(await page.locator("html").getAttribute("data-focus") === "false", "La sortie du mode Focus ne fonctionne pas");
  assert(await page.locator(".level-panel").evaluate((panel) => !panel.inert), "Le panneau des niveaux ne redevient pas accessible");
  const headerAfter = await page.evaluate(() => {
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    const topbar = rect(".topbar");
    const brand = rect(".brand-cluster");
    const layout = rect(".layout-switcher");
    const command = rect(".command-island");
    return {
      topbar: { top: topbar.top, width: topbar.width, height: topbar.height },
      brand: { top: brand.top, left: brand.left },
      layout: { top: layout.top, left: layout.left, width: layout.width },
      command: { top: command.top, right: command.right },
    };
  });
  assert(headerAfter.topbar.top === headerBefore.topbar.top && headerAfter.topbar.width === headerBefore.topbar.width && headerAfter.topbar.height === headerBefore.topbar.height, "La barre supérieure bouge en quittant le mode Focus");
  assert(headerAfter.brand.top === headerBefore.brand.top && headerAfter.brand.left === headerBefore.brand.left, "La marque bouge en quittant le mode Focus");
  assert(headerAfter.layout.top === headerBefore.layout.top && headerAfter.layout.left === headerBefore.layout.left && headerAfter.layout.width === headerBefore.layout.width, "Le sélecteur de disposition bouge en quittant le mode Focus");
  assert(Math.abs(headerAfter.command.right - headerBefore.command.right) <= 1 && headerAfter.command.top === headerBefore.command.top, "Les commandes ne restent pas ancrées à droite");

  await page.getByRole("button", { name: "Disposition Photoshop" }).click();
  assert(await page.locator("html").getAttribute("data-layout") === "photoshop", "L’icône Photoshop ne change pas la disposition");
  await page.getByRole("button", { name: "Disposition Figma" }).click();
  assert(await page.locator("html").getAttribute("data-layout") === "figma", "L’icône Figma ne restaure pas la disposition");

  await page.locator("#shortcuts-button").focus();
  await page.locator("#shortcuts-button").click();
  assert(await page.evaluate(() => document.activeElement?.id === "shortcuts-title"), "Le titre des raccourcis ne reçoit pas le focus initial");
  const modeBeforeShortcut = await page.locator('[data-mode="edit"]').first().getAttribute("aria-pressed");
  await page.keyboard.press("v");
  assert(await page.locator('[data-mode="edit"]').first().getAttribute("aria-pressed") === modeBeforeShortcut, "V change l’outil derrière le dialogue des raccourcis");
  for (let index = 0; index < 18; index += 1) {
    await page.keyboard.press("Tab");
    assert(await page.evaluate(() =>
      document.activeElement === document.body ||
      document.activeElement?.closest("#shortcuts-dialog") != null
    ), `Le focus atteint un contrôle extérieur au dialogue au Tab ${index + 1}`);
  }
  await page.keyboard.press("Escape");
  assert(await page.evaluate(() => document.activeElement?.id === "shortcuts-button"), "Le focus n’est pas rendu au déclencheur");

  const cdp = await context.newCDPSession(page);
  const tree = await cdp.send("Accessibility.getFullAXTree");
  const interactiveRoles = new Set(["button", "link", "textbox", "checkbox", "radio", "combobox", "slider", "tab"]);
  const unnamed = tree.nodes.filter((node) =>
    interactiveRoles.has(node.role?.value) &&
    !String(node.name?.value || "").trim(),
  );
  assert(unnamed.length === 0, `${unnamed.length} contrôle(s) sans nom accessible`);

  await page.locator(".skip-link").focus();
  assert(await page.locator(".skip-link").evaluate((link) => {
    const bounds = link.getBoundingClientRect();
    return link === document.activeElement && bounds.bottom > 0 && bounds.top < window.innerHeight;
  }), "Le lien d’évitement n’est pas visible au focus");
  await page.keyboard.press("Enter");
  assert(await page.evaluate(() => location.hash === "#game-stage"), "Le lien d’évitement ne cible pas la zone de dessin");

  await page.setViewportSize({ width: 320, height: 256 });
  await page.waitForTimeout(180);
  const reflow = await page.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    commandRight: document.querySelector(".command-island")?.getBoundingClientRect().right || 0,
  }));
  assert(reflow.documentWidth <= reflow.viewport, `Défilement horizontal à 400 % : ${reflow.documentWidth}px pour ${reflow.viewport}px`);
  assert(reflow.commandRight <= reflow.viewport, `Commandes hors écran à 400 % : ${reflow.commandRight}px`);
  assert(errors.length === 0, errors.join("\n"));
  return { unnamedControls: unnamed.length, reflow };
}));

await check("Préférences nulles tolérées", async () => withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
  await context.addInitScript(() => localStorage.setItem("bezier-lab-settings-v1", "null"));
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1`, { waitUntil: "networkidle" });
  assert(await page.evaluate(() => Boolean(window.BezierLab)), "BezierLab ne s’est pas initialisé");
  assert(errors.length === 0, errors.join("\n"));
}));

await check("Évaluation locale malformée récupérable", async () => withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
  await context.addInitScript(() => localStorage.setItem("bezier-lab-learning-v1", JSON.stringify({
    view: "assessment",
    assessment: { active: {}, attempts: [], bestTheory: 0 },
  })));
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await page.keyboard.press("j");
  await page.locator("#learning-dialog").waitFor({ state: "visible" });
  assert(await page.getByRole("button", { name: "Commencer le questionnaire" }).isVisible(), "Le parcours n’a pas réinitialisé l’évaluation malformée");
  assert(errors.length === 0, errors.join("\n"));
}));

await check("Échec de persistance signalé dans l’atelier", async () => withContext({ viewport: { width: 1280, height: 800 } }, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);
  await page.locator("#workshop-button").click();
  await page.locator("#svg-file-input").setInputFiles({
    name: "persistence.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M 10 10 L 90 90"/></svg>'),
  });
  await page.locator("#workshop-dialog").waitFor({ state: "visible" });
  await page.locator("#workshop-save-button").waitFor({ state: "visible" });
  await page.waitForFunction(() => !document.getElementById("workshop-save-button")?.disabled);
  assert(await page.locator("#workshop-save-button").isEnabled(), "Le niveau de test n’est pas prêt à être créé");
  await page.evaluate(() => {
    window.__bezierOriginalTransaction = IDBDatabase.prototype.transaction;
    window.__bezierOriginalStorageSetItem = Storage.prototype.setItem;
    IDBDatabase.prototype.transaction = function failTransaction() {
      throw new DOMException("Forced IndexedDB failure", "InvalidStateError");
    };
    Storage.prototype.setItem = function failCustomLevelWrite(key, value) {
      if (key === "bezier-lab-custom-levels-v1") throw new DOMException("Forced localStorage failure", "QuotaExceededError");
      return window.__bezierOriginalStorageSetItem.call(this, key, value);
    };
  });
  try {
    const failedEmptySave = await page.evaluate(() => window.BezierStorage.saveCustomLevels([]));
    assert(failedEmptySave.persisted === false, "Une suppression vide paraît persistée malgré l’échec des deux stockages");
    await page.locator("#workshop-save-button").click();
    await page.getByText(/stockage du navigateur est plein|n’a pas pu être enregistré/).waitFor();
    assert(await page.locator("#workshop-dialog").evaluate((dialog) => dialog.open), "L’atelier se ferme malgré l’échec de sauvegarde");
  } finally {
    await page.evaluate(() => {
      IDBDatabase.prototype.transaction = window.__bezierOriginalTransaction;
      Storage.prototype.setItem = window.__bezierOriginalStorageSetItem;
      delete window.__bezierOriginalTransaction;
      delete window.__bezierOriginalStorageSetItem;
    });
  }
  assert(errors.length === 0, errors.join("\n"));
}));

await check("Retry réel après indisponibilité CSS", async () => withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
  let failing = true;
  let requests = 0;
  await context.route("**/css/course.css", async (route) => {
    requests += 1;
    if (failing) await route.fulfill({ status: 503, contentType: "text/css", body: "" });
    else await route.continue();
  });
  const page = await context.newPage();
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);
  await page.locator("#course-button").click();
  await page.getByText("CSS css/course.css inaccessible").waitFor();
  failing = false;
  await page.locator("#course-button").click();
  await page.locator("#course-dialog").waitFor({ state: "visible" });
  assert(requests === 2, `Nombre de requêtes CSS inattendu : ${requests}`);
  return { requests };
}));

await check("Récupération IndexedDB après sauvegarde de secours", async () => withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
  const page = await context.newPage();
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  const fallback = await page.evaluate(async () => {
    await window.BezierStorage.ready();
    await window.BezierStorage.clearCustomLevels();
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function failTransaction() {
      throw new DOMException("Temporary transaction failure", "InvalidStateError");
    };
    const result = await window.BezierStorage.saveCustomLevels([{
      id: "fallback-only",
      title: "Fallback only",
      targetMarkup: '<path d="M 0 0 L 10 0"/>',
      viewBox: [0, 0, 10, 10],
      idealNodes: 2,
      maxNodes: 3,
    }]);
    IDBDatabase.prototype.transaction = transaction;
    return result;
  });
  assert(fallback.backend === "localstorage", "Le repli localStorage n’a pas été utilisé");
  await page.reload({ waitUntil: "networkidle" });
  const recovered = await page.evaluate(async () => ({
    ids: (await window.BezierStorage.loadCustomLevels()).map((level) => level.id),
    legacy: localStorage.getItem("bezier-lab-custom-levels-v1"),
    backup: localStorage.getItem("bezier-lab-custom-levels-v1-backup"),
  }));
  assert(recovered.ids.includes("fallback-only"), "Le niveau de secours n’a pas été restauré");
  assert(recovered.legacy === null, "La clé temporaire n’a pas été nettoyée");
  assert(Boolean(recovered.backup), "La sauvegarde restaurée n’a pas été archivée");
  return recovered.ids;
}));

await check("Commandes tactiles accessibles à 390 px", async () => withContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
}, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  const bounds = await page.evaluate(() => {
    const island = document.querySelector(".command-island").getBoundingClientRect();
    const undo = document.querySelector("#undo-button").getBoundingClientRect();
    const shortcuts = document.querySelector("#shortcuts-button").getBoundingClientRect();
    const brand = document.querySelector(".brand-cluster").getBoundingClientRect();
    const compactTargets = Array.from(document.querySelectorAll(
      ".command-island button, .layout-button, #profile-tutorial-button",
    )).filter((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    }).map((element) => {
      const rect = element.getBoundingClientRect();
      return { id: element.id || element.className, width: rect.width, height: rect.height };
    });
    return {
      island: { left: island.left, right: island.right, bottom: island.bottom },
      undo: { left: undo.left, right: undo.right },
      shortcuts: { left: shortcuts.left, right: shortcuts.right },
      brand: { left: brand.left, right: brand.right, top: brand.top, bottom: brand.bottom },
      width: innerWidth,
      compactTargets,
    };
  });
  assert(bounds.undo.left >= 0, `Annuler déborde à ${bounds.undo.left}px`);
  assert(bounds.shortcuts.right <= bounds.width, `Raccourcis déborde à ${bounds.shortcuts.right}px`);
  const headerOverlaps = !(bounds.island.right <= bounds.brand.left || bounds.island.left >= bounds.brand.right || bounds.island.bottom <= bounds.brand.top);
  assert(!headerOverlaps, "La barre chevauche la marque");
  const undersized = bounds.compactTargets.filter((target) => target.width < 36 || target.height < 36);
  assert(undersized.length === 0, `Cibles tactiles sous 36 px : ${JSON.stringify(undersized)}`);
  await showAdvancedTools(page);
  await page.locator("#left-panel-toggle").tap();
  assert(await page.locator("#left-panel-toggle").getAttribute("aria-pressed") === "true", "Le panneau des niveaux ne s’ouvre pas au toucher");
  assert(await page.locator(".level-panel").isVisible(), "Le panneau des niveaux n’est pas visible dans le mode compact");
  await page.locator("#left-panel-close").tap();
  assert(await page.locator("#left-panel-toggle").getAttribute("aria-pressed") === "false", "Le panneau des niveaux ne se referme pas");
  assert(errors.length === 0, errors.join("\n"));
  return bounds;
}));

await check("Mode sidecar complet à 280 px", async () => withContext({
  viewport: { width: 280, height: 844 },
  isMobile: true,
  hasTouch: true,
}, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });

  const closed = await page.evaluate(() => {
    const bounds = (selector) => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width };
    };
    return {
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      command: bounds(".command-island"),
      dock: bounds(".bottom-command-row"),
      target: bounds("#target-layer"),
      compact: window.BezierLab.getState().compactViewport,
    };
  });
  assert(closed.compact, "Le mode sidecar ne s’active pas à 280 px");
  assert(closed.documentWidth <= closed.viewport, `Le sidecar déborde horizontalement : ${closed.documentWidth}px`);
  assert(closed.command.left >= 0 && closed.command.right <= closed.viewport, "L’en-tête compact sort du viewport");
  assert(closed.dock.left >= 0 && closed.dock.right <= closed.viewport, "La barre de dessin sort du viewport");
  assert(closed.target.left >= 0 && closed.target.right <= closed.viewport, "La forme cible n’est pas ajustée au sidecar");

  const toolsButton = page.locator("#focus-stage-button");
  assert(await toolsButton.getAttribute("aria-label") === "Afficher les outils", "Le tiroir compact n’a pas de nom accessible");
  await toolsButton.click();
  assert(await toolsButton.getAttribute("aria-expanded") === "true", "Le tiroir d’outils n’annonce pas son ouverture");
  const drawer = await page.locator(".command-island").evaluate((island) => {
    const rect = island.getBoundingClientRect();
    const controls = Array.from(island.querySelectorAll("button")).filter((button) => {
      const style = getComputedStyle(button);
      const bounds = button.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && bounds.width > 0 && bounds.height > 0;
    }).map((button) => {
      const bounds = button.getBoundingClientRect();
      return { id: button.id, left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom };
    });
    return { left: rect.left, right: rect.right, scrollWidth: island.scrollWidth, clientWidth: island.clientWidth, controls };
  });
  assert(drawer.left >= 0 && drawer.right <= closed.viewport, "Le tiroir d’outils sort du viewport");
  assert(drawer.scrollWidth <= drawer.clientWidth + 1, "Le tiroir d’outils défile horizontalement");
  assert(drawer.controls.every((control) => control.left >= 0 && control.right <= closed.viewport), "Un outil du tiroir est tronqué");
  const dockControls = await page.locator(".bottom-command-row").evaluate((dock) => Array.from(dock.querySelectorAll("button")).map((button) => {
    const bounds = button.getBoundingClientRect();
    const style = getComputedStyle(button);
    return { id: button.id || button.className, display: style.display, visibility: style.visibility, opacity: style.opacity, width: bounds.width, height: bounds.height };
  }));
  assert(dockControls.every((control) => control.display !== "none" && control.visibility !== "hidden" && Number(control.opacity) > 0 && control.width >= 36 && control.height >= 34), `Une commande de dessin disparaît avec le tiroir ouvert : ${JSON.stringify(dockControls)}`);
  const compactLabels = await page.locator(".bottom-command-row").evaluate((dock) => Array.from(dock.querySelectorAll(".adaptive-segment > span:not(.modifier-key), .adaptive-dock-action > span, kbd")).map((element) => {
    const style = getComputedStyle(element);
    const bounds = element.getBoundingClientRect();
    return { parentId: element.closest("button")?.id || "", text: element.textContent.trim(), display: style.display, visibility: style.visibility, opacity: style.opacity, width: bounds.width };
  }));
  assert(compactLabels.every((label) => {
    if (["snap-button", "break-button"].includes(label.parentId) && ["Maj", "Alt"].includes(label.text)) return label.width <= 28;
    return label.display === "none" || label.visibility === "hidden" || Number(label.opacity) === 0 || label.width <= 1;
  }), `Un libellé compact déborde avec le tiroir ouvert : ${JSON.stringify(compactLabels)}`);

  await page.locator("#left-panel-toggle").click();
  assert(await page.locator(".level-panel").isVisible(), "Le panneau des niveaux ne s’ouvre pas depuis le tiroir");
  const panel = await page.locator(".level-panel").evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right, width: rect.width };
  });
  assert(panel.left >= 0 && panel.right <= closed.viewport, "Le panneau compact est tronqué");
  await page.locator("#left-panel-close").click();

  await toolsButton.click();
  await page.keyboard.press("Escape");
  assert(await toolsButton.getAttribute("aria-expanded") === "false", "Échap ne ferme pas le tiroir d’outils");
  assert(await page.evaluate(() => document.activeElement?.id === "focus-stage-button"), "Le focus ne revient pas au bouton Outils");
  assert(errors.length === 0, errors.join("\n"));
  return { closed, drawer, dockControls, compactLabels, panel };
}));

await check("Cours mobile sans contrôle tronqué", async () => withContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
}, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);
  await page.locator("#course-button").click();
  await page.locator("#course-dialog").waitFor({ state: "visible" });
  const layout = await page.locator("#course-anatomy-hull").evaluate((input) => {
    const label = input.closest(".course-check");
    const controls = input.closest(".course-controls");
    const dialog = input.closest("dialog");
    const labelRect = label.getBoundingClientRect();
    const controlsRect = controls.getBoundingClientRect();
    const dialogRect = dialog.getBoundingClientRect();
    return {
      viewport: innerWidth,
      label: { left: labelRect.left, right: labelRect.right, width: labelRect.width, height: labelRect.height },
      controls: {
        left: controlsRect.left,
        right: controlsRect.right,
        scrollWidth: controls.scrollWidth,
        clientWidth: controls.clientWidth,
      },
      dialog: { left: dialogRect.left, right: dialogRect.right },
      documentWidth: document.documentElement.scrollWidth,
      whiteSpace: getComputedStyle(label).whiteSpace,
    };
  });
  assert(layout.label.left >= layout.dialog.left, `Contrôle décalé à gauche : ${layout.label.left}px`);
  assert(layout.label.right <= layout.dialog.right + 0.5, `Contrôle tronqué à droite : ${layout.label.right}px`);
  assert(layout.controls.scrollWidth <= layout.controls.clientWidth + 1, `Contrôles horizontalement défilables : ${layout.controls.scrollWidth}px`);
  assert(layout.documentWidth <= layout.viewport, `Document mobile trop large : ${layout.documentWidth}px`);
  assert(layout.whiteSpace === "normal", `Le libellé ne peut pas revenir à la ligne : ${layout.whiteSpace}`);
  assert(errors.length === 0, errors.join("\n"));
  return layout;
}));

await check("Le cours redessine la courbe après un drag et superpose les familles", async () => withContext({
  viewport: { width: 1440, height: 900 },
}, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);
  await page.locator("#course-button").click();
  await page.locator("#course-dialog").waitFor({ state: "visible" });
  await page.locator("#course-stage svg").waitFor();
  assert(await page.locator("#course-module-list [aria-current='step']").count() === 1, "Le cours n’a pas un seul chapitre courant");
  assert(await page.locator("#course-module-list [aria-current='false']").count() === 0, "Les chapitres inactifs exposent encore aria-current=false");

  async function dragCoursePoint(index, dx, dy) {
    return page.evaluate(async ({ index: pointIndex, dx: moveX, dy: moveY }) => {
      const group = document.querySelector(`#course-stage [data-course-point-index='${pointIndex}']`);
      const circle = group?.querySelector("circle");
      if (!group || !circle) return { ok: false, reason: "point introuvable" };
      const before = { cx: Number(circle.getAttribute("cx")), cy: Number(circle.getAttribute("cy")) };
      const rect = group.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      group.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y, pointerId: 7 }));
      document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x + moveX, clientY: y + moveY, pointerId: 7 }));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const afterCircle = document.querySelector(`#course-stage [data-course-point-index='${pointIndex}'] circle`);
      const after = afterCircle
        ? { cx: Number(afterCircle.getAttribute("cx")), cy: Number(afterCircle.getAttribute("cy")) }
        : null;
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 7 }));
      return {
        ok: Boolean(after && Math.hypot(after.cx - before.cx, after.cy - before.cy) > 8),
        before,
        after,
      };
    }, { index, dx, dy });
  }

  const anatomyDrag = await dragCoursePoint(1, 80, 40);
  assert(anatomyDrag.ok, `Le SVG du chapitre Anatomie n’a pas suivi le drag : ${JSON.stringify(anatomyDrag)}`);
  await page.keyboard.press("2");
  await page.locator("[data-course-insert-node]").click();
  const insertNote = await page.locator("[data-course-insert-note='true']").textContent();
  assert(/inchang/i.test(insertNote), "L’insertion de nœud n’annonce pas une courbe inchangée");
  await page.keyboard.press("6");
  await page.locator("#course-paint-fill").waitFor();
  assert(await page.locator("[data-course-paint-layer='fill']").count() === 1, "La couche fill du chapitre peinture est absente");
  assert(await page.locator("[data-course-paint-hole='true']").count() === 1, "Le trou de fill n’est pas annoncé");
  await page.locator('[data-paint-direction="same"]').click();
  assert(await page.locator("[data-course-paint-hole='false']").count() === 1, "Inverser le sens ne referme pas le trou nonzero");
  await page.keyboard.press("7");
  await page.locator('[data-mirror-kind="smart"]').waitFor();
  await page.locator('[data-mirror-kind="smart"]').click();
  const smartCopy = await page.locator("[data-mirror-assist='true']").textContent();
  assert(/assistance/i.test(smartCopy), "Smart n’est pas annoncé comme assistance");
  await page.locator('[data-mirror-profile="figma"]').click();
  const figmaSmart = await page.locator("[data-mirror-assist='true']").textContent();
  assert(/figma|pas un mode/i.test(figmaSmart), "Le profil Figma ne relit pas Smart");
  await page.locator("#course-comb-toggle").click();
  const combNote = await page.locator("[data-course-comb-note='true']").textContent();
  assert(/G1|C1|G0|peigne/i.test(combNote) && /pas G2|G2/i.test(combNote), "Le peigne ne distingue pas G1/C1 de G2");
  await page.locator("#course-g2-split-toggle").click();
  assert(await page.locator("[data-course-g2='true']").count() === 1, "La subdivision exacte n’annonce pas G2");
  assert(await page.locator("#course-stage [data-course-comb]").count() === 1, "Le peigne de courbure est absent");
  await page.keyboard.press("9");
  await page.locator("#course-overlay-toggle").waitFor();
  assert(await page.locator("#course-overlay-toggle").isChecked(), "La superposition Q/C/CR n’est pas active par défaut");
  const overlayCount = await page.locator("#course-stage [data-course-overlay]").count();
  assert(overlayCount === 3, `Attendu 3 courbes superposées, obtenu ${overlayCount}`);
  assert(await page.locator("#course-stage .is-phantom").count() >= 2, "Les fantômes Catmull–Rom ne sont pas marqués");
  const overlayDrag = await dragCoursePoint(1, -50, 30);
  assert(overlayDrag.ok, `Le SVG du chapitre familles n’a pas suivi le drag : ${JSON.stringify(overlayDrag)}`);
  await page.locator("#course-elevate-toggle").click();
  const elevateNote = await page.locator("[data-course-elevate-note='true']").textContent();
  assert(/inchang|superpos/i.test(elevateNote), "L’élévation n’annonce pas une courbe inchangée");
  assert(await page.locator("#course-stage [data-course-elevate]").count() === 2, "Q et cubique élevée doivent être superposées");
  await page.locator("#course-circle-toggle").click();
  const circleNote = await page.locator("[data-course-circle-note='true']").textContent();
  assert(/rationnel/i.test(circleNote) && /pas le même cercle/i.test(circleNote), "Le quart de cercle ne distingue pas rationnelle et cubique");
  assert(await page.locator("#course-stage [data-course-circle]").count() === 3, "Exact, rationnelle et cubique doivent être visibles");
  assert(errors.length === 0, errors.join("\n"));
  return { anatomyDrag, overlayCount, overlayDrag };
}));

await check("Le cours zoome, recadre, déplace un point au clavier et masque la théorie", async () => withContext({
  viewport: { width: 1440, height: 900 },
}, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);
  await page.locator("#course-button").click();
  await page.locator("#course-dialog").waitFor({ state: "visible" });
  await page.locator("#course-stage svg").waitFor();
  const beforeView = await page.evaluate(() => window.BezierCourse.getState().camera.view);
  await page.evaluate(() => window.BezierCourse.setDemoZoom(2));
  const zoomed = await page.evaluate(() => window.BezierCourse.getState().camera.view);
  assert(zoomed.zoom === 2 && zoomed.width < beforeView.width, "Le zoom de la démonstration n’a pas réduit le viewBox");
  await page.locator("[data-course-zoom-fit]").click();
  const fitted = await page.evaluate(() => window.BezierCourse.getState().camera.view);
  assert(Math.abs(fitted.zoom - 1) < 0.01, "Recadrer ne rétablit pas le viewBox d’origine");
  await page.evaluate(() => {
    const group = document.querySelector("#course-stage [data-course-point-index='1']");
    group?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 11 }));
    document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 11 }));
  });
  const beforePoint = await page.evaluate(() => window.BezierCourse.getState().lab.points[1]);
  await page.keyboard.press("ArrowRight");
  const afterPoint = await page.evaluate(() => window.BezierCourse.getState().lab.points[1]);
  assert(afterPoint.x > beforePoint.x, `Le nudge clavier n’a pas déplacé P1 : ${beforePoint.x} → ${afterPoint.x}`);
  await page.locator("#course-manipulate-toggle").click();
  assert(await page.locator("#course-dialog").getAttribute("data-course-mode") === "manipulate", "Le mode manipuler n’est pas annoncé");
  assert(!await page.locator(".course-inspector").isVisible(), "La théorie reste visible en mode manipuler");
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.BezierLab.zoomTo(8));
  const editorZoom = await page.evaluate(() => window.BezierLab.getState().camera.zoom);
  assert(editorZoom === 8, `Le zoom éditeur refuse 8× : ${editorZoom}`);
  assert(errors.length === 0, errors.join("\n"));
  return { zoomed, fitted, beforePoint, afterPoint, editorZoom };
}));

await check("Lisibilité des libellés critiques dans les deux thèmes", async () => withContext({
  viewport: { width: 1440, height: 900 },
}, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);

  const inspect = () => page.evaluate(() => {
    function rgb(value) {
      const srgb = value.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
      if (srgb) return srgb.slice(1).map((part) => Number(part) * 255);
      const legacy = value.match(/rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
      if (legacy) return legacy.slice(1).map(Number);
      throw new Error(`Couleur non résolue : ${value}`);
    }
    function luminance(value) {
      return rgb(value).map((channel) => channel / 255).map((channel) =>
        channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      ).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    }
    function contrast(foreground, background) {
      const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (values[0] + 0.05) / (values[1] + 0.05);
    }
    const probe = document.createElement("span");
    probe.style.color = "var(--panel-strong)";
    document.body.append(probe);
    const panel = getComputedStyle(probe).color;
    probe.remove();
    return ["#stage-profile-label", ".profile-behavior-facts dt", ".profile-behavior-facts dd"].map((selector) => {
      const element = document.querySelector(selector);
      const style = getComputedStyle(element);
      const background = selector === "#stage-profile-label" ? style.backgroundColor : panel;
      return {
        selector,
        fontSize: Number.parseFloat(style.fontSize),
        contrast: contrast(style.color, background),
      };
    });
  });

  const dark = await inspect();
  await page.locator("#theme-button").click();
  const light = await inspect();
  for (const sample of [...dark, ...light]) {
    assert(sample.fontSize >= 10, `${sample.selector} reste sous 10 px : ${sample.fontSize}px`);
    assert(sample.contrast >= 4.5, `${sample.selector} contraste insuffisant : ${sample.contrast.toFixed(2)}:1`);
  }
  assert(errors.length === 0, errors.join("\n"));
  return { dark, light };
}));

await check("Le profil Affinity expose Sharp, Smooth et Smart sans lissage inventé", async () => withContext({
  viewport: { width: 1440, height: 900 },
}, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean`, { waitUntil: "networkidle" });
  await showAdvancedTools(page);
  await page.evaluate(() => window.BezierLab.setProfile("affinity"));
  assert(await page.locator("#affinity-nodes").isVisible(), "Le sélecteur Sharp / Smooth / Smart n’est pas visible");
  assert(await page.locator("#figma-mirroring").isHidden(), "Le miroir Figma reste visible sur Affinity");
  const kinds = await page.locator("[data-affinity-node]").evaluateAll((buttons) => buttons.map((button) => button.dataset.affinityNode));
  assert(kinds.join("|") === "sharp|smooth|smart", `Types Affinity inattendus : ${kinds.join("|")}`);
  await page.evaluate(() => window.BezierLab.setAffinityNodeKind("smart"));
  const smartStatus = await page.locator("#affinity-node-status").textContent();
  assert(/assistance/i.test(smartStatus), "Smart n’est pas annoncé comme assistance");
  await page.locator("#tutorial-button").click();
  await page.locator("#tutorial-dialog").waitFor({ state: "visible" });
  await page.locator('[data-tutorial-profile="affinity"]').click();
  const fidelity = await page.locator("#tutorial-fidelity-note").textContent();
  assert(/n’invente aucun lissage|aucun lissage non documenté/i.test(fidelity), "La fidélité Affinity n’interdit pas un lissage inventé");
  await page.locator("#tutorial-later-button").click();
  const switched = await page.evaluate(() => {
    const lab = window.BezierLab;
    const ids = ["figma", "illustrator", "bezier-game"].map((id) => {
      lab.setProfile(id);
      return lab.getState().settings.penProfile;
    });
    lab.setProfile("affinity");
    return { ids, current: lab.getState().settings.penProfile };
  });
  assert(switched.ids.join("|") === "figma|illustrator|bezier-game", "Les profils Plume existants ne restent pas commutables");
  assert(switched.current === "affinity", "Le profil Affinity n’est plus actif");
  assert(errors.length === 0, errors.join("\n"));
  return switched;
}));

await check("Le dump de debug et les raccourcis n’interceptent pas un champ", async () => withContext({
  viewport: { width: 1440, height: 900 },
}, async (context) => {
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await page.goto(`${origin}/index.html?test=1&testState=clean&debug=1`, { waitUntil: "networkidle" });
  const dump = await page.evaluate(() => window.BezierLab.dump());
  assert(dump?.version && dump.levelId && dump.penProfile && Number.isInteger(dump.history?.undo), "dump() ne décrit pas l’état éditeur");
  assert(dump.lastError === null || typeof dump.lastError.message === "string", "dump() n’expose pas lastError");
  assert(Array.isArray(dump.features), "dump() n’expose pas les modules chargés");
  await showAdvancedTools(page);
  await page.evaluate(() => {
    const field = document.createElement("input");
    field.id = "debug-shortcut-probe";
    field.value = "abc";
    document.body.append(field);
    field.focus();
    field.setSelectionRange(3, 3);
  });
  const before = await page.evaluate(() => ({
    value: document.getElementById("debug-shortcut-probe").value,
    profile: window.BezierLab.getState().settings.penProfile,
    dialogs: {
      course: Boolean(document.getElementById("course-dialog")?.open),
      learning: Boolean(document.getElementById("learning-dialog")?.open),
    },
  }));
  await page.keyboard.press("c");
  await page.keyboard.press("j");
  await page.keyboard.press("1");
  const afterTyping = await page.evaluate(() => ({
    value: document.getElementById("debug-shortcut-probe").value,
    profile: window.BezierLab.getState().settings.penProfile,
    dialogs: {
      course: Boolean(document.getElementById("course-dialog")?.open),
      learning: Boolean(document.getElementById("learning-dialog")?.open),
    },
    focused: document.activeElement?.id,
  }));
  assert(afterTyping.value === `${before.value}cj1`, `Le champ a reçu ${afterTyping.value} au lieu de ${before.value}cj1`);
  assert(afterTyping.dialogs.course === false && afterTyping.dialogs.learning === false, "C ou J ouvrent un dialogue pendant la saisie");
  assert(afterTyping.focused === "debug-shortcut-probe", "Le focus quitte le champ pendant la saisie");
  const nested = await page.evaluate(() => {
    const wrap = document.createElement("div");
    wrap.contentEditable = "true";
    const inner = document.createElement("span");
    inner.id = "debug-shortcut-nested";
    inner.textContent = "x";
    wrap.append(inner);
    document.body.append(wrap);
    inner.dispatchEvent(new KeyboardEvent("keydown", { key: "c", bubbles: true, cancelable: true, composed: true }));
    const opened = Boolean(document.getElementById("course-dialog")?.open);
    wrap.remove();
    return opened;
  });
  assert(nested === false, "C ouvre le cours depuis un descendant contenteditable");
  await page.evaluate(() => {
    const button = document.createElement("button");
    button.id = "debug-shortcut-button";
    button.textContent = "Probe";
    const box = document.createElement("div");
    box.id = "debug-shortcut-textbox";
    box.setAttribute("role", "textbox");
    box.tabIndex = 0;
    document.body.append(button, box);
    button.focus();
  });
  await page.keyboard.press("c");
  await page.keyboard.press("j");
  await page.keyboard.press("l");
  const afterButton = await page.evaluate(() => ({
    course: Boolean(document.getElementById("course-dialog")?.open),
    learning: Boolean(document.getElementById("learning-dialog")?.open),
    academy: Boolean(document.getElementById("academy-dialog")?.open),
    focused: document.activeElement?.id,
  }));
  assert(afterButton.course === false && afterButton.learning === false && afterButton.academy === false, "C, J ou L ouvrent un dialogue depuis un bouton focalisé");
  assert(afterButton.focused === "debug-shortcut-button", "Le focus quitte le bouton pendant C/J/L");
  await page.evaluate(() => document.getElementById("debug-shortcut-textbox")?.focus());
  await page.keyboard.press("c");
  const afterTextbox = await page.evaluate(() => Boolean(document.getElementById("course-dialog")?.open));
  assert(afterTextbox === false, "C ouvre le cours depuis un role=textbox");
  const imeOpened = await page.evaluate(() => {
    const button = document.getElementById("debug-shortcut-button");
    button.focus();
    button.dispatchEvent(new KeyboardEvent("keydown", {
      key: "c",
      bubbles: true,
      cancelable: true,
      composed: true,
      isComposing: true,
    }));
    return Boolean(document.getElementById("course-dialog")?.open);
  });
  assert(imeOpened === false, "C ouvre le cours pendant une composition IME");
  await page.evaluate(() => {
    document.getElementById("debug-shortcut-probe")?.remove();
    document.getElementById("debug-shortcut-button")?.remove();
    document.getElementById("debug-shortcut-textbox")?.remove();
  });
  await page.locator("#game-stage").focus();
  await page.keyboard.press("Control+Alt+KeyD");
  const toast = await page.locator(".toast").filter({ hasText: "État de debug" }).count();
  assert(toast > 0, "Ctrl+Alt+D n’annonce pas le dump");
  assert(errors.length === 0, errors.join("\n"));
  return { levelId: dump.levelId, penProfile: dump.penProfile, typed: afterTyping.value };
}));

await check("Version autonome HTTP et file", async () => {
  const targets = [
    `${origin}/bezier-lab-standalone.html?test=1&testState=clean`,
    `${pathToFileURL(path.join(root, "bezier-lab-standalone.html")).href}?test=1&testState=clean`,
  ];
  const modes = ["precise", "auto", "economy"];
  const checked = [];
  for (const target of targets) {
    for (const mode of modes) {
      await withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
        const page = await context.newPage();
        const errors = collectRuntimeErrors(page);
        await page.goto(`${target}&quality=${mode}`, { waitUntil: "load" });
        const geometry = await page.evaluate(async (selectedMode) => {
          window.BezierLab.setPerformanceMode(selectedMode);
          const initiallyLoaded = window.BezierGeometry?.isLoaded?.();
          const client = window.BezierGeometry.createWorkerClient();
          let worker;
          try {
            worker = await client.request("ping", { value: "standalone" });
          } finally {
            client.close();
          }
          const loadedAfterWorker = window.BezierGeometry?.isLoaded?.();
          const engine = await window.BezierGeometry?.load?.();
          const square = engine.plineClosed([[0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0]]);
          return {
            mode: window.BezierLab.getState().settings.performanceMode,
            initiallyLoaded,
            loadedAfterWorker,
            worker,
            loaded: window.BezierGeometry.isLoaded(),
            version: engine.VERSION,
            area: square.area(),
          };
        }, mode);
        assert(geometry.mode === mode, `Le standalone ne conserve pas le mode ${mode}`);
        assert(!geometry.initiallyLoaded, "Cavalier est chargé avant sa première utilisation");
        assert(!geometry.loadedAfterWorker, "Le Worker a chargé Cavalier sur le thread principal");
        assert(geometry.worker?.value === "standalone" && geometry.worker?.version === "0.1.1", "Le Worker géométrique autonome ne répond pas");
        assert(geometry.loaded && geometry.version === "0.1.1" && geometry.area === 100, "Cavalier ne fonctionne pas dans le standalone");
        await page.keyboard.press("j");
        await page.locator("#learning-dialog").waitFor({ state: "visible" });
        assert(await page.evaluate(() => Boolean(window.BezierLab)), "BezierLab absent");
        assert(errors.length === 0, errors.join("\n"));
        checked.push({ protocol: target.startsWith("file:") ? "file" : "http", mode, geometry });
      });
    }
  }
  return checked;
});

await browser.close();
await new Promise((resolve) => server.close(resolve));

const failed = results.filter((result) => !result.passed);
console.log(JSON.stringify({
  passed: results.length - failed.length,
  failed: failed.length,
  durationMs: results.reduce((sum, result) => sum + result.durationMs, 0),
  results,
}, null, 2));
if (failed.length) process.exitCode = 1;
