import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalonePath = path.join(root, "bezier-lab-standalone.html");
const manifestPath = path.join(root, "MANIFEST.sha256");
const checkOnly = process.argv.includes("--check");

const normalize = (value) => value.replace(/\r\n/g, "\n").trim();

async function source(relativePath) {
  return normalize(await readFile(path.join(root, relativePath), "utf8"));
}

function replaceOnce(document, pattern, replacement, label) {
  const matches = document.match(new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`)) || [];
  if (matches.length !== 1) {
    throw new Error(`${label} devait apparaître une fois, trouvé ${matches.length}.`);
  }
  return document.replace(pattern, replacement);
}

async function buildStandalone() {
  let document = await source("index.html");
  const baseCss = await source("styles.css");
  const cavalierSource = await source("vendor/cavalier-contours/cavalier-contours.iife.js");
  const geometryWorkerSource = await source("geometry-worker.js");
  document = replaceOnce(
    document,
    /<link href="styles\.css" rel="stylesheet"\/>/,
    `<style data-bundle="base">\n${baseCss}\n</style>`,
    "La feuille principale",
  );

  const featureStyles = [];
  const featureScripts = [];
  for (const feature of ["academy", "course", "learning"]) {
    featureStyles.push(
      `<template id="${feature}-style-template"><style>\n${await source(`css/${feature}.css`)}\n</style></template>`,
    );
    const scriptText = await source(`modules/${feature}.js`);
    if (/<\/script/i.test(scriptText)) throw new Error(`modules/${feature}.js contient une fermeture </script> non intégrable.`);
    featureScripts.push(`<script id="${feature}-script-source" type="text/plain">\n${scriptText}\n</script>`);
  }

  if (/<\/script/i.test(cavalierSource)) throw new Error("Le bundle Cavalier contient une fermeture </script> non intégrable.");
  if (/<\/script/i.test(geometryWorkerSource)) throw new Error("geometry-worker.js contient une fermeture </script> non intégrable.");
  const deferredCore = '<script defer="" src="core.js"></script>';
  const geometrySource = [
    `<script id="cavalier-contours-script-source" type="text/plain">\n${cavalierSource}\n</script>`,
    `<script id="geometry-worker-script-source" type="text/plain">\n${geometryWorkerSource}\n</script>`,
  ].join("");
  document = replaceOnce(
    document,
    /<script defer="" src="core\.js"><\/script>/,
    `${featureStyles.join("")}${featureScripts.join("")}${geometrySource}${deferredCore}`,
    "Le point d’injection des fonctions différées",
  );

  for (const bundle of ["core", "geometry-core", "state-codecs", "editor-history", "levels", "storage", "perf", "pen-catalog", "workshop", "app", "geometry-loader", "feature-loader"]) {
    const scriptText = await source(`${bundle}.js`);
    if (/<\/script/i.test(scriptText)) throw new Error(`${bundle}.js contient une fermeture </script> non intégrable.`);
    document = replaceOnce(
      document,
      new RegExp(`<script defer="" src="${bundle}\\.js"></script>`),
      `<script data-bundle="${bundle}">\n${scriptText}\n</script>`,
      `Le script ${bundle}.js`,
    );
  }

  return `${document}\n`;
}

async function listFiles(directory = root) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "artifacts" || entry.name === "visual-failures" || entry.name === "playwright-report" || entry.name === "test-results") continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(absolute));
    else if (absolute !== manifestPath) files.push(absolute);
  }
  return files.sort((a, b) => a.localeCompare(b, "en"));
}

async function buildManifest(standaloneContent) {
  const lines = [];
  for (const absolute of await listFiles()) {
    const relative = path.relative(root, absolute).split(path.sep).join("/");
    const content = absolute === standalonePath ? Buffer.from(standaloneContent, "utf8") : await readFile(absolute);
    const hash = createHash("sha256").update(content).digest("hex");
    lines.push(`${hash}  ./${relative}`);
  }
  return `${lines.join("\n")}\n`;
}

const standalone = await buildStandalone();
const manifest = await buildManifest(standalone);

if (checkOnly) {
  const currentStandalone = await readFile(standalonePath, "utf8");
  const currentManifest = await readFile(manifestPath, "utf8");
  const errors = [];
  if (currentStandalone !== standalone) errors.push("bezier-lab-standalone.html doit être régénéré");
  if (currentManifest !== manifest) errors.push("MANIFEST.sha256 doit être régénéré");
  if (errors.length) {
    errors.forEach((error) => console.error(`✗ ${error}`));
    process.exitCode = 1;
  } else {
    console.log("✓ Version autonome et manifeste déterministes");
  }
} else {
  await writeFile(standalonePath, standalone, "utf8");
  const finalManifest = await buildManifest(standalone);
  await writeFile(manifestPath, finalManifest, "utf8");
  console.log(`✓ ${path.basename(standalonePath)} régénéré (${(await stat(standalonePath)).size} octets)`);
  console.log(`✓ MANIFEST.sha256 régénéré (${finalManifest.trim().split("\n").length} fichiers)`);
}
