import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageRoot = path.join(root, "node_modules", "cavalier-contours-js");
const outputDirectory = path.join(root, "vendor", "cavalier-contours");
const bundlePath = path.join(outputDirectory, "cavalier-contours.iife.js");
const checkOnly = process.argv.includes("--check");
const expectedVersion = "0.1.1";

const packageMetadata = JSON.parse(await readFile(path.join(packageRoot, "package.json"), "utf8"));
if (packageMetadata.version !== expectedVersion) {
  throw new Error(`cavalier-contours-js ${expectedVersion} attendu, ${packageMetadata.version} installé`);
}

const buildResult = await build({
  entryPoints: [path.join(root, "scripts", "cavalier-entry.js")],
  bundle: true,
  format: "iife",
  globalName: "CavalierContours",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  treeShaking: true,
  legalComments: "none",
  write: false,
  banner: {
    js: `/*! cavalier-contours-js v${expectedVersion} | MIT OR Apache-2.0 | bundled for Bézier Lab */`,
  },
});

const bundle = `${buildResult.outputFiles[0].text.trim()}\n`;
const licenses = ["LICENSE-MIT", "LICENSE-APACHE"];

async function verify(relativePath, expected) {
  let actual = null;
  try {
    actual = await readFile(path.join(outputDirectory, relativePath), "utf8");
  } catch {}
  return actual === expected;
}

if (checkOnly) {
  const failures = [];
  if (!(await verify(path.basename(bundlePath), bundle))) failures.push("bundle Cavalier à régénérer");
  for (const license of licenses) {
    const expected = await readFile(path.join(packageRoot, license), "utf8");
    if (!(await verify(license, expected))) failures.push(`${license} à régénérer`);
  }
  if (failures.length) {
    failures.forEach((failure) => console.error(`✗ ${failure}`));
    process.exitCode = 1;
  } else {
    console.log(`✓ Bundle Cavalier v${expectedVersion} déterministe (${bundle.length} octets)`);
  }
} else {
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(bundlePath, bundle, "utf8");
  for (const license of licenses) {
    await writeFile(
      path.join(outputDirectory, license),
      await readFile(path.join(packageRoot, license), "utf8"),
      "utf8",
    );
  }
  console.log(`✓ Cavalier v${expectedVersion} regroupé (${bundle.length} octets)`);
}
