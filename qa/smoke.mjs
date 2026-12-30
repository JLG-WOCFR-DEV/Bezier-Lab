import { access, mkdir, readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
import {
  runDemoViewChecks,
  runDrawingFeedbackChecks,
  runGlassContrastChecks,
  runPhoneLayoutChecks,
  runResultViewChecks,
} from "./learner-view.mjs";
import { runOneLessChecks } from "./one-less.mjs";
import {
  traceAcademySolution,
  runAcademyDrawingChecks,
  runAcademyGuidanceChecks,
  runAcademyFailureChecks,
  runAcademyPersistenceChecks,
  runPenPrecisionChecks,
} from "./academy-curriculum.mjs";
import { runSplashInteractionChecks } from "./splash-interaction.mjs";
import { runErgonomicsChecks } from "./ergonomics.mjs";
import { runFileHtmlChecks } from "./file-html.mjs";
import { checkLessonPresentation, traceLessonGestures, runGuidedLessonChecks } from "./tutorial-lessons.mjs";
import { runAcademyIntroductionChecks } from "./academy-introduction.mjs";

import { runLot2Checks } from "./lot2.mjs";
import {
  runDualChallengeChecks,
  runImportChecks,
  runLearningLabChecks,
  runPlayFlowChecks,
  runResumeChecks,
} from "./bug-hunt.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifactDirectory = path.join(root, "qa", "artifacts");
const qaInventory = JSON.parse(await readFile(path.join(root, "qa", "qa-inventory.json"), "utf8"));
const fast = process.argv.includes("--fast");
const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice(7);
const FAST_CHECKS = new Set([
  "Diagnostic : examiner et retoucher les courbes de la tentative",
  "Poire : placer cinq nœuds libres puis comparer leur position finale",
  "Illustrator : replacer une ancre avec Espace en une seule pose",
  "Figma : courber le lobe de la baleine à ancres fixes",
  "Sauge : prévisualiser un retrait et retrouver le contour en cinq nœuds",
  "Baleine : diagnostiquer le lobe et tracer avec ou sans Espace",
  "Retouche : corriger la vague puis retrouver le geste sur la baleine",
  "Suite Bézier : tracer, comparer et retoucher",
  "Campagne : record de nœuds, badge Par et bilan exportable",
  "Éditeur : geste interrompu au clavier et contours toujours modifiables",
  "Calque image : déposer, déplacer, décalquer et retirer sans perte",
  "Reprise : dernier niveau rouvert, onglets concurrents et export complet",
  "Import : unités, arcs compacts, cadre absent et budget saisi au clavier",
  "Défis 2 logiciels : cible dégagée, Échap et modes exclusifs",
  "Jeu : bilan refermable, solutions sur demande et page au repos",
  "Laboratoires : curseurs tenus, clavier, κ-Curve et questionnaire en pause",
  "Planche Academy : 52 contours autonomes en HTTP et file",
  "Jeu : filigranes, cartes et mode avancé explicite",
  "Suite navigateur intégrée",
  "HTML direct : suite complète, Worker différé, laboratoire et benchmark sans réseau",
  "Ergonomie : cadrage, navigation mobile et fin sans clavier en HTML direct",
  "Academy : interface stable, gestes cadrés et progression continue",
  "Plume précise : hitboxes, repères transparents et curseurs par profil",
  "Academy : vingt-huit silhouettes tracées à la plume et aides honnêtes",
  "Couverture Bezier Academy puis entrée dans l’atelier",
  "Flux éditeur, historique, score et modules différés",
  "Coaching après répétition d’un même écart",
  "Le profil Affinity expose Sharp, Smooth et Smart sans lissage inventé",
  "Académie vectorielle : intersections, booléens, offsets et recommandations",
  "Atelier : snapshot Worker immuable et mutations bloquées pendant le calcul",
  "Académie : réponse Worker obsolète ignorée et panneau verrouillé",
  "Échec de persistance signalé dans l’atelier",
  "Récupération IndexedDB après sauvegarde de secours",
  "Cours mobile sans contrôle tronqué",
  "Navigation clavier, noms accessibles et reflow 400 %",
  "Le dump de debug et les raccourcis n’interceptent pas un champ",
  "Version autonome HTTP et file",
]);
// `--jobs=3` répartit les scénarios entre processus indépendants ; `--shard=1/3` en exécute une part.
const jobs = Number(process.argv.find((arg) => arg.startsWith("--jobs="))?.slice(7)) || 1;
const [shardIndex, shardCount] = (process.argv.find((arg) => arg.startsWith("--shard="))?.slice(8) || "1/1")
  .split("/")
  .map(Number);
const SHARD_MARK = "@@smoke-shard@@";
let checkOrder = 0;

function report(results) {
  const failed = results.filter((result) => !result.passed);
  const summary = {
    passed: results.length - failed.length,
    failed: failed.length,
    durationMs: results.reduce((sum, result) => sum + result.durationMs, 0),
  };
  if (shardCount > 1) console.log(`${SHARD_MARK}${JSON.stringify(results)}`);
  else console.log(JSON.stringify({ ...summary, results }, null, 2));
  // Rappel après le JSON : un journal tronqué garde ainsi le nom de l’échec.
  if (shardCount === 1) failed.forEach((result) => console.error(`✗ ${result.name}: ${result.error}`));
  if (failed.length) process.exitCode = 1;
  if (fast || only || shardCount > 1) return;
  const actualNames = results.map((result) => result.name);
  if (JSON.stringify(actualNames) !== JSON.stringify(qaInventory.functionalScenarios)) {
    const missing = qaInventory.functionalScenarios.filter((name) => !actualNames.includes(name));
    const unexpected = actualNames.filter((name) => !qaInventory.functionalScenarios.includes(name));
    throw new Error(
      `Matrice fonctionnelle incomplète (absents: ${missing.join(", ") || "aucun"}; inattendus: ${unexpected.join(", ") || "aucun"}).`,
    );
  }
}

/** Chaque part a son navigateur, son serveur et ses contextes : les scénarios restent isolés. */
async function runInParallel() {
  const forwarded = process.argv.slice(2).filter((arg) => !arg.startsWith("--jobs="));
  const parts = await Promise.all(
    Array.from(
      { length: jobs },
      (_, index) =>
        new Promise((resolve, reject) => {
          const child = spawn(
            process.execPath,
            [fileURLToPath(import.meta.url), ...forwarded, `--shard=${index + 1}/${jobs}`],
            { cwd: root, stdio: ["ignore", "pipe", "inherit"] },
          );
          let results = null;
          createInterface({ input: child.stdout }).on("line", (line) => {
            if (line.startsWith(SHARD_MARK)) results = JSON.parse(line.slice(SHARD_MARK.length));
            else console.log(line);
          });
          child.once("error", reject);
          child.once("close", (code) =>
            results ? resolve(results) : reject(new Error(`La part ${index + 1} s’est arrêtée (code ${code}).`)),
          );
        }),
    ),
  );
  // Les parts sont servies à tour de rôle : on les réentrelace pour retrouver l’ordre de déclaration.
  const longest = Math.max(...parts.map((part) => part.length));
  report(
    Array.from({ length: longest }, (_, row) => parts.map((part) => part[row]))
      .flat()
      .filter(Boolean),
  );
}
const results = [];
let currentCheckName = "";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function check(name, callback) {
  if (only && !name.includes(only)) return;
  if (fast && !FAST_CHECKS.has(name)) return;
  const order = checkOrder++;
  if (order % shardCount !== shardIndex - 1) return;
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
    console.error(error.stack);
  }
}

if (jobs > 1 && shardCount === 1) {
  await runInParallel();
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
  return (
    String(name || "smoke")
      .normalize("NFKD")
      .replace(/[^\w.-]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "smoke"
  );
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

async function withContext(options, callback, engine = browser) {
  const context = await engine.newContext(options);
  context.setDefaultTimeout(15000);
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
      try {
        await context.tracing.stop();
      } catch {}
    }
    await context.close();
  }
}

function collectRuntimeErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => {
    const reason = request.failure()?.errorText || "requête échouée";
    // Annulée par la page elle-même (rechargement pendant un module différé) : ce n’est pas une panne.
    if (reason !== "net::ERR_ABORTED") errors.push(`${request.url()}: ${reason}`);
  });
  return errors;
}

async function showAdvancedTools(page) {
  if ((await page.locator("html").getAttribute("data-focus")) === "true") {
    const tools = page.locator("#focus-stage-button");
    await tools.click();
  }
  await page.evaluate(() => {
    window.__qaToolsCamera = null;
  });
  await page.waitForFunction(() => {
    const box = document.getElementById("game-stage").getAttribute("viewBox");
    const previous = window.__qaToolsCamera;
    if (!previous || previous.box !== box) {
      window.__qaToolsCamera = { box, since: performance.now() };
      return false;
    }
    return performance.now() - previous.since > 240;
  });
}

async function inspectStageFeedback(page) {
  return page.locator("#stage-feedback").evaluate((bubble) => {
    const rect = bubble.getBoundingClientRect();
    // Le parcours Academy fusionne le retour avec le compteur ; ailleurs il garde sa ligne.
    const laneElement =
      bubble.parentElement?.id === "stage-message-lane"
        ? bubble.parentElement
        : document.getElementById("stage-node-counter")?.parentElement;
    const lane = laneElement.getBoundingClientRect();
    const overlappingHandles = Array.from(document.querySelectorAll(".handle-hit,.handle-point,.anchor-hit"))
      .filter((element) => {
        const handle = element.getBoundingClientRect();
        return (
          rect.left < handle.right && rect.right > handle.left && rect.top < handle.bottom && rect.bottom > handle.top
        );
      })
      .map((element) => ({
        kind: element.getAttribute("class"),
        point: element.dataset.pointIndex,
        box: element.getBoundingClientRect().toJSON(),
      }));
    return {
      fixedLane: bubble.parentElement === laneElement && rect.top >= lane.top - 1 && rect.bottom <= lane.bottom + 1,
      overlapsHandle: overlappingHandles.length > 0,
      overlappingHandles,
      clipped: rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight,
    };
  });
}

await check("Illustrator : replacer une ancre avec Espace en une seule pose", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&testState=clean`, { waitUntil: "networkidle" });
    const state = () => page.evaluate(() => window.BezierLab.getState());
    const move = async (x, y) => {
      const screen = await page.locator("#game-stage").evaluate(
        (svg, xy) => {
          const p = new DOMPoint(...xy).matrixTransform(svg.getScreenCTM());
          return { x: p.x, y: p.y };
        },
        [x, y],
      );
      await page.mouse.move(screen.x, screen.y);
    };
    await page.evaluate(() => {
      window.BezierLab.setProfile("figma");
      window.BezierLab.setFreePlay(true);
    });
    await move(540, 350);
    await page.mouse.down();
    await page.mouse.up();
    const saved = await state();
    await page.locator("#stage-help-button").click();
    await page.locator("#space-exercise-button").click();
    await page.locator(".space-pose-guides circle").waitFor();
    await page.waitForFunction(() => window.BezierLab.getState().levelId === "cercle-equilibre");
    assert(saved.paths.length === 1, "Le dessin initial doit contenir une ancre");
    async function beginPose(x = 614) {
      await move(x, 350);
      await page.mouse.down();
      await move(x, 385);
    }
    await beginPose(690);
    await page.mouse.up();
    assert(
      !(await state()).practice.completed && !(await state()).paths.length,
      "Une pose directe sur la cible a été validée ou conservée",
    );

    await beginPose();
    await page.keyboard.down("Space");
    await move(690, 385);
    await page.keyboard.up("Space");
    await page.mouse.up();
    assert(!(await state()).practice.completed && !(await state()).paths.length, "La pose doit continuer après Espace");

    await beginPose();
    await page.keyboard.down("Space");
    await move(690, 385);
    await page.keyboard.up("Space");
    await move(690, 420);
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await page.mouse.up();
    assert(
      !(await state()).practice.completed && !(await state()).paths.length,
      "Une interruption doit annuler la pose",
    );

    await beginPose();
    const before = (await state()).paths[0].points[0];
    await page.keyboard.down("Space");
    await move(690, 385);
    const during = (await state()).paths[0].points[0];
    assert(
      Math.abs(during.x - 690) < 2 && Math.abs(during.y - 350) < 2,
      "Le premier déplacement avec Espace doit déplacer l’ancre",
    );
    for (const side of ["in", "out"]) {
      assert(
        Math.hypot(
          during[side].x - during.x - (before[side].x - before.x),
          during[side].y - during.y - (before[side].y - before.y),
        ) < 1,
        "Espace doit transporter la tangente intacte",
      );
    }
    await page.keyboard.up("Space");
    await move(690, 420);
    await page.mouse.up();
    assert((await state()).practice.completed, "Le geste complet doit réussir");
    assert(
      await page.getByRole("button", { name: "Essayer sur la baleine" }).isVisible(),
      "Le défi baleine doit suivre le geste réussi",
    );
    await page.locator("#practice-restart-button").click();
    assert(
      !(await state()).paths.length && !(await state()).practice.completed,
      "Recommencer doit remettre l’exercice à zéro",
    );
    assert(
      await page.getByRole("button", { name: "Essayer sur la baleine" }).isHidden(),
      "Le défi ne doit pas apparaître avant la réussite",
    );
    await beginPose();
    await page.keyboard.down("Space");
    await move(690, 385);
    await page.keyboard.up("Space");
    await move(690, 420);
    await page.mouse.up();
    await page.getByRole("button", { name: "Essayer sur la baleine" }).click();
    await page.getByRole("dialog", { name: "Un lobe à corriger" }).waitFor();
    await page.keyboard.press("Escape");
    const restored = await state();
    assert(
      restored.levelId === saved.levelId &&
        restored.settings.penProfile === saved.settings.penProfile &&
        JSON.stringify(restored.progress) === JSON.stringify(saved.progress) &&
        JSON.stringify(restored.paths) === JSON.stringify(saved.paths),
      "Le retour doit restaurer la session",
    );
    assert(restored.settings.freePlay, "Le mode libre doit être restauré");
    await page.locator("#game-stage").focus();
    await page.keyboard.press("Control+z");
    assert(!(await state()).paths.length, "L’historique du dessin initial doit être restauré");
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Poire : placer cinq nœuds libres puis comparer leur position finale", async () =>
  withContext({ viewport: { width: 1280, height: 900 }, hasTouch: true }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    const dialog = page.locator("#pear-dialog"),
      svg = dialog.locator("svg"),
      action = dialog.locator("[data-action]");
    const dots = svg.locator("[data-anchor]"),
      handles = svg.locator("[data-side]");
    // Commencer sur le flanc gauche, parcourir la poire en sens inverse et décaler le galbe.
    const solution = [
      [75, 235, 78, 186, 69, 333],
      [286, 251, 263, 341, 297, 208],
      [244, 148, 260, 176, 222, 112],
      [201, 74, 230, 48, 161, 49],
      [148, 121, 166, 76, 130, 166],
    ];
    const positions = (locator) =>
      locator.evaluateAll((els) => els.map((el) => [el.cx.baseVal.value, el.cy.baseVal.value]));
    async function screen(x, y) {
      return svg.evaluate(
        (el, xy) => {
          const p = new DOMPoint(...xy).matrixTransform(el.getScreenCTM());
          return [p.x, p.y];
        },
        [x, y],
      );
    }
    async function pull(dot, x, y) {
      const [[cx, cy]] = await positions(dot);
      await page.mouse.move(...(await screen(cx, cy)));
      await page.mouse.down();
      await page.mouse.move(...(await screen(x, y)), { steps: 3 });
      await page.mouse.up();
    }
    for (const offline of [false, true]) {
      if (offline) {
        await context.setOffline(true);
        await page.setViewportSize({ width: 390, height: 844 });
      }
      const url = offline ? pathToFileURL(path.join(root, "bezier-lab-standalone.html")).href : origin + "/index.html";
      await page.goto(url + "?testState=clean");
      const state = () =>
        page.evaluate(() => {
          const { paths, levelId, progress } = window.BezierLab.getState();
          return JSON.stringify({ paths, levelId, progress });
        });
      const before = await state();
      await page.locator("#stage-levels-button").click();
      await page.locator("#stage-track-select").selectOption("suite");
      await page.locator("#picker-pear-entry").click();
      assert(
        (await dots.count()) === 0 && (await handles.count()) === 0 && (await action.isDisabled()),
        "Le modèle doit commencer sans guide de placement",
      );
      await svg.press("ArrowLeft");
      await svg.press("Enter");
      assert((await dots.count()) === 1, "Pose au clavier absente");
      await dots.first().press("Delete");
      for (const [i, p] of solution.entries()) {
        const coords = await screen(p[0] + (i === 0 ? 16 : 1), p[1]);
        if (offline) await page.touchscreen.tap(...coords);
        else await page.mouse.click(...coords);
      }
      await dots.first().press("Shift+ArrowRight");
      const first = await positions(dots);
      await page.mouse.click(...(await screen(185, 195)));
      assert(
        (await dots.count()) === 5 && (await handles.count()) === 0 && (await action.isEnabled()),
        "La pose doit rester limitée à cinq ancres libres",
      );
      await action.click();
      await action.click();
      assert(
        (await dialog.getAttribute("data-phase")) === "trace",
        "Cinq points seuls ne suffisent pas à valider un mauvais flanc",
      );
      for (const [i, [x, y, ix, iy, ox, oy]] of solution.entries()) {
        const dot = dots.nth(i);
        await dot.focus();
        if (i === 0) {
          const old = await positions(handles);
          await pull(dot, x + 1, y);
          const moved = await positions(handles);
          assert(
            Math.abs(moved[0][0] - old[0][0] - (x + 1 - first[0][0])) < 2,
            "Déplacer une ancre doit transporter ses poignées",
          );
        }
        await dot.press("Enter");
        assert(
          await handles.first().evaluate((el) => el === document.activeElement),
          "La poignée doit être accessible au clavier",
        );
        await pull(handles.nth(0), ix + 1, iy);
        await pull(handles.nth(1), ox + 1, oy);
      }
      await action.click();
      assert(
        (await dialog.getAttribute("data-phase")) === "done",
        `Le contour décalé et parcouru en sens inverse doit réussir (${offline ? "file" : "HTTP"}) : ${await svg.locator(".retouche-line").getAttribute("d")}`,
      );
      assert(
        JSON.stringify(await positions(svg.locator(".pear-before circle"))) === JSON.stringify(first),
        "La comparaison doit conserver les positions choisies avant les poignées",
      );
      await dialog.getByRole("button", { name: "Recommencer" }).click();
      assert(
        (await dots.count()) === 0 && (await svg.locator(".pear-before circle").count()) === 0,
        "Le nouvel essai doit repartir de la silhouette seule",
      );
      await dialog.getByRole("button", { name: "Fermer l’exercice" }).click();
      assert((await state()) === before, "La poire a modifié le tracé ou la progression en cours");
    }
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Sauge : prévisualiser un retrait et retrouver le contour en cinq nœuds", async () =>
  withContext({ viewport: { width: 1280, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    for (const offline of [false, true]) {
      if (offline) {
        await context.setOffline(true);
        await page.setViewportSize({ width: 390, height: 844 });
      }
      const url = offline ? pathToFileURL(path.join(root, "bezier-lab-standalone.html")).href : origin + "/index.html";
      await page.goto(url + "?testState=clean");
      const state = () => page.evaluate(() => window.BezierLab.getState());
      const before = await state();
      await page.locator("#stage-levels-button").click();
      await page.locator("#stage-track-select").selectOption("suite");
      const entry = page.getByRole("button", { name: "Un nœud de trop · Feuille de sauge" });
      await entry.click();
      const dialog = page.getByRole("dialog", { name: "Un nœud de trop", exact: true });
      const svg = dialog.locator("svg"),
        line = svg.locator(".retouche-line"),
        preview = svg.locator(".sage-preview");
      const anchor = (index) => svg.locator(`[data-anchor="${index}"]`);
      const verify = dialog.getByRole("button", { name: "Vérifier" }),
        undo = dialog.getByRole("button", { name: "Annuler le retrait" });
      const compare = dialog.getByRole("button", { name: "Superposer le tracé à six nœuds" });
      const initial = await line.getAttribute("d");
      assert(
        (await svg.locator("[data-anchor]").count()) === 6 && (await verify.isHidden()),
        "La sauge doit commencer à six nœuds",
      );
      await anchor(3).hover();
      const tipPreview = await preview.getAttribute("d");
      assert(
        tipPreview && tipPreview !== initial && (await line.getAttribute("d")) === initial,
        "Le survol doit simuler le retrait de la pointe",
      );
      await anchor(3).press("Delete");
      assert((await line.getAttribute("d")) === tipPreview, "Le retrait doit correspondre à l’aperçu");
      await verify.click();
      assert(await compare.isHidden(), "Une feuille privée de sa pointe ne doit pas réussir");
      await undo.click();
      assert(
        (await line.getAttribute("d")) === initial && (await svg.locator("[data-anchor]").count()) === 6,
        "Annuler doit rendre le tracé à six nœuds",
      );
      await anchor(2).focus();
      const edgePreview = await preview.getAttribute("d");
      assert(
        edgePreview && edgePreview !== tipPreview && (await line.getAttribute("d")) === initial,
        "L’aperçu clavier doit suivre le nœud ciblé",
      );
      await anchor(2).press("Enter");
      await dialog.getByRole("button", { name: "Retirer ce nœud" }).press("Enter");
      assert(
        (await line.getAttribute("d")) === edgePreview && (await svg.locator("[data-anchor]").count()) === 5,
        "La sélection doit retirer un seul nœud",
      );
      await verify.click();
      assert(await compare.isHidden(), "Atteindre le budget avec un méplat ne suffit pas");
      const handle = svg.locator('[data-side="out"]');
      if (offline) {
        await handle.press("Shift+ArrowRight");
        await handle.press("Shift+ArrowRight");
        for (let i = 0; i < 3; i++) await handle.press("ArrowRight");
        for (let i = 0; i < 4; i++) await handle.press("Shift+ArrowUp");
      } else {
        const end = await svg.evaluate((el) => {
          const p = new DOMPoint(441, 170).matrixTransform(el.getScreenCTM());
          return [p.x, p.y];
        });
        await handle.hover();
        await page.mouse.down();
        await page.mouse.move(...end, { steps: 4 });
        await page.mouse.up();
      }
      await verify.click();
      await compare.click();
      assert(
        (await svg.locator(".sage-before").getAttribute("d")) === initial &&
          (await svg.locator(".retouche-reference circle").count()) === 6,
        "La comparaison doit montrer le tracé initial et ses six ancres",
      );
      assert(
        (await line.getAttribute("d")) !== (await svg.locator(".retouche-target").getAttribute("d")),
        "Une géométrie proche doit réussir sans recopier la solution",
      );
      await dialog.getByRole("button", { name: "Où poser les nœuds ? · Poire" }).click();
      const pear = page.getByRole("dialog", { name: "Où poser les nœuds ?" });
      await pear.waitFor({ state: "visible" });
      assert(await dialog.isHidden(), "La sauge réussie doit mener directement à la poire");
      await pear.getByRole("button", { name: "Fermer l’exercice" }).click();
      const after = await state();
      assert(
        before.levelId === after.levelId &&
          JSON.stringify(before.paths) === JSON.stringify(after.paths) &&
          JSON.stringify(before.progress) === JSON.stringify(after.progress),
        "La retouche doit préserver la tentative en cours",
      );
    }
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Baleine : diagnostiquer le lobe et tracer avec ou sans Espace", async () =>
  withContext({ viewport: { width: 1280, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
    const dialog = page.getByRole("dialog", { name: "Un lobe à corriger" });
    const svg = dialog.locator("svg"),
      check = dialog.getByRole("button", { name: "Vérifier" });
    const compare = dialog.getByRole("button", { name: "Superposer les tracés" });
    const next = dialog.locator("[data-next]");
    async function move(x, y) {
      const coords = await svg.evaluate(
        (el, xy) => {
          const p = new DOMPoint(...xy).matrixTransform(el.getScreenCTM());
          return [p.x, p.y];
        },
        [x, y],
      );
      await page.mouse.move(...coords);
    }
    async function pose(x, y, handleX, handleY) {
      await move(x, y);
      await page.mouse.down();
      await move(handleX, handleY);
      await page.mouse.up();
    }
    for (const input of ["direct", "space", "keyboard"]) {
      if (input === "keyboard") {
        await page.setViewportSize({ width: 390, height: 844 });
        await context.setOffline(true);
        await page.goto(pathToFileURL(path.join(root, "bezier-lab-standalone.html")).href + "?testState=clean");
      }
      await page.evaluate(async () => (await window.BezierFeatures.load("retouche")).openWhaleChallenge());
      assert(
        (await compare.isDisabled()) && (await check.isDisabled()),
        "La comparaison doit attendre le premier essai",
      );
      assert(!(await dialog.locator("details").evaluate((el) => el.open)), "L’indice doit rester facultatif");
      await dialog.getByText("Indice", { exact: true }).click();
      assert(await dialog.getByText("Le sommet est-il au bon endroit ?").isVisible(), "Indice de lecture absent");
      await dialog.locator('[data-anchor="2"]').press("ArrowLeft");
      await check.click();
      assert(await next.isHidden(), "Déplacer uniquement la pointe doit laisser le bord trop plat");
      await dialog.locator('[data-anchor="2"]').press("ArrowRight");
      await compare.click();
      assert((await svg.locator(".retouche-overlay").count()) === 1, "Superposition absente");
      const handle = svg.locator('[data-side="out"]');
      await handle.hover();
      await page.mouse.down();
      await move(806, 335);
      await page.mouse.up();
      await check.click();
      await next.click();
      assert((await check.isDisabled()) && (await compare.isDisabled()), "Le deuxième essai doit être indépendant");
      const initial = await svg.locator(".retouche-line").getAttribute("d");
      await move(178, 194);
      await page.mouse.down();
      await move(191, 290);
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await page.mouse.up();
      assert(
        (await svg.locator(".retouche-line").getAttribute("d")) === initial && (await check.isDisabled()),
        "Une pose interrompue doit revenir au dessin précédent",
      );
      await pose(228, 218, 249, 369);
      await check.click();
      assert(await next.isHidden(), "Une pointe décalée a validé le défi");
      await pose(173, 184, 174, 194);
      await check.click();
      assert(await next.isHidden(), "Un bord plat a validé le défi");
      if (input === "space") {
        await move(215, 206);
        await page.mouse.down();
        await move(226, 297);
        await page.keyboard.down("Space");
        await move(184, 275);
        await page.keyboard.up("Space");
        await move(194, 335);
        await page.mouse.up();
      } else if (input === "keyboard") {
        await svg.locator('[data-anchor="5"]').press("Enter");
        const grip = svg.getByRole("button", { name: "Poignée du bord inférieur" });
        for (let i = 0; i < 9; i++) await grip.press("Shift+ArrowDown");
        await grip.press("ArrowDown");
        await grip.press("ArrowDown");
        await grip.press("Shift+ArrowRight");
        await grip.press("ArrowRight");
        await grip.press("ArrowRight");
      } else await pose(173, 184, 194, 335);
      await check.click();
      if (input === "direct") {
        await dialog.getByRole("button", { name: "Un nœud de trop · Feuille de sauge" }).click();
        const sage = page.getByRole("dialog", { name: "Un nœud de trop", exact: true });
        await sage.waitFor();
        assert(
          (await sage.locator("[data-anchor]").count()) === 6,
          "Le lien de la baleine doit ouvrir la sauge à six nœuds",
        );
        await page.keyboard.press("Escape");
      } else await next.click();
      assert(await dialog.isHidden(), "Le retour depuis la baleine doit fermer le défi");
    }
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Figma : courber le lobe de la baleine à ancres fixes", async () =>
  withContext({ viewport: { width: 1280, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    const dialog = page.getByRole("dialog", { name: "Un lobe à corriger" });
    const svg = dialog.locator("svg");
    const check = dialog.locator("[data-check]"),
      next = dialog.locator("[data-next]");
    const tryBend = dialog.getByRole("button", { name: "Essayer le Bend Tool de Figma" });
    const curve = dialog.locator(".retouche-line");
    async function move(x, y) {
      const screen = await svg.evaluate(
        (el, xy) => {
          const p = new DOMPoint(...xy).matrixTransform(el.getScreenCTM());
          return [p.x, p.y];
        },
        [x, y],
      );
      await page.mouse.move(...screen, { steps: 4 });
    }
    for (const keyboard of [false, true]) {
      if (keyboard) {
        await page.setViewportSize({ width: 390, height: 844 });
        await context.setOffline(true);
      }
      const url = keyboard ? pathToFileURL(path.join(root, "bezier-lab-standalone.html")).href : `${origin}/index.html`;
      await page.goto(url + "?testState=clean");
      await page.evaluate(async () => (await window.BezierFeatures.load("retouche")).openWhaleChallenge());
      const initial = await curve.getAttribute("d");
      assert(await tryBend.isHidden(), "La comparaison exige un premier tracé Illustrator");
      await svg.locator('[data-anchor="2"]').press("Enter");
      const handle = svg.locator('[data-side="out"]');
      for (let i = 0; i < 8; i++) await handle.press("Shift+ArrowDown");
      await handle.press("Shift+ArrowLeft");
      await check.click();
      const illustrator = await curve.getAttribute("d");
      // Couvrir les deux entrées : immédiatement après le lobe droit et après le gauche.
      if (keyboard) {
        await next.click();
        const tip = svg.locator('[data-anchor="5"]');
        for (let i = 0; i < 4; i++) await tip.press("Shift+ArrowLeft");
        await tip.press("Shift+ArrowUp");
        await tip.press("Shift+ArrowUp");
        await check.click();
      }
      await tryBend.click();
      const edge = svg.locator(".bend-hit");
      const overlay = dialog.getByRole("button", { name: "Voir mon tracé Illustrator" });
      const controls = () =>
        svg.locator(".bend-guides g").evaluateAll((groups) =>
          groups.map((g) => ({
            anchor: g.getAttribute("transform"),
            handle: g.querySelector("line").getAttribute("x2") + "," + g.querySelector("line").getAttribute("y2"),
          })),
        );
      const before = await controls();
      assert(
        (await curve.getAttribute("d")) === initial && (await check.isDisabled()) && (await overlay.isDisabled()),
        "Figma doit reprendre le même défaut sans révéler la correction",
      );
      const [x, y] = await svg.locator(".bend-grip").evaluate((el) => [+el.getAttribute("cx"), +el.getAttribute("cy")]);
      await move(x, y);
      await page.mouse.down();
      await page.mouse.up();
      assert(await check.isDisabled(), "Un clic seul a compté comme une courbure");
      await move(x, y);
      await page.mouse.down();
      await move(x - 20, y - 18);
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await page.mouse.up();
      assert(
        (await curve.getAttribute("d")) === initial && (await check.isDisabled()),
        "Une courbure interrompue doit être annulée",
      );
      await edge.press("ArrowLeft");
      await check.click();
      assert(await next.isHidden(), "Un geste dans le mauvais sens a suffi à valider");
      await overlay.click();
      const compared = await svg.locator(".retouche-overlay").getAttribute("d");
      assert(
        illustrator.includes(compared.slice(compared.indexOf("C "))),
        "La superposition doit reprendre le segment réellement corrigé avec Illustrator",
      );
      await edge.press("ArrowRight");
      if (keyboard) {
        await edge.press("Shift+ArrowRight");
        for (let i = 0; i < 3; i++) await edge.press("ArrowRight");
        await edge.press("Shift+ArrowDown");
      } else {
        await move(x, y);
        await page.mouse.down();
        await move(x + 24, y + 15);
        await page.mouse.up();
      }
      const after = await controls();
      assert(
        after.every((value, i) => value.anchor === before[i].anchor && value.handle !== before[i].handle),
        "Le Bend doit agir sur les deux poignées en gardant les deux ancres fixes",
      );
      await check.click();
      assert(await next.isVisible(), "Le segment qui épouse la cible doit réussir");
      await next.click();
      if (keyboard) assert(await dialog.isHidden(), "Le retour depuis le deuxième lobe doit fermer le défi");
      else {
        assert(
          (await svg.locator('[data-anchor="5"]').count()) === 1 && (await check.isDisabled()),
          "Le parcours doit reprendre au lobe gauche",
        );
        assert(
          (await curve.getAttribute("d")).includes(compared.slice(compared.indexOf("C "))),
          "Le lobe gauche doit reprendre le dessin Illustrator du joueur",
        );
        await page.keyboard.press("Escape");
      }
    }
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Retouche : corriger la vague puis retrouver le geste sur la baleine", async () =>
  withContext({ viewport: { width: 1280, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
    const level = await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.loadLevel("vague-s");
      return window.BezierLab.getCurrentLevel();
    });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await traceAcademySolution(page, level);
    const entry = page.locator("#stage-result-retouche");
    await entry.waitFor({ state: "visible" });
    const saved = await page.evaluate(() => window.BezierLab.getState());
    await entry.click();
    const dialog = page.locator("#retouche-dialog");
    const compare = dialog.locator("[data-compare]");
    const check = dialog.locator("[data-check]");
    const next = dialog.locator("[data-next]");
    const handle = dialog.locator('[data-side="out"]');
    async function dragTo(x, y) {
      const end = await dialog.locator("svg").evaluate(
        (svg, pos) => {
          const p = new DOMPoint(...pos).matrixTransform(svg.getScreenCTM());
          return { x: p.x, y: p.y };
        },
        [x, y],
      );
      await handle.hover();
      await page.mouse.down();
      await page.mouse.move(end.x, end.y, { steps: 5 });
      await page.mouse.up();
    }
    assert(
      (await compare.isDisabled()) && (await check.isDisabled()),
      "L’exercice révèle la comparaison avant le premier geste",
    );
    await handle.press("ArrowRight");
    await check.click();
    assert(await next.isHidden(), "Un déplacement minime valide la vague");
    await compare.click();
    assert((await dialog.locator(".retouche-reference line").count()) > 0, "Poignées de référence absentes");
    await dragTo(251, 181);
    await check.click();
    await next.click();
    assert((await dialog.locator("h2").textContent()) === "Queue de baleine", "Transfert absent");
    assert(
      (await dialog.locator("[data-side]").count()) === 0 && (await compare.isDisabled()),
      "La baleine désigne sa poignée",
    );
    await dialog.locator('[data-anchor="2"]').press("Enter");
    await dragTo(811, 315);
    await check.click();
    await next.click();
    assert(await dialog.isHidden(), "Le retour au résultat a échoué");
    const after = await page.evaluate(() => window.BezierLab.getState());
    assert(
      after.levelId === saved.levelId &&
        JSON.stringify(after.paths) === JSON.stringify(saved.paths) &&
        JSON.stringify(after.progress) === JSON.stringify(saved.progress),
      "La retouche a altéré la tentative du joueur",
    );
    await entry.click();
    await page.keyboard.press("Escape");
    assert(
      (await dialog.isHidden()) && (await entry.evaluate((b) => document.activeElement === b)),
      "Échap ne rend pas le focus à la fiche",
    );
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Suite Bézier : tracer, comparer et retoucher", async () =>
  withContext({ viewport: { width: 1440, height: 1000 } }, async (context) => {
    const page = await context.newPage();
    await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("suite");
    });
    const scores = [];
    for (const id of ["suite-croissant-lune", "suite-baleine"]) {
      await page.locator("#stage-levels-button").click();
      await page.locator("#stage-track-select").selectOption("academy");
      assert((await page.locator("#stage-level-select option").count()) === 28, "Le tiroir doit afficher Academy");
      await page.locator("#stage-track-select").selectOption("suite");
      await page.locator(`button[data-level-id="${id}"].stage-level-thumb`).click();
      await page.waitForFunction((id) => window.BezierLab.getState().levelId === id, id);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const level = await page.evaluate(() => window.BezierLab.getCurrentLevel());
      await traceAcademySolution(page, level);
      await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
      const first = await page.evaluate(() => window.BezierLab.getState());
      assert(
        first.lastScore.final >= 85 && first.lastScore.nodes === level.idealNodes,
        JSON.stringify(first.lastScore),
      );
      scores.push({ id, score: first.lastScore.final, nodes: first.lastScore.nodes });
      if (id === "suite-baleine") {
        await page.getByRole("button", { name: "Un lobe à corriger" }).click();
        const exercise = page.locator("#retouche-dialog");
        assert(
          (await exercise.locator("h2").textContent()) === "Un lobe à corriger",
          "La fiche doit ouvrir le défi sur les deux lobes",
        );
        assert((await exercise.locator("[data-side]").count()) === 0, "Le transfert révèle la poignée à choisir");
        await page.keyboard.press("Escape");
      }
      const compare = page.locator("#stage-result-compare");
      await compare.focus();
      await page.keyboard.down("Space");
      assert(
        (await compare.getAttribute("aria-pressed")) === "true",
        "La solution doit apparaître pendant la comparaison",
      );
      await page.keyboard.up("Space");
      await page.locator("#stage-result-edit").click();
      const edited = await page.evaluate(() => window.BezierLab.getState());
      assert(
        JSON.stringify(first.paths) === JSON.stringify(edited.paths) && edited.lastScore === null,
        "La retouche doit conserver les courbes et rouvrir la validation",
      );
      assert(
        edited.settings.penProfile === "illustrator" && (await page.locator("#game-stage.is-edit-mode").count()),
        "Les poignées doivent être éditables",
      );
      await page.locator("#stage-finish-button").click();
      await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
      await page.locator("#stage-result-edit").click();
      await page.evaluate(() => window.BezierLab.setAdvancedMode(false));
    }
    return scores;
  }),
);

await check("Diagnostic : examiner et retoucher les courbes de la tentative", async () =>
  withContext({ viewport: { width: 1280, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    for (const offline of [false, true]) {
      if (offline) {
        await context.setOffline(true);
        await page.setViewportSize({ width: 390, height: 844 });
      }
      const url = offline ? pathToFileURL(path.join(root, "bezier-lab-standalone.html")).href : origin + "/index.html";
      await page.goto(url + "?testState=clean");
      await page.evaluate(async () => {
        await window.BezierFeatures.load("curriculum");
        window.BezierLab.setLevelTrack("suite");
        window.BezierLab.loadLevel("suite-feuille");
      });
      const level = await page.evaluate(() => window.BezierLab.getCurrentLevel());
      await traceAcademySolution(page, level);
      const entry = page.getByRole("button", { name: "Examiner mon tracé" });
      await entry.waitFor();
      assert(
        await page.evaluate(() => !window.BezierTraceReview),
        "Le diagnostic doit être différé jusqu’à sa première ouverture",
      );
      const state = () =>
        page.evaluate(() => {
          const { paths, progress, lastScore } = window.BezierLab.getState();
          return { paths, progress, score: lastScore?.final };
        });
      const before = await state();
      await entry.click();
      const panel = page.getByRole("region", { name: "Diagnostic de votre tracé" });
      await panel.waitFor();
      const comb = panel.getByRole("button", { name: "Peigne de courbure" });
      await comb.click();
      assert(
        (await page.locator("#trace-review-layer .review-comb").getAttribute("d")).includes("l"),
        "Le peigne doit porter sur les courbes du joueur",
      );
      const next = panel.getByRole("button", { name: "Observation suivante" });
      if (await next.isVisible()) {
        const first = await panel.locator("p").textContent();
        await next.click();
        assert((await panel.locator("p").textContent()) !== first, "Le repère ne change pas");
      }
      const geometry = await page.evaluate(() => {
        const analyze = (points) =>
          window.BezierTraceReview.analyze([{ points, closed: false }]).findings.map((f) => f.type);
        const straight = [
          { x: 0, y: 0 },
          { x: 40, y: 0 },
          { x: 100, y: 0 },
        ];
        const kink = [
          { x: 0, y: 0 },
          { x: 50, y: 10, in: { x: 40, y: 10 }, out: { x: 60, y: 12 } },
          { x: 100, y: 20 },
        ];
        const curve = [
          { x: 0, y: 0, out: { x: 80, y: -25 } },
          { x: 110, y: 95, in: { x: 90, y: 90 } },
        ];
        const rounded = [
          { x: -100, y: 30, out: { x: -60, y: 20 } },
          { x: 0, y: 0, in: { x: -40, y: 12.5 }, out: { x: 80, y: -25 } },
          curve[1],
        ];
        const quadratic = {
          points: [
            { x: 0, y: 0, out: { x: 40, y: 50 } },
            { x: 80, y: 0, in: { x: 40, y: 50 } },
          ],
          segmentKinds: ["quadratic"],
        };
        return {
          line: analyze(straight),
          kink: analyze(kink),
          curve: analyze(curve),
          rounded: analyze(rounded),
          corner: analyze([
            { x: 0, y: 0 },
            { x: 0, y: 50 },
            { x: 50, y: 50 },
          ]),
          elevated: window.BezierTraceReview.analyze([quadratic]).curves[0].curve[1].y,
        };
      });
      assert(
        geometry.line.includes("redundant") &&
          geometry.kink.includes("kink") &&
          geometry.curve.includes("handle") &&
          !geometry.curve.includes("extremum") &&
          geometry.rounded.includes("extremum") &&
          !geometry.corner.length &&
          Math.abs(geometry.elevated - 100 / 3) < 0.001,
        "Diagnostic géométrique inattendu " + JSON.stringify(geometry),
      );
      await panel.getByRole("button", { name: "Retour au résultat" }).click();
      assert(
        JSON.stringify(await state()) === JSON.stringify(before) &&
          (await page.locator("#trace-review-layer > *").count()) === 0,
        "L’examen doit conserver score, progression et tracé",
      );
      await entry.click();
      await panel.locator("strong").press("Enter");
      await panel.locator("strong").press("Escape");
      assert(
        (await entry.evaluate((el) => el === document.activeElement)) && (await panel.isHidden()),
        "Échap doit rendre le résultat et son focus",
      );
      await entry.click();
      await panel.getByRole("button", { name: "Retoucher", exact: true }).click();
      const after = await state();
      assert(
        JSON.stringify(after.paths) === JSON.stringify(before.paths) && !after.score && (await panel.isHidden()),
        "La retouche doit rouvrir le dessin examiné",
      );
    }
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Campagne : record de nœuds, badge Par et bilan exportable", async () =>
  withContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
    const codec = await page.evaluate(() => {
      const decoded = window.BezierStateCodecs.decodeProgress({
        version: window.BezierStateCodecs.PROGRESS_VERSION,
        levels: {
          "suite-baleine": {
            completed: true,
            bestNodes: 6,
            bestPath: "M 1 2 C 3 4 5 6 7 8 Z",
            bestPathScore: 91,
            bestRevision: 2,
          },
          "suite-feuille": { completed: true, bestNodes: "x", bestPath: 'M 0 0"/><script>alert(1)</script>' },
        },
      });
      return { kept: decoded.levels["suite-baleine"], dropped: decoded.levels["suite-feuille"] };
    });
    assert(
      codec.kept.bestNodes === 6 &&
        codec.kept.bestPath.startsWith("M 1 2") &&
        codec.kept.bestPathScore === 91 &&
        codec.kept.bestRevision === 2,
      `Record valide perdu : ${JSON.stringify(codec)}`,
    );
    assert(
      !("bestPath" in codec.dropped) && !("bestNodes" in codec.dropped),
      `Record invalide conservé : ${JSON.stringify(codec)}`,
    );
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("suite");
    });
    const id = "suite-croissant-lune";
    await page.locator("#stage-levels-button").click();
    await page.locator("#stage-track-select").selectOption("suite");
    const thumb = page.locator(`button[data-level-id="${id}"].stage-level-thumb`);
    assert(!(await thumb.locator(".stage-level-badge").count()), "Un niveau à faire porte déjà un badge");
    await thumb.click();
    await page.waitForFunction((id) => window.BezierLab.getState().levelId === id, id);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const level = await page.evaluate(() => window.BezierLab.getCurrentLevel());
    await traceAcademySolution(page, level);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    const entry = await page.evaluate((id) => window.BezierLab.getState().progress.levels[id], id);
    assert(
      entry.completed && entry.bestNodes === level.idealNodes && /^M [0-9.-]+ [0-9.-]+ C /.test(entry.bestPath || ""),
      `Record absent : ${JSON.stringify(entry)}`,
    );
    await page.locator("#stage-result-next").click();
    await page.waitForFunction((id) => window.BezierLab.getState().levelId !== id, id);
    await page.locator("#stage-levels-button").click();
    await page.locator("#stage-track-select").selectOption("suite");
    assert(
      (await thumb.evaluate((el) => el.classList.contains("is-par"))) &&
        (await thumb.locator(".stage-level-badge").textContent()) === "★",
      "Badge Par absent du tiroir",
    );
    assert((await thumb.getAttribute("aria-label")).includes("par atteint"), "Badge Par non annoncé");
    await page.locator("#stage-level-campaign").click();
    const dialog = page.locator("#campaign-dialog");
    await dialog.waitFor({ state: "visible" });
    assert(
      (await dialog.locator("#campaign-title").textContent()) === "Suite Bézier",
      "Le bilan n’ouvre pas le parcours du tiroir",
    );
    const total = await page.evaluate(() => window.BEZIER_LEVEL_TRACKS.suite.levels.length);
    const stats = await dialog.locator("#campaign-stats dd").allTextContents();
    assert(
      stats[0] === `1 / ${total}` &&
        stats[1] === `${level.idealNodes} · par ${level.idealNodes} (0)` &&
        stats[2] === "1 ★",
      `Statistiques fausses : ${stats}`,
    );
    const plate = dialog.locator(`.campaign-plate[data-level-id="${id}"]`);
    assert(
      (await plate.evaluate((el) => el.classList.contains("is-par"))) &&
        (await plate.locator(".campaign-user").count()) === 1,
      "La planche n’affiche pas le tracé validé",
    );
    assert(
      (await dialog.locator(".campaign-plate.is-todo").count()) === total - 1,
      "Les formes restantes ne sont pas marquées à faire",
    );
    const [download] = await Promise.all([page.waitForEvent("download"), dialog.locator("#campaign-export").click()]);
    assert(download.suggestedFilename() === "bezier-suite-bilan.svg", download.suggestedFilename());
    const poster = await readFile(await download.path(), "utf8");
    const parsed = await page.evaluate((markup) => {
      const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
      return {
        error: Boolean(doc.querySelector("parsererror")),
        plates: doc.documentElement.querySelectorAll(":scope > svg").length,
        user: doc.querySelectorAll("path[stroke='#15171a']").length,
      };
    }, poster);
    assert(
      !parsed.error && parsed.plates === total && parsed.user === 1,
      `Planche SVG invalide : ${JSON.stringify(parsed)}`,
    );
    await dialog.locator('.campaign-tab[aria-selected="true"]').press("ArrowRight");
    assert(
      (await dialog.locator("#campaign-title").textContent()) !== "Suite Bézier",
      "Les onglets ne changent pas de parcours au clavier",
    );
    await dialog.locator('.campaign-tab[data-track-id="suite"]').click();
    await plate.click();
    assert(await dialog.isHidden(), "Ouvrir une forme doit fermer le bilan");
    await page.waitForFunction((id) => window.BezierLab.getState().levelId === id, id);
    assert(!errors.length, errors.join("\n"));
    return { total, nodes: entry.bestNodes, posterBytes: poster.length };
  }),
);

await check("Éditeur : geste interrompu au clavier et contours toujours modifiables", async () =>
  withContext({ viewport: { width: 1280, height: 860 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await window.BezierFeatures.load("curriculum");
      window.BezierLab.setLevelTrack("suite");
      window.BezierLab.setAdvancedMode(true);
      window.BezierLab.setProfile("illustrator");
      window.BezierLab.loadLevel("suite-tasse");
    });
    await page.waitForTimeout(350);
    const click = async (x, y) => {
      const p = await page.evaluate(
        ([x, y]) => {
          const q = new DOMPoint(x, y).matrixTransform(document.getElementById("game-stage").getScreenCTM());
          return [q.x, q.y];
        },
        [x, y],
      );
      await page.mouse.move(...p);
      await page.mouse.down();
      return p;
    };
    const paths = () => page.evaluate(() => window.BezierLab.getState().paths);
    const pose = async (x, y) => {
      await click(x, y);
      await page.mouse.up();
    };
    await pose(300, 250);
    await pose(560, 250);
    const before = JSON.stringify(await paths());
    for (const key of ["Delete", "Escape", "Enter", "Control+x"]) {
      const [x, y] = await click(560, 460);
      await page.mouse.move(x + 60, y + 20, { steps: 3 });
      await page.keyboard.press(key);
      await page.mouse.move(x + 90, y + 40, { steps: 2 });
      await page.mouse.up();
      assert((await paths())[0].points.length === 3, `${key} agit pendant la pose d’un nœud`);
      await page.keyboard.press("Control+z");
      assert(JSON.stringify(await paths()) === before, `${key} : la pose interrompue demande plus d’une annulation`);
    }
    // Contour fini d’une forme composée : invisible pendant la pose, saisissable en sélection.
    await page.keyboard.press("Escape");
    const anchors = page.locator("#anchors-layer .anchor-hit");
    assert((await anchors.count()) === 0, "Le contour fini encombre la pose du suivant");
    await pose(700, 420);
    await page.keyboard.press("v");
    assert((await anchors.count()) === 3, "Un point posé reste insaisissable en sélection");
    // Réduire le contour fini à un point ne doit pas laisser un reste impossible à terminer.
    await pose(300, 250);
    await page.keyboard.press("Delete");
    const state = await page.evaluate(() => window.BezierLab.getState());
    assert(
      state.paths.length === 1 && state.activePathIndex === 0 && !state.paths[0].finished,
      `Contour orphelin : ${JSON.stringify([state.activePathIndex, state.paths.map((p) => p.points.length)])}`,
    );
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Calque image : déposer, déplacer, décalquer et retirer sans perte", async () =>
  withContext({ viewport: { width: 1280, height: 860 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html`, { waitUntil: "networkidle" });
    await page.locator("#intro-game").click();
    await page.locator("#intro-game").waitFor({ state: "hidden" });
    const drop = (name, type, body) =>
      page.locator("#game-stage").evaluate(
        (stage, [name, type, body]) => {
          const data = new DataTransfer();
          data.items.add(new File([body], name, { type }));
          const over = new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: data });
          stage.dispatchEvent(over);
          const cue = getComputedStyle(document.getElementById("stage-frame"), "::after").content;
          const event = new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data });
          stage.dispatchEvent(event);
          return { cue, kept: event.defaultPrevented };
        },
        [name, type, body],
      );
    const layer = () => page.evaluate(() => window.BezierReferenceLayer?.getState() || null);
    const other = await drop("notes.txt", "text/plain", "x");
    assert(other.kept && other.cue.includes("Déposez"), `Dépôt étranger : ${JSON.stringify(other)}`);
    await drop("abime.png", "image/png", "pas une image");
    await page.waitForFunction(() => window.BezierReferenceLayer);
    await page.waitForTimeout(150);
    assert(!(await layer()).hasImage, "Un fichier illisible remplace la cible");
    const drawing =
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="280"><circle cx="200" cy="140" r="90" fill="tomato"/></svg>';
    await drop("croquis.svg", "image/svg+xml", drawing);
    await page.waitForFunction(() => window.BezierReferenceLayer.getState().hasImage);
    await page.locator("#reference-move").click();
    const image = page.locator("#reference-image-node");
    const x0 = Number(await image.getAttribute("x"));
    const box = await page.locator("#game-stage").boundingBox();
    const [cx, cy] = [box.x + box.width / 2 - 120, box.y + box.height / 2];
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 80, cy, { steps: 4 });
    await page.mouse.up();
    assert(Number(await image.getAttribute("x")) > x0 + 40, "L’image ne suit pas le pointeur");
    assert(
      (await page.evaluate(() => window.BezierLab.getState().paths.length)) === 0,
      "Déplacer l’image pose un nœud",
    );
    await page.keyboard.press("Escape");
    for (const [dx, dy] of [
      [-60, -60],
      [60, -60],
      [60, 60],
    ])
      await page.mouse.click(cx + dx, cy + dy);
    const trace = await page.evaluate(() => JSON.stringify(window.BezierLab.getState().paths));
    assert(JSON.parse(trace)[0]?.points.length === 3, "Le décalque ne pose pas librement ses nœuds");
    await page.locator("#reference-clear-button").click();
    assert(
      (await page.evaluate(() => JSON.stringify(window.BezierLab.getState().paths))) === trace,
      "Retirer l’image efface le décalque",
    );
    assert((await page.locator("#target-layer.is-reference-hidden").count()) === 0, "La cible reste masquée");
    await page.reload({ waitUntil: "networkidle" });
    const settings = await page.evaluate(() => window.BezierLab.getState().settings);
    assert(
      !settings.freePlay && !(await page.evaluate(() => window.BezierLab.isAdvancedMode())),
      "Le mode emprunté pour décalquer survit au rechargement",
    );
    assert(!errors.length, errors.join("\n"));
  }),
);

await check("Planche Academy : 52 contours autonomes en HTTP et file", async () =>
  withContext({ viewport: { width: 1600, height: 1000 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    const inspect = async () => {
      assert((await page.locator("article").count()) === 52, "La planche perd un niveau");
      assert(
        (await page.locator(".large").count()) === 52 && (await page.locator(".small").count()) === 52,
        "Les deux tailles ne couvrent pas tous les niveaux",
      );
      const contours = await page.locator(".contour").evaluateAll((items) =>
        items.map((svg) => {
          const rect = svg.getBoundingClientRect(),
            view = svg.viewBox.baseVal;
          return {
            small: svg.classList.contains("small"),
            width: rect.width,
            height: rect.height,
            fill: getComputedStyle(svg.querySelector(".ink path")).fill,
            stroke: getComputedStyle(svg.querySelector(".ink path")).stroke,
            finite:
              [view.x, view.y, view.width, view.height].every(Number.isFinite) && view.width > 0 && view.height > 0,
            start: svg.querySelectorAll(".start").length,
          };
        }),
      );
      assert(
        contours.every((c) => c.fill === "none" && c.stroke !== "none" && c.finite && c.start > 0),
        "La planche n’affiche pas des contours avec départ",
      );
      assert(
        contours.filter((c) => c.small).every((c) => c.width === 64 && c.height === 64),
        "Les miniatures ne font pas 64 px",
      );
      const before = await page.locator(".ink path").evaluateAll((paths) => paths.map((p) => p.getAttribute("d")));
      await page.locator("#blind").check();
      assert(
        (await page
          .locator(".caption")
          .first()
          .evaluate((el) => getComputedStyle(el).visibility)) === "hidden",
        "Le test sans titre révèle encore le sujet",
      );
      assert(
        JSON.stringify(before) ===
          JSON.stringify(await page.locator(".ink path").evaluateAll((paths) => paths.map((p) => p.getAttribute("d")))),
        "Masquer le titre altère les contours",
      );
    };
    await page.goto(`${origin}/docs/academy-contours.html`, { waitUntil: "load" });
    await inspect();
    await page.route(/^https?:/, (route) => route.abort());
    await page.goto(pathToFileURL(path.join(root, "docs/academy-contours.html")).href, { waitUntil: "load" });
    await inspect();
    assert(errors.length === 0, errors.join("\n"));
    return { levels: 52, sizes: ["large", "64px"], offline: true, blindReview: true };
  }),
);

await check("Reprise : dernier niveau rouvert, onglets concurrents et export complet", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runResumeChecks(context, origin)),
);

await check("Import : unités, arcs compacts, cadre absent et budget saisi au clavier", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runImportChecks(context, origin)),
);

await check("Défis 2 logiciels : cible dégagée, Échap et modes exclusifs", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runDualChallengeChecks(context, origin)),
);

await check("Jeu : bilan refermable, solutions sur demande et page au repos", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runPlayFlowChecks(context, origin)),
);

await check("Vue élève : démos entières, jamais en avance, départ et passages visibles", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runDemoViewChecks(context, origin)),
);

await check("Vue élève : hors zone en rouge et points de passage en option", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runDrawingFeedbackChecks(context, origin)),
);

await check("Vue élève : bilan aligné, icônes et téléphone", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runResultViewChecks(context, origin)),
);

await check("Vue élève : verre lisible sur tout fond, dans les trois thèmes", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runGlassContrastChecks(context, origin)),
);

await check("Vue élève : téléphone debout et couché, rien ne se recouvre", async () =>
  withContext({ viewport: { width: 390, height: 844 } }, async (context) => runPhoneLayoutChecks(context, origin)),
);

// Même contrôle avec le moteur de Safari : il mesure et place le texte SVG autrement que Chrome.
await check("Vue élève : téléphone sous WebKit, au doigt", async () => {
  const safari = await webkit.launch({ headless: true });
  try {
    await withContext(
      { viewport: { width: 390, height: 844 }, hasTouch: true },
      async (context) => runPhoneLayoutChecks(context, origin),
      safari,
    );
  } finally {
    await safari.close();
  }
});

await check("Laboratoires : curseurs tenus, clavier, κ-Curve et questionnaire en pause", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => runLearningLabChecks(context, origin)),
);

await check("Jeu : filigranes, cartes et mode avancé explicite", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => runLot2Checks(context, origin)),
);

await check("Suite navigateur intégrée", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/tests.html`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.BezierTestReport, null, { timeout: 30000 });
    const report = await page.evaluate(() => window.BezierTestReport);
    if (report.failed) {
      const names = await page.evaluate(() =>
        Array.from(document.querySelectorAll("#results li.is-failed")).map((el) => el.textContent.trim()),
      );
      assert(false, `${report.failed} test(s) en échec : ${names.join(" | ")}`);
    }
    assert(
      report.passed === qaInventory.browserTests.length,
      `Suite incomplète : ${report.passed} test(s), inventaire attendu ${qaInventory.browserTests.length}`,
    );
    assert(
      report.total === qaInventory.browserTests.length,
      `Le total navigateur dérive de l’inventaire : ${report.total}`,
    );
    assert(errors.length === 0, errors.join("\n"));
    return report;
  }),
);

await check("HTML direct : suite complète, Worker différé, laboratoire et benchmark sans réseau", async () =>
  withContext({}, async (context) => runFileHtmlChecks(context, root)),
);

await check("Ergonomie : cadrage, navigation mobile et fin sans clavier en HTML direct", async () =>
  withContext({}, async (context) => runErgonomicsChecks(context, pathToFileURL(path.join(root, "index.html")).href)),
);
await check("Academy : interface stable, gestes cadrés et progression continue", async () =>
  withContext({}, async (context) => runAcademyIntroductionChecks(context, `${origin}/index.html`)),
);

await check("Plume précise : hitboxes, repères transparents et curseurs par profil", async () =>
  withContext({ viewport: { width: 1440, height: 1000 } }, async (context) => {
    const page = await context.newPage();
    await page.goto(`${origin}/index.html?advanced=1&testState=clean`, { waitUntil: "networkidle" });
    return runPenPrecisionChecks(page);
  }),
);

await check("Academy : vingt-huit silhouettes tracées à la plume et aides honnêtes", async () =>
  withContext({ viewport: { width: 1440, height: 1000 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&testState=clean`, { waitUntil: "networkidle" });
    const scores = await runAcademyDrawingChecks(page);
    const guidance = await runAcademyGuidanceChecks(page);
    const failures = await runAcademyFailureChecks(page);
    const persistence = await runAcademyPersistenceChecks(page);
    assert(errors.length === 0, errors.join("\n"));
    return { scores, guidance, failures, persistence };
  }),
);

await check("Un point de moins : solutions courtes tracées, défi proposé à bon escient", async () =>
  withContext({ viewport: { width: 1440, height: 1000 } }, async (context) => runOneLessChecks(context, origin)),
);

await check("Couverture Bezier Academy puis entrée dans l’atelier", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.BezierSplash && document.getElementById("intro-canvas")?.width > 0);
    await page.locator("#intro").waitFor({ state: "visible" });
    const cover = await page.evaluate(() => {
      const title = document.querySelector("#intro-enter span");
      const canvas = document.getElementById("intro-canvas");
      const intro = document.getElementById("intro");
      const ctx = canvas?.getContext("2d");
      const sampleY = Math.max(4, Math.round((canvas?.height || 0) / 18));
      const pixel = ctx ? Array.from(ctx.getImageData(8, sampleY, 1, 1).data.slice(0, 3)) : [];
      return {
        intro: document.documentElement.dataset.intro,
        theme: document.documentElement.dataset.theme,
        title: title?.textContent?.trim() || "",
        canvasReady: canvas instanceof HTMLCanvasElement && canvas.width > 0,
        focus: document.activeElement?.id,
        stage: getComputedStyle(document.documentElement).getPropertyValue("--stage").trim(),
        introBg: intro ? getComputedStyle(intro).backgroundColor : "",
        pixel,
      };
    });
    assert(
      cover.intro === "on" && cover.title === "Bézier Academy" && cover.canvasReady,
      `La couverture d’accueil ne s’affiche pas : ${JSON.stringify(cover)}`,
    );
    const parseRgb = (value) => {
      const match = String(value).match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
    };
    const near = (actual, expected, slack = 18) =>
      Array.isArray(actual) &&
      actual.length >= 3 &&
      expected.every((channel, index) => Math.abs(actual[index] - channel) <= slack);
    assert(
      cover.theme === "dark" &&
        cover.stage === "#09090b" &&
        near(parseRgb(cover.introBg), [9, 9, 11]) &&
        near(cover.pixel, [9, 9, 11]),
      `Le fond d’accueil ne suit pas le thème sombre : ${JSON.stringify(cover)}`,
    );
    await page.mouse.move(980, 640);
    await page.waitForTimeout(200);
    const bent = await page.locator("#intro-canvas").evaluate((node) => {
      const canvas = node;
      const ctx = canvas.getContext("2d");
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let pink = 0;
      for (let index = 0; index < pixels.length; index += 32) {
        if (pixels[index] > 160 && pixels[index] > pixels[index + 1] && pixels[index + 2] > 80) pink += 1;
      }
      return pink;
    });
    assert(bent > 40, `Les lignes réactives ne colorent pas le canevas : ${bent}`);
    await page.locator("#intro-enter").click();
    await page.locator("#intro").waitFor({ state: "hidden" });
    assert(
      await page.evaluate(() => document.documentElement.dataset.intro === "off"),
      "La couverture ne cède pas la place à l’atelier",
    );
    assert(await page.locator("#game-stage").isVisible(), "L’atelier n’est pas visible après l’entrée");
    const lightPage = await context.newPage();
    const lightErrors = collectRuntimeErrors(lightPage);
    await lightPage.addInitScript(() => {
      localStorage.setItem("bezier-lab-settings-v1", JSON.stringify({ theme: "light" }));
    });
    await lightPage.goto(`${origin}/index.html`, { waitUntil: "networkidle" });
    await lightPage.waitForFunction(() => window.BezierSplash && document.getElementById("intro-canvas")?.width > 0);
    const lightCover = await lightPage.evaluate(() => {
      const canvas = document.getElementById("intro-canvas");
      const intro = document.getElementById("intro");
      const ctx = canvas?.getContext("2d");
      const sampleY = Math.max(4, Math.round((canvas?.height || 0) / 18));
      const pixel = ctx ? Array.from(ctx.getImageData(8, sampleY, 1, 1).data.slice(0, 3)) : [];
      return {
        theme: document.documentElement.dataset.theme,
        stage: getComputedStyle(document.documentElement).getPropertyValue("--stage").trim(),
        introBg: intro ? getComputedStyle(intro).backgroundColor : "",
        pixel,
      };
    });
    assert(
      lightCover.theme === "light" &&
        lightCover.stage === "#f1f0ec" &&
        near(parseRgb(lightCover.introBg), [241, 240, 236]) &&
        near(lightCover.pixel, [241, 240, 236]),
      `Le fond d’accueil ne suit pas le thème clair : ${JSON.stringify(lightCover)}`,
    );
    assert(errors.length === 0, errors.join("\n"));
    assert(lightErrors.length === 0, lightErrors.join("\n"));
    const interaction = await runSplashInteractionChecks(context, origin);
    return { entered: true, bent, lightTheme: true, interaction };
  }),
);

await check("Flux éditeur, historique, score et modules différés", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    assert(
      await page.evaluate(() => window.BezierBootMetrics.storageInitiallyLoaded === false),
      "Le moteur IndexedDB est chargé au démarrage",
    );
    await page.evaluate(() => window.BezierStorage.ready());
    assert(
      await page.evaluate(() => window.BezierStorage?.isLoaded?.()),
      "La façade de stockage ne charge pas IndexedDB à la demande",
    );
    await page.waitForFunction(() => document.querySelectorAll("#level-list [data-level-index]").length >= 16);
    const atelierType = await page.evaluate(() => {
      const size = (selector) => Number.parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
      return {
        description: size(".level-description"),
        instruction: size(".instruction-card p"),
      };
    });
    assert(
      atelierType.description >= 13 && atelierType.instruction >= 13,
      `Les consignes d’atelier restent trop petites : ${JSON.stringify(atelierType)}`,
    );
    assert(
      (await page.locator("#level-position").textContent()).includes("sur 16"),
      "Le compteur de secours n’annonce pas 16 niveaux",
    );
    assert(
      (await page.locator("#level-track-select").inputValue()) === "academy",
      "Le parcours Académie n’est pas sélectionné en test isolé",
    );
    assert(
      (await page.locator("#level-track-select option[value='bezier-game']").count()) === 1,
      "Le parcours Bézier Game n’est pas proposé",
    );
    await page.evaluate(() => window.BezierLab.setLevelTrack("bezier-game"));
    await page.waitForFunction(() => window.BezierLab.getState().levelId === "bg-angle");
    assert(
      (await page.locator("#level-position").textContent()).includes("sur 14"),
      "Le parcours Bézier Game n’expose pas 14 niveaux",
    );
    assert(
      (await page.locator("#level-title").textContent()) === "Angle",
      "Le premier niveau Bézier Game n’est pas l’angle d’origine",
    );
    const originalTutorials = await page.evaluate(() => {
      const levels = Array.from(window.BEZIER_GAME_LEVELS || []);
      const tutorials = levels.filter((level) => level.tutorial === true);
      const challenges = levels.filter((level) => level.tutorial !== true);
      return {
        tutorialIds: tutorials.map((level) => level.id),
        firstChallenge: challenges[0]?.id,
      };
    });
    assert(
      originalTutorials.tutorialIds.join(",") === "bg-angle,bg-house,bg-circle,bg-heart" &&
        originalTutorials.firstChallenge === "bg-car",
      `Les tutoriels Bézier Game ne reprennent pas l’original : ${JSON.stringify(originalTutorials)}`,
    );
    const originalBudgets = await page.evaluate(() =>
      Array.from(window.BEZIER_GAME_LEVELS || [])
        .map((level) => `${level.id}:${level.idealNodes}/${level.maxNodes}`)
        .join(","),
    );
    assert(
      originalBudgets ===
        "bg-angle:3/3,bg-house:5/5,bg-circle:4/4,bg-heart:2/2,bg-car:9/15,bg-airplane:10/12,bg-paperclip:8/10,bg-tool:8/10,bg-tintin:9/16,bg-cloud:5/8,bg-duck:9/12,bg-cap:9/11,bg-clef:6/12,bg-ribbon:9/17",
      `Les budgets de nœuds Bézier Game ne reprennent pas l’original : ${originalBudgets}`,
    );
    const originalStroke = await page.evaluate(() => {
      const styleOf = (selector) => getComputedStyle(document.querySelector(selector));
      return {
        layout: document.documentElement.dataset.layout,
        remaining: document.querySelector("#stage-node-counter")?.textContent.replace(/\s+/g, " ").trim(),
        targetWidth: Number.parseFloat(styleOf(".target-geometry").strokeWidth),
        userWidth: Number.parseFloat(styleOf("#user-path").strokeWidth),
        previewWidth: Number.parseFloat(styleOf("#preview-path").strokeWidth),
        zoneDisplay: styleOf("#target-zone-layer").display,
      };
    });
    assert(
      originalStroke.layout === "bezier-game" &&
        originalStroke.remaining === "3 nœuds restants" &&
        Math.abs(originalStroke.targetWidth - 12) < 0.05 &&
        Math.abs(originalStroke.userWidth - 3) < 0.05 &&
        Math.abs(originalStroke.previewWidth - 1) < 0.05 &&
        originalStroke.zoneDisplay === "none",
      `Le trait ou le compteur Bézier Game ne reprend pas l’original : ${JSON.stringify(originalStroke)}`,
    );
    await page.evaluate(() => window.BezierLab.loadLevel("bg-car"));
    await page.waitForFunction(() => window.BezierLab.getState().levelId === "bg-car");
    assert(
      (await page.locator("#stage-node-counter").textContent()).replace(/\s+/g, " ").trim() ===
        "9 conseillés · 15 max.",
      "La Voiture n’ouvre pas avec les 15 nœuds disponibles de l’original",
    );
    const originalDemos = {};
    for (const id of ["bg-house", "bg-circle", "bg-heart", "bg-angle"]) {
      await page.evaluate((levelId) => window.BezierLab.loadLevel(levelId), id);
      await page.waitForFunction((levelId) => window.BezierLab.getState().levelId === levelId, id);
      originalDemos[id.replace("bg-", "")] = await page.evaluate(async () => {
        const demo = await window.BezierFeatures.load("level-demo");
        const result = demo.start({ force: true });
        const snapshot = {
          id: result?.levelId,
          points: result?.points,
          kind: result?.kind,
          shortcuts: Array.from(
            document.querySelectorAll("#level-demo-layer .level-demo-key"),
            (el) => el.dataset.demoKey,
          ),
          handles: document.querySelectorAll("#level-demo-layer .level-demo-handle").length,
          nodes: document.querySelectorAll("#level-demo-layer .level-demo-node").length,
        };
        demo.stop();
        return snapshot;
      });
    }
    assert(
      originalDemos.angle.points === 3 && originalDemos.angle.kind === "click" && originalDemos.angle.nodes === 3,
      `La démo Angle ne rejoue pas les trois clics : ${JSON.stringify(originalDemos.angle)}`,
    );
    assert(
      originalDemos.house.points === 5 &&
        originalDemos.house.shortcuts.includes("Maj") &&
        originalDemos.house.nodes === 5,
      `La démo Maison ne montre pas Maj ni les cinq clics : ${JSON.stringify(originalDemos.house)}`,
    );
    assert(
      originalDemos.circle.points === 4 && originalDemos.circle.kind === "handles" && originalDemos.circle.handles >= 4,
      `La démo Cercle ne montre pas les poignées liées : ${JSON.stringify(originalDemos.circle)}`,
    );
    assert(
      originalDemos.heart.points === 2 &&
        originalDemos.heart.handles === 4 &&
        originalDemos.heart.shortcuts.includes("Alt"),
      `La démo Cœur ne montre pas Alt ni les quatre poignées : ${JSON.stringify(originalDemos.heart)}`,
    );
    await page.waitForFunction(() => window.BezierLab.getState().levelId === "bg-angle");
    await page.evaluate(() => window.BezierLab.setProfile("bezier-game"));
    const angleClicks = await page.locator("#game-stage").evaluate((stage) =>
      [
        [0, 0],
        [200, 0],
        [200, 200],
      ].map(([x, y]) => {
        const point = stage.createSVGPoint();
        point.x = x;
        point.y = y;
        const screen = point.matrixTransform(stage.getScreenCTM());
        return { x: screen.x, y: screen.y };
      }),
    );
    for (const point of angleClicks) await page.mouse.click(point.x, point.y);
    assert(
      await page.evaluate(
        () =>
          window.BezierLab.getState().paths[0]?.points?.length === 3 &&
          window.BezierLab.getState().activePathIndex === 0,
      ),
      "Les trois clics de l’angle n’ont pas laissé un tracé Bézier Game encore ouvert",
    );
    await page.mouse.click(angleClicks[0].x, angleClicks[0].y);
    assert(
      await page.evaluate(() => {
        const path = window.BezierLab.getState().paths[0];
        return path?.closed !== true && path?.points?.length === 3 && window.BezierLab.getState().activePathIndex === 0;
      }),
      "L’angle Bézier Game se ferme encore en triangle en recliquant le départ",
    );
    assert(
      (await page.locator('[data-feature-style="result"]').count()) === 0,
      "La présentation de résultat est chargée avant la première évaluation",
    );
    await page.locator("#undo-button").evaluate((button) => button.focus());
    await page.keyboard.press("Enter");
    assert(
      await page.evaluate(
        () =>
          window.BezierLab.getState().activePathIndex === 0 &&
          window.BezierLab.getState().paths[0]?.points?.length === 2,
      ),
      "Entrée détourne l’action native du bouton Annuler pour terminer le tracé",
    );
    await page.locator("#redo-button").click();
    await page.locator("#stage-finish-button").focus();
    await page.keyboard.press("Enter");
    assert(
      await page.evaluate(() => {
        const state = window.BezierLab.getState();
        return (
          state.activePathIndex === null && state.paths[0]?.finished === true && state.paths[0]?.points?.length === 3
        );
      }),
      "Le bouton Terminer ne termine pas l’angle Bézier Game au clavier",
    );
    await page.keyboard.press("Escape");
    await page.getByRole("radio", { name: "Mode Affinity" }).click();
    assert(
      await page.evaluate(
        () =>
          window.BezierLab.getState().paths.length === 0 &&
          window.BezierLab.getState().settings.penProfile === "affinity",
      ),
      "Changer de Plume ne relance pas la tentative notée",
    );
    await page.getByRole("radio", { name: "Mode Bézier Game" }).click();
    await page.evaluate(() => window.BezierLab.setFreePlay(true));
    const freeClicks = await page.locator("#game-stage").evaluate((stage) =>
      [
        [40, 80],
        [90, 80],
        [90, 140],
      ].map(([x, y]) => {
        const point = stage.createSVGPoint();
        point.x = x;
        point.y = y;
        const screen = point.matrixTransform(stage.getScreenCTM());
        return { x: screen.x, y: screen.y };
      }),
    );
    for (const point of freeClicks) await page.mouse.click(point.x, point.y);
    assert(
      await page.evaluate(() => {
        const first = window.BezierLab.getState().paths[0]?.points?.[0];
        return (
          window.BezierLab.getState().settings.freePlay === true &&
          window.BezierLab.getState().paths[0]?.points?.length === 3 &&
          Math.abs(first.x - 40) < 1 &&
          Math.abs(first.y - 80) < 1
        );
      }),
      "Le mode libre impose encore le repère de départ Bézier Game",
    );
    await page.getByRole("radio", { name: "Mode Illustrator" }).click();
    assert(
      await page.evaluate(
        () =>
          window.BezierLab.getState().settings.penProfile === "illustrator" &&
          window.BezierLab.getState().paths[0]?.points?.length === 3,
      ),
      "Changer de Plume en mode libre efface encore le tracé",
    );
    await page.evaluate(() => {
      window.BezierLab.setFreePlay(false);
      window.BezierLab.setProfile("bezier-game");
    });
    await page.evaluate(() => window.BezierLab.setLevelTrack("academy"));
    await page.waitForFunction(() => window.BezierLab.getState().levelId === "segment-ouvert");
    assert(
      (await page.locator("#level-list [data-level-index]").count()) === 28,
      `Le retour vers Bézier Académie perd les 28 épreuves : ${await page.locator("#level-position").textContent()}`,
    );
    await page.evaluate(() => window.BezierLab.loadLevel("angles-nets"));
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert(
      (await page.locator(".empty-state-pointer").count()) === 0,
      "L’ancienne flèche de départ est encore affichée",
    );
    assert(
      await page.locator("#empty-state").evaluate((empty) => getComputedStyle(empty).display === "none"),
      "L’instruction centrale concurrence encore le cercle de départ guidé",
    );
    const guidedStartCopy = await page.evaluate(() => {
      const marker = document.querySelector("#target-start-layer .target-start-marker").getBoundingClientRect();
      const label = document.querySelector("#target-start-layer .target-start-label").getBoundingClientRect();
      const instruction = document.querySelector("#target-start-layer .guided-start-instruction");
      const copy = instruction.getBoundingClientRect();
      return {
        label: document.querySelector("#target-start-layer .target-start-label").textContent,
        instruction: instruction.textContent,
        outside: Math.max(label.right, copy.right) < marker.left - 6,
      };
    });
    assert(
      guidedStartCopy.label === "Départ" &&
        guidedStartCopy.instruction === "Cliquez dans ce cercle" &&
        guidedStartCopy.outside,
      `Le texte de départ n’est pas explicite et extérieur au cercle : ${JSON.stringify(guidedStartCopy)}`,
    );
    assert(
      (await page.locator("#level-list [aria-current='step']").count()) === 1,
      "La liste des niveaux n’a pas un seul courant",
    );
    assert(
      (await page.locator("#level-list [aria-current='false']").count()) === 0,
      "aria-current=false pollue l’arbre d’accessibilité",
    );
    const introductoryHeaderFocused = (await page.locator("html").getAttribute("data-focus")) === "true";
    await showAdvancedTools(page);
    const headerLayout = await page.evaluate(() => {
      const center = document.querySelector(".header-view-controls").getBoundingClientRect();
      const zoomIn = document.getElementById("zoom-in-button").getBoundingClientRect();
      const resetDividerElement = document.querySelector(".header-view-divider-reset");
      const resetDivider = resetDividerElement?.getBoundingClientRect();
      const sceneDividerElement = document.querySelector(".header-view-divider-scene");
      const sceneDivider = sceneDividerElement?.getBoundingClientRect();
      const restart = document.getElementById("clear-button").getBoundingClientRect();
      const undo = document.getElementById("undo-button").getBoundingClientRect();
      const redo = document.getElementById("redo-button").getBoundingClientRect();
      const track = document.getElementById("level-track-select").getBoundingClientRect();
      const tools = document.getElementById("focus-stage-button").getBoundingClientRect();
      const hint = document.querySelector(".hint-level-control");
      const hintRect = hint.getBoundingClientRect();
      const hintSelect = hint.querySelector("select");
      const hintLabel = hint.querySelector("span");
      const measureOption = (text) => {
        const probe = document.createElement("span");
        const style = getComputedStyle(hintSelect);
        probe.style.cssText = `position:absolute;left:-9999px;white-space:nowrap;font:${style.font};letter-spacing:${style.letterSpacing};`;
        probe.textContent = text;
        document.body.append(probe);
        const width = probe.getBoundingClientRect().width;
        probe.remove();
        return width;
      };
      const selectInner =
        hintSelect.clientWidth -
        Number.parseFloat(getComputedStyle(hintSelect).paddingLeft) -
        Number.parseFloat(getComputedStyle(hintSelect).paddingRight);
      return {
        clearOfBrand: track.left >= document.querySelector(".brand-cluster").getBoundingClientRect().right + 8,
        toolsRightGap: innerWidth - tools.right,
        hintGap: hintRect.left - center.right,
        sceneDividerVisible: Boolean(sceneDivider && sceneDivider.width > 0 && sceneDivider.height >= 20),
        resetDividerVisible: Boolean(resetDivider && resetDivider.width > 0 && resetDivider.height >= 20),
        orderedViewControls:
          redo.right <= (resetDivider?.left ?? -1) + 1 &&
          (resetDivider?.right ?? innerWidth) <= restart.left + 1 &&
          restart.right <=
            document
              .querySelector(
                ".header-view-controls > .header-view-divider:not(.header-view-divider-reset):not(.header-view-divider-scene)",
              )
              ?.getBoundingClientRect().left +
              1 &&
          zoomIn.right <= (sceneDivider?.left ?? -1) + 1 &&
          (sceneDivider?.right ?? innerWidth) <= tools.left + 1 &&
          tools.right <= hintRect.left + 1,
        profileChipCount: document.querySelectorAll(".profile-context-chip").length,
        undoVisible: undo.width > 0,
        redoVisible: redo.width > 0,
        trackBesideHeader: Boolean(document.querySelector(".header-view-cluster > .header-track-control")),
        trackInControls: Boolean(document.querySelector(".header-view-controls .header-track-control")),
        trackGap: center.left - track.right,
        zoomVisible: document.getElementById("zoom-fit-button").getBoundingClientRect().width > 0,
        hintInHeader: Boolean(document.querySelector(".header-view-controls .hint-level-control")),
        hintBesideHeader: Boolean(document.querySelector(".header-view-cluster > .hint-level-control")),
        hintOverflows:
          hint.scrollWidth > hint.clientWidth + 1 ||
          hintLabel.scrollWidth > hintLabel.clientWidth + 1 ||
          ["Aucune", "Points", "Directions", "Solution"].some((label) => measureOption(label) > selectInner + 0.5),
        undoGlyph: document.querySelector("#undo-button svg")?.innerHTML ?? "",
        redoGlyph: document.querySelector("#redo-button svg")?.innerHTML ?? "",
        resetGlyph: document.querySelector("#clear-button svg")?.innerHTML ?? "",
      };
    });
    assert(
      headerLayout.clearOfBrand &&
        headerLayout.undoVisible &&
        headerLayout.redoVisible &&
        headerLayout.zoomVisible &&
        headerLayout.trackBesideHeader &&
        !headerLayout.trackInControls &&
        headerLayout.trackGap >= 8 &&
        headerLayout.sceneDividerVisible &&
        headerLayout.resetDividerVisible &&
        headerLayout.orderedViewControls &&
        headerLayout.hintBesideHeader &&
        !headerLayout.hintInHeader &&
        headerLayout.hintGap >= 8 &&
        !headerLayout.hintOverflows,
      `Historique, parcours et zoom se recouvrent : ${JSON.stringify(headerLayout)}`,
    );
    assert(
      headerLayout.undoGlyph.includes("M9 14") &&
        headerLayout.redoGlyph.includes("m15 14") &&
        headerLayout.resetGlyph.includes("M20 7v5h-5") &&
        !headerLayout.undoGlyph.includes("a7 7") &&
        headerLayout.undoGlyph !== headerLayout.redoGlyph,
      `Annuler et Rétablir restent trop proches du Reset : ${JSON.stringify({
        undo: headerLayout.undoGlyph,
        redo: headerLayout.redoGlyph,
        reset: headerLayout.resetGlyph,
      })}`,
    );
    assert(
      headerLayout.toolsRightGap >= 16 && headerLayout.profileChipCount === 0,
      `Outils est rogné ou l’ancien sélecteur inférieur subsiste : ${JSON.stringify(headerLayout)}`,
    );
    if (introductoryHeaderFocused) {
      await page.locator("#focus-stage-button").click();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    const zoomBox = await page.locator("#zoom-fit-button").boundingBox();
    const zoomBefore = await page.evaluate(() => window.BezierLab.getState().camera.zoom);
    await page.mouse.move(zoomBox.x + zoomBox.width / 2, zoomBox.y + zoomBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(zoomBox.x + zoomBox.width / 2 + 90, zoomBox.y + zoomBox.height / 2, { steps: 8 });
    await page.mouse.up();
    const zoomScrubbed = await page.evaluate(() => window.BezierLab.getState().camera.zoom);
    assert(
      zoomScrubbed > zoomBefore * 1.08,
      `Le pourcentage de zoom n’est pas scrubbable : ${zoomBefore} → ${zoomScrubbed}`,
    );
    await page.locator("#zoom-fit-button").click();
    assert(
      Math.abs((await page.evaluate(() => window.BezierLab.getState().camera.zoom)) - 1) < 0.02,
      "Le clic sur le pourcentage ne réajuste plus la scène après un glissement",
    );
    const chapterToolbar = await page.evaluate(() => {
      const status = document.getElementById("stage-status");
      const statusLabel = document.getElementById("stage-profile-label");
      const navigation = document.querySelector(".stage-level-navigation");
      const originalLabel = statusLabel.textContent;
      statusLabel.textContent = "7/16 · Un intitulé de niveau volontairement très long pour éprouver la barre";
      const previous = document.getElementById("stage-level-previous").getBoundingClientRect();
      const next = document.getElementById("stage-level-next").getBoundingClientRect();
      const navigationRect = navigation?.getBoundingClientRect();
      const statusRect = status.getBoundingClientRect();
      const labelRect = statusLabel.getBoundingClientRect();
      const check = document.getElementById("check-button");
      const controls = Array.from(document.querySelectorAll(".stage-toolbar > :not(.stage-instruction-lane)")).map(
        (element) => element.getBoundingClientRect(),
      );
      const controlsBottom = Math.max(...controls.map((rect) => rect.bottom));
      const instructionLane = document.querySelector(".stage-instruction-lane").getBoundingClientRect();
      const labelStyle = getComputedStyle(statusLabel);
      statusLabel.textContent = originalLabel;
      return {
        statusTag: status.tagName,
        message: document.getElementById("stage-progress-message")?.textContent?.trim() || "",
        popoverPresent: Boolean(document.getElementById("stage-level-popover")),
        checkInToolbar: Boolean(document.querySelector(".stage-toolbar #check-button")),
        checkInStage: Boolean(document.querySelector("#stage-frame #check-button")),
        checkHiddenUntilReady: Boolean(check.hidden && check.disabled),
        navigationContainsOnlySteps: Boolean(
          navigation &&
          navigation.children.length === 2 &&
          navigation.contains(document.getElementById("stage-level-previous")) &&
          navigation.contains(document.getElementById("stage-level-next")),
        ),
        groupedNavigation:
          previous.right <= next.left + 1 && (navigationRect?.right ?? innerWidth) <= statusRect.left + 1,
        instructionGeometry: {
          controlsBottom,
          laneTop: instructionLane.top,
          laneLeft: instructionLane.left,
          laneRight: instructionLane.right,
          laneHeight: instructionLane.height,
          viewportWidth: innerWidth,
        },
        instructionReservedBelow:
          instructionLane.top >= controlsBottom + 5 &&
          instructionLane.height >= 30 &&
          instructionLane.left >= 0 &&
          instructionLane.right <= innerWidth,
        longTitleIsContained:
          labelRect.right <= statusRect.right + 1 &&
          labelStyle.overflow === "hidden" &&
          labelStyle.textOverflow === "ellipsis",
      };
    });
    assert(
      chapterToolbar.statusTag !== "BUTTON" &&
        !chapterToolbar.popoverPresent &&
        !chapterToolbar.checkInToolbar &&
        chapterToolbar.checkInStage &&
        chapterToolbar.checkHiddenUntilReady &&
        chapterToolbar.navigationContainsOnlySteps &&
        chapterToolbar.groupedNavigation &&
        chapterToolbar.instructionReservedBelow &&
        chapterToolbar.longTitleIsContained &&
        chapterToolbar.message.includes("Maintenez Maj"),
      `La barre de chapitre perd sa consigne ou encombre la navigation : ${JSON.stringify(chapterToolbar)}`,
    );
    let leavePrompt = "";
    page.once("dialog", async (dialog) => {
      leavePrompt = dialog.message();
      await dialog.accept();
    });
    await page.locator("#stage-level-next").click();
    assert(
      (await page.evaluate(() => window.BezierLab.getState().levelId)) === "pont-courbe",
      "Accepter la confirmation ne charge pas le niveau suivant",
    );
    assert(
      leavePrompt.includes("pas encore réussi") && leavePrompt.includes("connaissance de cause"),
      `Le passage d’un niveau non validé n’est pas confirmé explicitement : ${leavePrompt}`,
    );
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.locator("#stage-level-previous").click();
    assert(
      (await page.evaluate(() => window.BezierLab.getState().levelId)) === "pont-courbe",
      "Annuler la confirmation change tout de même de niveau",
    );
    await page.evaluate(() => window.BezierLab.loadLevel("angles-nets"));
    const sessionWasFocused = (await page.locator("html").getAttribute("data-focus")) === "true";
    await showAdvancedTools(page);
    const sessionLayout = await page.evaluate(() => {
      const section = document.querySelector(".session-section");
      const workshop = document.getElementById("workshop-session-button").getBoundingClientRect();
      const grid = section.querySelector(".session-button-grid").getBoundingClientRect();
      const importButton = document.getElementById("import-pack-button").getBoundingClientRect();
      const exportLevels = document.getElementById("export-levels-button").getBoundingClientRect();
      const exportResults = document.getElementById("export-results-button").getBoundingClientRect();
      const restart = document.getElementById("restart-level-button").getBoundingClientRect();
      return {
        heights: [workshop.height, importButton.height, exportLevels.height, exportResults.height, restart.height],
        rowGaps: [grid.top - workshop.bottom, exportResults.top - grid.bottom, restart.top - exportResults.bottom],
        columnGap: exportLevels.left - importButton.right,
        columnWidthDifference: Math.abs(importButton.width - exportLevels.width),
      };
    });
    const sessionHeightRange = Math.max(...sessionLayout.heights) - Math.min(...sessionLayout.heights);
    assert(
      sessionHeightRange <= 1 && sessionLayout.columnWidthDifference <= 1,
      `Les actions Session n’ont pas des dimensions régulières : ${JSON.stringify(sessionLayout)}`,
    );
    assert(
      sessionLayout.rowGaps.every((gap) => gap >= 7 && gap <= 9) &&
        sessionLayout.columnGap >= 7 &&
        sessionLayout.columnGap <= 9,
      `Les actions Session ne suivent pas une gouttière uniforme de 8 px : ${JSON.stringify(sessionLayout)}`,
    );
    if (sessionWasFocused) {
      await page.locator("#focus-stage-button").click();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    const cameraReference = await page.evaluate(() => {
      const stage = document.getElementById("game-stage");
      const home = window.BezierLab.getState().camera.homeViewBox;
      const view = stage.viewBox.baseVal;
      return {
        readout: document.getElementById("zoom-readout").textContent.trim(),
        logicalZoom: window.BezierLab.getState().camera.zoom,
        renderScale: home[2] / view.width,
        widthRatio: view.width / home[2],
        heightRatio: view.height / home[3],
      };
    });
    assert(
      cameraReference.readout === "100 %" &&
        cameraReference.logicalZoom === 1 &&
        Math.abs(cameraReference.renderScale - 1) < 0.001 &&
        Math.abs(cameraReference.widthRatio - 1) < 0.002 &&
        Math.abs(cameraReference.heightRatio - 1) < 0.002,
      `Le cadrage à 100 % n’utilise pas la zone disponible : ${JSON.stringify(cameraReference)}`,
    );
    const penCursorBefore = await page.locator("#game-stage").evaluate((stage) => getComputedStyle(stage).cursor);
    await page.evaluate(() => window.BezierLab.setProfile("illustrator"));
    const stageBounds = await page.locator("#game-stage").boundingBox();
    assert(stageBounds, "La zone de dessin n’a pas de dimensions pour vérifier le curseur Plume");
    await page.mouse.move(stageBounds.x + stageBounds.width / 2, stageBounds.y + stageBounds.height / 2);
    await page.waitForFunction(() => !document.getElementById("pen-cursor-hud").hidden);
    const contextualPenCursor = await page.locator("#pen-cursor-icon").evaluate((icon) => ({
      image: getComputedStyle(icon).backgroundImage,
      fontSize: getComputedStyle(icon).fontSize,
    }));
    assert(
      penCursorBefore.includes("data:image/svg+xml") &&
        contextualPenCursor.image.includes("data:image/svg+xml") &&
        contextualPenCursor.fontSize === "0px",
      `La Plume n’affiche pas son icône dédiée : ${JSON.stringify({ penCursorBefore, contextualPenCursor })}`,
    );
    await page.evaluate(() => window.BezierLab.setProfile("bezier-game"));
    let houseDemo = await page.evaluate(async () =>
      (await window.BezierFeatures.load("level-demo")).start({ force: true }),
    );
    const tutorialTrack = await page.evaluate(() => ({
      position: document.getElementById("level-position").textContent,
      stage: document.getElementById("stage-profile-label").textContent,
      groups: Array.from(document.querySelectorAll("#level-list .level-track-divider")).map((item) =>
        item.textContent.trim(),
      ),
      tutorials: document.querySelectorAll("#level-list .is-tutorial-stage").length,
      challenges: document.querySelectorAll("#level-list .is-challenge-stage").length,
    }));
    assert(
      tutorialTrack.position === "Niveau 4 sur 16" &&
        tutorialTrack.stage.startsWith("4/16") &&
        tutorialTrack.groups.length === 5 &&
        tutorialTrack.tutorials === 0 &&
        tutorialTrack.challenges === 12,
      `Les quatre étapes et les défis ne sont pas séparés : ${JSON.stringify(tutorialTrack)}`,
    );
    await page.evaluate(() => window.BezierLab.loadLevel("coeur-cuspide"));
    await page.locator("#skip-tutorial-stages").waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.id === "game-stage");
    await page.keyboard.press("Space");
    assert(
      (await page.evaluate(() => window.BezierLab.getState().levelId)) === "coeur-cuspide",
      "Espace au démarrage change de niveau au lieu de servir à la main",
    );
    assert(
      (await page.locator("#level-position").textContent()) === "Défi facultatif 1 sur 12" &&
        (await page.locator("#stage-profile-label").textContent()).startsWith("Défi 1/12"),
      "Le premier exercice n’est pas présenté comme un défi",
    );
    await page.evaluate(() => window.BezierLab.loadLevel("angles-nets"));
    houseDemo = await page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.BezierLevelDemo.start({ force: true });
    });
    assert(
      houseDemo?.levelId === "angles-nets" &&
        houseDemo.points ===
          (await page.evaluate(
            () => window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "angles-nets").idealNodes,
          )) &&
        houseDemo.startPoint === 1,
      `La démo Marque-page est incomplète ou ne part pas du repère 1 : ${JSON.stringify(houseDemo)}`,
    );
    const startGuideMotion = await page
      .locator("#target-start-layer .target-start-marker.is-guided")
      .evaluate((marker) => {
        const markerStyle = getComputedStyle(marker);
        const haloStyle = getComputedStyle(marker.parentNode.querySelector(".guided-marker-halo"));
        return {
          marker: markerStyle.animationName,
          halo: haloStyle.animationName,
          transformBox: markerStyle.transformBox,
        };
      });
    assert(
      startGuideMotion.marker === "none" &&
        startGuideMotion.halo === "guided-marker-cue" &&
        startGuideMotion.transformBox === "view-box",
      `Le repère de départ ne conserve pas sa taille avec un signal ponctuel : ${JSON.stringify(startGuideMotion)}`,
    );
    await checkLessonPresentation(page, "angles-nets");
    // This scenario checks free drawing; the four guided introductions are
    // exercised separately with their real progression guards.
    await page.locator("#academy-demo-dismiss").click();
    await showAdvancedTools(page);
    const demoStart = await page.locator(".target-start-marker").evaluate((marker) => {
      const r = marker.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    // La bulle des nœuds restants s’efface après 1,45 s : la page la mesure dès qu’elle s’affiche.
    await page.evaluate((point) => {
      const frame = document.getElementById("stage-frame");
      window.__firstNodeCallout = null;
      const observer = new MutationObserver(() => {
        const callout = frame.querySelector(".node-remaining-callout.is-visible");
        if (!callout?.checkVisibility()) return;
        observer.disconnect();
        const bounds = callout.getBoundingClientRect();
        const area = frame.getBoundingClientRect();
        window.__firstNodeCallout = {
          text: callout.textContent.replace(/\s+/g, " ").trim(),
          clipped:
            bounds.left < area.left ||
            bounds.right > area.right ||
            bounds.top < area.top ||
            bounds.bottom > area.bottom,
          distance: Math.hypot(bounds.left + bounds.width / 2 - point.x, bounds.top + bounds.height / 2 - point.y),
        };
      });
      observer.observe(frame, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });
    }, demoStart);
    await page.mouse.click(demoStart.x, demoStart.y);
    // Ce message s’efface seul après 2,1 s : il se contrôle avant tout le reste.
    await page.locator("#stage-feedback.is-success").waitFor({ state: "visible" });
    const successFeedback = await inspectStageFeedback(page);
    assert(!successFeedback.clipped, `Le message de réussite est coupé : ${JSON.stringify(successFeedback)}`);
    assert(
      successFeedback.fixedLane && !successFeedback.overlapsHandle,
      `Le message de réussite quitte sa ligne fixe ou recouvre une poignée : ${JSON.stringify(successFeedback)}`,
    );
    assert(
      await page.locator("#level-demo-layer").evaluate((layer) => layer.childElementCount === 0),
      "Le premier geste ne masque pas la démo Marque-page",
    );
    const secondPointInstruction = await page.evaluate(() => {
      const controlsBottom = Math.max(
        ...Array.from(document.querySelectorAll(".stage-toolbar > :not(.stage-instruction-lane)")).map(
          (element) => element.getBoundingClientRect().bottom,
        ),
      );
      const lane = document.querySelector(".stage-instruction-lane").getBoundingClientRect();
      const message = document.getElementById("stage-progress-message");
      return {
        text: message.textContent.trim(),
        visible: !message.hidden && message.getBoundingClientRect().width > 0,
        belowControls: lane.top >= controlsBottom + 5,
        outsideTitle: !document.getElementById("stage-status").contains(message),
        clipped: lane.left < 0 || lane.right > innerWidth,
      };
    });
    const validSecondPointInstructions = [
      "Cliquez le point suivant, sans glisser",
      await page.evaluate(() => window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "angles-nets").instruction),
    ];
    assert(
      validSecondPointInstructions.includes(secondPointInstruction.text) &&
        secondPointInstruction.visible &&
        secondPointInstruction.belowControls &&
        secondPointInstruction.outsideTitle &&
        !secondPointInstruction.clipped,
      `La consigne du second point ne reste pas dans sa ligne réservée : ${JSON.stringify(secondPointInstruction)}`,
    );
    const firstNodeCallout = await (
      await page.waitForFunction(() => window.__firstNodeCallout, null, { timeout: 15_000 })
    ).jsonValue();
    assert(
      firstNodeCallout.text === `${houseDemo.points - 1}nœuds restants` &&
        !firstNodeCallout.clipped &&
        firstNodeCallout.distance < 130,
      `Le nombre de nœuds restants n’apparaît pas près du point posé : ${JSON.stringify(firstNodeCallout)}`,
    );
    const liveSnapCandidate = await page.locator("#game-stage").evaluate((stage) => {
      const point = stage.createSVGPoint();
      point.x = 430;
      point.y = 300;
      const screen = point.matrixTransform(stage.getScreenCTM());
      return { x: screen.x, y: screen.y };
    });
    const readPreviewEndpoint = () =>
      page.locator("#preview-path").evaluate((preview) => {
        const start = preview.getPointAtLength(0);
        const end = preview.getPointAtLength(preview.getTotalLength());
        return {
          start: { x: start.x, y: start.y },
          end: { x: end.x, y: end.y },
          pathData: preview.getAttribute("d"),
        };
      });
    await page.mouse.move(liveSnapCandidate.x, liveSnapCandidate.y);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    const freePreview = await readPreviewEndpoint();
    await page.locator("#show-solution-button").focus();
    await page.keyboard.down("Shift");
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    const protectedPreview = await readPreviewEndpoint();
    await page.keyboard.up("Shift");
    await page.locator("#game-stage").focus();
    await page.keyboard.down("Shift");
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    const snappedPreview = await readPreviewEndpoint();
    await page.keyboard.up("Shift");
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    const releasedPreview = await readPreviewEndpoint();
    const previewDistance = (first, second) => Math.hypot(first.end.x - second.end.x, first.end.y - second.end.y);
    const snappedAngle =
      Math.atan2(snappedPreview.end.y - snappedPreview.start.y, snappedPreview.end.x - snappedPreview.start.x) /
      (Math.PI / 4);
    assert(
      previewDistance(protectedPreview, freePreview) < 0.1,
      `Maj ne doit pas détourner un menu natif : ${JSON.stringify({ freePreview, protectedPreview })}`,
    );
    assert(
      previewDistance(snappedPreview, freePreview) > 1 &&
        Math.abs(snappedAngle - Math.round(snappedAngle)) < 0.001 &&
        /\sL\s/.test(snappedPreview.pathData),
      `Maintenir Maj ne contraint pas l’aperçu en direct : ${JSON.stringify({ freePreview, snappedPreview })}`,
    );
    assert(
      previewDistance(releasedPreview, freePreview) < 0.1,
      `Relâcher Maj ne restaure pas l’aperçu libre : ${JSON.stringify({ freePreview, releasedPreview })}`,
    );
    await page.mouse.click(demoStart.x, demoStart.y);
    const duplicateToast = page.locator("#stage-message-lane > .toast").filter({ hasText: "Point déjà posé" });
    await duplicateToast.waitFor({ state: "visible" });
    const duplicateToastLayout = await duplicateToast.evaluate((toast) => {
      const message = toast.getBoundingClientRect();
      const dock = document.querySelector(".bottom-command-row").getBoundingClientRect();
      return {
        gap: dock.top - message.bottom,
        clipped: message.left < 0 || message.right > innerWidth || message.top < 0,
      };
    });
    assert(
      duplicateToastLayout.gap >= 12 && !duplicateToastLayout.clipped,
      `Le message « Point déjà posé » recouvre encore les raccourcis : ${JSON.stringify(duplicateToastLayout)}`,
    );
    await showAdvancedTools(page);
    assert(
      (await page.locator("#clear-button").getAttribute("title")) === "Recommencer la scène sans aide",
      "Le reset n’annonce pas la reprise sans aide",
    );
    assert(
      await page.locator("#clear-button").isEnabled(),
      "Revoir le tutoriel reste impossible quand le tracé est vide",
    );
    const pathsBeforeReset = await page.evaluate(() => window.BezierLab.getState().paths);
    const resetIconTone = await page.locator("#clear-button").evaluate((button) => ({
      color: getComputedStyle(button).color,
      neutral: getComputedStyle(document.getElementById("undo-button")).color,
      danger: getComputedStyle(document.documentElement).getPropertyValue("--danger").trim(),
    }));
    assert(
      resetIconTone.color !== resetIconTone.neutral,
      `L’icône reset n’est pas distinguée en rouge : ${JSON.stringify(resetIconTone)}`,
    );
    await page.locator("#clear-button").click();
    const resetDialog = page.locator("#scene-reset-dialog");
    await resetDialog.waitFor({ state: "visible" });
    const resetPresentation = await resetDialog.evaluate((dialog) => {
      const rect = dialog.getBoundingClientRect();
      const confirm = dialog.querySelector(".scene-reset-confirm");
      return {
        centerErrorX: Math.abs(rect.left + rect.width / 2 - innerWidth / 2),
        centerErrorY: Math.abs(rect.top + rect.height / 2 - innerHeight / 2),
        copy: dialog.textContent,
        confirmBackground: getComputedStyle(confirm).backgroundColor,
        focused: document.activeElement?.textContent?.trim(),
      };
    });
    assert(
      resetPresentation.centerErrorX < 2 && resetPresentation.centerErrorY < 2,
      `La confirmation reset n’est pas centrée : ${JSON.stringify(resetPresentation)}`,
    );
    assert(
      resetPresentation.copy.includes("Le tracé actuel") &&
        resetPresentation.copy.includes("sans aide") &&
        resetPresentation.copy.includes("scores enregistrés") &&
        resetPresentation.focused === "Annuler",
      `La confirmation reset n’explique pas clairement la portée ou ne privilégie pas Annuler : ${JSON.stringify(resetPresentation)}`,
    );
    assert(
      resetPresentation.confirmBackground !== "rgba(0, 0, 0, 0)",
      "Le bouton destructif du reset n’a pas de surface rouge visible",
    );
    await page.keyboard.press("Escape");
    await resetDialog.waitFor({ state: "hidden" });
    assert(
      JSON.stringify(await page.evaluate(() => window.BezierLab.getState().paths)) ===
        JSON.stringify(pathsBeforeReset) && (await page.evaluate(() => document.activeElement?.id === "clear-button")),
      "Annuler le reset modifie le tracé ou ne rend pas le focus au déclencheur",
    );
    await page.locator("#clear-button").click();
    await resetDialog.waitFor({ state: "visible" });
    await resetDialog.getByRole("button", { name: "Recommencer", exact: true }).click();
    await page.waitForFunction(() => window.BezierLab.getState().paths.length === 0);
    assert(
      (await page.locator("#level-demo-layer .level-demo-cursor").count()) === 0 &&
        (await page.evaluate(() => window.BezierLab.getState().paths.length)) === 0,
      "Recommencer n’efface pas le tracé ou relance une aide automatique",
    );
    await page.getByRole("button", { name: "Activer le mode Focus" }).click();
    await page.waitForTimeout(180);
    const focusedCoordinates = await page.locator("#game-stage").evaluate((stage) => {
      const contour = window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "angles-nets").solution[0];
      const points = [...contour.points, contour.points[0]].map((p) => [p.x, p.y]);
      return points.map(([x, y]) => {
        const point = stage.createSVGPoint();
        point.x = x;
        point.y = y;
        const screen = point.matrixTransform(stage.getScreenCTM());
        return { x: screen.x, y: screen.y };
      });
    });
    await page.mouse.click(focusedCoordinates[0].x, focusedCoordinates[0].y);
    assert(
      await page.evaluate(() => document.activeElement?.id === "game-stage"),
      "Le premier clic sur la scène ne rend pas le focus au canevas",
    );
    assert(
      await page.locator("#level-demo-layer").evaluate((layer) => layer.childElementCount === 0),
      "Le tutoriel relancé ne cède pas la place au premier geste",
    );
    await page.mouse.click(focusedCoordinates[1].x, focusedCoordinates[1].y);
    await page.waitForFunction(
      (remaining) => document.querySelector(".node-remaining-callout")?.textContent.includes(String(remaining)),
      houseDemo.points - 2,
    );
    assert(
      (await page.locator(".node-remaining-callout").textContent()).includes(`${houseDemo.points - 2}nœuds restants`),
      "Le rappel ne passe pas à trois nœuds (objectif idéal) après le deuxième point",
    );
    await page.locator("#undo-button").click();
    await page.locator("#redo-button").click();
    for (const point of focusedCoordinates.slice(2, -1)) await page.mouse.click(point.x, point.y);
    await page.mouse.click(focusedCoordinates.at(-1).x, focusedCoordinates.at(-1).y);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    assert(
      await page.locator(".node-remaining-callout.is-challenge").isHidden(),
      "Le budget restant parasite encore le résultat après fermeture",
    );
    assert(
      (await page.locator(".validation-success-ring, .validation-success-check").count()) === 0,
      "Un second symbole OK recouvre encore la forme après la réussite",
    );
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    assert(
      await page.evaluate(() => document.activeElement?.id === "game-stage"),
      "Le tiroir de résultat vole le focus au canevas",
    );
    await page.keyboard.press("Space");
    assert(
      (await page.evaluate(() => window.BezierLab.getState().levelId)) === "angles-nets",
      "Espace depuis le résultat change de niveau au lieu de servir à la main",
    );
    assert(
      await page.locator("#check-button").evaluate((button) => button.hidden),
      "Le bouton Score reste visible une fois le tracé terminé",
    );
    assert(
      await page.locator("#target-layer").evaluate((layer) => getComputedStyle(layer).opacity !== "0"),
      "Le modèle gris disparaît après la fermeture du tracé",
    );
    if (await page.locator("#stage-result-details").isVisible()) await page.locator("#stage-result-details").click();
    assert(
      await page.locator("#stage-result-summary").isVisible(),
      "Les détails du résultat d’introduction ne s’ouvrent pas",
    );
    // Les poignées s’effacent pendant la révélation, puis reviennent.
    await page.locator("#academy-reveal").waitFor({ state: "detached" });
    const completionPresentation = await page.evaluate(() => {
      const style = (selector) => getComputedStyle(document.querySelector(selector));
      return {
        resultStyleLoaded: Boolean(document.querySelector('[data-feature-style="result"]')),
        userStroke: style("#user-path").stroke,
        userStrokeWidth: Number.parseFloat(style("#user-path").strokeWidth),
        qualityBands: Array.from(document.querySelectorAll("#result-quality-layer [data-quality-band]"), (path) => ({
          band: Number(path.dataset.qualityBand),
          stroke: getComputedStyle(path).stroke,
          pathData: path.getAttribute("d"),
        })),
        qualityLegend: document.querySelector(".stage-result-quality-legend")?.getAttribute("aria-label"),
        dockVisibility: style(".bottom-command-dock").visibility,
        nodeCounterVisibility: style("#stage-node-counter").visibility,
        summary: document.querySelector("#stage-result-summary").textContent,
        summarySize: Number.parseFloat(style("#stage-result-summary").fontSize),
        legendSize: Number.parseFloat(style(".stage-result-quality-legend").fontSize),
        challenge: document
          .querySelector(".node-remaining-callout.is-challenge")
          ?.textContent.replace(/\s+/g, " ")
          .trim(),
        challengeVisible: Boolean(
          document.querySelector(".node-remaining-callout.is-challenge")?.getBoundingClientRect().width,
        ),
        retryLabel: document.querySelector("#stage-result-correct").textContent,
        nextLabel: document.querySelector("#stage-result-next").textContent,
        nodes: document.querySelector("#stage-result-nodes")?.textContent,
        nodesMax: document.querySelector("#stage-result-nodes-max")?.textContent,
        handlesOpacity: Number.parseFloat(style("#handles-layer").opacity),
        anchorsOpacity: Number.parseFloat(style("#anchors-layer").opacity),
      };
    });
    assert(
      completionPresentation.resultStyleLoaded &&
        completionPresentation.userStrokeWidth >= 5 &&
        completionPresentation.qualityBands.length > 0 &&
        completionPresentation.qualityBands.every((band) => band.pathData?.includes("M") && band.stroke !== "none") &&
        completionPresentation.qualityLegend ===
          "Précision locale : vert précis, orange à la limite, rouge hors cible" &&
        completionPresentation.summarySize >= 13 &&
        completionPresentation.legendSize >= 13,
      `Le tracé terminé n’explique pas sa précision locale : ${JSON.stringify(completionPresentation)}`,
    );
    assert(
      completionPresentation.dockVisibility === "hidden" && completionPresentation.nodeCounterVisibility === "hidden",
      `Les outils de dessin restent visibles dans l’écran de résultat : ${JSON.stringify(completionPresentation)}`,
    );
    assert(
      completionPresentation.summary.includes("nœuds utilisés") &&
        !completionPresentation.challengeVisible &&
        completionPresentation.retryLabel === "Réessayer sans aide" &&
        ["Continuer", "Niveau suivant"].includes(completionPresentation.nextLabel) &&
        completionPresentation.nodes === String(houseDemo.points) &&
        completionPresentation.nodesMax.includes(String(houseDemo.points + 2)) &&
        completionPresentation.handlesOpacity >= 0.9 &&
        completionPresentation.anchorsOpacity >= 0.9,
      `Le résultat n’explicite pas les nœuds, les poignées ou les deux suites possibles : ${JSON.stringify(completionPresentation)}`,
    );
    const desktopResultLayout = await page.evaluate(() => {
      const bounds = (selector) => {
        const rect = document.querySelector(selector).getBoundingClientRect();
        return { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left };
      };
      const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const frame = bounds("#stage-frame");
      const result = bounds("#stage-result-sheet");
      const target = bounds("#target-layer");
      const tools = bounds(".bottom-command-row");
      return {
        drawerFromTop: result.top - frame.top,
        headerGap: result.top - document.querySelector(".topbar").getBoundingClientRect().bottom,
        centerError: Math.abs((result.left + result.right) / 2 - innerWidth / 2),
        gapBeforeShape: target.top - result.bottom,
        gapBeforeTools: tools.top - result.bottom,
        resultOverlapsTools: overlaps(result, tools),
        drawerAboveMid: result.bottom < (target.top + target.bottom) / 2,
      };
    });
    assert(
      desktopResultLayout.headerGap >= 12 && desktopResultLayout.centerError < 1,
      `Le résultat n’est pas centré sous la barre d’outils : ${JSON.stringify(desktopResultLayout)}`,
    );
    assert(
      desktopResultLayout.drawerAboveMid && desktopResultLayout.gapBeforeShape >= 8,
      `Le tiroir recouvre encore la forme : ${JSON.stringify(desktopResultLayout)}`,
    );
    assert(
      desktopResultLayout.gapBeforeTools >= 8,
      `Le résultat ne conserve pas de marge avant les outils : ${desktopResultLayout.gapBeforeTools}px`,
    );
    assert(!desktopResultLayout.resultOverlapsTools, "Le résultat chevauche la barre d’outils");
    assert(
      (await page.locator("#stage-level-popover").count()) === 0,
      "Le raccourci Parcours retiré peut encore recouvrir la ligne de résultat",
    );
    assert(
      (await page.locator("#result-dialog").count()) === 0,
      "L’ancienne modale de résultat est encore dans le DOM",
    );
    const score = Number(await page.locator("#stage-result-score").textContent());
    assert(score >= 99, `Score de référence inattendu : ${score}`);
    await page.waitForFunction(() =>
      window.BezierLab.getVectorShadowReport().reports.some((report) => report.levelId === "angles-nets"),
    );
    const vectorShadow = await page.evaluate(() => window.BezierLab.getVectorShadowReport());
    const vectorAngles = vectorShadow.reports.find((report) => report.levelId === "angles-nets");
    assert(
      vectorAngles.supported && Number.isFinite(vectorAngles.vectorIou),
      "Le score vectoriel shadow n’est pas calculé sur la forme simple",
    );
    assert(
      vectorAngles.legacyScore === score && Number(await page.locator("#stage-result-score").textContent()) === score,
      "Le mode shadow modifie le score utilisateur",
    );
    assert(
      Math.abs(vectorAngles.iouDelta) <= vectorShadow.calibration.maxIouDelta,
      "L’écart raster/vectoriel sort de la calibration",
    );
    assert(
      vectorShadow.summary.byFamily[vectorAngles.family]?.count === 1,
      "Le rapport shadow n’agrège pas les familles de formes",
    );
    const mastery = await page.evaluate(() => ({
      score: window.BezierLab.getState().lastScore.mastered,
      progress: window.BezierLab.getState().progress.levels["angles-nets"].mastered,
    }));
    assert(mastery.score && mastery.progress, "La réussite sans aide n’est pas enregistrée comme maîtrise");
    assert(
      (await page.locator("#stage-result-kicker").textContent()).includes("Maîtrise"),
      "La maîtrise n’est pas distinguée dans le résultat",
    );
    assert(await page.locator("#stage-result-replay").isVisible(), "La relecture comparative n’est pas proposée");
    await page.locator("#stage-result-replay").click();
    assert(
      await page.locator("#stage-frame").evaluate((frame) => frame.classList.contains("is-comparison-replay")),
      "La relecture comparative ne s’active pas",
    );
    assert(
      await page.locator("#comparison-replay-solution").getAttribute("d"),
      "La solution experte n’est pas tracée pendant la relecture",
    );
    assert(await page.locator("#comparison-replay-user").getAttribute("d"), "Le tracé utilisateur n’est pas rejoué");
    await page.locator("#stage-result-replay").click();
    const attemptsBeforeEnter = await page.evaluate(
      () => window.BezierLab.getState().progress.levels["angles-nets"].attempts,
    );
    await page.locator("#stage-result-next").focus();
    await page.keyboard.press("Enter");
    const attemptsAfterEnter = await page.evaluate(
      () => window.BezierLab.getState().progress.levels["angles-nets"].attempts,
    );
    assert(
      attemptsAfterEnter === attemptsBeforeEnter,
      `Entrée dans le résultat recompte une tentative : ${attemptsBeforeEnter} → ${attemptsAfterEnter}`,
    );
    assert(
      (await page.evaluate(() => window.BezierLab.getState().levelId)) !== "angles-nets",
      "Entrée ne passe pas au niveau suivant depuis le résultat",
    );
    await page.keyboard.press("Escape");

    await page.evaluate(() => window.BezierLab.loadLevel("coeur-cuspide"));
    const heartDemo = await page.evaluate(() => window.BezierLevelDemo.start({ force: true }));
    const heartStart = await page.locator("#target-start-layer .target-start-marker").evaluate((marker) => ({
      x: Number(marker.getAttribute("cx")),
      y: Number(marker.getAttribute("cy")),
    }));
    const heartRecipe = await page.evaluate(() =>
      window.BEZIER_BUILTIN_LEVELS.find((level) => level.id === "coeur-cuspide"),
    );
    assert(
      heartDemo?.kind === "handles" && heartDemo.points === heartRecipe.idealNodes,
      `La démo est incomplète : ${JSON.stringify(heartDemo)}`,
    );
    assert(
      heartStart.x === heartRecipe.starts[0].x && heartStart.y === heartRecipe.starts[0].y,
      `Le départ diffère de celui du niveau : ${JSON.stringify(heartStart)}`,
    );
    await checkLessonPresentation(page, "coeur-cuspide");
    const heartFraming = await page.evaluate(() => {
      const home = window.BezierLab.getState().camera.homeViewBox;
      const bounds = document.querySelector("#target-layer path").getBBox();
      return { ratio: Math.min(home[2] / bounds.width, home[3] / bounds.height), home };
    });
    assert(heartFraming.ratio >= 1.2, `La flamme ne dézoome pas assez par défaut : ${JSON.stringify(heartFraming)}`);

    await page.evaluate(() => window.BezierLab.loadLevel("goutte-asymetrique"));
    await page.evaluate(() => window.BezierLevelDemo.start({ force: true }));
    await checkLessonPresentation(page, "goutte-asymetrique");
    await traceLessonGestures(page, "goutte-asymetrique");
    await page.waitForFunction(() => window.BezierLab.getState().finishState?.levelId === "goutte-asymetrique");
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    const guidedDropResult = await page.evaluate(() => ({
      finish: window.BezierLab.getState().finishState,
      report: window.BezierLab.getState().validationReport,
      resultOpen: !document.getElementById("stage-result-sheet")?.hidden,
      resultSuccess: document.getElementById("stage-result-sheet")?.classList.contains("is-success"),
    }));
    assert(
      guidedDropResult.finish?.valid === true &&
        (guidedDropResult.report?.valid === true || (guidedDropResult.resultOpen && guidedDropResult.resultSuccess)),
      `Rejouer exactement le guide Goutte ne produit pas une forme valide : ${JSON.stringify(guidedDropResult)}`,
    );

    await runGuidedLessonChecks(page);

    const outerRingRecipe = await page.evaluate(async () => {
      window.BezierLab.loadLevel("anneau-double");
      window.BezierLab.setProfile("bezier-game");
      window.BezierLab.setGuidedAutoFinish(false);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.BEZIER_BUILTIN_LEVELS.find((level) => level.id === "anneau-double").solution[0].points;
    });
    const ringScreenPoint = async ({ x, y }) =>
      page.locator("#game-stage").evaluate(
        (stage, input) => {
          const point = stage.createSVGPoint();
          point.x = input.x;
          point.y = input.y;
          const screen = point.matrixTransform(stage.getScreenCTM());
          return { x: screen.x, y: screen.y };
        },
        { x, y },
      );
    for (const node of outerRingRecipe) {
      const anchor = await ringScreenPoint(node);
      const handle = await ringScreenPoint(node.out);
      await page.mouse.move(anchor.x, anchor.y);
      await page.mouse.down();
      await page.mouse.move(handle.x, handle.y, { steps: 4 });
      await page.mouse.up();
    }
    const outerRingStart = await ringScreenPoint(outerRingRecipe[0]);
    await page.mouse.click(outerRingStart.x, outerRingStart.y);
    await page.waitForFunction(() => {
      const state = window.BezierLab.getState();
      return state.activePathIndex === null && state.paths[0]?.finished === true;
    });
    const ringControlIsolation = await page.evaluate(() => {
      const controls = Array.from(document.querySelectorAll('[data-path-index="0"]'));
      const marker = document.querySelector("#target-start-layer .target-start-marker");
      return {
        controls: controls.length,
        userPathVisible: Boolean(document.querySelector("#user-path")?.getAttribute("d")),
        nextStart: marker ? [Number(marker.getAttribute("cx")), Number(marker.getAttribute("cy"))] : null,
      };
    });
    const nextRingStart = await page.evaluate(() => {
      const point = window.BEZIER_BUILTIN_LEVELS.find((level) => level.id === "anneau-double").solution[1].points[0];
      return [point.x, point.y].join(",");
    });
    assert(
      ringControlIsolation.controls === 0 &&
        ringControlIsolation.userPathVisible &&
        ringControlIsolation.nextStart?.join(",") === nextRingStart,
      `Anneau double n’isole pas les points du contour terminé : ${JSON.stringify(ringControlIsolation)}`,
    );

    for (const [key, selector] of [
      ["c", "#course-dialog"],
      ["l", "#academy-dialog"],
      ["j", "#learning-dialog"],
    ]) {
      await page.locator("#game-stage").focus();
      await page.keyboard.press(key);
      await page.locator(selector).waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      assert(
        !(await page.locator(selector).evaluate((dialog) => dialog.open)),
        `${selector} ne se ferme pas avec Échap`,
      );
    }
    assert(errors.length === 0, errors.join("\n"));
    return {
      score,
      desktopResultLayout,
      vectorShadow: vectorAngles,
      features: await page.evaluate(() => window.BezierFeatures.loaded()),
    };
  }),
);

await check("Santé du tracé, mesures, aperçu et historique", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    await showAdvancedTools(page);
    await page.evaluate(() => {
      window.BezierLab.loadLevel("nuage-trois-lobes");
      window.BezierLab.setProfile("figma");
    });
    const coordinates = await page.locator("#game-stage").evaluate((stage) => {
      const points = [
        [250, 520],
        [250, 320],
        [500, 150],
        [750, 320],
        [750, 520],
        [500, 520],
        [250, 520],
      ];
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
    assert(
      (await page.evaluate(() => window.BezierLab.getState().paths[0].points.length)) === inserted.beforeCount,
      "L’historique ne retire pas le nœud inséré",
    );
    const before = await page.evaluate(() => {
      window.BezierLab.setHealthVisible(true);
      return { paths: window.BezierLab.getState().paths, report: window.BezierLab.getPathHealth() };
    });
    assert(
      before.report.summary.area > 0 && before.report.summary.perimeter > 0,
      "Les mesures de santé ne sont pas calculées",
    );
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
    assert(
      regionPaint.filled === false && regionPaint.regionFilled === false,
      "Peindre/vider ne vide pas la région fermée",
    );
    assert(regionPaint.pointsUnchanged, "La peinture de région mute le tracé");
    await page.locator("#undo-button").click();
    assert(
      await page.evaluate(() => window.BezierLab.getState().paths[0].regionFilled !== false),
      "L’historique ne restaure pas le fill de région",
    );
    assert(!(await page.locator("#path-health-content").getAttribute("hidden")), "Le panneau de santé reste masqué");
    assert((await page.locator("#health-area").textContent()) !== "—", "L’aire n’est pas affichée");
    assert(
      await page.evaluate(() => window.BezierLab.previewHealthAction("reverse-contour", 0)),
      "L’aperçu d’inversion ne démarre pas",
    );
    assert(
      await page.locator("#path-health-preview").isVisible(),
      "La confirmation aperçu/appliquer n’est pas visible",
    );
    assert(
      (await page.locator("#health-layer .health-preview-path").count()) === 1,
      "Le contour prévisualisé n’est pas superposé",
    );
    await page.locator("#path-health-apply").click();
    const reversed = await page.evaluate(() =>
      window.BezierLab.getState().paths[0].points.map(({ x, y }) => ({ x, y })),
    );
    const expectedReverse = before.paths[0].points
      .slice()
      .reverse()
      .map(({ x, y }) => ({ x, y }));
    assert(JSON.stringify(reversed) === JSON.stringify(expectedReverse), "Le sens du contour n’est pas inversé");
    await page.locator("#undo-button").click();
    const restored = await page.evaluate(() => window.BezierLab.getState().paths);
    assert(JSON.stringify(restored) === JSON.stringify(before.paths), "L’historique ne restaure pas l’inversion");
    assert(
      before.report.issues.some((issue) => issue.code === "redundant-segment"),
      "Le sommet aligné n’est pas proposé à la simplification",
    );
    assert(
      await page.evaluate(() => window.BezierLab.previewHealthAction("remove-redundant", 0)),
      "L’aperçu de simplification ne démarre pas",
    );
    await page.locator("#path-health-apply").click();
    const simplifiedCount = await page.evaluate(() => window.BezierLab.getState().paths[0].points.length);
    assert(
      simplifiedCount === before.paths[0].points.length - 1,
      "La simplification ne retire pas exactement le sommet redondant",
    );
    await page.locator("#undo-button").click();
    assert(
      JSON.stringify(await page.evaluate(() => window.BezierLab.getState().paths)) === JSON.stringify(before.paths),
      "L’historique ne restaure pas la simplification",
    );

    await page.evaluate(() =>
      window.BezierLab.importSvgText(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0L100 100L0 100L100 0Z"/></svg>',
        "croisement.svg",
      ),
    );
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    assert(
      (await page.locator("#workshop-health-layer .health-intersection").count()) === 1,
      "L’Atelier ne superpose pas l’auto-intersection",
    );
    assert(
      (await page.locator("#workshop-diagnostics .diagnostic-message.is-error").count()) >= 1,
      "L’Atelier n’annonce pas l’erreur géométrique",
    );
    assert(errors.length === 0, errors.join("\n"));
    return {
      area: before.report.summary.area,
      perimeter: before.report.summary.perimeter,
      issues: before.report.issues.length,
    };
  }),
);

await check("Booléens Atelier, ordre, aperçu, régions et historique", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    assert((await page.locator("#workshop-dialog").count()) === 0, "Le DOM Atelier est matérialisé au démarrage");
    assert(
      !(await page.evaluate(() => window.BezierWorkshop.isLoaded())),
      "Le contrôleur Atelier est chargé au démarrage",
    );
    assert(
      !(await page.evaluate(() =>
        performance.getEntriesByType("resource").some((entry) => /\/workshop\.js(?:\?|$)/.test(entry.name)),
      )),
      "workshop.js est transféré au démarrage",
    );
    const overlapping =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140"><path d="M10 20H130V120H10Z"/><path d="M80 10H210V100H80Z"/></svg>';
    await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "booleens.svg"), overlapping);
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    assert(
      await page.evaluate(() => window.BezierWorkshop.isLoaded()),
      "Le contrôleur Atelier n’est pas marqué chargé après ouverture",
    );
    assert(
      (await page.locator("#workshop-operand-a option").count()) === 2,
      "Les deux formes ne sont pas proposées comme opérandes",
    );
    assert(
      (await page.locator("#workshop-operand-a").getAttribute("aria-label")) === "Forme A",
      "L’opérande A n’a pas de nom accessible",
    );

    await page.locator("#workshop-constructive-select").click();
    const operandClicks = await page.locator("#workshop-preview").evaluate((preview) =>
      [
        [200, 50],
        [20, 60],
      ].map(([x, y]) => {
        const point = preview.createSVGPoint();
        point.x = x;
        point.y = y;
        const screen = point.matrixTransform(preview.getScreenCTM());
        return { x: screen.x, y: screen.y };
      }),
    );
    for (const click of operandClicks) await page.mouse.click(click.x, click.y);
    let selection = await page.evaluate(() => window.BezierLab.getWorkshopState().constructive);
    assert(selection.a === 1 && selection.b === 0, "La sélection pointeur n’établit pas clairement A puis B");
    await page.locator("#workshop-swap-operands").click();
    selection = await page.evaluate(() => window.BezierLab.getWorkshopState().constructive);
    assert(selection.a === 0 && selection.b === 1, "L’inversion A/B ne change pas l’ordre visible");

    let preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
    assert(
      preview?.operation === "or" && preview.regions.length === 1,
      "L’union ne produit pas une région prévisualisable",
    );
    assert(
      (await page.locator("#workshop-constructive-layer .workshop-constructive-preview-path").count()) === 1,
      "L’union n’est pas superposée sans mutation",
    );
    assert(
      (await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount)) === 2,
      "L’aperçu d’union modifie la source",
    );
    await page.locator("#workshop-constructive-cancel").click();
    assert(
      (await page.locator("#workshop-constructive-layer path").count()) === 0,
      "Annuler laisse l’aperçu booléen affiché",
    );

    await page.getByRole("button", { name: "Intersection", exact: true }).click();
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
    assert(preview?.regions.length === 1, "L’intersection chevauchante est vide");
    assert(
      await page.evaluate(() => window.BezierLab.applyWorkshopBooleanPreview()),
      "L’intersection n’est pas appliquée",
    );
    let applied = await page.evaluate(() => window.BezierLab.getWorkshopState());
    assert(
      applied.geometryCount === 1 && applied.constructive.history === 1,
      "L’application ne crée pas un objet importable et une entrée d’historique",
    );
    assert(
      await page.evaluate(() => window.BezierLab.undoWorkshopBooleanApplication()),
      "L’application booléenne ne s’annule pas",
    );
    assert(
      (await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount)) === 2,
      "L’historique ne restaure pas les deux opérandes",
    );

    await page.evaluate(() => {
      window.BezierLab.setWorkshopOperands(0, 1);
      window.BezierLab.setWorkshopBooleanOperation("not");
    });
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
    assert(preview?.regions.length === 1, "A − B ne produit pas la région attendue");
    await page.evaluate(() => window.BezierLab.setWorkshopBooleanOperation("xor"));
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
    assert(preview?.regions.length === 2, "L’exclusion ne décompose pas les régions indépendantes");

    const disjoint =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100"><path d="M10 10H90V90H10Z"/><path d="M150 10H230V90H150Z"/></svg>';
    await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "vide.svg"), disjoint);
    await page.evaluate(() => window.BezierLab.setWorkshopBooleanOperation("and"));
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
    assert(preview && preview.regions.length === 0, "L’intersection disjointe n’expose pas un état vide explicite");
    assert(await page.locator("#workshop-constructive-apply").isDisabled(), "Un résultat vide peut être appliqué");
    assert(
      (await page.locator("#workshop-constructive-status").textContent()).includes("Résultat vide"),
      "L’état vide n’est pas expliqué",
    );

    const ambiguous =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140"><path d="M10 10L130 130L10 130L130 10Z"/><path d="M90 20H220V120H90Z"/></svg>';
    await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "ambigu.svg"), ambiguous);
    const beforeAmbiguous = await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount);
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopBoolean());
    assert(preview === null, "Une topologie ambiguë produit un résultat partiel");
    assert(
      (await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount)) === beforeAmbiguous,
      "L’échec numérique modifie le document",
    );
    assert(
      (await page.locator("#workshop-constructive-status").textContent()).includes("Aperçu impossible"),
      "L’échec n’est pas actionnable",
    );
    assert(errors.length === 0, errors.join("\n"));
    return { unionRegions: 1, xorRegions: 2, emptyRegions: 0, restoredContours: 2 };
  }),
);

await check("Atelier : snapshot Worker immuable et mutations bloquées pendant le calcul", async () =>
  withContext({ viewport: { width: 1280, height: 820 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean&debug=1`, { waitUntil: "networkidle" });
    await showAdvancedTools(page);
    await page.locator("#workshop-button").click();
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    assert(
      (await page.locator("#workshop-reference-catalog [data-reference-shape]").count()) === 3,
      "Le catalogue caché ne propose pas les trois SVG de référence du tutoriel Bézier Game",
    );
    await page.locator("#workshop-reference-catalog > summary").click();
    await page.locator('[data-reference-shape="heart"]').click();
    const referenceState = await page.evaluate(() => window.BezierLab.getWorkshopState());
    assert(
      referenceState?.fileName === "the-bezier-game-heart.svg" && referenceState.geometryCount === 1,
      `Le SVG de référence Cœur ne s’importe pas dans l’Atelier : ${JSON.stringify(referenceState)}`,
    );
    await page.locator("#workshop-close-button").click();
    // Le catalogue et le test de concurrence ont chacun leur session Atelier :
    // le premier ne doit ni créer ni fermer le faux Worker du second.
    await page.reload({ waitUntil: "networkidle" });
    await page.evaluate(() => {
      const original = window.BezierGeometry;
      const delayed = [];
      window.__bezierOriginalGeometry = original;
      window.__bezierDelayedGeometry = delayed;
      window.BezierGeometry = Object.freeze({
        ...original,
        createWorkerClient(...args) {
          const real = original.createWorkerClient(...args);
          return {
            runLatest: (...request) =>
              new Promise((resolve, reject) => delayed.push({ real, request, resolve, reject })),
            close: () => real.close(),
            status: () => real.status(),
          };
        },
      });
      window.__releaseBezierGeometry = async () => {
        const pending = delayed.shift();
        if (!pending) throw new Error("Aucune requête Worker différée");
        try {
          pending.resolve(await pending.real.runLatest(...pending.request));
        } catch (error) {
          pending.reject(error);
        }
      };
    });
    const overlapping =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140"><path d="M10 20H130V120H10Z"/><path d="M80 10H210V100H80Z"/></svg>';
    await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "snapshot-worker.svg"), overlapping);
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    await page.evaluate(() => {
      window.BezierLab.setWorkshopOperands(0, 1);
      window.BezierLab.setWorkshopBooleanOperation("or");
    });
    await page.locator("#workshop-constructive-preview").focus();
    await page.evaluate(() => {
      window.__bezierWorkshopPreview = window.BezierLab.previewWorkshopBoolean();
    });
    await page.waitForFunction(
      () => document.querySelector("#workshop-constructive-card")?.getAttribute("aria-busy") === "true",
    );
    const blocked = await page.evaluate(() => {
      const before = window.BezierLab.getWorkshopState().constructive;
      const attempts = {
        operands: window.BezierLab.setWorkshopOperands(1, 0),
        operation: window.BezierLab.setWorkshopBooleanOperation("xor"),
        offsetOperand: window.BezierLab.setWorkshopOffsetOperand(1),
        offsetDistance: window.BezierLab.setWorkshopOffsetDistance(77),
        cancel: window.BezierLab.cancelWorkshopConstructivePreview(),
      };
      return { before, after: window.BezierLab.getWorkshopState().constructive, attempts };
    });
    assert(
      Object.values(blocked.attempts).every((value) => value === false),
      `Une mutation est acceptée pendant busy : ${JSON.stringify(blocked.attempts)}`,
    );
    assert(
      blocked.after.a === blocked.before.a &&
        blocked.after.b === blocked.before.b &&
        blocked.after.operation === blocked.before.operation &&
        blocked.after.offsetDistance === blocked.before.offsetDistance,
      "Les opérandes ou la distance ont muté pendant le calcul",
    );
    assert(
      (await page
        .locator(
          "#workshop-constructive-card button:not([disabled]), #workshop-constructive-card select:not([disabled])",
        )
        .count()) === 0,
      "Un contrôle booléen reste interactif pendant le calcul",
    );
    await page.evaluate(() => window.__releaseBezierGeometry());
    const preview = await page.evaluate(() => window.__bezierWorkshopPreview);
    assert(
      preview?.a === 0 && preview?.b === 1 && preview?.operation === "or",
      `Le résultat n’utilise pas le snapshot initial : ${JSON.stringify(preview)}`,
    );
    assert(
      await page.evaluate(() => document.activeElement?.id === "workshop-constructive-preview"),
      "Le focus du déclencheur Worker n’est pas restauré",
    );
    await page.evaluate(() => {
      window.BezierGeometry = window.__bezierOriginalGeometry;
      delete window.__bezierOriginalGeometry;
      delete window.__bezierDelayedGeometry;
      delete window.__releaseBezierGeometry;
      delete window.__bezierWorkshopPreview;
    });
    assert(errors.length === 0, errors.join("\n"));
    return { snapshot: { a: preview.a, b: preview.b, operation: preview.operation }, focusRestored: true };
  }),
);

await check("Offsets Atelier, formes composées, disparition, aperçu ouvert et historique", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    const compound =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -30 160 160"><path fill-rule="evenodd" d="M0 0H100V100H0Z M25 25V75H75V25Z"/></svg>';
    await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "marge-composee.svg"), compound);
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    assert(
      (await page.locator("#workshop-offset-operand option").count()) === 1,
      "Les contours d’une forme composée ne sont pas dissociés en opérandes d’offset",
    );
    assert(
      (await page.locator("#workshop-offset-operand option").textContent()).includes("2 contours"),
      "La forme composée n’est pas nommée explicitement",
    );

    await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(10));
    let preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
    assert(
      preview?.distance === 10 && !preview.open && preview.regions.length === 1,
      "La marge extérieure ne produit pas une région fermée",
    );
    assert(preview.regions[0].holes === 1, "La marge extérieure perd la relation extérieur/trou");
    assert(
      (await page.locator("#workshop-offset-output").textContent()) === "+10",
      "La distance numérique signée n’est pas affichée",
    );
    assert(
      (await page.locator("#workshop-constructive-layer .workshop-offset-preview-path").count()) === 1,
      "La zone de sécurité n’est pas superposée",
    );
    assert(
      (await page.evaluate(() => window.BezierLab.getWorkshopState().geometryCount)) === 2,
      "L’aperçu d’offset modifie la source",
    );
    await page.locator("#workshop-offset-safety").uncheck();
    assert(
      (await page.locator("#workshop-constructive-layer .workshop-offset-preview-path").count()) === 0,
      "Désactiver la zone de sécurité laisse l’overlay visible",
    );
    await page.locator("#workshop-offset-safety").check();

    await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(-10));
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
    assert(
      preview?.regions.length === 1 && preview.regions[0].holes === 1,
      "Le retrait modéré brise la topologie composée",
    );
    await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(-60));
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
    assert(preview && preview.regions.length === 0, "Le retrait extrême n’expose pas la disparition de région");
    assert(await page.locator("#workshop-offset-apply").isDisabled(), "Une région disparue peut être créée");
    assert(
      (await page.locator("#workshop-offset-status").textContent()).includes("disparaît"),
      "La disparition n’est pas expliquée",
    );

    await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(10));
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
    assert(preview?.regions[0]?.holes === 1, "La marge à créer n’est plus composée");
    assert(
      await page.evaluate(() => window.BezierLab.applyWorkshopOffsetPreview()),
      "La marge fermée n’est pas créée comme nouvelle géométrie",
    );
    let applied = await page.evaluate(() => window.BezierLab.getWorkshopState());
    assert(
      applied.geometryCount === 4 && applied.constructive.history === 1,
      "La création ne conserve pas source, région, trou et historique",
    );
    assert(
      await page.evaluate(() => window.BezierLab.undoWorkshopBooleanApplication()),
      "La création d’offset ne s’annule pas",
    );
    applied = await page.evaluate(() => window.BezierLab.getWorkshopState());
    assert(
      applied.geometryCount === 2 && applied.constructive.history === 0,
      "L’annulation ne restaure pas la forme composée source",
    );

    const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 100"><path d="M10 50H210"/></svg>';
    await page.evaluate((svg) => window.BezierLab.importSvgText(svg, "chemin-ouvert.svg"), open);
    await page.evaluate(() => window.BezierLab.setWorkshopOffsetDistance(12));
    preview = await page.evaluate(() => window.BezierLab.previewWorkshopOffset());
    assert(preview?.open && preview.regions.length === 1, "Le chemin ouvert n’offre pas son aperçu parallèle");
    assert(!/Z\s*$/i.test(preview.regions[0].pathData), "L’aperçu ouvert invente une fermeture");
    assert(
      (await page.locator("#workshop-constructive-layer .workshop-offset-preview-path.is-open").count()) === 1,
      "L’aperçu ouvert n’est pas distingué visuellement",
    );
    assert(
      await page.locator("#workshop-offset-apply").isDisabled(),
      "Un offset ouvert sans caps peut être converti en géométrie",
    );
    assert(
      (await page.locator(".workshop-offset-limit").textContent()).includes("caps"),
      "La limite sur caps, onglets et biseaux n’est pas documentée dans l’interface",
    );
    assert(errors.length === 0, errors.join("\n"));
    return { outwardHoles: 1, inwardHoles: 1, disappeared: true, openPreview: true };
  }),
);

await check("Académie vectorielle : intersections, booléens, offsets et recommandations", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    const gameProgressBeforeAcademy = await page.evaluate(() => JSON.stringify(window.BezierLab.getState().progress));
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("intersections");
      window.BezierAcademy.setPhase("practice");
    });
    await page.locator("#academy-dialog").waitFor({ state: "visible" });
    const academyType = await page.evaluate(() => {
      const size = (selector) => Number.parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
      return {
        subtitle: size("#academy-subtitle"),
        theory: size("#academy-theory-summary"),
        challenge: size("#academy-challenge-copy"),
        live: size("#academy-live-status"),
        nav: size(".academy-nav-copy strong"),
        phase: size(".academy-phase-switcher button"),
      };
    });
    assert(
      Object.values(academyType).every((value) => value >= 13),
      `L’Académie reste en police trop petite : ${JSON.stringify(academyType)}`,
    );
    assert(
      (await page.locator("#academy-module-list .academy-module-button").count()) === 12,
      "L’Académie n’expose pas les douze laboratoires",
    );

    await page.locator("[data-intersection-y]").fill("150");
    assert(
      (await page.locator(".academy-intersection-point").count()) === 1,
      "Déplacer la branche ne fait pas apparaître le croisement",
    );
    const provenance = await page.locator("#academy-live-readout").textContent();
    assert(
      provenance.includes("segment 0") && provenance.includes("segment 2") && provenance.includes("t "),
      "Le croisement n’affiche pas ses deux provenances segment/t",
    );
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Le défi d’auto-intersection ne reconnaît pas le croisement localisé",
    );
    await page.locator("#academy-primary-action").click();
    assert(
      await page.evaluate(() => window.BezierAcademy.getState().progress.intersections.practice),
      "Le résultat d’intersection n’alimente pas la progression",
    );

    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator("#academy-primary-action").click();
    let adaptive = await page.evaluate(() => window.BezierAcademy.getState());
    assert(
      adaptive.recommendation?.id === "intersections" && adaptive.recommendation.phase === "master",
      "Un échec ne recommande pas l’exercice Académie concerné",
    );
    await page.locator("[data-intersection-y]").fill("430");
    assert(
      (await page.locator(".academy-intersection-point").count()) === 0,
      "Le croisement ne disparaît pas après déplacement de la branche",
    );
    await page.locator("#academy-primary-action").click();
    adaptive = await page.evaluate(() => window.BezierAcademy.getState());
    assert(
      adaptive.progress.intersections.master && adaptive.recommendation === null,
      "La maîtrise ne clôt pas la recommandation adaptative",
    );

    await page.evaluate(() => {
      window.BezierAcademy.selectModule("booleans", "practice");
    });
    await page.locator('[data-academy-boolean="and"]:not([disabled])').click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Intersection · 1 région" }).waitFor();
    assert((await page.locator(".academy-vector-role").count()) === 3, "Les rôles A, B et R ne sont pas visibles");
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Le laboratoire ne reconnaît pas l’intersection booléenne",
    );
    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator('[data-academy-boolean="xor"]:not([disabled])').click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Exclusion · 2 régions" }).waitFor();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Le laboratoire ne reconnaît pas les deux régions XOR",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("offsets", "practice"));
    await page.locator("[data-academy-offset]").fill("-60");
    await page.locator("#academy-canvas-badge").filter({ hasText: "-60 · 0 région" }).waitFor();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Le laboratoire d’offset ne reconnaît pas la disparition",
    );
    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator("#academy-canvas-badge").filter({ hasText: "-4 · 1 région" }).waitFor();
    assert(
      !(await page.evaluate(() => window.BezierAcademy.validate())).success,
      "La maîtrise de l’offset est acquise sans déplacer le curseur",
    );
    await page.locator("[data-academy-offset]").fill("10");
    await page.locator("#academy-canvas-badge").filter({ hasText: "+10 · 1 région" }).waitFor();
    const offsetReadout = await page.locator("#academy-live-readout").textContent();
    assert(
      offsetReadout.includes("Trous résultat1"),
      "La marge pédagogique ne conserve pas le trou dans son alternative textuelle",
    );
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Le laboratoire ne reconnaît pas la marge extérieure trouée",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("strokes", "understand"));
    assert(
      (await page.locator("#academy-stroke-align-clip").count()) === 0,
      "Le défaut SVG affiche encore un clip d’alignement",
    );
    assert(
      await page.locator("[data-stroke-align='inside']").isDisabled(),
      "SVG ouvert ou verrouillé propose encore un alignement intérieur",
    );
    await page.locator("[data-stroke-closed]").check();
    await page.locator('[data-stroke-reference="figma"]').click();
    await page.locator("[data-stroke-align='inside']").click();
    const strokeReadout = await page.locator("#academy-live-readout").textContent();
    assert(
      strokeReadout.includes("Intérieur") && strokeReadout.includes("clip"),
      "L’alignement intérieur n’est pas lu au clavier",
    );
    assert(
      (await page.locator("#academy-stroke-align-clip").count()) === 1,
      "L’alignement intérieur n’active pas le clip de peinture",
    );
    assert(
      await page.evaluate(() => window.BezierAcademy.getState().lab.align === "inside"),
      "Figma fermé n’applique pas l’alignement intérieur",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("compound", "practice"));
    await page.locator("[data-fill-closed]").uncheck();
    assert(
      !(await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Un sous-chemin ouvert est accepté comme trou structurel",
    );
    await page.locator("[data-fill-closed]").check();
    await page.locator('[data-fill-direction="opposite"]').click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "L’exercice sens/règle/fermeture ne reconnaît pas le trou nonzero",
    );
    await page.locator("[data-compound-island]").check();
    await page.locator('[data-compound-probe="island"]').click();
    const islandReadout = await page.locator("#academy-live-readout").textContent();
    assert(
      islandReadout.includes("Îlot") && islandReadout.includes("Winding"),
      "L’îlot et le winding ne sont pas lisibles au clavier",
    );
    assert((await page.locator("[data-winding-ray]").count()) === 1, "Le rayon de winding n’est pas dessiné");
    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator('[data-fill-rule="evenodd"]').click();
    await page.locator('[data-fill-direction="same"]').click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "L’exercice evenodd dépend encore à tort du sens",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("regions", "practice"));
    await page.locator("#academy-controls [data-region-id='couronne']").click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Peindre la couronne et laisser le trou vide ne reproduit pas l’anneau nonzero",
    );
    await page.locator("#academy-primary-action").click();
    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator("#academy-controls [data-region-id='chevauchement']").click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Le seau ne peint pas le chevauchement qu’evenodd laisse vide",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("topology", "understand"));
    await page.locator('[data-assembly-verb="unite"]').click();
    const topologyReadout = await page.locator("#academy-live-readout").textContent();
    assert(topologyReadout.includes("aire"), "Unite n’est pas lu comme une fusion d’aires");
    await page.evaluate(() => window.BezierAcademy.setPhase("practice"));
    await page.locator('.academy-topology-endpoint[data-path-id="a"][data-endpoint="end"]').click();
    await page.locator('.academy-topology-endpoint[data-path-id="b"][data-endpoint="start"]').click();
    await page.locator('[data-topology-action="join"]').click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Joindre deux chemins n’est plus reconnu",
    );
    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator('.academy-topology-node[data-path-id="diamond"][data-node-index="1"]').click();
    await page.locator('[data-topology-action="open"]').click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Ouvrir le losange n’est plus reconnu",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("builder", "practice"));
    const overlapFace = page.locator("#academy-canvas [data-builder-id='overlap']");
    await overlapFace.click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.getState().lab.kept)).includes("overlap"),
      "Le clic direct Shape Builder ne garde pas la cellule",
    );
    await page.locator("#academy-canvas [data-builder-id='overlap']").click({ modifiers: ["Alt"] });
    assert(
      !(await page.evaluate(() => window.BezierAcademy.getState().lab.kept)).includes("overlap"),
      "Alt-clic direct Shape Builder ne retire pas la cellule",
    );
    await page.locator("#academy-canvas [data-builder-id='a-only']").click();
    const builderDrag = await page.locator("#academy-canvas").evaluate((canvas) =>
      [
        [150, 250],
        [350, 250],
      ].map(([x, y]) => {
        const point = canvas.createSVGPoint();
        point.x = x;
        point.y = y;
        const screen = point.matrixTransform(canvas.getScreenCTM());
        return { x: screen.x, y: screen.y };
      }),
    );
    await page.mouse.move(builderDrag[0].x, builderDrag[0].y);
    await page.mouse.down();
    await page.evaluate(() => document.querySelector("[data-builder-apply]")?.click());
    const duringBuilderDrag = await page.evaluate(() => window.BezierAcademy.getState().lab);
    assert(
      !duringBuilderDrag.applied && !duringBuilderDrag.pending,
      "Appliquer a lancé une mutation pendant le drag Shape Builder",
    );
    await page.mouse.move(builderDrag[1].x, builderDrag[1].y, { steps: 5 });
    await page.mouse.up();
    const mergedByDrag = await page.evaluate(() => window.BezierAcademy.getState().lab);
    assert(
      mergedByDrag.groups.some((group) => group.includes("a-only") && group.includes("overlap")),
      "Le glisser direct ne fusionne pas les cellules adjacentes",
    );
    assert(!mergedByDrag.applied, "Le glisser Shape Builder applique silencieusement le résultat");
    await page.evaluate(() => window.BezierAcademy.resetCurrent());
    await page.locator("#academy-controls [data-builder-id='overlap']").click();
    await page.locator("[data-builder-preview]").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Aperçu" }).waitFor();
    assert(
      (await page.locator(".academy-vector-result.is-preview").count()) >= 1,
      "L’aperçu Shape Builder n’est pas superposé",
    );
    assert(
      !(await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Un aperçu Shape Builder est accepté comme application",
    );
    await page.locator("[data-builder-apply]").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
    assert(
      (await page.locator(".academy-vector-result.is-preview").count()) === 0,
      "Appliquer laisse l’overlay d’aperçu",
    );
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Garder le chevauchement puis appliquer n’est pas reconnu comme Shape Builder",
    );
    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator("#academy-controls [data-builder-id='a-only']").click();
    await page.locator("#academy-controls [data-builder-id='overlap']").click();
    await page.locator("[data-builder-merge]").click();
    await page.locator("[data-builder-apply]").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "La fusion A + chevauchement n’est pas reconnue",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("readings", "practice"));
    await page.locator("#academy-controls [data-reading-id='couronne']").click();
    await page.locator("[data-reading-apply]").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Assembler l’anneau par Shape Builder n’est pas reconnu",
    );
    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator("#academy-controls [data-reading-id='couronne']").click();
    await page.locator("[data-reading-apply]").click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Appliqué" }).waitFor();
    await page.locator('[data-hole-reading="nonzero"]').click();
    await page.locator('[data-hole-reading="regions"]').click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Les trois lectures du même trou ne valident pas la maîtrise",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("compare", "practice"));
    await page.locator('[data-compare-op="and"]').click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Intersect · 1 région" }).waitFor();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Intersect n’aligne pas les trois lectures sur une région",
    );
    await page.evaluate(() => window.BezierAcademy.setPhase("master"));
    await page.locator('[data-compare-op="xor"]').click();
    await page.locator("#academy-canvas-badge").filter({ hasText: "Exclude · 2 régions" }).waitFor();
    await page.locator('[data-compare-layer="figma"]').click();
    assert(
      (await page.evaluate(() => window.BezierAcademy.validate())).success,
      "Le calque résultat Figma n’est pas identifié",
    );
    assert(
      (await page.evaluate(() => JSON.stringify(window.BezierLab.getState().progress))) === gameProgressBeforeAcademy,
      "Les laboratoires modifient les scores ou la progression des niveaux",
    );
    assert(errors.length === 0, errors.join("\n"));
    return {
      modules: 12,
      localizedIntersection: true,
      xorRegions: 2,
      offsetDisappeared: true,
      adaptiveRecommendation: true,
      regionNonzeroHole: true,
      shapeBuilder: true,
      compareReadings: true,
      joinUniteMerge: true,
      holeReadings: true,
    };
  }),
);

await check("Académie : réponse Worker obsolète ignorée et panneau verrouillé", async () =>
  withContext({ viewport: { width: 1280, height: 820 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    await page.evaluate(() => {
      const original = window.BezierGeometry;
      const delayed = [];
      const clients = [];
      window.__bezierOriginalGeometry = original;
      window.BezierGeometry = Object.freeze({
        ...original,
        createWorkerClient(...args) {
          const real = original.createWorkerClient(...args);
          clients.push(real);
          return {
            runLatest: (...request) =>
              new Promise((resolve, reject) => delayed.push({ real, request, resolve, reject })),
            close: () => {},
            status: () => real.status(),
          };
        },
      });
      window.__releaseAcademyGeometry = async () => {
        const pending = delayed.shift();
        if (!pending) throw new Error("Aucune requête Académie différée");
        try {
          pending.resolve(await pending.real.runLatest(...pending.request));
        } catch (error) {
          pending.reject(error);
        }
      };
      window.__closeAcademyGeometry = () => clients.forEach((client) => client.close());
    });
    await page.evaluate(async () => {
      await window.BezierFeatures.load("academy");
      window.BezierAcademy.open("offsets");
    });
    await page.locator("#academy-dialog").waitFor({ state: "visible" });
    await page.waitForFunction(
      () => window.BezierAcademy.getState().moduleId === "offsets" && window.BezierAcademy.getState().lab.pending,
    );
    const pending = await page.evaluate(() => window.BezierAcademy.getState());
    assert(Number.isInteger(pending.lab.pendingToken), "L’offset Académie n’expose pas son token pending");
    assert(
      (await page
        .locator(
          "#academy-controls button:not([disabled]), #academy-controls input:not([disabled]), #academy-controls select:not([disabled]), #academy-controls textarea:not([disabled])",
        )
        .count()) === 0,
      "Le panneau Académie reste interactif pendant le Worker",
    );
    await page.evaluate(() => window.BezierAcademy.selectModule("regions", "practice"));
    assert(
      (await page.evaluate(() => window.BezierAcademy.getState().moduleId)) === "regions",
      "Le changement de module ne ferme pas le calcul courant",
    );
    await page.evaluate(() => window.__releaseAcademyGeometry());
    await page.waitForTimeout(80);
    const after = await page.evaluate(() => window.BezierAcademy.getState());
    assert(
      after.moduleId === "regions" && after.lab.pending !== true,
      "La réponse offset obsolète a republié un état pending",
    );
    assert(
      !Object.prototype.hasOwnProperty.call(after.lab, "regions") ||
        after.lab.regions === undefined ||
        after.lab.regions === null,
      "La réponse offset obsolète a pollué le labo Régions",
    );
    await page.evaluate(() => {
      window.__closeAcademyGeometry();
      window.BezierGeometry = window.__bezierOriginalGeometry;
      delete window.__bezierOriginalGeometry;
      delete window.__releaseAcademyGeometry;
      delete window.__closeAcademyGeometry;
    });
    assert(errors.length === 0, errors.join("\n"));
    return { staleIgnored: true, pendingToken: pending.lab.pendingToken };
  }),
);

await check("Géométrie identique en modes précis, auto et économie sur desktop et mobile", async () => {
  const cases = [
    { mode: "precise", viewport: { width: 1440, height: 900 }, device: "desktop" },
    { mode: "auto", viewport: { width: 390, height: 844 }, device: "mobile" },
    { mode: "economy", viewport: { width: 1280, height: 820 }, device: "desktop" },
  ];
  const reports = [];
  for (const testCase of cases) {
    const detail = await withContext(
      { viewport: testCase.viewport, isMobile: testCase.device === "mobile", hasTouch: testCase.device === "mobile" },
      async (context) => {
        const page = await context.newPage();
        const errors = collectRuntimeErrors(page);
        await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean&quality=${testCase.mode}`, {
          waitUntil: "networkidle",
        });
        await showAdvancedTools(page);
        const result = await page.evaluate(async (mode) => {
          window.BezierLab.setPerformanceMode(mode);
          const client = window.BezierGeometry.createWorkerClient();
          try {
            const booleanResult = await client.boolean(
              window.BezierGeometry.packContour([
                [0, 0],
                [100, 0],
                [100, 100],
                [0, 100],
              ]),
              window.BezierGeometry.packContour([
                [50, -20],
                [120, -20],
                [120, 60],
                [50, 60],
              ]),
              "xor",
            );
            const offsetResult = await client.offset(
              [
                window.BezierGeometry.packContour([
                  [0, 0],
                  [100, 0],
                  [100, 100],
                  [0, 100],
                ]),
              ],
              -10,
            );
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
        const checked = await page
          .locator(`#performance-mode-switcher [data-performance-mode="${testCase.mode}"]`)
          .getAttribute("aria-checked");
        assert(
          result.selected === testCase.mode && result.dataset === testCase.mode && checked === "true",
          `Le mode ${testCase.mode} n’est pas sélectionné de façon accessible : ${JSON.stringify({ selected: result.selected, dataset: result.dataset, checked })}`,
        );
        assert(
          result.score.supported && result.intersections === 1,
          `Le mode ${testCase.mode} altère le diagnostic ou le score`,
        );
        assert(errors.length === 0, errors.join("\n"));
        return { ...testCase, result };
      },
    );
    reports.push(detail);
  }
  const signatures = reports.map(({ result }) =>
    JSON.stringify({
      boolean: result.boolean,
      offset: result.offset,
      score: result.score,
      intersections: result.intersections,
    }),
  );
  assert(new Set(signatures).size === 1, "Les résultats géométriques diffèrent entre précis, auto et économie");
  return reports.map(({ mode, device, result }) => ({
    mode,
    device,
    regions: result.boolean.length,
    vectorIou: result.score.vectorIou,
  }));
});

await check("Accessibilité WCAG des laboratoires et contrôles constructifs", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    await showAdvancedTools(page);

    const academyTrigger = page.locator("#learning-button");
    await academyTrigger.focus();
    await page.keyboard.press("Enter");
    await page.locator("#learning-dialog").waitFor({ state: "visible" });
    await page.locator("#learning-primary-tabs [data-learning-view='academy']").click();
    await page.locator("#learning-view-root [data-kind='academy']").first().click();
    await page.locator("#academy-dialog").waitFor({ state: "visible" });
    assert(
      (await page.locator("#academy-module-list [aria-current='step']").count()) === 1,
      "L’Académie n’a pas un seul module courant",
    );
    assert(
      (await page.locator("#academy-module-list [aria-current='false']").count()) === 0,
      "Les modules inactifs exposent encore aria-current=false",
    );
    assert(
      await page.evaluate(() => document.activeElement?.id === "academy-canvas"),
      "L’Académie ne place pas le focus dans le laboratoire",
    );
    assert(
      (await page.locator('.academy-phase-switcher[role="group"] [aria-pressed="true"]').count()) === 1,
      "La phase active n’est pas exposée comme bouton bascule",
    );
    const phaseBeforeEditableEnter = await page.evaluate(() => {
      const editor = document.createElement("div");
      editor.contentEditable = "true";
      editor.innerHTML = '<span id="academy-editable-child" tabindex="0">Zone éditable imbriquée</span>';
      document.querySelector("#academy-dialog")?.append(editor);
      editor.querySelector("span")?.focus();
      return window.BezierAcademy.getState().phase;
    });
    await page.keyboard.press("Enter");
    assert(
      (await page.evaluate(() => {
        document.querySelector("#academy-editable-child")?.parentElement?.remove();
        return window.BezierAcademy.getState().phase;
      })) === phaseBeforeEditableEnter,
      "Entrée est volée à un descendant contenteditable",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("intersections", "master"));
    const intersectionHandle = page.getByRole("slider", { name: "Déplacer la branche" });
    await intersectionHandle.focus();
    const before = Number(await intersectionHandle.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowUp");
    const after = Number(await page.getByRole("slider", { name: "Déplacer la branche" }).getAttribute("aria-valuenow"));
    assert(after === before - 10, "Le slider SVG d’auto-intersection ne répond pas au clavier");
    const intersectionDescription = await page.locator("#academy-live-readout").textContent();
    assert(
      intersectionDescription.includes("Branche 1") && intersectionDescription.includes("Branche 2"),
      "Le schéma d’intersection n’a pas d’alternative textuelle complète",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("booleans", "master"));
    const intersectionOperation = page.locator('[data-academy-boolean="and"]');
    await intersectionOperation.waitFor({ state: "visible" });
    await page.waitForFunction(() => !document.querySelector('[data-academy-boolean="and"]')?.disabled);
    await intersectionOperation.focus();
    await page.keyboard.press("Enter");
    await page.locator("#academy-canvas-badge").filter({ hasText: "Intersection · 1 région" }).waitFor();
    await page.waitForFunction(
      () => document.querySelector("#academy-canvas-frame")?.getAttribute("aria-busy") === "false",
    );
    assert(
      (await page.locator('[data-academy-boolean="and"]').getAttribute("aria-pressed")) === "true",
      "L’opération booléenne active n’est pas annoncée",
    );
    assert(
      await page.evaluate(() => document.activeElement?.dataset.academyBoolean === "and"),
      "Le focus booléen est perdu après le calcul Worker",
    );

    await page.evaluate(() => window.BezierAcademy.selectModule("offsets", "master"));
    await page.waitForFunction(
      () => document.querySelector("#academy-canvas-frame")?.getAttribute("aria-busy") === "false",
    );
    const academyOffset = page.getByRole("slider", { name: "Distance signée de l’offset" });
    assert(
      (await academyOffset.getAttribute("aria-describedby")) === "academy-live-readout",
      "Le curseur d’offset n’est pas relié à sa lecture textuelle",
    );
    await academyOffset.focus();
    const offsetBefore = Number(await academyOffset.inputValue());
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(
      () => document.querySelector("#academy-canvas-frame")?.getAttribute("aria-busy") === "false",
    );
    assert(
      Number(await page.getByRole("slider", { name: "Distance signée de l’offset" }).inputValue()) < offsetBefore,
      "Le curseur d’offset ne répond pas au clavier",
    );
    assert(
      await page.evaluate(() => document.activeElement?.matches?.("[data-academy-offset]")),
      "Le focus offset est perdu après le calcul Worker",
    );

    const academyContrast = await page.evaluate(() => {
      function rgb(value) {
        const srgb = value.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
        if (srgb) return srgb.slice(1).map((part) => Number(part) * 255);
        const legacy = value.match(/rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
        if (legacy) return legacy.slice(1).map(Number);
        throw new Error(`Couleur non résolue : ${value}`);
      }
      function luminance(value) {
        return rgb(value)
          .map((channel) => channel / 255)
          .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
          .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
      }
      function background(element) {
        for (let node = element; node; node = node.parentElement) {
          const value = getComputedStyle(node).backgroundColor;
          const legacyAlpha = value.match(/^rgba\([^)]*[,\s]([\d.]+)\)$/)?.[1];
          const modernAlpha = value.match(/\/\s*([\d.]+)\s*\)$/)?.[1];
          const alpha = legacyAlpha ?? modernAlpha;
          if (value && value !== "transparent" && (alpha === undefined || Number(alpha) >= 0.999)) return value;
        }
        return getComputedStyle(document.body).backgroundColor;
      }
      return ["#academy-live-status", ".academy-control-note span", ".academy-compute-button"].map((selector) => {
        const element = document.querySelector(selector);
        const foreground = getComputedStyle(element).color;
        const values = [luminance(foreground), luminance(background(element))].sort((a, b) => b - a);
        return { selector, ratio: (values[0] + 0.05) / (values[1] + 0.05) };
      });
    });
    for (const sample of academyContrast)
      assert(sample.ratio >= 4.5, `${sample.selector} contraste insuffisant : ${sample.ratio.toFixed(2)}:1`);

    await page.keyboard.press("Escape");
    await page.locator("#academy-dialog").waitFor({ state: "hidden" });
    assert(
      await page.evaluate(() => document.activeElement?.id === "learning-button"),
      "Fermer l’Académie ne restaure pas le focus au bouton Apprendre",
    );

    await page.evaluate(() =>
      window.BezierLab.importSvgText(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140"><path d="M10 20H130V120H10Z"/><path d="M80 10H210V100H80Z"/></svg>',
        "accessibilite.svg",
      ),
    );
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    assert(
      await page.evaluate(() => document.querySelector("#workshop-dialog")?.contains(document.activeElement)),
      "L’Atelier n’établit pas le focus dans la modale",
    );
    assert(
      (await page.locator('#workshop-constructive-status[role="status"][aria-live="polite"]').count()) === 1,
      "Le statut booléen n’est pas annoncé",
    );
    assert(
      (await page.locator('#workshop-offset-status[role="status"][aria-live="polite"]').count()) === 1,
      "Le statut d’offset n’est pas annoncé",
    );
    assert(
      (await page.getByRole("slider", { name: "Distance signée" }).getAttribute("aria-describedby"))?.includes(
        "workshop-offset-limit",
      ),
      "Le curseur de marge ne décrit pas sa limite sur les chemins ouverts",
    );
    assert(
      (await page.locator("#workshop-constructive-layer").getAttribute("aria-hidden")) === "true",
      "L’overlay constructif est exposé comme contenu redondant",
    );
    assert(
      (await page
        .locator("#workshop-constructive-layer")
        .evaluate((element) => getComputedStyle(element).pointerEvents)) === "none",
      "L’overlay constructif intercepte le pointeur",
    );
    const workshopXor = page.locator('[data-workshop-operation="xor"]');
    await workshopXor.focus();
    await page.keyboard.press("Enter");
    assert((await workshopXor.getAttribute("aria-pressed")) === "true", "L’opération Atelier active n’est pas exposée");
    assert(errors.length === 0, errors.join("\n"));
    return { academyContrast, focusRestored: true, liveRegions: 3, overlayAlternative: true };
  }),
);

await check("Coaching après répétition d’un même écart", async () =>
  withContext({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&testState=clean`, { waitUntil: "networkidle" });
    await page.evaluate(() => window.BezierLab.loadLevel("angles-nets"));
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const coordinates = await page.locator("#game-stage").evaluate((stage) => {
      // Même écart (150 px à droite, 100 px vers le bas) par rapport au sommet
      // canonique : le scénario reste centré sur une erreur de placement du toit.
      const contour = window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "angles-nets").solution[0];
      const points = [...contour.points, contour.points[0]].map((p) => [p.x, p.y]);
      points[2][0] += 120;
      points[2][1] -= 100;
      return points.map(([x, y]) => {
        const point = stage.createSVGPoint();
        point.x = x;
        point.y = y;
        const screen = point.matrixTransform(stage.getScreenCTM());
        return { x: screen.x, y: screen.y };
      });
    });
    for (const point of coordinates) await page.mouse.click(point.x, point.y);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    await page
      .locator("#stage-result-sheet")
      .evaluate((sheet) =>
        Promise.all(sheet.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => {}))),
      );
    let coaching = await page.evaluate(() => window.BezierLab.getState().coaching);
    assert(coaching.count === 1 && !coaching.message, "Le coaching intervient avant la répétition");
    await page.locator("#stage-result-correct").click();
    await page.evaluate(() => window.BezierLab.evaluate());
    coaching = await page.evaluate(() => window.BezierLab.getState().coaching);
    assert(coaching.count === 2 && coaching.message, "Le coaching précis n’apparaît pas au second écart identique");
    assert(
      await page.locator("#stage-result-coach").isVisible(),
      "Le conseil répété n’est pas affiché dans le résultat",
    );
    let recommendation = await page.evaluate(() => window.BezierLab.getState().lastScore.recommendation);
    assert(recommendation?.levelId, "Le parcours adaptatif ne recommande aucun exercice après deux difficultés liées");
    assert(
      await page.locator("#stage-result-practice").isVisible(),
      "L’exercice ciblé n’est pas proposé dans le résultat",
    );
    const skipAction = page.locator("#stage-result-next");
    assert(
      (await skipAction.textContent()) === "Passer sans valider" &&
        (await skipAction.evaluate((button) => button.classList.contains("button-danger"))),
      "Un score insuffisant ressemble encore à une validation normale",
    );
    const skipWarning = await page.evaluate(() => ({
      kicker: document.querySelector("#stage-result-kicker").textContent,
      title: document.querySelector("#stage-result-title").textContent,
      summary: document.querySelector("#stage-result-summary").textContent,
      invalid: !document.querySelector("#stage-result-sheet").classList.contains("is-success"),
      scoreCaption: getComputedStyle(
        document.querySelector(".stage-result-sheet:not(.is-success) .stage-result-score"),
        "::before",
      ).content,
      passed: window.BezierLab.getState().lastScore.passed,
      bestScore: window.BezierLab.getState().progress.levels[window.BezierLab.getState().levelId]?.bestScore,
    }));
    assert(
      skipWarning.kicker === "Score invalide" &&
        skipWarning.title === "Score insuffisant" &&
        skipWarning.invalid &&
        skipWarning.scoreCaption.includes("Invalide") &&
        skipWarning.passed === false &&
        skipWarning.bestScore == null &&
        skipWarning.summary.includes("ne compte pas comme une réussite") &&
        skipWarning.summary.includes("restera à corriger"),
      `Le passage volontaire n’explique pas sa conséquence : ${JSON.stringify(skipWarning)}`,
    );
    const localizedCorrection = await page.evaluate(() =>
      window.BezierLab.getState().lastScore.correctionPlan.find((item) => item.userLocation || item.targetLocation),
    );
    const parametricLocation = localizedCorrection?.userLocation || localizedCorrection?.targetLocation;
    assert(
      Number.isInteger(parametricLocation?.segment) && parametricLocation.t >= 0 && parametricLocation.t <= 1,
      "La correction n’est pas ramenée au segment Bézier et à t",
    );
    await page.locator("#stage-result-correct").click();
    assert(
      await page.locator(".correction-vector-line").evaluate((line) => line.checkVisibility()),
      "La flèche de correction directionnelle n’est pas affichée",
    );
    assert(await page.locator(".correction-vector-label").isVisible(), "L’amplitude de correction n’est pas affichée");
    assert(
      (await page.locator("#stage-feedback-message").textContent()).includes("px"),
      "La correction ne précise pas l’amplitude du geste",
    );
    const desktopFeedback = await inspectStageFeedback(page);
    assert(
      !desktopFeedback.clipped && desktopFeedback.fixedLane && !desktopFeedback.overlapsHandle,
      `Le message d’erreur ne reste pas dans sa ligne fixe : ${JSON.stringify(desktopFeedback)}`,
    );
    await page.setViewportSize({ width: 480, height: 620 });
    await page.waitForTimeout(180);
    const compactFeedback = await inspectStageFeedback(page);
    assert(
      !compactFeedback.clipped,
      `Le message d’erreur déborde d’une petite fenêtre : ${JSON.stringify(compactFeedback)}`,
    );
    assert(
      compactFeedback.fixedLane && !compactFeedback.overlapsHandle,
      `Le message d’erreur compact quitte sa ligne ou recouvre une poignée : ${JSON.stringify(compactFeedback)}`,
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(180);
    await page.evaluate(() => window.BezierLab.evaluate());
    recommendation = await page.evaluate(() => window.BezierLab.getState().lastScore.recommendation);
    await page.locator("#stage-result-practice").click();
    assert(
      (await page.evaluate(() => window.BezierLab.getState().levelId)) === recommendation.levelId,
      "L’exercice conseillé n’ouvre pas le niveau ciblé",
    );
    assert(errors.length === 0, errors.join("\n"));
    return { count: coaching.count, message: coaching.message, recommendation };
  }),
);

await check("Validation assistée distincte de la maîtrise", async () =>
  withContext({ viewport: { width: 1280, height: 820 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&testState=clean`, { waitUntil: "networkidle" });
    await page.evaluate(() => window.BezierLab.loadLevel("angles-nets"));
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.evaluate(() => window.BezierLab.setHintLevel(1));
    const coordinates = await page.locator("#game-stage").evaluate((stage) => {
      const contour = window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "angles-nets").solution[0];
      const points = [...contour.points, contour.points[0]].map((p) => [p.x, p.y]);
      return points.map(([x, y]) => {
        const point = stage.createSVGPoint();
        point.x = x;
        point.y = y;
        const screen = point.matrixTransform(stage.getScreenCTM());
        return { x: screen.x, y: screen.y };
      });
    });
    for (const point of coordinates) await page.mouse.click(point.x, point.y);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    const state = await page.evaluate(() => window.BezierLab.getState());
    assert(state.lastScore.passed, "Le tracé assisté de référence devrait être validé");
    assert(!state.lastScore.mastered, "Un tracé avec aide est marqué comme maîtrisé");
    assert(!state.progress.levels["angles-nets"].mastered, "La progression confond validation assistée et maîtrise");
    assert(
      (await page.locator("#stage-result-kicker").textContent()).includes("avec aide"),
      "Le résultat n’indique pas l’usage d’une aide",
    );
    assert(
      (await page.locator("#diagnostic-layer .diagnostic-dot").count()) > 0,
      "Le diagnostic de la maison n’est pas rendu avant le changement de niveau",
    );
    await page.evaluate(() => window.BezierLab.loadLevel("cercle-equilibre"));
    assert(
      (await page.locator("#diagnostic-layer .diagnostic-dot").count()) === 0,
      "Le diagnostic de la maison reste visible sous le cercle du niveau suivant",
    );
    assert(errors.length === 0, errors.join("\n"));
    return { score: state.lastScore.final, hintLevel: state.lastScore.hintLevel };
  }),
);

await check("Navigation clavier, noms accessibles et reflow 400 %", async () =>
  withContext({ viewport: { width: 1280, height: 900 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&testState=clean`, { waitUntil: "networkidle" });
    assert(
      (await page.locator("html").getAttribute("data-focus")) === "true",
      "Le mode Focus n’est pas actif au démarrage",
    );

    const dockCommands = await page
      .locator(".bottom-command-row button, .bottom-command-row .hint-level-control")
      .evaluateAll((controls) =>
        controls.map((control) => ({
          label: control.querySelector("span:not([aria-hidden='true'])")?.textContent?.trim() || "",
          shortcut: control.querySelector("kbd")?.textContent?.trim() || "",
          labelVisible: control.querySelector("span:not([aria-hidden='true'])")?.getBoundingClientRect().width > 0,
          shortcutVisible: control.querySelector("kbd")?.getBoundingClientRect().width > 0,
        })),
      );
    const expectedDockCommands = [
      ["Angles à 45°", "Maj"],
      ["Poignées dissociées", "Alt"],
    ];
    assert(
      dockCommands.length === expectedDockCommands.length,
      `Nombre de commandes inattendu : ${dockCommands.length}`,
    );
    expectedDockCommands.forEach(([label, shortcut], index) => {
      const command = dockCommands[index];
      assert(command.label === label, `Libellé d’outil incomplet : ${command.label || "absent"}`);
      assert(command.shortcut === shortcut, `Raccourci absent pour ${label} : ${command.shortcut || "absent"}`);
      assert(command.labelVisible && command.shortcutVisible, `Libellé ou raccourci masqué pour ${label}`);
    });
    const keyboardShortcutOrder = await page.locator(".dock-modifiers").evaluate((group) =>
      Array.from(group.children).map((control) => ({
        label: control.querySelector("span")?.textContent?.trim() || "",
        shortcut: control.querySelector("kbd")?.textContent?.trim() || "",
      })),
    );
    assert(
      JSON.stringify(keyboardShortcutOrder) ===
        JSON.stringify([
          { label: "Terminer", shortcut: "Échap" },
          { label: "Angles à 45°", shortcut: "Maj" },
          { label: "Poignées dissociées", shortcut: "Alt" },
          { label: "Déplacer la vue", shortcut: "Espace" },
          { label: "Vérifier", shortcut: "Entrée" },
        ]),
      `Ordre inattendu des raccourcis clavier : ${JSON.stringify(keyboardShortcutOrder)}`,
    );
    const hintOptions = await page.locator("#show-solution-button option").evaluateAll((options) =>
      options.map((option) => ({
        value: option.value,
        label: option.textContent.trim(),
      })),
    );
    assert(
      JSON.stringify(hintOptions) ===
        JSON.stringify([
          { value: "0", label: "Aucune" },
          { value: "1", label: "Points" },
          { value: "2", label: "Directions" },
          { value: "3", label: "Solution" },
        ]),
      `Le dropdown d’aide est incomplet : ${JSON.stringify(hintOptions)}`,
    );
    const simplifiedHintMenu = await page.locator(".hint-level-control").evaluate((control) => {
      const style = getComputedStyle(control);
      return {
        children: Array.from(control.children, (child) => child.tagName.toLowerCase()),
        label: control.querySelector("span")?.textContent?.trim(),
        hasShortcut: Boolean(control.querySelector("kbd")),
        hasSwatch: Boolean(control.querySelector(".hint-level-swatch")),
        borderWidth: style.borderTopWidth,
        background: style.backgroundColor,
      };
    });
    assert(
      JSON.stringify(simplifiedHintMenu.children) === JSON.stringify(["span", "select"]) &&
        simplifiedHintMenu.label === "Aides" &&
        !simplifiedHintMenu.hasShortcut &&
        !simplifiedHintMenu.hasSwatch &&
        simplifiedHintMenu.borderWidth === "1px" &&
        simplifiedHintMenu.background !== "rgba(0, 0, 0, 0)",
      `Le menu Aides conserve des boîtes ou raccourcis superflus : ${JSON.stringify(simplifiedHintMenu)}`,
    );
    await showAdvancedTools(page);
    const hintColors = [];
    for (const level of [0, 1, 2, 3]) {
      await page.locator("#show-solution-button").selectOption(String(level));
      hintColors.push(await page.locator("#show-solution-button").evaluate((select) => getComputedStyle(select).color));
      assert(
        await page.evaluate((expected) => window.BezierLab.getState().hintLevel === expected, level),
        `Le dropdown n’applique pas le niveau d’aide ${level}`,
      );
      assert(
        (await page.locator(".hint-level-control").getAttribute("data-hint-level")) === String(level),
        `Le code couleur ne suit pas le niveau d’aide ${level}`,
      );
    }
    assert(
      new Set(hintColors).size === 4,
      `Les quatre niveaux d’aide n’ont pas quatre couleurs : ${hintColors.join(", ")}`,
    );
    const semanticHintColors = await page.evaluate(() => {
      const probe = document.createElement("i");
      document.body.appendChild(probe);
      const resolve = (variable) => {
        probe.style.backgroundColor = `var(${variable})`;
        return getComputedStyle(probe).backgroundColor;
      };
      const colors = [resolve("--danger"), resolve("--warning"), resolve("--success"), resolve("--accent")];
      probe.remove();
      return colors;
    });
    assert(
      JSON.stringify(hintColors) === JSON.stringify(semanticHintColors),
      `La difficulté ne suit pas rouge → jaune → vert → guidé : ${JSON.stringify({ hintColors, semanticHintColors })}`,
    );
    const helpSeparation = await page.evaluate(() => {
      const helpNode = document.querySelector(".solution-node");
      const userPath = document.querySelector("#user-path");
      return {
        hasHelpNode: Boolean(helpNode),
        helpStroke: helpNode ? getComputedStyle(helpNode).stroke : null,
        userStroke: getComputedStyle(userPath).stroke,
        helpToken: getComputedStyle(document.documentElement).getPropertyValue("--help").trim(),
      };
    });
    assert(
      helpSeparation.hasHelpNode &&
        helpSeparation.helpStroke !== helpSeparation.userStroke &&
        /#|oklch|rgb|color/.test(helpSeparation.helpToken),
      `Les aides ne sont pas séparées du tracé par le rose sémantique : ${JSON.stringify(helpSeparation)}`,
    );
    const dockMenus = await page.locator(".bottom-command-row > .dock-menu").evaluateAll((menus) =>
      menus.map((menu) => {
        const bounds = menu.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right, border: getComputedStyle(menu).borderStyle };
      }),
    );
    assert(
      dockMenus.length === 1 && dockMenus[0].border === "solid",
      `La barre inférieure conserve un menu autre que le clavier : ${JSON.stringify(dockMenus)}`,
    );
    const keyboardMenuLabel = await page.locator(".dock-menu-label").evaluate((label) => ({
      name: label.getAttribute("aria-label"),
      role: label.getAttribute("role"),
      width: label.getBoundingClientRect().width,
      height: label.getBoundingClientRect().height,
      hasVectorIcon: Boolean(label.querySelector("svg")),
      color: getComputedStyle(label).color,
      muted: getComputedStyle(document.documentElement).getPropertyValue("--faint").trim(),
    }));
    assert(
      keyboardMenuLabel.name === "Raccourcis clavier" &&
        keyboardMenuLabel.role === "img" &&
        keyboardMenuLabel.width >= 24 &&
        keyboardMenuLabel.height >= 24 &&
        keyboardMenuLabel.hasVectorIcon &&
        keyboardMenuLabel.color !== keyboardMenuLabel.muted,
      `L’icône clavier n’identifie pas le menu des raccourcis : ${JSON.stringify(keyboardMenuLabel)}`,
    );
    const panShortcut = await page.locator(".desktop-pan-control").evaluate((hint) => ({
      label: hint.querySelector("span")?.textContent?.trim() || "",
      shortcut: hint.querySelector("kbd")?.textContent?.trim(),
      visible: hint.getBoundingClientRect().width > 0,
    }));
    assert(
      panShortcut.label === "Déplacer la vue" && panShortcut.shortcut === "Espace" && panShortcut.visible,
      "La barre clavier doit nommer l’effet d’Espace",
    );
    const enterShortcut = await page
      .locator(".desktop-key-hint")
      .nth(1)
      .evaluate((hint) => ({
        name: hint.getAttribute("aria-label"),
        shortcut: hint.querySelector("kbd")?.textContent?.trim(),
        visible: hint.getBoundingClientRect().width > 0,
      }));
    assert(
      enterShortcut.shortcut === "Entrée" &&
        enterShortcut.visible &&
        enterShortcut.name?.includes("terminer ou vérifier"),
      `La touche Entrée n’est pas expliquée à droite d’Espace : ${JSON.stringify(enterShortcut)}`,
    );
    const keyboardDock = await page.locator(".keyboard-dock-menu").evaluate((menu) => {
      const style = getComputedStyle(menu);
      const bounds = menu.closest(".bottom-command-dock").getBoundingClientRect();
      return {
        background: style.backgroundColor,
        panelBackground: getComputedStyle(document.getElementById("stage-learning-button")).backgroundColor,
        bottomGap: Math.round(window.innerHeight - bounds.bottom),
      };
    });
    assert(
      keyboardDock.background === keyboardDock.panelBackground,
      `La barre clavier ne suit pas le fond des commandes : ${JSON.stringify(keyboardDock)}`,
    );
    assert(
      keyboardDock.bottomGap >= 6 && keyboardDock.bottomGap <= 18,
      `La barre clavier n’est pas ancrée avec une marge sûre : ${JSON.stringify(keyboardDock)}`,
    );
    const keyboardButtonAffordance = await page.evaluate(() => {
      const read = (element) => {
        const style = getComputedStyle(element);
        return {
          background: style.backgroundColor,
          border: style.borderColor,
          color: style.color,
          interactive: element.tagName === "BUTTON" && element.tabIndex >= 0 && !element.disabled,
          pressed: element.getAttribute("aria-pressed"),
        };
      };
      return {
        buttons: [document.getElementById("snap-button"), document.getElementById("break-button")].map(read),
        staticHint: read(document.querySelector(".desktop-pan-control")),
      };
    });
    assert(
      keyboardButtonAffordance.buttons.every(
        (button) => button.interactive && ["true", "false"].includes(button.pressed),
      ),
      `Les modificateurs ne restent pas des commandes clavier accessibles : ${JSON.stringify(keyboardButtonAffordance)}`,
    );
    const nodeCounterStyle = await page.locator("#stage-node-counter").evaluate((counter) => {
      const style = getComputedStyle(counter);
      const border = getComputedStyle(counter, "::before");
      return {
        fontSize: Number.parseFloat(style.fontSize),
        paddingTop: Number.parseFloat(style.paddingTop),
        nativeBorderColor: style.borderColor,
        animationName: border.animationName,
        borderStyle: border.borderStyle,
        backgroundImage: border.backgroundImage,
        maskImage: border.webkitMaskImage || border.maskImage,
        angle: border.getPropertyValue("--p"),
      };
    });
    assert(
      nodeCounterStyle.fontSize >= 11 && nodeCounterStyle.paddingTop >= 9,
      `Le compteur de nœuds reste trop discret : ${JSON.stringify(nodeCounterStyle)}`,
    );
    assert(
      nodeCounterStyle.animationName === "node-border-pulse" &&
        nodeCounterStyle.borderStyle === "none" &&
        nodeCounterStyle.nativeBorderColor === "rgba(0, 0, 0, 0)" &&
        nodeCounterStyle.backgroundImage.includes("conic-gradient") &&
        nodeCounterStyle.maskImage !== "none",
      `Le compteur de nœuds n’a plus son unique bordure lumineuse animée : ${JSON.stringify(nodeCounterStyle)}`,
    );
    await page.waitForTimeout(120);
    const movingBorderAngle = await page
      .locator("#stage-node-counter")
      .evaluate((counter) => getComputedStyle(counter, "::before").getPropertyValue("--p"));
    assert(
      movingBorderAngle !== nodeCounterStyle.angle,
      `L’éclat de la bordure ne circule pas : ${nodeCounterStyle.angle} puis ${movingBorderAngle}`,
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    const reducedCounterMotion = await page.locator("#stage-node-counter").evaluate((counter) => {
      const border = getComputedStyle(counter, "::before");
      return { duration: border.animationDuration, iterations: border.animationIterationCount };
    });
    assert(
      reducedCounterMotion.duration.split(", ").every((duration) => ["0.01ms", "1e-05s"].includes(duration)) &&
        reducedCounterMotion.iterations.split(", ").every((iterations) => iterations === "1"),
      `La bordure ignore la réduction des animations : ${JSON.stringify(reducedCounterMotion)}`,
    );
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const dockGeometry = await page.locator(".bottom-command-row").evaluate((row) => ({
      clientWidth: row.clientWidth,
      scrollWidth: row.scrollWidth,
    }));
    assert(
      dockGeometry.scrollWidth <= dockGeometry.clientWidth + 1,
      `La barre d’outils est tronquée sur ordinateur : ${dockGeometry.scrollWidth}px pour ${dockGeometry.clientWidth}px`,
    );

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
    assert(
      headerBefore.topbar.top === 0 && Math.abs(headerBefore.topbar.width - headerBefore.viewportWidth) <= 1,
      "La barre supérieure n’ancre pas toute la largeur",
    );
    const layoutChoices = await page.locator(".layout-choice").evaluateAll((buttons) =>
      buttons.map((button) => ({
        name: button.getAttribute("aria-label"),
        width: button.getBoundingClientRect().width,
        hasAppIcon: Boolean(button.querySelector(".layout-app-icon")),
        hasVisibleName: Boolean(button.querySelector(":scope > span:not(.sr-only)")),
        checked: button.getAttribute("aria-checked"),
      })),
    );
    assert(
      layoutChoices.map((choice) => choice.name).join("|") ===
        "Mode Illustrator|Mode Figma|Mode Affinity|Mode Bézier Game",
      "Le sélecteur supérieur ne propose pas les quatre comportements de Plume",
    );
    assert(
      layoutChoices.every((choice) => choice.hasAppIcon && !choice.hasVisibleName),
      "Le sélecteur de comportement affiche encore des libellés visibles",
    );
    assert(
      layoutChoices.every((choice) => Math.abs(choice.width - layoutChoices[0].width) <= 1),
      "La disposition active déplace encore l’en-tête",
    );
    assert(
      layoutChoices.filter((choice) => choice.checked === "true").length === 1,
      "Le sélecteur supérieur n’expose pas un choix actif unique",
    );
    const appearanceButton = page.getByRole("button", { name: "Personnaliser l’apparence du tracé" });
    assert(
      (await appearanceButton.isVisible()) &&
        !(await page.locator("#appearance-popover").evaluate((panel) => panel.matches(":popover-open"))),
      "Le bouton de personnalisation n’est pas identifiable à côté des profils",
    );
    await appearanceButton.click();
    assert(
      await page.locator("#appearance-popover").evaluate((panel) => panel.matches(":popover-open")),
      "Le bouton de personnalisation n’ouvre pas ses choix",
    );
    await page.getByRole("button", { name: "Dégradé", exact: true }).click();
    const gradientAppearance = await page.evaluate(() => ({
      dataset: document.documentElement.dataset.pathStyle,
      setting: window.BezierLab.getState().settings.pathStyle,
      stored: JSON.parse(localStorage.getItem("bezier-lab-settings-v1") || "null")?.pathStyle,
      traceVisible: getComputedStyle(document.querySelector("#trace-layer")).display !== "none",
    }));
    assert(
      gradientAppearance.dataset === "gradient" &&
        gradientAppearance.setting === "gradient" &&
        gradientAppearance.stored === "gradient" &&
        gradientAppearance.traceVisible,
      `Le mode dégradé n’est pas appliqué et persisté : ${JSON.stringify(gradientAppearance)}`,
    );
    await appearanceButton.focus();
    await page.keyboard.press("Escape");
    assert(
      !(await page.locator("#appearance-popover").evaluate((panel) => panel.matches(":popover-open"))) &&
        (await page.evaluate(() => document.activeElement?.id === "appearance-button")),
      "Échap ne referme pas la personnalisation sur son bouton d’origine",
    );
    const compactTutorial = await page.locator("#tutorial-button").evaluate((button) => ({
      inBrand: Boolean(button.closest(".brand-cluster")),
      symbol: button.querySelector("[aria-hidden='true']")?.textContent?.trim(),
      width: button.getBoundingClientRect().width,
      label: button.getAttribute("aria-label"),
    }));
    assert(
      compactTutorial.inBrand && compactTutorial.symbol === "?" && compactTutorial.width <= 32,
      `Le tutoriel n’est pas le petit « ? » du groupe de gauche : ${JSON.stringify(compactTutorial)}`,
    );
    assert(compactTutorial.label === "Ouvrir le tutoriel Plume", "Le bouton « ? » a perdu son nom accessible");
    const briefLauncher = await page.locator("#brief-button").evaluate((button) => ({
      inBrand: Boolean(button.closest(".brand-cluster")),
      symbol: button.querySelector("[aria-hidden='true']")?.textContent?.trim(),
      width: button.getBoundingClientRect().width,
      name: button.getAttribute("aria-label"),
    }));
    assert(
      briefLauncher.inBrand &&
        briefLauncher.symbol === "R" &&
        briefLauncher.width <= 32 &&
        briefLauncher.name === "Ouvrir le résumé Bézier et Plume",
      `Le bouton Résumé n’est pas le petit « R » du groupe de gauche : ${JSON.stringify(briefLauncher)}`,
    );
    await page.locator("#stage-help-button").click();
    await page.locator('[data-help-target="brief-button"]').click();
    await page.locator("#brief-dialog").waitFor({ state: "visible" });
    assert(
      await page.evaluate(() => document.activeElement?.id === "brief-title"),
      "Le titre du résumé ne reçoit pas le focus initial",
    );
    const briefCopy = await page.locator("#brief-dialog").textContent();
    for (const expected of ["courbe de Bézier cubique", "clic-glisser", "Photoshop", "15 à 20", "The Bézier Game"]) {
      assert(briefCopy.includes(expected), `Le résumé omet « ${expected} »`);
    }
    const briefType = await page.evaluate(() =>
      Number.parseFloat(getComputedStyle(document.querySelector("#brief-dialog .brief-body p")).fontSize),
    );
    assert(briefType >= 13, `Le résumé redescend sous 13 px : ${briefType}`);
    await page.keyboard.press("Escape");
    await page.locator("#brief-dialog").waitFor({ state: "hidden" });
    assert(
      await page.evaluate(() => document.activeElement?.id === "stage-help-button"),
      "Fermer le résumé ne rend pas le focus à Aide",
    );
    await page.locator("#game-stage").focus();
    await page.keyboard.press("r");
    await page.locator("#brief-dialog").waitFor({ state: "visible" });
    await page.keyboard.press("r");
    await page.locator("#brief-dialog").waitFor({ state: "hidden" });
    const viewControlOwnership = await page.evaluate(() => ({
      clearInViewControls: Boolean(document.querySelector(".header-view-controls #clear-button")),
      focusInViewControls: Boolean(document.querySelector(".header-view-controls #focus-stage-button")),
      hintInViewControls: Boolean(document.querySelector(".header-view-controls .hint-level-control")),
      hintBesideViewControls: Boolean(document.querySelector(".header-view-cluster > .hint-level-control")),
      checkInChapterToolbar: Boolean(document.querySelector(".stage-toolbar #check-button")),
      checkInStageFrame: Boolean(document.querySelector("#stage-frame #check-button")),
      clearInCommandIsland: Boolean(document.querySelector(".command-island #clear-button")),
      focusInCommandIsland: Boolean(document.querySelector(".command-island #focus-stage-button")),
    }));
    assert(
      viewControlOwnership.clearInViewControls &&
        viewControlOwnership.focusInViewControls &&
        !viewControlOwnership.hintInViewControls &&
        viewControlOwnership.hintBesideViewControls &&
        !viewControlOwnership.checkInChapterToolbar &&
        viewControlOwnership.checkInStageFrame &&
        !viewControlOwnership.clearInCommandIsland &&
        !viewControlOwnership.focusInCommandIsland,
      `Les commandes Vue, Aide et Vérifier n’appartiennent pas aux bonnes barres : ${JSON.stringify(viewControlOwnership)}`,
    );
    const educationLaunchers = await page
      .locator("#learning-button, #course-button, #academy-button")
      .evaluateAll((buttons) => buttons.map((button) => button.id));
    assert(
      educationLaunchers.join("|") === "learning-button",
      `L’en-tête contient encore plusieurs accès pédagogiques : ${JSON.stringify(educationLaunchers)}`,
    );

    await page.evaluate(() => window.BezierLab.zoomTo(2));
    await page.locator("#game-stage").focus();
    const panBefore = await page.evaluate(() => window.BezierLab.getState().camera.center);
    const stageBox = await page.locator("#game-stage").boundingBox();
    await page.keyboard.down("Space");
    assert(
      await page.locator("#game-stage").evaluate((stage) => stage.classList.contains("is-pan-ready")),
      "Maintenir Espace n’active pas la main sur la scène zoomée",
    );
    await page.mouse.move(stageBox.x + stageBox.width * 0.5, stageBox.y + stageBox.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(stageBox.x + stageBox.width * 0.58, stageBox.y + stageBox.height * 0.56, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.up("Space");
    const panAfter = await page.evaluate(() => ({
      center: window.BezierLab.getState().camera.center,
      ready: document.querySelector("#game-stage").classList.contains("is-pan-ready"),
      panning: document.querySelector("#game-stage").classList.contains("is-panning"),
    }));
    assert(
      Math.hypot(panAfter.center.x - panBefore.x, panAfter.center.y - panBefore.y) > 1,
      "Espace + glisser ne déplace pas la caméra zoomée",
    );
    assert(!panAfter.ready && !panAfter.panning, "La main reste active après relâchement d’Espace");
    const protectedSpace = await page.evaluate(() => {
      const input = document.createElement("input");
      input.id = "space-input-probe";
      document.body.append(input);
      input.focus();
      return true;
    });
    assert(protectedSpace, "Le champ de contrôle Espace n’a pas pu être créé");
    await page.keyboard.press("Space");
    assert((await page.locator("#space-input-probe").inputValue()) === " ", "Espace n’est plus natif dans un champ");
    assert(
      !(await page.locator("#game-stage").evaluate((stage) => stage.classList.contains("is-pan-ready"))),
      "Espace dans un champ active la main globale",
    );
    await page.locator("#space-input-probe").evaluate((input) => input.remove());

    await page.getByRole("radio", { name: "Mode Illustrator" }).click();
    const handTool = page.locator(".illustrator-tool-rail [data-mode='hand']");
    assert(
      (await handTool.isVisible()) && (await handTool.getAttribute("aria-label")) === "Outil Main",
      "La barre Illustrator de gauche n’expose pas l’outil Main",
    );
    await handTool.click();
    const handPanBefore = await page.evaluate(() => window.BezierLab.getState().camera.center);
    assert(
      (await handTool.getAttribute("aria-pressed")) === "true" &&
        (await page.locator("#game-stage").evaluate((stage) => stage.classList.contains("is-pan-ready"))),
      "Cliquer sur l’outil Main ne prépare pas le déplacement de la vue",
    );
    await page.mouse.move(stageBox.x + stageBox.width * 0.5, stageBox.y + stageBox.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(stageBox.x + stageBox.width * 0.56, stageBox.y + stageBox.height * 0.54, { steps: 4 });
    await page.mouse.up();
    const handPanAfter = await page.evaluate(() => ({
      center: window.BezierLab.getState().camera.center,
      ready: document.querySelector("#game-stage").classList.contains("is-pan-ready"),
    }));
    assert(
      Math.hypot(handPanAfter.center.x - handPanBefore.x, handPanAfter.center.y - handPanBefore.y) > 1 &&
        handPanAfter.ready,
      "L’outil Main sélectionné ne déplace pas durablement la vue",
    );
    await page.locator(".illustrator-tool-rail [data-mode='pen']").click();
    assert(
      !(await page.locator("#game-stage").evaluate((stage) => stage.classList.contains("is-pan-ready"))),
      "Quitter l’outil Main laisse le curseur de déplacement actif",
    );
    await page.getByRole("radio", { name: "Mode Bézier Game" }).click();

    assert(
      !(await page.locator("#tutorial-dialog").evaluate((dialog) => dialog.open)),
      "Le tutoriel bloque encore le premier geste",
    );
    await page.locator("#focus-stage-button").click();
    assert(
      (await page.locator("html").getAttribute("data-focus")) === "true",
      "Refermer Outils ne restaure pas le mode Focus",
    );
    assert(
      await page
        .locator(".level-panel")
        .evaluate((panel) => panel.hidden && panel.inert && panel.getAttribute("aria-hidden") === "true"),
      "Le panneau des niveaux reste accessible derrière le mode Focus",
    );
    assert(
      await page
        .locator(".inspector-panel")
        .evaluate((panel) => panel.hidden && panel.inert && panel.getAttribute("aria-hidden") === "true"),
      "Le panneau des propriétés reste accessible derrière le mode Focus",
    );
    assert(
      (await page.locator("#stage-level-popover").count()) === 0,
      "L’ancien sélecteur de parcours subsiste sous le chapitrage",
    );
    await page.locator("#stage-help-button").click();
    await page.locator('[data-help-target="tutorial-button"]').click();
    await page.locator("#tutorial-dialog").waitFor({ state: "visible" });
    assert(
      await page.locator("#tutorial-dialog").evaluate((dialog) => dialog.returnFocus?.id === "stage-help-button"),
      "Le tutoriel perd le bouton d’origine pendant son chargement différé",
    );
    assert(
      await page.locator("#tutorial-dialog").evaluate((dialog) => dialog.open),
      "Le raccourci T n’ouvre plus le tutoriel à la demande",
    );
    assert(
      await page.evaluate(() => document.activeElement?.id === "tutorial-title"),
      "Le titre du tutoriel ne reçoit pas le focus initial",
    );
    assert(
      (await page.locator("#tutorial-camera-tip").textContent()).includes("Espace") &&
        (await page.locator("#tutorial-camera-tip").textContent()).includes("glissez"),
      "Le tutoriel n’explique pas comment déplacer une scène zoomée avec la main",
    );
    const tutorialType = await page.evaluate(() => {
      const size = (selector) => Number.parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
      return {
        intro: size(".tutorial-header p"),
        summary: size("#tutorial-profile-summary"),
        fact: size("#tutorial-create-copy"),
        step: size(".tutorial-steps p"),
        camera: size("#tutorial-camera-tip p"),
        fidelity: size("#tutorial-fidelity-note"),
      };
    });
    assert(
      Object.values(tutorialType).every((value) => value >= 13),
      `Le tutoriel Aide reste en police trop petite : ${JSON.stringify(tutorialType)}`,
    );
    const selectedTab = page.locator('[role="tab"][aria-selected="true"]');
    await selectedTab.focus();
    await page.keyboard.press("ArrowRight");
    assert(
      (await page.locator('[role="tab"][aria-selected="true"]').getAttribute("data-tutorial-profile")) === "figma",
      "Les flèches ne pilotent pas les onglets du tutoriel",
    );
    const tutorialActions = await page.locator("#tutorial-dialog .tutorial-actions button").allTextContents();
    assert(
      tutorialActions.length === 1 && tutorialActions[0].trim() === "Fermer",
      `Le tutoriel propose encore plusieurs sorties redondantes : ${JSON.stringify(tutorialActions)}`,
    );
    await page.locator("#tutorial-later-button").click();
    await page.waitForFunction(() => document.activeElement?.id === "stage-help-button");
    assert(
      await page.evaluate(() => document.activeElement?.id === "stage-help-button"),
      "Fermer le tutoriel ne restitue pas le focus à la page d’origine",
    );

    await page.getByRole("button", { name: "Afficher les outils" }).click();
    assert(
      (await page.locator("html").getAttribute("data-focus")) === "false",
      "La sortie du mode Focus ne fonctionne pas",
    );
    const themeCycle = [];
    for (let index = 0; index < 4; index += 1) {
      themeCycle.push(await page.locator("html").getAttribute("data-theme"));
      if (index < 3) await page.locator("#theme-button").click();
    }
    assert(
      themeCycle.join("|") === "dark|light|bezier|dark",
      `Le bouton Thème ne parcourt pas sombre, clair et bleu : ${JSON.stringify(themeCycle)}`,
    );
    await page.locator("#learning-button").click();
    await page.locator("#learning-dialog").waitFor({ state: "visible" });
    const learningOverviewType = await page.evaluate(() => {
      const size = (selector) => Number.parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
      return {
        hero: size(".learning-hero-copy p"),
        step: size(".learning-step-copy p"),
        note: size(".learning-note p"),
      };
    });
    assert(
      Object.values(learningOverviewType).every((value) => value >= 13),
      `Le parcours Apprendre reste en police trop petite : ${JSON.stringify(learningOverviewType)}`,
    );
    const learningShell = await page.evaluate(() => {
      const dialog = document.getElementById("learning-dialog");
      const bounds = dialog.getBoundingClientRect();
      return {
        bounds: { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom },
        viewport: { width: innerWidth, height: innerHeight },
        radius: getComputedStyle(dialog).borderRadius,
        headerButtons: dialog.querySelectorAll(".learning-header button").length,
        returnLabel: document.getElementById("learning-close-button")?.textContent?.replace(/\s+/g, " ").trim(),
        entrySections: document.querySelectorAll(".learning-entry-section").length,
        redundantEntries: document.querySelectorAll(".course-entry-section, .academy-entry-section").length,
        sessionLabel: document.getElementById("learning-session-button")?.textContent?.replace(/\s+/g, " ").trim(),
      };
    });
    assert(
      Math.abs(learningShell.bounds.left) <= 1 &&
        Math.abs(learningShell.bounds.top) <= 1 &&
        Math.abs(learningShell.bounds.right - learningShell.viewport.width) <= 1 &&
        Math.abs(learningShell.bounds.bottom - learningShell.viewport.height) <= 1 &&
        learningShell.radius === "0px",
      `L’espace Apprendre n’occupe pas tout l’écran : ${JSON.stringify(learningShell)}`,
    );
    assert(
      learningShell.headerButtons === 1 && learningShell.returnLabel === "Retour au jeu",
      `L’en-tête pédagogique n’a pas une sortie unique et explicite : ${JSON.stringify(learningShell)}`,
    );
    assert(
      learningShell.entrySections === 1 &&
        learningShell.redundantEntries === 0 &&
        learningShell.sessionLabel === "Ouvrir l’espace Apprendre",
      `Le panneau Propriétés répète encore les trois accès pédagogiques : ${JSON.stringify(learningShell)}`,
    );
    const educationTabs = await page.locator("#learning-primary-tabs [role='tab']").evaluateAll((tabs) =>
      tabs
        .filter((tab) => tab.checkVisibility())
        .map((tab) => ({
          view: tab.dataset.learningView,
          selected: tab.getAttribute("aria-selected"),
          label: tab.textContent.trim(),
        })),
    );
    assert(
      educationTabs.map((tab) => tab.view).join("|") === "overview|course|academy" &&
        educationTabs.map((tab) => tab.label).join("|") === "Vue d’ensemble|Cours|Laboratoires" &&
        educationTabs.filter((tab) => tab.selected === "true").length === 1,
      `L’espace Apprendre n’expose pas ses trois onglets principaux : ${JSON.stringify(educationTabs)}`,
    );
    await page.locator("#learning-primary-tabs [data-learning-view='course']").focus();
    await page.keyboard.press("ArrowRight");
    assert(
      (await page.locator("#learning-primary-tabs [aria-selected='true']").getAttribute("data-learning-view")) ===
        "academy",
      "Les flèches ne pilotent pas les trois onglets de l’espace Apprendre",
    );
    await page.locator("#learning-nav [data-learning-view='glossary']").click();
    const learningTypography = await page.evaluate(() => {
      const size = (selector) => Number.parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
      const definition = document.querySelector(".learning-glossary-list p");
      return {
        navigation: size("#learning-nav [data-learning-view='glossary']"),
        subtitle: size(".learning-content-header p"),
        search: size("#learning-glossary-search"),
        filter: size(".learning-glossary-filters button"),
        term: size(".learning-glossary-list h3"),
        definition: Number.parseFloat(getComputedStyle(definition).fontSize),
        definitionLineHeight: Number.parseFloat(getComputedStyle(definition).lineHeight),
      };
    });
    assert(
      learningTypography.navigation >= 14 &&
        learningTypography.subtitle >= 14 &&
        learningTypography.search >= 14 &&
        learningTypography.filter >= 13 &&
        learningTypography.term >= 16 &&
        learningTypography.definition >= 13 &&
        learningTypography.definitionLineHeight >= learningTypography.definition * 1.5,
      `Le glossaire repasse sous le seuil de lisibilité : ${JSON.stringify(learningTypography)}`,
    );
    await page.keyboard.press("Escape");
    await page.locator("#learning-dialog").waitFor({ state: "hidden" });
    assert(
      await page.evaluate(() => document.activeElement?.id === "learning-button"),
      "Fermer l’espace Apprendre ne rend pas le focus à son unique bouton",
    );

    assert(
      await page.locator(".level-panel").evaluate((panel) => !panel.inert),
      "Le panneau des niveaux ne redevient pas accessible",
    );
    assert(
      (await page.locator("#context-help").count()) === 0,
      "L’ancienne phrase d’aide redondante est encore affichée",
    );
    assert(
      await page
        .locator(".dock-modifiers kbd")
        .allTextContents()
        .then((keys) => keys.includes("Échap")),
      "La barre clavier n’explique pas la touche Échap",
    );
    const officialIcons = await page.locator(".layout-app-icon").evaluateAll((icons) =>
      icons.map((icon) => ({
        tag: icon.tagName,
        source: icon.dataset.iconSource,
        src: icon.getAttribute("src"),
      })),
    );
    assert(
      officialIcons.length === 4 && officialIcons.every((icon) => icon.tag === "IMG"),
      `Les quatre modes n’utilisent pas des marques locales : ${JSON.stringify(officialIcons)}`,
    );
    assert(
      officialIcons[0].source === "https://commons.wikimedia.org/wiki/File:Adobe_Illustrator_CC_icon.svg" &&
        officialIcons[0].src === "assets/illustrator-icon.svg",
      `Le mode Illustrator n’utilise pas l’icône officielle Adobe : ${JSON.stringify(officialIcons[0])}`,
    );
    assert(
      officialIcons[1].source === "https://commons.wikimedia.org/wiki/File:Figma-logo.svg" &&
        officialIcons[1].src === "assets/figma-icon.svg",
      `Le mode Figma n’utilise pas le logo officiel : ${JSON.stringify(officialIcons[1])}`,
    );
    assert(
      officialIcons[2].source === "https://commons.wikimedia.org/wiki/File:Affinity_Designer_V2_icon.svg" &&
        officialIcons[2].src === "assets/affinity-icon.svg",
      `Le mode Affinity n’utilise pas l’icône Designer V2 : ${JSON.stringify(officialIcons[2])}`,
    );
    assert(
      officialIcons[3].source === "https://bezier.method.ac/img-penne.png" &&
        officialIcons[3].src === "assets/bezier-game-icon.svg",
      `Le mode Bézier Game n’utilise pas la plume officielle : ${JSON.stringify(officialIcons[3])}`,
    );
    const tooltipMotion = await page
      .locator(".photoshop-tool-button")
      .first()
      .evaluate((button) => {
        const style = getComputedStyle(button, "::after");
        return {
          delay: style.transitionDelay,
          duration: style.transitionDuration,
          timing: style.transitionTimingFunction,
        };
      });
    assert(
      tooltipMotion.delay.includes("0.34s") && tooltipMotion.duration.includes("0.16s"),
      `Le tooltip n’attend pas l’intention ou apparaît brutalement : ${JSON.stringify(tooltipMotion)}`,
    );
    const autoFinishToggle = page.locator("#guided-auto-finish");
    assert(
      (await autoFinishToggle.isVisible()) && !(await autoFinishToggle.isChecked()),
      "La complétion automatique n’est pas proposée comme option désactivée par défaut",
    );
    await page.locator(".figma-tool-button[data-mode='edit']").evaluate((button) => button.click());
    assert(
      (await page.locator(".figma-tool-button[data-mode='pen']").getAttribute("aria-pressed")) === "true",
      "Le mode Bézier Game autorise encore la sélection directe après la pose",
    );
    const drawGuidedWave = async () =>
      page.evaluate(() => {
        window.BezierLab.loadLevel("vague-s");
        const stage = document.getElementById("game-stage");
        const clickStagePoint = (x, y, pointerId) => {
          const client = new DOMPoint(x, y).matrixTransform(stage.getScreenCTM());
          stage.dispatchEvent(
            new PointerEvent("pointerdown", {
              bubbles: true,
              cancelable: true,
              button: 0,
              buttons: 1,
              pointerId,
              clientX: client.x,
              clientY: client.y,
            }),
          );
          stage.dispatchEvent(
            new PointerEvent("pointerup", {
              bubbles: true,
              cancelable: true,
              button: 0,
              buttons: 0,
              pointerId,
              clientX: client.x,
              clientY: client.y,
            }),
          );
        };
        const points = window.BEZIER_ACADEMY_LEVELS.find((level) => level.id === "vague-s").solution[0].points;
        points.forEach((point, index) => clickStagePoint(point.x, point.y, 201 + index));
        const state = window.BezierLab.getState();
        return {
          activePathIndex: state.activePathIndex,
          finished: state.paths[0]?.finished,
          endpoint: state.paths[0]?.points?.at(-1),
          expectedEnd: points.at(-1),
        };
      });
    const manualFinish = await drawGuidedWave();
    assert(
      manualFinish.activePathIndex === 0 && manualFinish.finished === false,
      "Le profil Bézier Game termine encore le tracé sans confirmation",
    );
    assert(
      manualFinish.endpoint.x === manualFinish.expectedEnd.x && manualFinish.endpoint.y === manualFinish.expectedEnd.y,
      "Désactiver la complétion a supprimé l’aimantation pédagogique du repère Fin",
    );
    await page.locator("#game-stage").focus();
    await page.keyboard.press("Enter");
    assert(
      await page.evaluate(() => {
        const state = window.BezierLab.getState();
        return state.activePathIndex === null && state.paths[0]?.finished === true;
      }),
      "Entrée ne confirme pas la fin guidée en mode manuel",
    );
    await autoFinishToggle.check();
    assert(
      await page.evaluate(() => window.BezierLab.getState().settings.guidedAutoFinish === true),
      "L’option de complétion automatique n’est pas mémorisée",
    );
    const automaticFinish = await drawGuidedWave();
    assert(
      automaticFinish.activePathIndex === null && automaticFinish.finished === true,
      "L’option activée ne restaure pas la complétion automatique",
    );
    await autoFinishToggle.uncheck();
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
    assert(
      headerAfter.topbar.top === headerBefore.topbar.top &&
        headerAfter.topbar.width === headerBefore.topbar.width &&
        headerAfter.topbar.height === headerBefore.topbar.height,
      "La barre supérieure bouge en quittant le mode Focus",
    );
    assert(
      headerAfter.brand.top === headerBefore.brand.top && headerAfter.brand.left === headerBefore.brand.left,
      "La marque bouge en quittant le mode Focus",
    );
    assert(
      headerAfter.layout.top === headerBefore.layout.top &&
        headerAfter.layout.left === headerBefore.layout.left &&
        headerAfter.layout.width === headerBefore.layout.width,
      "Le sélecteur de disposition bouge en quittant le mode Focus",
    );
    assert(
      Math.abs(headerAfter.command.right - headerBefore.command.right) <= 1 &&
        headerAfter.command.top === headerBefore.command.top,
      "Les commandes ne restent pas ancrées à droite",
    );

    await page.getByRole("radio", { name: "Mode Illustrator" }).click();
    assert(
      (await page.locator("html").getAttribute("data-layout")) === "illustrator",
      "L’icône Illustrator ne change pas la disposition",
    );
    assert(
      (await page.locator("html").getAttribute("data-pen-profile")) === "illustrator",
      "L’icône Illustrator ne change pas le comportement de la Plume",
    );
    assert(
      (await page.locator('.pen-profile-choice[data-pen-profile="illustrator"]').getAttribute("aria-checked")) ===
        "true",
      "Le choix Illustrator de Propriétés ne suit pas l’icône supérieure",
    );
    assert(
      await page.locator(".illustrator-tool-rail").isVisible(),
      "La simulation de barre Illustrator reste masquée",
    );
    await page.locator('.pen-profile-choice[data-pen-profile="figma"]').click();
    assert(
      (await page.locator("html").getAttribute("data-layout")) === "figma",
      "Le choix Figma de Propriétés ne restaure pas la disposition",
    );
    assert(
      (await page.getByRole("radio", { name: "Mode Figma" }).getAttribute("aria-checked")) === "true",
      "L’icône Figma ne suit pas le choix de Propriétés",
    );
    const figmaDock = await page.locator(".figma-simulated-dock").evaluate((dock) => ({
      visible: dock.getBoundingClientRect().height > 0,
      context: Array.from(dock.querySelectorAll(".figma-context-button")).map((button) => button.textContent.trim()),
      tools: Array.from(dock.querySelectorAll(".figma-tool-button")).map((button) => button.getAttribute("aria-label")),
      rows: getComputedStyle(dock).gridTemplateRows.split(" ").length,
      messageGap: Math.round(
        dock.getBoundingClientRect().top - document.querySelector(".stage-message-lane").getBoundingClientRect().bottom,
      ),
    }));
    assert(
      figmaDock.visible &&
        figmaDock.context.join("|") === "Courber|Déplacer" &&
        figmaDock.tools.join("|") === "Outil Plume Figma|Sélection directe Figma" &&
        figmaDock.rows === 2 &&
        figmaDock.messageGap >= 12,
      `La simulation Figma n’expose pas ses deux barres liées : ${JSON.stringify(figmaDock)}`,
    );
    await page.getByRole("radio", { name: "Mode Affinity" }).click();
    assert(
      (await page.locator("html").getAttribute("data-layout")) === "affinity",
      "L’icône Affinity ne change pas la disposition",
    );
    assert(
      (await page.locator("html").getAttribute("data-pen-profile")) === "affinity",
      "L’icône Affinity ne change pas le comportement de la Plume",
    );
    assert(await page.locator(".affinity-tool-rail").isVisible(), "La simulation de barre Affinity reste masquée");
    assert(
      (await page.locator(".affinity-tool-rail button").count()) === 3,
      "La barre Affinity ne propose pas Plume, Nœud et Main",
    );
    await page.getByRole("radio", { name: "Mode Bézier Game" }).click();
    assert(
      (await page.locator("html").getAttribute("data-layout")) === "bezier-game",
      "L’icône Bézier Game ne restaure pas l’interface simplifiée",
    );
    assert(
      (await page.locator("html").getAttribute("data-pen-profile")) === "bezier-game",
      "L’icône Bézier Game ne change pas le comportement de la Plume",
    );
    assert(
      (await page.locator('.pen-profile-choice[data-pen-profile="bezier-game"]').getAttribute("aria-checked")) ===
        "true",
      "Le choix Bézier Game de Propriétés ne suit pas l’icône supérieure",
    );
    assert(
      (await page
        .getByRole("radio", { name: "Mode Bézier Game" })
        .locator("img.layout-app-icon")
        .getAttribute("data-icon-source")) === "https://bezier.method.ac/img-penne.png",
      "Le mode Bézier Game n’utilise pas la plume officielle",
    );
    await page.getByRole("radio", { name: "Mode Figma" }).click();

    await page.locator("#shortcuts-button").focus();
    await page.locator("#shortcuts-button").click();
    assert(
      await page.evaluate(() => document.activeElement?.id === "shortcuts-title"),
      "Le titre des raccourcis ne reçoit pas le focus initial",
    );
    const modeBeforeShortcut = await page.locator('[data-mode="edit"]').first().getAttribute("aria-pressed");
    await page.keyboard.press("v");
    assert(
      (await page.locator('[data-mode="edit"]').first().getAttribute("aria-pressed")) === modeBeforeShortcut,
      "V change l’outil derrière le dialogue des raccourcis",
    );
    for (let index = 0; index < 18; index += 1) {
      await page.keyboard.press("Tab");
      assert(
        await page.evaluate(
          () =>
            document.activeElement === document.body || document.activeElement?.closest("#shortcuts-dialog") != null,
        ),
        `Le focus atteint un contrôle extérieur au dialogue au Tab ${index + 1}`,
      );
    }
    await page.keyboard.press("Escape");
    assert(
      await page.evaluate(() => document.activeElement?.id === "shortcuts-button"),
      "Le focus n’est pas rendu au déclencheur",
    );

    await page.locator("#stack-button").focus();
    await page.locator("#stack-button").click();
    await page.locator("#stack-dialog").waitFor({ state: "visible" });
    assert(
      await page.evaluate(() => document.activeElement?.id === "stack-title"),
      "Le titre Stack ne reçoit pas le focus initial",
    );
    const stackCopy = await page.locator("#stack-dialog").textContent();
    for (const expected of ["HTML", "JavaScript", "Web Worker", "IndexedDB", "standalone", "mutation"]) {
      assert(stackCopy.includes(expected), `La présentation Stack omet « ${expected} »`);
    }
    assert(
      (await page.locator("#stack-dialog .stack-flow > span").count()) === 5,
      "Le fonctionnement Stack n’expose pas ses cinq étapes",
    );
    const glossary = await page.locator("#stack-dialog .stack-term").evaluateAll((terms) => ({
      count: terms.length,
      definitionIds: terms.map((term) => term.getAttribute("aria-describedby")),
      definitionsExist: terms.every((term) => Boolean(document.getElementById(term.getAttribute("aria-describedby")))),
    }));
    assert(glossary.count >= 26, `Le glossaire débutant ne couvre que ${glossary.count} termes`);
    assert(
      new Set(glossary.definitionIds).size === glossary.definitionIds.length,
      "Plusieurs termes Stack partagent le même identifiant de définition",
    );
    assert(glossary.definitionsExist, "Une définition Stack liée par aria-describedby est absente");
    const cavalierTerm = page.locator('[data-stack-term="cavalier"]');
    await cavalierTerm.focus();
    const cavalierDefinition = await page.locator("#stack-dialog .stack-tooltip").textContent();
    assert(
      cavalierDefinition.includes("code réutilisable") &&
        cavalierDefinition.includes("réunissent, croisent, soustraient ou décalent"),
      "Cavalier n’est pas expliqué avec des mots et des usages accessibles aux débutants",
    );
    const cavalierSource = page.locator("#stack-dialog .stack-source-link");
    assert(
      (await cavalierSource.getAttribute("href")) === "https://github.com/msurguy/cavalier-contours-js",
      "Le lien GitHub officiel de Cavalier est absent ou incorrect",
    );
    assert(
      (await cavalierSource.getAttribute("target")) === "_blank",
      "Le lien Cavalier ne s’ouvre pas dans un nouvel onglet",
    );
    assert((await cavalierSource.getAttribute("rel"))?.includes("noopener"), "Le lien Cavalier externe omet noopener");
    const workerTerm = page.locator('[data-stack-term="web-worker"]').first();
    await workerTerm.focus();
    assert(
      await page.locator("#stack-dialog .stack-tooltip").isVisible(),
      "Le tooltip Web Worker ne s’ouvre pas au clavier",
    );
    assert(
      (await page.locator("#stack-dialog .stack-tooltip").textContent()).includes("sans figer l’interface"),
      "Le tooltip Web Worker ne donne pas une définition débutante",
    );
    await page.setViewportSize({ width: 320, height: 800 });
    const mutationTerm = page.locator('[data-stack-term="mutation"]');
    await mutationTerm.scrollIntoViewIfNeeded();
    await mutationTerm.click();
    assert(
      (await page.locator("#stack-dialog .stack-tooltip").textContent()).includes("modification des données"),
      "Le tooltip Mutation ne donne pas une définition débutante",
    );
    const mobileTooltip = await page.locator("#stack-dialog .stack-tooltip").evaluate((tooltip) => {
      const bounds = tooltip.getBoundingClientRect();
      return { left: bounds.left, right: bounds.right, viewport: innerWidth };
    });
    assert(
      mobileTooltip.left >= 0 && mobileTooltip.right <= mobileTooltip.viewport,
      `Le tooltip Stack déborde à 320 px : ${JSON.stringify(mobileTooltip)}`,
    );
    // Revenir au viewport d’ouverture rend le déclencheur visible ; la fermeture
    // peut alors prouver la restauration de focus sans l’artifice d’un resize.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(180);
    await page.keyboard.press("Escape");
    await page.locator("#stack-dialog").waitFor({ state: "hidden" });
    assert(
      await page.evaluate(() => document.activeElement?.id === "stack-button"),
      "Le focus n’est pas rendu au bouton Stack",
    );
    // La fermeture rend le focus au déclencheur pendant le prochain rendu. Deux
    // frames évitent que cette restauration tardive reprenne le focus au lien
    // d’évitement juste après son activation dans les navigateurs plus lents.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

    const cdp = await context.newCDPSession(page);
    const tree = await cdp.send("Accessibility.getFullAXTree");
    const interactiveRoles = new Set(["button", "link", "textbox", "checkbox", "radio", "combobox", "slider", "tab"]);
    const unnamed = tree.nodes.filter(
      (node) => interactiveRoles.has(node.role?.value) && !String(node.name?.value || "").trim(),
    );
    assert(unnamed.length === 0, `${unnamed.length} contrôle(s) sans nom accessible`);

    const skipLink = page.locator(".skip-link");
    await skipLink.focus();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert(
      await skipLink.evaluate((link) => {
        const bounds = link.getBoundingClientRect();
        return link === document.activeElement && bounds.bottom > 0 && bounds.top < window.innerHeight;
      }),
      "Le lien d’évitement n’est pas visible au focus",
    );
    await skipLink.press("Enter");
    await page.waitForFunction(() => location.hash === "#game-stage");

    await page.setViewportSize({ width: 320, height: 256 });
    await page.waitForTimeout(180);
    const reflow = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      commandRight: document.querySelector(".command-island")?.getBoundingClientRect().right || 0,
    }));
    assert(
      reflow.documentWidth <= reflow.viewport,
      `Défilement horizontal à 400 % : ${reflow.documentWidth}px pour ${reflow.viewport}px`,
    );
    assert(reflow.commandRight <= reflow.viewport, `Commandes hors écran à 400 % : ${reflow.commandRight}px`);
    assert(errors.length === 0, errors.join("\n"));
    return { unnamedControls: unnamed.length, reflow };
  }),
);

await check("Préférences nulles tolérées", async () =>
  withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
    await context.addInitScript(() => localStorage.setItem("bezier-lab-settings-v1", "null"));
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1`, { waitUntil: "networkidle" });
    assert(await page.evaluate(() => Boolean(window.BezierLab)), "BezierLab ne s’est pas initialisé");
    assert(errors.length === 0, errors.join("\n"));
  }),
);

await check("Évaluation locale malformée récupérable", async () =>
  withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
    await context.addInitScript(() =>
      localStorage.setItem(
        "bezier-lab-learning-v1",
        JSON.stringify({
          view: "assessment",
          assessment: { active: {}, attempts: [], bestTheory: 0 },
        }),
      ),
    );
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    await page.keyboard.press("j");
    await page.locator("#learning-dialog").waitFor({ state: "visible" });
    assert(
      await page.getByRole("button", { name: "Commencer le questionnaire" }).isVisible(),
      "Le parcours n’a pas réinitialisé l’évaluation malformée",
    );
    assert(errors.length === 0, errors.join("\n"));
  }),
);

await check("Échec de persistance signalé dans l’atelier", async () =>
  withContext({ viewport: { width: 1280, height: 800 } }, async (context) => {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    await showAdvancedTools(page);
    await page.locator("#workshop-button").click();
    await page.locator("#svg-file-input").setInputFiles({
      name: "persistence.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M 10 10 L 90 90"/></svg>',
      ),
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
        if (key === "bezier-lab-custom-levels-v1" || key === "bezier-lab-custom-levels-v1-fallback-journal-v1") {
          throw new DOMException("Forced localStorage failure", "QuotaExceededError");
        }
        return window.__bezierOriginalStorageSetItem.call(this, key, value);
      };
    });
    try {
      const failedEmptySave = await page.evaluate(() => window.BezierStorage.saveCustomLevels([]));
      assert(
        failedEmptySave.persisted === false,
        "Une suppression vide paraît persistée malgré l’échec des deux stockages",
      );
      await page.locator("#workshop-save-button").click();
      await page.getByText(/stockage du navigateur est plein|n’a pas pu être enregistré/).waitFor();
      assert(
        await page.locator("#workshop-dialog").evaluate((dialog) => dialog.open),
        "L’atelier se ferme malgré l’échec de sauvegarde",
      );
    } finally {
      await page.evaluate(() => {
        IDBDatabase.prototype.transaction = window.__bezierOriginalTransaction;
        Storage.prototype.setItem = window.__bezierOriginalStorageSetItem;
        delete window.__bezierOriginalTransaction;
        delete window.__bezierOriginalStorageSetItem;
      });
    }
    assert(errors.length === 0, errors.join("\n"));
  }),
);

await check("Retry réel après indisponibilité CSS", async () =>
  withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
    let failing = true;
    let requests = 0;
    await context.route("**/css/course.css", async (route) => {
      requests += 1;
      if (failing) await route.fulfill({ status: 503, contentType: "text/css", body: "" });
      else await route.continue();
    });
    const page = await context.newPage();
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    await showAdvancedTools(page);
    await page.evaluate(() => window.BezierFeatures.open("course").catch(() => {}));
    await page.getByText("CSS css/course.css inaccessible").waitFor();
    failing = false;
    await page.evaluate(() => window.BezierFeatures.open("course"));
    await page.locator("#course-dialog").waitFor({ state: "visible" });
    assert(requests === 2, `Nombre de requêtes CSS inattendu : ${requests}`);
    return { requests };
  }),
);

await check("Récupération IndexedDB après sauvegarde de secours", async () =>
  withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
    const page = await context.newPage();
    // L’hydratation part 750 ms après le chargement : sur un Mac chargé, elle devançait les actions
    // immédiates que ce scénario vérifie. Le minuteur existe toujours, il laisse seulement le temps d’agir.
    await page.addInitScript(() => {
      const nativeTimeout = window.setTimeout;
      window.setTimeout = (callback, delay, ...rest) => nativeTimeout(callback, delay === 750 ? 10000 : delay, ...rest);
    });
    await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
    const seeded = await page.evaluate(async () => {
      const level = {
        id: "pre-hydration-a",
        title: "Persisté avant hydratation",
        targetMarkup: '<path d="M 10 10 L 90 10 L 90 90 L 10 90 Z"/>',
        viewBox: [0, 0, 100, 100],
        idealNodes: 4,
        maxNodes: 6,
        closed: true,
        starts: [{ x: 10, y: 10 }],
        targetContours: 1,
        passScore: 68,
        toleranceScale: 1,
        recommendedProfile: "bezier-game",
        custom: true,
        sourceFile: "pre-hydration-a.svg",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      };
      await window.BezierStorage.clearCustomLevels();
      const saved = await window.BezierStorage.saveCustomLevels([level]);
      return { id: level.id, saved };
    });
    assert(seeded.saved.persisted && seeded.saved.count === 1, "Le niveau A n’a pas été préchargé dans IndexedDB");

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.BezierLab));
    assert(
      !(await page.evaluate(() => window.BezierStorage?.isLoaded?.())),
      "Le timer d’hydratation a démarré avant l’ouverture asynchrone",
    );
    const openedBeforeHydration = await page.evaluate(async (levelId) => {
      await window.BezierLab.openWorkshop(levelId);
      return {
        editLevelId: window.BezierLab.getWorkshopState()?.editLevelId || null,
        storageLoaded: window.BezierStorage.isLoaded(),
      };
    }, seeded.id);
    assert(
      openedBeforeHydration.storageLoaded && openedBeforeHydration.editLevelId === seeded.id,
      `openWorkshop(idA) n’a pas attendu l’hydratation : ${JSON.stringify(openedBeforeHydration)}`,
    );
    await page.locator("#workshop-close-button").click();
    await page.locator("#workshop-dialog").waitFor({ state: "hidden" });

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.BezierLab));
    assert(
      !(await page.evaluate(() => window.BezierStorage?.isLoaded?.())),
      "Le timer d’hydratation a démarré avant l’auteur asynchrone",
    );
    const authoringBeforeHydration = await page.evaluate(async (levelId) => {
      await window.BezierLab.startSolutionAuthoring(levelId);
      return {
        authoring: window.BezierLab.getState().authoring,
        storageLoaded: window.BezierStorage.isLoaded(),
        authoringDataset: document.documentElement.dataset.authoring,
      };
    }, seeded.id);
    assert(
      authoringBeforeHydration.storageLoaded &&
        authoringBeforeHydration.authoring?.active &&
        authoringBeforeHydration.authoring?.levelId === seeded.id &&
        authoringBeforeHydration.authoringDataset === "true",
      `startSolutionAuthoring(idA) n’a pas attendu l’hydratation : ${JSON.stringify(authoringBeforeHydration)}`,
    );
    await page.evaluate(() => window.BezierLab.cancelSolution());
    assert(
      await page.evaluate(
        () => !window.BezierLab.getState().authoring && document.documentElement.dataset.authoring === "false",
      ),
      "L’annulation n’a pas quitté l’auteur de solution",
    );

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.BezierLab));
    assert(
      !(await page.evaluate(() => window.BezierStorage?.isLoaded?.())),
      "Le timer d’hydratation a démarré avant l’import immédiat",
    );
    await page.evaluate(() =>
      window.BezierLab.importSvgText(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M 20 20 L 80 20 L 80 80 L 20 80 Z"/></svg>',
        "pre-hydration-b.svg",
      ),
    );
    await page.locator("#workshop-dialog").waitFor({ state: "visible" });
    await page.waitForFunction(
      (levelId) => window.BezierLab.getState().customLevels.some((level) => level.id === levelId),
      seeded.id,
    );
    await page.waitForFunction(() => !document.getElementById("workshop-save-button")?.disabled);
    await page.locator("#workshop-save-button").click();
    await page.locator("#workshop-dialog").waitFor({ state: "hidden" });
    const preHydrationRecovery = await page.evaluate(async () => ({
      stateIds: window.BezierLab.getState()
        .customLevels.map((level) => level.id)
        .sort(),
      storedIds: (await window.BezierStorage.loadCustomLevels()).map((level) => level.id).sort(),
    }));
    assert(
      preHydrationRecovery.stateIds.length === 2 && preHydrationRecovery.stateIds.includes(seeded.id),
      `L’état applicatif n’a pas fusionné A et B : ${preHydrationRecovery.stateIds.join(", ")}`,
    );
    assert(
      JSON.stringify(preHydrationRecovery.storedIds) === JSON.stringify(preHydrationRecovery.stateIds),
      `IndexedDB ne contient pas le snapshot fusionné A+B : ${preHydrationRecovery.storedIds.join(", ")}`,
    );

    const fallback = await page.evaluate(async () => {
      await window.BezierStorage.ready();
      await window.BezierStorage.clearCustomLevels();
      await window.BezierStorage.saveCustomLevels([
        {
          id: "stale-indexeddb",
          title: "Stale IndexedDB",
          targetMarkup: '<path d="M 0 0 L 5 0"/>',
          viewBox: [0, 0, 10, 10],
          idealNodes: 2,
          maxNodes: 3,
        },
      ]);
      const transaction = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function failTransaction() {
        throw new DOMException("Temporary transaction failure", "InvalidStateError");
      };
      const result = await window.BezierStorage.saveCustomLevels([
        {
          id: "fallback-only",
          title: "Fallback only",
          targetMarkup: '<path d="M 0 0 L 10 0"/>',
          viewBox: [0, 0, 10, 10],
          idealNodes: 2,
          maxNodes: 3,
        },
      ]);
      IDBDatabase.prototype.transaction = transaction;
      return result;
    });
    assert(fallback.backend === "localstorage", "Le repli localStorage n’a pas été utilisé");
    await page.reload({ waitUntil: "networkidle" });
    const recovered = await page.evaluate(async () => ({
      ids: (await window.BezierStorage.loadCustomLevels()).map((level) => level.id),
      journal: localStorage.getItem("bezier-lab-custom-levels-v1-fallback-journal-v1"),
      backup: localStorage.getItem("bezier-lab-custom-levels-v1-backup"),
    }));
    assert(
      JSON.stringify(recovered.ids) === JSON.stringify(["fallback-only"]),
      `Le snapshot de secours n’a pas remplacé le store obsolète : ${recovered.ids.join(", ")}`,
    );
    assert(recovered.journal === null, "Le journal réconcilié n’a pas été nettoyé");
    assert(Boolean(recovered.backup), "La sauvegarde restaurée n’a pas été archivée");

    const emptyFallback = await page.evaluate(async () => {
      const transaction = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function failTransaction() {
        throw new DOMException("Temporary empty transaction failure", "InvalidStateError");
      };
      const result = await window.BezierStorage.saveCustomLevels([]);
      IDBDatabase.prototype.transaction = transaction;
      return result;
    });
    assert(
      emptyFallback.backend === "localstorage" && emptyFallback.count === 0 && emptyFallback.persisted,
      "Le snapshot vide de secours n’est pas autoritatif",
    );
    await page.reload({ waitUntil: "networkidle" });
    const emptied = await page.evaluate(async () => ({
      ids: (await window.BezierStorage.loadCustomLevels()).map((level) => level.id),
      journal: localStorage.getItem("bezier-lab-custom-levels-v1-fallback-journal-v1"),
    }));
    assert(emptied.ids.length === 0, "Le snapshot vide n’a pas vidé IndexedDB à la reprise");
    assert(emptied.journal === null, "Le journal vide réconcilié n’a pas été nettoyé");
    return {
      openedBeforeHydration,
      authoringBeforeHydration,
      preHydrationRecovery,
      recovered: recovered.ids,
      emptied: emptied.ids,
    };
  }),
);

await check("Commandes tactiles accessibles à 390 px", async () =>
  withContext(
    {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    },
    async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
      const bounds = await page.evaluate(() => {
        const island = document.querySelector(".command-island").getBoundingClientRect();
        const undo = document.querySelector("#undo-button").getBoundingClientRect();
        const shortcuts = document.querySelector("#shortcuts-button").getBoundingClientRect();
        const brand = document.querySelector(".brand-cluster").getBoundingClientRect();
        const compactTargets = Array.from(
          document.querySelectorAll(".command-island button, .layout-choice, #focus-stage-button"),
        )
          .filter((element) => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
          })
          .map((element) => {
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
      const headerOverlaps =
        bounds.island.right > bounds.island.left &&
        !(
          bounds.island.right <= bounds.brand.left ||
          bounds.island.left >= bounds.brand.right ||
          bounds.island.bottom <= bounds.brand.top
        );
      assert(!headerOverlaps, `La barre chevauche la marque : ${JSON.stringify(bounds)}`);
      const undersized = bounds.compactTargets.filter((target) => target.width < 36 || target.height < 36);
      assert(undersized.length === 0, `Cibles tactiles sous 36 px : ${JSON.stringify(undersized)}`);
      await showAdvancedTools(page);
      await page.locator("#left-panel-toggle").tap();
      assert(
        (await page.locator("#left-panel-toggle").getAttribute("aria-pressed")) === "true",
        "Le panneau des niveaux ne s’ouvre pas au toucher",
      );
      assert(
        await page.locator(".level-panel").isVisible(),
        "Le panneau des niveaux n’est pas visible dans le mode compact",
      );
      await page.locator("#left-panel-close").tap();
      assert(
        (await page.locator("#left-panel-toggle").getAttribute("aria-pressed")) === "false",
        "Le panneau des niveaux ne se referme pas",
      );
      assert(errors.length === 0, errors.join("\n"));
      return bounds;
    },
  ),
);

await check("Mode sidecar complet à 280 px", async () =>
  withContext(
    {
      viewport: { width: 280, height: 844 },
      isMobile: true,
      hasTouch: true,
    },
    async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });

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
      assert(
        closed.target.left >= 0 && closed.target.right <= closed.viewport,
        "La forme cible n’est pas ajustée au sidecar",
      );

      const toolsButton = page.locator("#focus-stage-button");
      assert(
        (await toolsButton.getAttribute("aria-label")) === "Afficher les outils",
        "Le tiroir compact n’a pas de nom accessible",
      );
      await toolsButton.click();
      assert(
        (await toolsButton.getAttribute("aria-expanded")) === "true",
        "Le tiroir d’outils n’annonce pas son ouverture",
      );
      const drawer = await page.locator(".command-island").evaluate((island) => {
        const rect = island.getBoundingClientRect();
        const controls = Array.from(island.querySelectorAll("button"))
          .filter((button) => {
            const style = getComputedStyle(button);
            const bounds = button.getBoundingClientRect();
            return style.display !== "none" && style.visibility !== "hidden" && bounds.width > 0 && bounds.height > 0;
          })
          .map((button) => {
            const bounds = button.getBoundingClientRect();
            return { id: button.id, left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom };
          });
        return {
          left: rect.left,
          right: rect.right,
          scrollWidth: island.scrollWidth,
          clientWidth: island.clientWidth,
          controls,
        };
      });
      assert(drawer.left >= 0 && drawer.right <= closed.viewport, "Le tiroir d’outils sort du viewport");
      assert(drawer.scrollWidth <= drawer.clientWidth + 1, "Le tiroir d’outils défile horizontalement");
      assert(
        drawer.controls.every((control) => control.left >= 0 && control.right <= closed.viewport),
        "Un outil du tiroir est tronqué",
      );
      const dockControls = await page.locator(".bottom-command-row").evaluate((dock) =>
        Array.from(dock.querySelectorAll("button")).map((button) => {
          const bounds = button.getBoundingClientRect();
          const style = getComputedStyle(button);
          return {
            id: button.id || button.className,
            display: style.display,
            visibility: style.visibility,
            opacity: style.opacity,
            width: bounds.width,
            height: bounds.height,
          };
        }),
      );
      assert(
        dockControls.every(
          (control) =>
            control.display !== "none" &&
            control.visibility !== "hidden" &&
            Number(control.opacity) > 0 &&
            control.width >= 36 &&
            control.height >= 34,
        ),
        `Une commande de dessin disparaît avec le tiroir ouvert : ${JSON.stringify(dockControls)}`,
      );
      const compactLabels = await page.locator(".bottom-command-row").evaluate((dock) =>
        Array.from(
          dock.querySelectorAll(".adaptive-segment > span:not(.modifier-key), .adaptive-dock-action > span, kbd"),
        ).map((element) => {
          const style = getComputedStyle(element);
          const bounds = element.getBoundingClientRect();
          return {
            parentId: element.closest("button")?.id || "",
            text: element.textContent.trim(),
            display: style.display,
            visibility: style.visibility,
            opacity: style.opacity,
            width: bounds.width,
            inside: bounds.left >= 0 && bounds.right <= innerWidth,
          };
        }),
      );
      // Au doigt, les deux bascules disent leur effet ; les rappels de touches disparaissent.
      assert(
        compactLabels.every((label) => {
          if (["snap-button", "break-button"].includes(label.parentId) && !["Maj", "Alt"].includes(label.text))
            return label.width > 30 && label.inside;
          return (
            label.display === "none" || label.visibility === "hidden" || Number(label.opacity) === 0 || label.width <= 1
          );
        }),
        `Un libellé compact déborde avec le tiroir ouvert : ${JSON.stringify(compactLabels)}`,
      );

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
      assert((await toolsButton.getAttribute("aria-expanded")) === "false", "Échap ne ferme pas le tiroir d’outils");
      assert(
        await page.evaluate(() => document.activeElement?.id === "focus-stage-button"),
        "Le focus ne revient pas au bouton Outils",
      );
      assert(errors.length === 0, errors.join("\n"));
      return { closed, drawer, dockControls, compactLabels, panel };
    },
  ),
);

await check("Cours mobile sans contrôle tronqué", async () =>
  withContext(
    {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    },
    async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
      await showAdvancedTools(page);
      await page.evaluate(() => window.BezierFeatures.open("course"));
      await page.locator("#course-dialog").waitFor({ state: "visible" });
      const courseType = await page.evaluate(() => {
        const size = (selector) => {
          const node = document.querySelector(selector);
          return node ? Number.parseFloat(getComputedStyle(node).fontSize) : Number.NaN;
        };
        return {
          subtitle: size(".course-title-group p"),
          lesson: size(".course-lesson-header p"),
          check: size(".course-check"),
          keys: size(".course-key-points p"),
        };
      });
      assert(
        ["subtitle", "lesson", "check"].every((key) => courseType[key] >= 13) &&
          (!Number.isFinite(courseType.keys) || courseType.keys >= 13),
        `Le cours reste en police trop petite : ${JSON.stringify(courseType)}`,
      );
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
      assert(
        layout.controls.scrollWidth <= layout.controls.clientWidth + 1,
        `Contrôles horizontalement défilables : ${layout.controls.scrollWidth}px`,
      );
      assert(layout.documentWidth <= layout.viewport, `Document mobile trop large : ${layout.documentWidth}px`);
      assert(layout.whiteSpace === "normal", `Le libellé ne peut pas revenir à la ligne : ${layout.whiteSpace}`);

      async function runPinch(reducedMotion) {
        await page.emulateMedia({ reducedMotion });
        return page.evaluate(async (motionPreference) => {
          window.BezierCourse.resetDemoView();
          const svg = document.querySelector("#course-stage svg.course-demo-svg");
          const background = svg?.querySelector(".course-svg-background");
          if (!svg || !background) throw new Error("Fond SVG du cours introuvable");
          const rect = svg.getBoundingClientRect();
          const before = window.BezierCourse.getState().camera;
          const firstId = motionPreference === "reduce" ? 201 : 101;
          const secondId = firstId + 1;
          const startMidpoint = {
            x: rect.left + rect.width * 0.46,
            y: rect.top + rect.height * 0.52,
          };
          const start = [
            { x: startMidpoint.x - rect.width * 0.12, y: startMidpoint.y },
            { x: startMidpoint.x + rect.width * 0.12, y: startMidpoint.y },
          ];
          const endMidpoint = {
            x: startMidpoint.x + rect.width * 0.07,
            y: startMidpoint.y - rect.height * 0.04,
          };
          const end = [
            { x: endMidpoint.x - rect.width * 0.22, y: endMidpoint.y },
            { x: endMidpoint.x + rect.width * 0.22, y: endMidpoint.y },
          ];
          const worldAt = (view, client) => ({
            x: view.x + ((client.x - rect.left) / Math.max(1, rect.width)) * view.width,
            y: view.y + ((client.y - rect.top) / Math.max(1, rect.height)) * view.height,
          });
          const pointer = (type, pointerId, client, isPrimary, buttons = 1) =>
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              composed: true,
              pointerId,
              pointerType: "touch",
              isPrimary,
              button: 0,
              buttons,
              clientX: client.x,
              clientY: client.y,
            });
          const downTargets = [];
          const recordTarget = (event) => downTargets.push(event.target === background);
          svg.addEventListener("pointerdown", recordTarget, true);
          background.dispatchEvent(pointer("pointerdown", firstId, start[0], true));
          background.dispatchEvent(pointer("pointerdown", secondId, start[1], false));
          svg.removeEventListener("pointerdown", recordTarget, true);
          document.dispatchEvent(pointer("pointermove", firstId, end[0], true));
          document.dispatchEvent(pointer("pointermove", secondId, end[1], false));

          const afterMove = window.BezierCourse.getState().camera;
          const immediateViewBox = svg.getAttribute("viewBox");
          const anchorBefore = worldAt(before.view, startMidpoint);
          const anchorAfter = worldAt(afterMove.view, endMidpoint);
          const expectedZoom =
            (before.zoom * Math.hypot(end[1].x - end[0].x, end[1].y - end[0].y)) /
            Math.hypot(start[1].x - start[0].x, start[1].y - start[0].y);
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const afterFrames = window.BezierCourse.getState().camera;
          const settledViewBox = svg.getAttribute("viewBox");
          const activeAnimations = svg
            .getAnimations({ subtree: true })
            .filter((animation) => animation.playState === "running").length;

          document.dispatchEvent(pointer("pointerup", firstId, end[0], true, 0));
          document.dispatchEvent(pointer("pointermove", firstId, { x: end[0].x + 90, y: end[0].y + 70 }, true));
          document.dispatchEvent(pointer("pointermove", secondId, { x: end[1].x - 80, y: end[1].y - 60 }, false));
          const afterStaleMoves = window.BezierCourse.getState().camera;
          document.dispatchEvent(pointer("pointerup", secondId, end[1], false, 0));
          return {
            reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
            downTargets,
            before,
            afterMove,
            afterFrames,
            afterStaleMoves,
            expectedZoom,
            anchorError: Math.hypot(anchorAfter.x - anchorBefore.x, anchorAfter.y - anchorBefore.y),
            panDistance: Math.hypot(afterMove.center.x - before.center.x, afterMove.center.y - before.center.y),
            immediateViewBox,
            settledViewBox,
            activeAnimations,
            panningAfterUp: document.querySelector("#course-stage")?.classList.contains("is-panning"),
          };
        }, reducedMotion);
      }

      const pinch = await runPinch("no-preference");
      const reducedPinch = await runPinch("reduce");
      for (const result of [pinch, reducedPinch]) {
        assert(
          result.downTargets.length === 2 && result.downTargets.every(Boolean),
          "Le pincement ne démarre pas par deux pointerdown sur le fond SVG",
        );
        assert(
          result.afterMove.zoom > result.before.zoom && Math.abs(result.afterMove.zoom - result.expectedZoom) < 1e-6,
          `Le pincement n’applique pas le rapport des écarts : ${result.afterMove.zoom} au lieu de ${result.expectedZoom}`,
        );
        assert(result.panDistance > 1, "Déplacer le milieu du pincement ne translate pas la caméra");
        assert(result.anchorError < 1e-6, `L’ancre monde dérive de ${result.anchorError}`);
        assert(
          JSON.stringify(result.afterFrames) === JSON.stringify(result.afterMove) &&
            result.settledViewBox === result.immediateViewBox,
          "Le pincement programme une mise à jour différée de la caméra",
        );
        assert(
          JSON.stringify(result.afterStaleMoves) === JSON.stringify(result.afterMove),
          "Un pointermove obsolète modifie la caméra après pointerup",
        );
        assert(!result.panningAfterUp, "L’état visuel de pincement reste actif après pointerup");
      }
      assert(!pinch.reducedMotion && reducedPinch.reducedMotion, "L’émulation reduced-motion n’est pas effective");
      assert(
        reducedPinch.activeAnimations === 0,
        `Le pincement reduced-motion conserve ${reducedPinch.activeAnimations} animation(s) active(s)`,
      );

      const rapidNudge = await page.evaluate(async () => {
        const settle = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const dispatchArrows = (target, key, count, shiftKey = false) => {
          for (let index = 0; index < count; index += 1) {
            target.dispatchEvent(
              new KeyboardEvent("keydown", {
                key,
                bubbles: true,
                cancelable: true,
                composed: true,
                shiftKey,
              }),
            );
          }
        };
        const focusedPoint = () => document.activeElement?.dataset.coursePointIndex;
        window.BezierCourse.setChapter("anatomy");
        let point = document.querySelector("#course-stage [data-course-point-index='1']");
        point.focus();
        const before = window.BezierCourse.getState().lab.points[1];
        dispatchArrows(point, "ArrowRight", 3);
        const immediate = window.BezierCourse.getState().lab.points[1];
        await settle();
        const after = window.BezierCourse.getState().lab.points[1];
        const focusAfter = focusedPoint();

        point = document.querySelector("#course-stage [data-course-point-index='1']");
        dispatchArrows(point, "ArrowUp", 3, true);
        const shiftImmediate = window.BezierCourse.getState().lab.points[1];
        await settle();
        const shiftAfter = window.BezierCourse.getState().lab.points[1];
        const focusAfterShift = focusedPoint();

        point = document.querySelector("#course-stage [data-course-point-index='1']");
        dispatchArrows(point, "ArrowLeft", 30, true);
        const constrainedImmediate = window.BezierCourse.getState().lab.points[1];
        await settle();
        const constrainedAfter = window.BezierCourse.getState().lab.points[1];
        const focusAfterConstraint = focusedPoint();

        window.BezierCourse.setChapter("svg");
        point = document.querySelector("#course-stage [data-course-point-index='1']");
        point.focus();
        dispatchArrows(point, "ArrowDown", 50, true);
        const svgConstrainedImmediate = window.BezierCourse.getState().lab.points[1];
        await settle();
        const svgConstrainedAfter = window.BezierCourse.getState().lab.points[1];
        return {
          before,
          immediate,
          after,
          shiftImmediate,
          shiftAfter,
          constrainedImmediate,
          constrainedAfter,
          svgConstrainedImmediate,
          svgConstrainedAfter,
          focusAfter,
          focusAfterShift,
          focusAfterConstraint,
          focusAfterSvgConstraint: focusedPoint(),
        };
      });
      assert(
        rapidNudge.immediate.x === rapidNudge.before.x + 3 && rapidNudge.after.x === rapidNudge.before.x + 3,
        `Trois ArrowRight avant rAF ne s’accumulent pas : ${rapidNudge.before.x} → ${rapidNudge.immediate.x} → ${rapidNudge.after.x}`,
      );
      assert(
        rapidNudge.shiftImmediate.y === rapidNudge.after.y - 30 && rapidNudge.shiftAfter.y === rapidNudge.after.y - 30,
        `Trois Shift+ArrowUp avant rAF n’appliquent pas le pas de 10 : ${rapidNudge.after.y} → ${rapidNudge.shiftImmediate.y}`,
      );
      assert(
        rapidNudge.constrainedImmediate.x === 18 && rapidNudge.constrainedAfter.x === 18,
        `Le nudge rapide dépasse la borne du chapitre : ${rapidNudge.constrainedImmediate.x}`,
      );
      assert(
        rapidNudge.svgConstrainedImmediate.y === 420 && rapidNudge.svgConstrainedAfter.y === 420,
        `Le nudge rapide dépasse la borne y=420 du chapitre SVG : ${rapidNudge.svgConstrainedImmediate.y}`,
      );
      assert(
        [
          rapidNudge.focusAfter,
          rapidNudge.focusAfterShift,
          rapidNudge.focusAfterConstraint,
          rapidNudge.focusAfterSvgConstraint,
        ].every((index) => index === "1"),
        `Le focus P1 n’est pas conservé : ${JSON.stringify(rapidNudge)}`,
      );
      assert(errors.length === 0, errors.join("\n"));
      return { layout, pinch, reducedPinch, rapidNudge };
    },
  ),
);

await check("Le cours redessine la courbe après un drag et superpose les familles", async () =>
  withContext(
    {
      viewport: { width: 1440, height: 900 },
    },
    async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
      await showAdvancedTools(page);
      await page.evaluate(() => window.BezierFeatures.open("course"));
      await page.locator("#course-dialog").waitFor({ state: "visible" });
      await page.locator("#course-stage svg").waitFor();
      assert(
        (await page.locator("#course-module-list [aria-current='step']").count()) === 1,
        "Le cours n’a pas un seul chapitre courant",
      );
      assert(
        (await page.locator("#course-module-list [aria-current='false']").count()) === 0,
        "Les chapitres inactifs exposent encore aria-current=false",
      );

      async function dragCoursePoint(index, dx, dy) {
        return page.evaluate(
          async ({ index: pointIndex, dx: moveX, dy: moveY }) => {
            const group = document.querySelector(`#course-stage [data-course-point-index='${pointIndex}']`);
            const circle = group?.querySelector("circle");
            if (!group || !circle) return { ok: false, reason: "point introuvable" };
            const before = { cx: Number(circle.getAttribute("cx")), cy: Number(circle.getAttribute("cy")) };
            const rect = group.getBoundingClientRect();
            const x = rect.left + rect.width / 2;
            const y = rect.top + rect.height / 2;
            group.dispatchEvent(
              new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y, pointerId: 7 }),
            );
            document.dispatchEvent(
              new PointerEvent("pointermove", { bubbles: true, clientX: x + moveX, clientY: y + moveY, pointerId: 7 }),
            );
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const afterCircle = document.querySelector(
              `#course-stage [data-course-point-index='${pointIndex}'] circle`,
            );
            const after = afterCircle
              ? { cx: Number(afterCircle.getAttribute("cx")), cy: Number(afterCircle.getAttribute("cy")) }
              : null;
            document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 7 }));
            return {
              ok: Boolean(after && Math.hypot(after.cx - before.cx, after.cy - before.cy) > 8),
              before,
              after,
            };
          },
          { index, dx, dy },
        );
      }

      async function grabCoursePointWithoutMoving(index, grabOffset = 5) {
        return page.evaluate(
          async ({ pointIndex, offset }) => {
            const group = document.querySelector(`#course-stage [data-course-point-index='${pointIndex}']`);
            const circle = group?.querySelector("circle");
            if (!group || !circle) return { ok: false, reason: "point introuvable" };
            const before = { cx: Number(circle.getAttribute("cx")), cy: Number(circle.getAttribute("cy")) };
            const rect = circle.getBoundingClientRect();
            const x = rect.left + rect.width / 2 + offset;
            const y = rect.top + rect.height / 2 - offset;
            group.dispatchEvent(
              new PointerEvent("pointerdown", {
                bubbles: true,
                cancelable: true,
                button: 0,
                buttons: 1,
                clientX: x,
                clientY: y,
                pointerId: 8,
              }),
            );
            document.dispatchEvent(
              new PointerEvent("pointermove", {
                bubbles: true,
                cancelable: true,
                button: 0,
                buttons: 1,
                clientX: x,
                clientY: y,
                pointerId: 8,
              }),
            );
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const afterCircle = document.querySelector(
              `#course-stage [data-course-point-index='${pointIndex}'] circle`,
            );
            const after = afterCircle
              ? { cx: Number(afterCircle.getAttribute("cx")), cy: Number(afterCircle.getAttribute("cy")) }
              : null;
            document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 8 }));
            return { ok: Boolean(after && before.cx === after.cx && before.cy === after.cy), before, after };
          },
          { pointIndex: index, offset: grabOffset },
        );
      }

      const offsetGrab = await grabCoursePointWithoutMoving(1);
      assert(offsetGrab.ok, `Attraper un point hors de son centre le fait sauter : ${JSON.stringify(offsetGrab)}`);

      const anatomyDrag = await dragCoursePoint(1, 80, 40);
      assert(anatomyDrag.ok, `Le SVG du chapitre Anatomie n’a pas suivi le drag : ${JSON.stringify(anatomyDrag)}`);
      await page.locator('[data-course-chapter="casteljau"]').click();
      await page.locator("[data-course-insert-node]").click();
      const insertNote = await page.locator("[data-course-insert-note='true']").textContent();
      assert(/inchang/i.test(insertNote), "L’insertion de nœud n’annonce pas une courbe inchangée");
      await page.locator('[data-course-chapter="paint"]').click();
      await page.locator("#course-paint-fill").waitFor();
      assert(
        (await page.locator("[data-course-paint-layer='fill']").count()) === 1,
        "La couche fill du chapitre peinture est absente",
      );
      assert(
        (await page.locator("[data-course-paint-hole='true']").count()) === 1,
        "Le trou de fill n’est pas annoncé",
      );
      await page.locator('[data-paint-direction="same"]').click();
      assert(
        (await page.locator("[data-course-paint-hole='false']").count()) === 1,
        "Inverser le sens ne referme pas le trou nonzero",
      );
      await page.locator('[data-course-chapter="mirrors"]').click();
      await page.locator('[data-mirror-kind="smart"]').waitFor();
      await page.locator('[data-mirror-kind="smart"]').click();
      const smartCopy = await page.locator("[data-mirror-assist='true']").textContent();
      assert(/assistance/i.test(smartCopy), "Smart n’est pas annoncé comme assistance");
      await page.locator('[data-mirror-profile="figma"]').click();
      const figmaSmart = await page.locator("[data-mirror-assist='true']").textContent();
      assert(/figma|pas un mode/i.test(figmaSmart), "Le profil Figma ne relit pas Smart");
      await page.locator("#course-comb-toggle").click();
      const combNote = await page.locator("[data-course-comb-note='true']").textContent();
      assert(
        /G1|C1|G0|peigne/i.test(combNote) && /pas G2|G2/i.test(combNote),
        "Le peigne ne distingue pas G1/C1 de G2",
      );
      await page.locator("#course-g2-split-toggle").click();
      assert((await page.locator("[data-course-g2='true']").count()) === 1, "La subdivision exacte n’annonce pas G2");
      assert(
        (await page.locator("#course-stage [data-course-comb]").count()) === 1,
        "Le peigne de courbure est absent",
      );
      await page.locator('[data-course-chapter="beyond"]').click();
      await page.locator("#course-overlay-toggle").waitFor();
      assert(
        await page.locator("#course-overlay-toggle").isChecked(),
        "La superposition Q/C/CR n’est pas active par défaut",
      );
      const overlayCount = await page.locator("#course-stage [data-course-overlay]").count();
      assert(overlayCount === 3, `Attendu 3 courbes superposées, obtenu ${overlayCount}`);
      assert(
        (await page.locator("#course-stage .is-phantom").count()) >= 2,
        "Les fantômes Catmull–Rom ne sont pas marqués",
      );
      const overlayDrag = await dragCoursePoint(1, -50, 30);
      assert(overlayDrag.ok, `Le SVG du chapitre familles n’a pas suivi le drag : ${JSON.stringify(overlayDrag)}`);
      await page.locator("#course-elevate-toggle").click();
      const elevateNote = await page.locator("[data-course-elevate-note='true']").textContent();
      assert(/inchang|superpos/i.test(elevateNote), "L’élévation n’annonce pas une courbe inchangée");
      assert(
        (await page.locator("#course-stage [data-course-elevate]").count()) === 2,
        "Q et cubique élevée doivent être superposées",
      );
      await page.locator("#course-circle-toggle").click();
      const circleNote = await page.locator("[data-course-circle-note='true']").textContent();
      assert(
        /rationnel/i.test(circleNote) && /pas le même cercle/i.test(circleNote),
        "Le quart de cercle ne distingue pas rationnelle et cubique",
      );
      assert(
        (await page.locator("#course-stage [data-course-circle]").count()) === 3,
        "Exact, rationnelle et cubique doivent être visibles",
      );
      await page.locator("#course-splines-toggle").click();
      assert(
        (await page.locator("#course-stage [data-course-spline]").count()) === 3,
        "CubicC2, Hobby et κ-Curve doivent être superposées",
      );
      assert(
        (await page.locator("#course-stage [data-course-comb]").count()) === 1,
        "Le peigne de courbure des splines d’interpolation doit être affiché",
      );
      const splinesNote = await page.locator("[data-course-splines-note='true']").textContent();
      assert(
        /segments/i.test(splinesNote) && /courbure/i.test(splinesNote),
        "La note de comparaison des splines est absente",
      );
      await page.locator("#course-spline-closed-toggle").click();
      const closedPath = await page.locator("#course-stage [data-course-spline='cubicc2']").getAttribute("d");
      assert(closedPath && closedPath.endsWith("Z"), "Le mode boucle fermée doit fermer le chemin SVG avec Z");
      assert(errors.length === 0, errors.join("\n"));
      return { offsetGrab, anatomyDrag, overlayCount, overlayDrag };
    },
  ),
);

await check("Le cours zoome, recadre, déplace un point au clavier et masque la théorie", async () =>
  withContext(
    {
      viewport: { width: 1440, height: 900 },
    },
    async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
      await showAdvancedTools(page);
      await page.evaluate(() => window.BezierFeatures.open("course"));
      await page.locator("#course-dialog").waitFor({ state: "visible" });
      await page.locator("#course-stage svg").waitFor();
      const beforeView = await page.evaluate(() => window.BezierCourse.getState().camera.view);
      await page.evaluate(() => window.BezierCourse.setDemoZoom(2));
      const zoomed = await page.evaluate(() => window.BezierCourse.getState().camera.view);
      assert(
        zoomed.zoom === 2 && zoomed.width < beforeView.width,
        "Le zoom de la démonstration n’a pas réduit le viewBox",
      );
      await page.locator("[data-course-zoom-fit]").click();
      const fitted = await page.evaluate(() => window.BezierCourse.getState().camera.view);
      assert(Math.abs(fitted.zoom - 1) < 0.01, "Recadrer ne rétablit pas le viewBox d’origine");
      await page.locator("#course-stage [data-course-point-index='1']").focus();
      const beforePoint = await page.evaluate(() => window.BezierCourse.getState().lab.points[1]);
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(
        (expected) => window.BezierCourse.getState().lab.points[1].x === expected,
        beforePoint.x + 1,
      );
      const afterPoint = await page.evaluate(() => window.BezierCourse.getState().lab.points[1]);
      assert(
        afterPoint.x === beforePoint.x + 1,
        `Le nudge clavier sans pointerdown n’a pas déplacé P1 de 1 px : ${beforePoint.x} → ${afterPoint.x}`,
      );
      assert(
        await page.evaluate(() => document.activeElement?.dataset.coursePointIndex === "1"),
        "Le focus du slider P1 est perdu après rerender",
      );
      await page.keyboard.press("Shift+ArrowUp");
      await page.waitForFunction(
        (expected) => window.BezierCourse.getState().lab.points[1].y === expected,
        beforePoint.y - 10,
      );
      assert(
        await page.evaluate(() => document.activeElement?.dataset.coursePointIndex === "1"),
        "Le focus du slider P1 est perdu après le nudge large",
      );

      await page.evaluate(() => window.BezierCourse.setChapter("casteljau"));
      const courseRange = page.locator("#course-controls input[type='range']");
      await courseRange.focus();
      const protectedBefore = await page.evaluate(() => ({
        chapter: window.BezierCourse.getState().chapterId,
        camera: window.BezierCourse.getState().camera,
        value: Number(document.querySelector("#course-controls input[type='range']")?.value),
      }));
      await page.keyboard.press("ArrowRight");
      const protectedAfter = await page.evaluate(() => ({
        chapter: window.BezierCourse.getState().chapterId,
        camera: window.BezierCourse.getState().camera,
        value: Number(document.querySelector("#course-controls input[type='range']")?.value),
        focused: document.activeElement?.matches?.("#course-controls input[type='range']"),
      }));
      assert(
        protectedAfter.value > protectedBefore.value && protectedAfter.chapter === protectedBefore.chapter,
        "La flèche n’est pas restée native dans le range du cours",
      );
      assert(
        JSON.stringify(protectedAfter.camera) === JSON.stringify(protectedBefore.camera) && protectedAfter.focused,
        "Le range a déclenché une commande globale ou perdu le focus",
      );
      await page.evaluate(() => {
        window.__courseNativeClicks = 0;
        document.querySelector(".course-play-button")?.addEventListener("click", () => {
          window.__courseNativeClicks += 1;
        });
      });
      await page.locator(".course-play-button").focus();
      await page.keyboard.press("Space");
      assert(
        await page.evaluate(() => window.__courseNativeClicks === 1),
        "Espace sur un bouton ne produit pas exactement un clic natif",
      );
      const guardedChapter = await page.evaluate(() => {
        document.querySelector(".course-play-button")?.click();
        const neutral = document.createElement("div");
        neutral.id = "course-neutral-keyboard-probe";
        neutral.tabIndex = 0;
        document.querySelector("#course-dialog")?.append(neutral);
        neutral.focus();
        const composing = new KeyboardEvent("keydown", {
          key: "2",
          bubbles: true,
          cancelable: true,
          isComposing: true,
        });
        neutral.dispatchEvent(composing);
        const prevented = new KeyboardEvent("keydown", { key: "3", bubbles: true, cancelable: true });
        prevented.preventDefault();
        neutral.dispatchEvent(prevented);
        neutral.remove();
        delete window.__courseNativeClicks;
        return window.BezierCourse.getState().chapterId;
      });
      assert(guardedChapter === "casteljau", "IME ou événement déjà annulé déclenche un raccourci du cours");

      await page.evaluate(() => window.BezierCourse.setChapter("mirrors"));
      await page.locator("#course-stage [data-course-point-index='2']").focus();
      const mirrorBefore = await page.evaluate(() => {
        const item = window.BezierCourse.getState().lab;
        return { anchor: item.anchor, left: item.left, right: item.right };
      });
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction((x) => window.BezierCourse.getState().lab.anchor.x === x + 1, mirrorBefore.anchor.x);
      const mirrorAfter = await page.evaluate(() => {
        const item = window.BezierCourse.getState().lab;
        return {
          anchor: item.anchor,
          left: item.left,
          right: item.right,
          focused: document.activeElement?.dataset.coursePointIndex,
        };
      });
      assert(
        mirrorAfter.anchor.x === mirrorBefore.anchor.x + 1 &&
          mirrorAfter.left.x === mirrorBefore.left.x + 1 &&
          mirrorAfter.right.x === mirrorBefore.right.x + 1,
        "Déplacer l’ancre Miroirs au clavier ne translate pas les deux poignées",
      );
      assert(mirrorAfter.focused === "2", "Le focus de l’ancre Miroirs n’est pas restauré");
      await page.locator("#course-manipulate-toggle").click();
      assert(
        (await page.locator("#course-dialog").getAttribute("data-course-mode")) === "manipulate",
        "Le mode manipuler n’est pas annoncé",
      );
      assert(!(await page.locator(".course-inspector").isVisible()), "La théorie reste visible en mode manipuler");
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.BezierLab.zoomTo(8));
      const editorZoom = await page.evaluate(() => window.BezierLab.getState().camera.zoom);
      assert(editorZoom === 8, `Le zoom éditeur refuse 8× : ${editorZoom}`);
      assert(errors.length === 0, errors.join("\n"));
      return {
        zoomed,
        fitted,
        beforePoint,
        afterPoint,
        protectedBefore,
        protectedAfter,
        mirrorBefore,
        mirrorAfter,
        editorZoom,
      };
    },
  ),
);

await check("Lisibilité des libellés critiques dans les deux thèmes", async () =>
  withContext(
    {
      viewport: { width: 1440, height: 900 },
    },
    async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
      await showAdvancedTools(page);

      const inspect = () =>
        page.evaluate(() => {
          function rgb(value) {
            const srgb = value.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
            if (srgb) return srgb.slice(1).map((part) => Number(part) * 255);
            const legacy = value.match(/rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
            if (legacy) return legacy.slice(1).map(Number);
            throw new Error(`Couleur non résolue : ${value}`);
          }
          function luminance(value) {
            return rgb(value)
              .map((channel) => channel / 255)
              .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
              .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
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
          const check = document.getElementById("check-button");
          const checkWasDisabled = check.disabled;
          check.disabled = false;
          const checkStyle = getComputedStyle(check);
          const checkSample = {
            selector: "#check-button",
            fontSize: Number.parseFloat(checkStyle.fontSize),
            contrast: contrast(checkStyle.color, checkStyle.backgroundColor),
          };
          check.disabled = checkWasDisabled;
          return ["#stage-profile-label", ".profile-behavior-facts dt", ".profile-behavior-facts dd"]
            .map((selector) => {
              const element = document.querySelector(selector);
              const style = getComputedStyle(element);
              // L’étiquette de niveau repose sur le verre : `runGlassContrastChecks` mesure ses pixels réels.
              return {
                selector,
                fontSize: Number.parseFloat(style.fontSize),
                contrast: contrast(style.color, panel),
              };
            })
            .concat(checkSample);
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
    },
  ),
);

await check("Le profil Affinity expose Sharp, Smooth et Smart sans lissage inventé", async () =>
  withContext(
    {
      viewport: { width: 1280, height: 720 },
    },
    async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean`, { waitUntil: "networkidle" });
      await showAdvancedTools(page);
      await page.evaluate(() => window.BezierLab.setProfile("affinity"));
      await page.waitForTimeout(50);
      assert(
        await page.locator("#affinity-nodes").isVisible(),
        "Le sélecteur Sharp / Smooth / Smart n’est pas visible",
      );
      assert(await page.locator("#figma-mirroring").isHidden(), "Le miroir Figma reste visible sur Affinity");
      const kinds = await page
        .locator("[data-affinity-node]")
        .evaluateAll((buttons) => buttons.map((button) => button.dataset.affinityNode));
      assert(kinds.join("|") === "sharp|smooth|smart", `Types Affinity inattendus : ${kinds.join("|")}`);
      const affinityControlLayout = await page.locator("#affinity-nodes").evaluate((controls) => {
        const scroller = controls.closest(".panel-scroll");
        return {
          controls: controls.getBoundingClientRect().toJSON(),
          scroller: scroller.getBoundingClientRect().toJSON(),
        };
      });
      assert(
        affinityControlLayout.controls.bottom <= affinityControlLayout.scroller.bottom + 1,
        `Les conversions Affinity restent coupées sous le panneau : ${JSON.stringify(affinityControlLayout)}`,
      );
      const initialConversions = await page.locator("[data-affinity-node]").evaluateAll((buttons) =>
        buttons.map((button) => ({
          disabled: button.disabled,
          checked: button.getAttribute("aria-checked"),
        })),
      );
      assert(
        initialConversions.every((item) => item.disabled && item.checked === "false"),
        "Sharp / Smooth / Smart doivent attendre la sélection d’un nœud",
      );
      const beforeSelection = await page.evaluate(() => ({
        applied: window.BezierLab.setAffinityNodeKind("smart"),
        setting: window.BezierLab.getState().settings.affinityNodeKind,
      }));
      assert(
        beforeSelection.applied === false && beforeSelection.setting === "sharp",
        "Une conversion Affinity sans nœud sélectionné modifie encore le prochain tracé",
      );
      const stage = await page.locator("#game-stage").boundingBox();
      assert(stage, "La zone de dessin Affinity est introuvable");
      await page.mouse.click(stage.x + stage.width * 0.48, stage.y + stage.height * 0.5);
      assert(
        (await page.locator('[data-affinity-node="sharp"]').getAttribute("aria-checked")) === "true",
        "Un clic Affinity sans glisser n’est pas reconnu comme nœud Sharp",
      );
      assert(
        await page
          .locator("[data-affinity-node]")
          .evaluateAll((buttons) => buttons.every((button) => !button.disabled)),
        "Les conversions Affinity restent désactivées après sélection d’un nœud",
      );
      await page.mouse.move(stage.x + stage.width * 0.58, stage.y + stage.height * 0.46);
      await page.mouse.down();
      await page.mouse.move(stage.x + stage.width * 0.64, stage.y + stage.height * 0.42, { steps: 4 });
      await page.mouse.up();
      assert(
        (await page.locator('[data-affinity-node="smooth"]').getAttribute("aria-checked")) === "true",
        "Un clic-glissé Affinity n’est pas reconnu comme nœud Smooth",
      );
      await page.locator("#game-stage").focus();
      await page.keyboard.press("Enter");
      assert(
        await page.evaluate(
          () =>
            window.BezierLab.getState().activePathIndex === 0 &&
            window.BezierLab.getState().paths[0]?.finished !== true,
        ),
        "Entrée termine encore un tracé Affinity ouvert",
      );
      await page.locator('[data-affinity-node="smart"]').click();
      assert(
        (await page.evaluate(() => window.BezierLab.getState().settings.affinityNodeKind)) === "smart",
        "Smart ne convertit pas le nœud sélectionné",
      );
      const smartStatus = await page.locator("#affinity-node-status").textContent();
      assert(/assistance/i.test(smartStatus), "Smart n’est pas annoncé comme assistance");
      await page.locator("#tutorial-button").evaluate((button) => {
        button.focus();
        button.click();
      });
      await page.locator("#tutorial-dialog").waitFor({ state: "visible" });
      await page.locator('[data-tutorial-profile="affinity"]').click();
      const fidelity = await page.locator("#tutorial-fidelity-note").textContent();
      assert(
        /Smart Mode.+n’est pas reproduit|convertit seulement un nœud/i.test(fidelity),
        "La fidélité Affinity ne distingue pas le mode Plume des conversions de nœud",
      );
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
      assert(
        switched.ids.join("|") === "figma|illustrator|bezier-game",
        "Les profils Plume existants ne restent pas commutables",
      );
      assert(switched.current === "affinity", "Le profil Affinity n’est plus actif");
      assert(errors.length === 0, errors.join("\n"));
      return switched;
    },
  ),
);

await check("Le dump de debug et les raccourcis n’interceptent pas un champ", async () =>
  withContext(
    {
      viewport: { width: 1440, height: 900 },
    },
    async (context) => {
      const page = await context.newPage();
      const errors = collectRuntimeErrors(page);
      await page.goto(`${origin}/index.html?advanced=1&test=1&testState=clean&debug=1`, { waitUntil: "networkidle" });
      const dump = await page.evaluate(() => window.BezierLab.dump());
      assert(
        dump?.version && dump.levelId && dump.penProfile && Number.isInteger(dump.history?.undo),
        "dump() ne décrit pas l’état éditeur",
      );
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
          brief: Boolean(document.getElementById("brief-dialog")?.open),
        },
      }));
      await page.keyboard.press("c");
      await page.keyboard.press("j");
      await page.keyboard.press("1");
      await page.keyboard.press("r");
      const afterTyping = await page.evaluate(() => ({
        value: document.getElementById("debug-shortcut-probe").value,
        profile: window.BezierLab.getState().settings.penProfile,
        dialogs: {
          course: Boolean(document.getElementById("course-dialog")?.open),
          learning: Boolean(document.getElementById("learning-dialog")?.open),
          brief: Boolean(document.getElementById("brief-dialog")?.open),
        },
        focused: document.activeElement?.id,
      }));
      assert(
        afterTyping.value === `${before.value}cj1r`,
        `Le champ a reçu ${afterTyping.value} au lieu de ${before.value}cj1r`,
      );
      assert(
        afterTyping.dialogs.course === false &&
          afterTyping.dialogs.learning === false &&
          afterTyping.dialogs.brief === false,
        "C, J ou R ouvrent un dialogue pendant la saisie",
      );
      assert(afterTyping.focused === "debug-shortcut-probe", "Le focus quitte le champ pendant la saisie");
      const nested = await page.evaluate(() => {
        const wrap = document.createElement("div");
        wrap.contentEditable = "true";
        const inner = document.createElement("span");
        inner.id = "debug-shortcut-nested";
        inner.textContent = "x";
        wrap.append(inner);
        document.body.append(wrap);
        inner.dispatchEvent(
          new KeyboardEvent("keydown", { key: "c", bubbles: true, cancelable: true, composed: true }),
        );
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
      assert(
        afterButton.course === false && afterButton.learning === false && afterButton.academy === false,
        "C, J ou L ouvrent un dialogue depuis un bouton focalisé",
      );
      assert(afterButton.focused === "debug-shortcut-button", "Le focus quitte le bouton pendant C/J/L");
      await page.evaluate(() => document.getElementById("debug-shortcut-textbox")?.focus());
      await page.keyboard.press("c");
      const afterTextbox = await page.evaluate(() => Boolean(document.getElementById("course-dialog")?.open));
      assert(afterTextbox === false, "C ouvre le cours depuis un role=textbox");
      const imeOpened = await page.evaluate(() => {
        const button = document.getElementById("debug-shortcut-button");
        button.focus();
        button.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "c",
            bubbles: true,
            cancelable: true,
            composed: true,
            isComposing: true,
          }),
        );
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
    },
  ),
);

await check("Version autonome HTTP et file", async () => {
  const targets = [
    `${origin}/bezier-lab-standalone.html?advanced=1&test=1&testState=clean`,
    `${pathToFileURL(path.join(root, "bezier-lab-standalone.html")).href}?advanced=1&test=1&testState=clean`,
  ];
  const modes = ["precise", "auto", "economy"];
  const checked = [];
  for (const target of targets) {
    for (const mode of modes) {
      await withContext({ viewport: { width: 1280, height: 720 } }, async (context) => {
        const page = await context.newPage();
        const errors = collectRuntimeErrors(page);
        await page.addInitScript(() => {
          window.addEventListener(
            "load",
            () => {
              window.__storageAtLoad = {
                loaded: window.BezierStorage.isLoaded(),
                inline: Boolean(document.getElementById("storage-script-source")),
              };
            },
            { once: true },
          );
        });
        await page.goto(`${target}&quality=${mode}`, { waitUntil: "load" });
        const leakedSource = await page
          .locator("body")
          .evaluate((body) =>
            [...body.childNodes]
              .filter((node) => node.nodeType === 3 && node.textContent.trim())
              .map((node) => node.textContent.trim().slice(0, 100)),
          );
        assert(
          leakedSource.length === 0,
          `Du JavaScript intégré apparaît comme texte dans le standalone : ${leakedSource}`,
        );
        await page.evaluate(async () => {
          await window.BezierFeatures.load("level-demo");
          if (typeof window.BezierLevelDemo?.start !== "function")
            throw new Error("La démonstration autonome n’est pas exécutable.");
        });
        const geometry = await page.evaluate(async (selectedMode) => {
          window.BezierLab.setPerformanceMode(selectedMode);
          const initiallyLoaded = window.BezierGeometry?.isLoaded?.();
          const workshopInitiallyLoaded = window.BezierWorkshop?.isLoaded?.();
          const workshopDialogInitiallyPresent = Boolean(document.getElementById("workshop-dialog"));
          const workshopInlineSourcePresent = Boolean(document.getElementById("workshop-script-source"));
          const stackInitiallyLoaded = Boolean(window.BezierStack);
          const stackDialogInitiallyPresent = Boolean(document.getElementById("stack-dialog"));
          const stackInlineSourcePresent = Boolean(document.getElementById("stack-script-source"));
          const briefInitiallyLoaded = Boolean(window.BezierBrief);
          const briefDialogInitiallyPresent = Boolean(document.getElementById("brief-dialog"));
          const briefInlineSourcePresent = Boolean(document.getElementById("brief-script-source"));
          const sceneResetInitiallyLoaded = Boolean(window.BezierSceneReset);
          const sceneResetDialogInitiallyPresent = Boolean(document.getElementById("scene-reset-dialog"));
          const sceneResetInlineSourcePresent = Boolean(document.getElementById("scene-reset-script-source"));
          const storageInitiallyLoaded = window.__storageAtLoad.loaded;
          const storageInlineSourcePresent = window.__storageAtLoad.inline;
          await window.BezierStorage.ready();
          const storageLoaded = window.BezierStorage?.isLoaded?.();
          const client = window.BezierGeometry.createWorkerClient();
          let worker;
          try {
            worker = await client.request("ping", { value: "standalone" });
          } finally {
            client.close();
          }
          const loadedAfterWorker = window.BezierGeometry?.isLoaded?.();
          const engine = await window.BezierGeometry?.load?.();
          const square = engine.plineClosed([
            [0, 0, 0],
            [10, 0, 0],
            [10, 10, 0],
            [0, 10, 0],
          ]);
          return {
            mode: window.BezierLab.getState().settings.performanceMode,
            initiallyLoaded,
            workshopInitiallyLoaded,
            workshopDialogInitiallyPresent,
            workshopInlineSourcePresent,
            stackInitiallyLoaded,
            stackDialogInitiallyPresent,
            stackInlineSourcePresent,
            briefInitiallyLoaded,
            briefDialogInitiallyPresent,
            briefInlineSourcePresent,
            sceneResetInitiallyLoaded,
            sceneResetDialogInitiallyPresent,
            sceneResetInlineSourcePresent,
            storageInitiallyLoaded,
            storageInlineSourcePresent,
            storageLoaded,
            loadedAfterWorker,
            worker,
            loaded: window.BezierGeometry.isLoaded(),
            version: engine.VERSION,
            area: square.area(),
          };
        }, mode);
        assert(geometry.mode === mode, `Le standalone ne conserve pas le mode ${mode}`);
        assert(!geometry.initiallyLoaded, "Cavalier est chargé avant sa première utilisation");
        assert(
          !geometry.workshopInitiallyLoaded &&
            !geometry.workshopDialogInitiallyPresent &&
            geometry.workshopInlineSourcePresent,
          "L’Atelier autonome n’est pas réellement différé avec une source hors ligne disponible",
        );
        assert(
          !geometry.stackInitiallyLoaded && !geometry.stackDialogInitiallyPresent && geometry.stackInlineSourcePresent,
          "Stack n’est pas réellement différé avec une source hors ligne disponible",
        );
        assert(
          !geometry.briefInitiallyLoaded && !geometry.briefDialogInitiallyPresent && geometry.briefInlineSourcePresent,
          "Le résumé n’est pas réellement différé avec une source hors ligne disponible",
        );
        assert(
          !geometry.sceneResetInitiallyLoaded &&
            !geometry.sceneResetDialogInitiallyPresent &&
            geometry.sceneResetInlineSourcePresent,
          "La confirmation reset autonome n’est pas réellement différée avec une source hors ligne disponible",
        );
        assert(
          !geometry.storageInitiallyLoaded && geometry.storageInlineSourcePresent && geometry.storageLoaded,
          "Le stockage autonome n’est pas différé puis chargeable hors ligne",
        );
        assert(!geometry.loadedAfterWorker, "Le Worker a chargé Cavalier sur le thread principal");
        assert(
          geometry.worker?.value === "standalone" && geometry.worker?.version === "0.1.1",
          "Le Worker géométrique autonome ne répond pas",
        );
        assert(
          geometry.loaded && geometry.version === "0.1.1" && geometry.area === 100,
          "Cavalier ne fonctionne pas dans le standalone",
        );
        if (mode === "precise") {
          await page.evaluate(() => window.BezierFeatures.open("retouche"));
          await page.locator("#retouche-dialog[open] [data-side]").waitFor({ state: "visible" });
          await page.keyboard.press("Escape");
        }
        // Le mode Focus est une préférence persistante : réafficher sa barre avant
        // de tester le vrai geste utilisateur, au lieu de contourner le bouton via JS.
        await showAdvancedTools(page);
        if (mode === "precise") {
          await page.locator("#clear-button").click();
          await page.locator("#scene-reset-dialog").waitFor({ state: "visible" });
          assert(
            await page.evaluate(() => Boolean(window.BezierSceneReset)),
            "La confirmation reset différée ne se matérialise pas dans le standalone",
          );
          await page.keyboard.press("Escape");
          await page.locator("#scene-reset-dialog").waitFor({ state: "hidden" });
        }
        await page.locator("#stack-button").click();
        await page.locator("#stack-dialog").waitFor({ state: "visible" });
        assert(
          await page.evaluate(() => Boolean(window.BezierStack)),
          "Le module Stack différé ne se matérialise pas dans le standalone",
        );
        await page.keyboard.press("Escape");
        await page.locator("#stack-dialog").waitFor({ state: "hidden" });
        await page.locator("#stage-help-button").click();
        await page.locator('[data-help-target="brief-button"]').click();
        await page.locator("#brief-dialog").waitFor({ state: "visible" });
        assert(
          await page.evaluate(() => Boolean(window.BezierBrief)),
          "Le résumé différé ne se matérialise pas dans le standalone",
        );
        await page.keyboard.press("Escape");
        await page.locator("#brief-dialog").waitFor({ state: "hidden" });
        await page.evaluate(() =>
          window.BezierLab.importSvgText(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10H90V90H10Z"/></svg>',
            "standalone-lazy.svg",
          ),
        );
        await page.locator("#workshop-dialog").waitFor({ state: "visible" });
        assert(
          await page.evaluate(() => window.BezierWorkshop.isLoaded()),
          "L’Atelier différé ne se matérialise pas dans le standalone",
        );
        await page.keyboard.press("Escape");
        await page.locator("#workshop-dialog").waitFor({ state: "hidden" });
        // Stack rend volontairement le focus à son bouton. Le raccourci global J
        // ne s'applique qu'une fois revenu sur un contexte neutre de la scène.
        await page.evaluate(() => document.activeElement?.blur());
        await page.keyboard.press("j");
        await page.locator("#learning-dialog").waitFor({ state: "visible" });
        assert(await page.evaluate(() => Boolean(window.BezierLab)), "BezierLab absent");
        let storageRoundTrip = null;
        if (mode === "precise") {
          const protocol = target.startsWith("file:") ? "file" : "http";
          const probe = {
            id: `standalone-storage-${protocol}`,
            title: `Round-trip standalone ${protocol}`,
            targetMarkup: '<path d="M 0 0 L 10 0 L 10 10 Z"/>',
            viewBox: [0, 0, 10, 10],
            idealNodes: 3,
            maxNodes: 4,
          };
          const saved = await page.evaluate((level) => window.BezierStorage.saveCustomLevels([level]), probe);
          assert(
            saved.persisted && saved.count === 1,
            `Le standalone ${protocol} n’a pas persisté le niveau de contrôle`,
          );
          await page.reload({ waitUntil: "load" });
          storageRoundTrip = await page.evaluate(async () => {
            const loaded = await window.BezierStorage.loadCustomLevels();
            await window.BezierStorage.clearCustomLevels();
            return { loaded, loaderActive: window.BezierStorage.isLoaded() };
          });
          assert(storageRoundTrip.loaderActive, `Le loader storage ${protocol} n’a pas exécuté sa source après reload`);
          assert(
            JSON.stringify(storageRoundTrip.loaded) === JSON.stringify([probe]),
            `Le round-trip storage ${protocol} a dérivé : ${JSON.stringify(storageRoundTrip.loaded)}`,
          );
        }
        assert(errors.length === 0, errors.join("\n"));
        checked.push({ protocol: target.startsWith("file:") ? "file" : "http", mode, geometry, storageRoundTrip });
      });
    }
  }
  return checked;
});

await browser.close();
await new Promise((resolve) => server.close(resolve));

report(results);
