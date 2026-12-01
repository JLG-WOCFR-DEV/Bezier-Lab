import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { transform } from "esbuild";

// Paquets reproductibles utilisables avec <script src> sans fetch, serveur ou
// exécution du moteur sur le thread principal. Les sources restent canoniques.
export async function buildBrowserResources(root, checkOnly) {
  const read = (name) => readFile(path.join(root, name), "utf8");
  const worker = await read("geometry-worker.js");
  const engine = await read("vendor/cavalier-contours/cavalier-contours.iife.js");
  const compactWorker = (await transform(worker, { minify: true, target: "es2020" })).code;
  const outputs = {
    "vendor/geometry-worker-source.js": `window.BezierGeometryWorkerSource=${JSON.stringify(`${engine}\n${compactWorker}`)};\n`,
    "qa/browser-resources.js": `window.BezierBrowserResources=${JSON.stringify({
      worker,
      app: await read("index.html"),
      geometry: JSON.parse(await read("qa/geometry-fixtures.json")),
      fuzz: JSON.parse(await read("qa/vector-fuzz-seeds.json")),
    })};\n`,
  };
  for (const [name, content] of Object.entries(outputs)) {
    if (checkOnly) {
      if ((await read(name).catch(() => null)) !== content)
        throw new Error(`${name} doit être régénéré avec npm run build:standalone.`);
    } else await writeFile(path.join(root, name), content);
  }
}
