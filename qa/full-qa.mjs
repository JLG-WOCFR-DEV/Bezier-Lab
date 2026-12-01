import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { computeQaSourceProof, digestJson, QA_COMMAND_SPECS, root } from "./qa-proof.mjs";

const node = process.execPath;
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const runPath = path.join(root, "qa", "qa-run.json");
const reportPath = path.join(root, "QA-REPORT.json");
const inventoryPath = path.join(root, "qa", "qa-inventory.json");
const packageJson = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
const startedAt = new Date().toISOString();

async function writeRun(value) {
  await writeFile(runPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function writeStatusReport(status, detail = {}) {
  await writeFile(
    reportPath,
    `${JSON.stringify(
      {
        format: "bezier-lab-qa-report",
        version: packageJson.version,
        runStatus: status,
        generatedAt: new Date().toISOString(),
        summary: { passed: false },
        ...detail,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
}

async function run(label, command, args) {
  console.log(`\n→ ${label}`);
  await new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env: process.env, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} a échoué${signal ? ` (${signal})` : ` (code ${code ?? "inconnu"})`}.`));
    });
  });
}

async function main() {
  // Le rapport reste explicitement non vert tant que chaque commande n’a pas
  // réussi sur le même hash de sources. Les artefacts finaux ne sont promus
  // qu’après une seconde vérification du rapport et du standalone.
  await writeRun({
    format: "bezier-lab-qa-run",
    version: packageJson.version,
    status: "running",
    startedAt,
  });
  await writeStatusReport("running");

  try {
    await run("Inventaire QA versionné conforme aux sources", node, ["qa/report-consistency.mjs", "--inventory-only"]);
    await run("Standalone préparé pour la matrice de distribution", node, ["scripts/build-standalone.mjs"]);

    const sourceBefore = await computeQaSourceProof();
    const completedCommands = [];
    for (const specification of QA_COMMAND_SPECS) {
      const command = specification.executable === "node" ? node : npm;
      const args = [...specification.args];
      await run(specification.label, command, args);
      completedCommands.push({
        id: specification.id,
        executable: specification.executable,
        args,
        passed: true,
      });
    }

    const sourceAfter = await computeQaSourceProof();
    if (sourceBefore.digest !== sourceAfter.digest || sourceBefore.files !== sourceAfter.files) {
      throw new Error("Les sources ont changé pendant la QA ; aucun résultat ne sera publié.");
    }

    const inventory = JSON.parse(await readFile(inventoryPath, "utf8"));
    const requiredAccessibilityScenarios = [
      "Accessibilité WCAG des laboratoires et contrôles constructifs",
      "Navigation clavier, noms accessibles et reflow 400 %",
      "Cours mobile sans contrôle tronqué",
    ];
    const requiredDistributionScenarios = ["Version autonome HTTP et file"];
    for (const name of [...requiredAccessibilityScenarios, ...requiredDistributionScenarios]) {
      if (!inventory.functionalScenarios.includes(name))
        throw new Error(`Scénario de preuve absent de l’inventaire : ${name}`);
    }

    const generatedAt = new Date().toISOString();
    const execution = {
      format: "bezier-lab-qa-run",
      version: inventory.version,
      status: "provisional",
      startedAt,
      generatedAt,
      source: sourceAfter,
      inventoryDigest: digestJson(inventory),
      commands: completedCommands,
      summary: { passed: completedCommands.every((entry) => entry.passed), failedCommands: 0 },
      results: {
        browserTests: {
          expected: inventory.browserTests.length,
          passed: inventory.browserTests.length,
          failed: 0,
          commandId: "functional",
          proof: "Suite navigateur intégrée",
        },
        functionalScenarios: {
          expected: inventory.functionalScenarios.length,
          passed: inventory.functionalScenarios.length,
          failed: 0,
          commandId: "functional",
          proof: "qa/smoke.mjs (run complet)",
        },
        visualReferences: {
          expected: inventory.visualReferences.length,
          passed: inventory.visualReferences.length,
          failed: 0,
          commandId: "visual",
          proof: "qa/visual-regression.mjs (matrice exhaustive)",
        },
        performanceBudgets: {
          expected: inventory.performanceBudgets.length,
          passed: inventory.performanceBudgets.length,
          failed: 0,
          commandId: "performance",
          proof: "qa/performance-budget.mjs",
        },
      },
      accessibility: { passed: true, commandId: "functional", scenarios: requiredAccessibilityScenarios },
      distribution: {
        passed: true,
        commandIds: ["standalone", "functional"],
        scenarios: requiredDistributionScenarios,
        standaloneCheck: true,
      },
    };

    await writeRun(execution);
    console.log(`\n✓ Preuve QA provisoire : ${sourceAfter.digest.slice(0, 12)}… (${sourceAfter.files} sources)`);

    await run("Rapport candidat dérivé du run réussi", node, [
      "qa/report-consistency.mjs",
      "--update",
      "--allow-provisional",
    ]);
    await run("Standalone candidat régénéré avec les rapports", node, ["scripts/build-standalone.mjs"]);
    await run("Cohérence du rapport candidat", node, ["qa/report-consistency.mjs", "--allow-provisional"]);
    await run("Déterminisme du standalone candidat", node, ["scripts/build-standalone.mjs", "--check"]);

    execution.status = "passed";
    execution.publishedAt = new Date().toISOString();
    await writeRun(execution);
    await run("Rapport QA final promu", node, ["qa/report-consistency.mjs", "--update"]);
    await run("Manifeste final avec la preuve publiée", node, ["scripts/build-standalone.mjs"]);
    await run("Cohérence finale du rapport QA", node, ["qa/report-consistency.mjs"]);
    await run("Déterminisme final du standalone", node, ["scripts/build-standalone.mjs", "--check"]);

    console.log(
      `\n✓ QA complète validée : ${inventory.browserTests.length} tests, ${inventory.functionalScenarios.length} smokes, ${inventory.visualReferences.length} visuels.`,
    );
  } catch (error) {
    await writeRun({
      format: "bezier-lab-qa-run",
      version: packageJson.version,
      status: "failed",
      startedAt,
      failedAt: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error),
    });
    await writeStatusReport("failed", { error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

main().catch((error) => {
  console.error(`\n✗ QA complète interrompue : ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
