import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import { buildBrowserResources } from "./build-browser-resources.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalonePath = path.join(root, "bezier-lab-standalone.html");
const manifestPath = path.join(root, "MANIFEST.sha256");
const checkOnly = process.argv.includes("--check");
await buildBrowserResources(root, checkOnly);

const normalize = (value) => value.replace(/\r\n/g, "\n").trim();

async function source(relativePath) {
  return normalize(await readFile(path.join(root, relativePath), "utf8"));
}

async function compactSource(relativePath, loader = "js") {
  const result = await transform(await source(relativePath), {
    charset: "utf8",
    legalComments: "inline",
    loader,
    minify: true,
    target: "es2020",
  });
  return normalize(result.code);
}

function replaceOnce(document, pattern, replacement, label) {
  const matches = document.match(new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`)) || [];
  if (matches.length !== 1) {
    throw new Error(`${label} devait apparaître une fois, trouvé ${matches.length}.`);
  }
  // Une chaîne de remplacement interprète $&, $` et $' dans le code minifié.
  // Le callback insère les sources à l’identique, sans réinjecter la balise trouvée.
  return document.replace(pattern, () => replacement);
}

async function inlineLayoutAppIcons(markup) {
  const pattern = /<img\b[^>]*\blayout-app-icon\b[^>]*\/?>/g;
  const tags = markup.match(pattern) || [];
  if (tags.length !== 4) {
    throw new Error(`Quatre icônes de mode attendues, trouvé ${tags.length}.`);
  }
  let result = markup;
  for (const tag of tags) {
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1];
    const className = tag.match(/\sclass="([^"]+)"/)?.[1];
    if (!src) throw new Error(`Icône de mode sans src : ${tag}`);
    let svg = await source(src);
    svg = svg
      .replace(/<\?xml[^>]*>/i, "")
      .replace(/<!DOCTYPE[^>]*>/i, "")
      .trim();
    svg = svg.replace(/^<svg\b([^>]*)>/i, (_, attrs) => {
      const cleaned = attrs.replace(/\s+xmlns(?::[\w-]+)?="[^"]*"/g, "");
      return `<svg aria-hidden="true" class="${className}"${cleaned}>`;
    });
    svg = svg.replace(/\s+/g, " ");
    result = result.replace(tag, () => svg);
  }
  return result;
}

async function buildStandalone() {
  // Le standalone garde les modules différés sous forme de texte inerte. Ils
  // sont bien présents hors ligne, sans être évalués ni comptés dans le boot.
  // Le fichier autonome n’a pas besoin des retours à la ligne entre balises :
  // les retirer réduit son transfert sans minifier la source lisible index.html.
  // Les logos de mode restent des <img> dans index.html pour le budget initial,
  // puis sont inlinés ici afin que file: n’ait pas besoin du dossier assets/.
  let document = await inlineLayoutAppIcons(await source("index.html"));
  document = document
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\sdata-icon-source="[^"]*"/g, "")
    .replace(/\sdata-intro="on"/, "")
    .replace(/<script id="intro-skip">[\s\S]*?<\/script>/, "")
    .replace(/<style id="intro-critical">[\s\S]*?<\/style>/, "")
    .replace(/<section id="intro"><\/section>/, "")
    .replace(/>\s+</g, "><")
    .replace(/^\s+|\s+$/gm, "");
  const baseCss = await compactSource("styles.css", "css");
  const cavalierSource = await compactSource("vendor/cavalier-contours/cavalier-contours.iife.js");
  const geometryWorkerSource = await compactSource("geometry-worker.js");
  document = replaceOnce(
    document,
    /<link href="styles\.css" rel="stylesheet"\/>/,
    `<style>${baseCss}</style>`,
    "La feuille principale",
  );

  const featureStyles = [];
  const featureScripts = [];
  for (const feature of [
    "academy",
    "course",
    "learning",
    "level-demo",
    "pen-demo-model",
    "academy-lesson",
    "feedback-position",
    "stack",
    "brief",
    "scene-reset",
    "curriculum",
    "tutorial-diagrams",
    "continuation",
    "one-less",
    "reference-layer",
    "retouche",
    "pear",
    "campaign",
    "trace-review",
    "liquid-glass",
  ]) {
    if (
      !["curriculum", "tutorial-diagrams", "pen-demo-model", "academy-lesson", "pear", "one-less"].includes(feature)
    ) {
      featureStyles.push(
        `<template id="${feature}-style-template"><style>${await compactSource(`css/${feature}.css`, "css")}</style></template>`,
      );
    }
    const featurePath = feature === "curriculum" ? "levels.js" : `modules/${feature}.js`;
    const scriptText = await compactSource(featurePath);
    if (/<\/script/i.test(scriptText))
      throw new Error(`${featurePath} contient une fermeture </script> non intégrable.`);
    featureScripts.push(`<script id="${feature}-script-source" type="text/plain">${scriptText}</script>`);
  }
  featureStyles.push(
    `<template id="tutorial-style-template"><style>${await compactSource("css/tutorial.css", "css")}</style></template>`,
  );
  featureStyles.push(
    `<template id="result-style-template"><style>${await compactSource("css/result.css", "css")}</style></template>`,
  );
  featureStyles.push(
    `<template id="advanced-style-template"><style>${await compactSource("css/advanced.css", "css")}</style></template>`,
  );
  const workshopSource = await compactSource("workshop.js");
  if (/<\/script/i.test(workshopSource))
    throw new Error("workshop.js contient une fermeture </script> non intégrable.");
  featureScripts.push(`<script id="workshop-script-source" type="text/plain">${workshopSource}</script>`);
  const storageSource = await compactSource("storage.js");
  if (/<\/script/i.test(storageSource)) throw new Error("storage.js contient une fermeture </script> non intégrable.");
  featureScripts.push(`<script id="storage-script-source" type="text/plain">${storageSource}</script>`);

  if (/<\/script/i.test(cavalierSource))
    throw new Error("Le bundle Cavalier contient une fermeture </script> non intégrable.");
  if (/<\/script/i.test(geometryWorkerSource))
    throw new Error("geometry-worker.js contient une fermeture </script> non intégrable.");
  // Intégrer core au même moment que les sources différées évite qu'une
  // chaîne pédagogique ressemblant à une balise <script> soit prise pour
  // le véritable point d'entrée lors d'un second remplacement par RegExp.
  const coreSource = await compactSource("core.js");
  if (/<\/script/i.test(coreSource)) throw new Error("core.js contient une fermeture </script> non intégrable.");
  const bundledCore = `<script>${coreSource}</script>`;
  const geometrySource = [
    `<script id="cavalier-contours-script-source" type="text/plain">${cavalierSource}</script>`,
    `<script id="geometry-worker-script-source" type="text/plain">${geometryWorkerSource}</script>`,
  ].join("");
  const embeddedSources = [
    ...featureStyles,
    ...featureScripts,
    geometrySource,
    bundledCore,
    `<style>${baseCss}</style>`,
  ];
  document = replaceOnce(
    document,
    /<script defer="" src="core\.js"><\/script>/,
    `${featureStyles.join("")}${featureScripts.join("")}${geometrySource}${bundledCore}`,
    "Le point d’injection des fonctions différées",
  );

  for (const bundle of [
    "geometry-core",
    "state-codecs",
    "editor-history",
    "levels-base",
    "storage-loader",
    "perf",
    "pen-catalog",
    "workshop-loader",
    "modules/level-artwork",
    "app",
    "geometry-loader",
    "feature-loader",
  ]) {
    const scriptText = await compactSource(`${bundle}.js`);
    if (/<\/script/i.test(scriptText)) throw new Error(`${bundle}.js contient une fermeture </script> non intégrable.`);
    const embeddedScript = `<script>${scriptText}</script>`;
    embeddedSources.push(embeddedScript);
    document = replaceOnce(
      document,
      new RegExp(`<script defer="" src="${bundle}\\.js"></script>`),
      embeddedScript,
      `Le script ${bundle}.js`,
    );
  }

  for (const embeddedSource of embeddedSources) {
    if (!document.includes(embeddedSource))
      throw new Error("Une source intégrée au standalone a été altérée pendant l’assemblage.");
  }

  return `${document}\n`;
}

async function listFiles(directory = root) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    // Finder peut recréer ce fichier entre la génération et la vérification.
    // Ce cache du système n'est ni une source produit ni une preuve de livraison.
    if (
      entry.name === ".DS_Store" ||
      entry.name === ".git" ||
      entry.name === "node_modules" ||
      entry.name === "artifacts" ||
      entry.name === "visual-failures" ||
      entry.name === "playwright-report" ||
      entry.name === "test-results"
    )
      continue;
    const absolute = path.join(directory, entry.name);
    // Le cache de sessions du détecteur change sans modification du produit.
    if (path.relative(root, absolute) === ".impeccable/hook.cache.json") continue;
    if (entry.isDirectory()) files.push(...(await listFiles(absolute)));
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

function changedManifestFiles(current, expected) {
  const entries = (value) =>
    new Map(
      value
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const separator = line.indexOf("  ");
          return [line.slice(separator + 2), line.slice(0, separator)];
        }),
    );
  const before = entries(current);
  const after = entries(expected);
  return Array.from(new Set([...before.keys(), ...after.keys()])).filter(
    (file) => before.get(file) !== after.get(file),
  );
}

const standalone = await buildStandalone();
const manifest = await buildManifest(standalone);

if (checkOnly) {
  const currentStandalone = await readFile(standalonePath, "utf8");
  const currentManifest = await readFile(manifestPath, "utf8");
  const errors = [];
  if (currentStandalone !== standalone) errors.push("bezier-lab-standalone.html doit être régénéré");
  if (currentManifest !== manifest) {
    const changed = changedManifestFiles(currentManifest, manifest);
    errors.push(`MANIFEST.sha256 doit être régénéré (${changed.slice(0, 6).join(", ") || "contenu inconnu"})`);
  }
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
