// Page à publier comme artefact Claude : le standalone vérifié, plus l’adaptateur de son cadre isolé.
//   node scripts/build-artifact.mjs  →  artifacts/bezier-lab.html (non versionné)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const search =
  "Jeu et atelier pour apprendre l’outil Plume et les courbes de Bézier. On repasse des silhouettes avec le moins de nœuds possible, on obtient un score, puis on suit un cours et des laboratoires vectoriels. Interface sombre ou claire, en français, façon planche à dessin. Autres noms : Bézier Lab, suite du Bézier Game, entraînement Illustrator, Figma et Affinity.";
const style =
  ".artifact-confirm{width:min(440px,calc(100vw - 28px))}.artifact-confirm p{margin:0;font-size:15px;line-height:1.5}" +
  "claude-share{position:fixed;right:14px;bottom:14px;z-index:5}" +
  '@media(max-width:1100px){claude-share{display:none}}[data-advanced="true"] claude-share{display:none}';

let page = await readFile(path.join(root, "bezier-lab-standalone.html"), "utf8");
const host = await readFile(path.join(root, "scripts", "artifact-host.js"), "utf8");
function insert(anchor, content) {
  const at = page.indexOf(anchor);
  if (at < 0) throw new Error(`Repère absent du standalone : ${anchor}`);
  page = page.slice(0, at + anchor.length) + content + page.slice(at + anchor.length);
}
insert("</title>", `<meta name="claude:search" content="${search}"/><style>${style}</style><script>${host}</script>`);
const end = page.lastIndexOf("</body>");
page = `${page.slice(0, end)}<claude-share></claude-share>${page.slice(end)}`;

const output = path.join(root, "artifacts", "bezier-lab.html");
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, page, "utf8");
console.log(`✓ ${path.relative(root, output)} (${Buffer.byteLength(page)} octets)`);
