import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const QA_COMMAND_SPECS = Object.freeze([
  Object.freeze({ id: "lint", label: "Lint complet", executable: "npm", args: Object.freeze(["run", "lint"]) }),
  Object.freeze({
    id: "tutorial-model",
    label: "Modèle pédagogique et solutions",
    executable: "npm",
    args: Object.freeze(["run", "test:tutorial-model"]),
  }),
  Object.freeze({
    id: "tutorial-controller",
    label: "Transitions du guidage pédagogique",
    executable: "npm",
    args: Object.freeze(["run", "test:tutorial-controller"]),
  }),
  Object.freeze({
    id: "standalone",
    label: "Standalone et manifeste déterministes",
    executable: "npm",
    args: Object.freeze(["run", "check:standalone"]),
  }),
  Object.freeze({
    id: "performance",
    label: "Budgets de performance",
    executable: "node",
    args: Object.freeze(["qa/performance-budget.mjs"]),
  }),
  Object.freeze({
    id: "fuzz",
    label: "Exploration aléatoire rejouable de l’éditeur",
    executable: "node",
    args: Object.freeze(["qa/editor-fuzz.mjs"]),
  }),
  Object.freeze({
    id: "functional",
    label: "Tests navigateur et smokes fonctionnels",
    executable: "node",
    args: Object.freeze(["qa/smoke.mjs", "--jobs=4"]),
  }),
  Object.freeze({
    id: "visual",
    label: "Régressions visuelles",
    executable: "node",
    args: Object.freeze(["qa/visual-regression.mjs", "--jobs=4"]),
  }),
]);

const EXCLUDED_DIRECTORY_PATHS = new Set([
  ".git",
  "node_modules",
  "artifacts",
  "qa/artifacts",
  "visual-failures",
  "qa/visual-failures",
  "playwright-report",
  "test-results",
]);

const GENERATED_FILES = new Set([
  ".impeccable/hook.cache.json",
  "MANIFEST.sha256",
  "QA-REPORT.json",
  "bezier-lab-standalone.html",
  "qa/qa-inventory.json",
  "qa/qa-run.json",
]);

function relativePath(absolute, base = root) {
  return path.relative(base, absolute).split(path.sep).join("/");
}

async function listSourceFiles(directory, base, files = []) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    // Les métadonnées de Finder changent pendant une capture sans que le
    // produit change. Elles ne doivent donc jamais invalider une preuve QA.
    if (entry.name === ".DS_Store") continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory() && EXCLUDED_DIRECTORY_PATHS.has(relativePath(absolute, base))) continue;
    if (entry.isDirectory()) {
      await listSourceFiles(absolute, base, files);
    } else if (entry.isFile() && !GENERATED_FILES.has(relativePath(absolute, base))) {
      files.push(absolute);
    }
  }
  return files;
}

export function digestJson(value) {
  return createHash("sha256")
    .update(`${JSON.stringify(value, null, 2)}\n`, "utf8")
    .digest("hex");
}

export async function computeQaSourceProof(base = root) {
  const files = (await listSourceFiles(base, base)).sort((a, b) =>
    relativePath(a, base).localeCompare(relativePath(b, base), "en"),
  );
  const hash = createHash("sha256");
  for (const absolute of files) {
    const relative = relativePath(absolute, base);
    const content = await readFile(absolute);
    hash.update(relative, "utf8");
    hash.update("\0");
    hash.update(String(content.byteLength), "utf8");
    hash.update("\0");
    hash.update(content);
    hash.update("\0");
  }
  return {
    algorithm: "SHA-256",
    digest: hash.digest("hex"),
    files: files.length,
  };
}
