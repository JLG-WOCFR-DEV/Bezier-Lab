import { readFile, writeFile } from "node:fs/promises";
import vm from "node:vm";

// Une planche entièrement autonome, régénérée depuis les deux vrais catalogues.
const scope = { window: {}, document: { getElementById: () => null } };
vm.runInNewContext(await readFile(new URL("../levels.js", import.meta.url), "utf8"), scope);
const escape = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const blocks = Object.fromEntries(scope.window.BEZIER_ACADEMY_BLOCKS.map((block) => [block.id, block.title]));
function svg(level, size) {
  const markers = [
    ...level.starts.map((p) => ({ ...p, kind: "start" })),
    ...level.ends.map((p) => ({ ...p, kind: "end" })),
  ];
  return `<svg class="contour ${size}" viewBox="${level.viewBox.join(" ")}" role="img" aria-label="Contour ${escape(level.title)}"><g class="ink">${level.targetMarkup}</g>${markers.map((p) => `<circle class="${p.kind}" cx="${p.x}" cy="${p.y}" r="8"/>`).join("")}</svg>`;
}
function catalog(levels, title, label) {
  return `<section><h2>${title} <small>${levels.length} contours</small></h2><div class="cards">${levels.map((level, index) => `<article data-level="${level.id}"><header><span class="rank">${String(index + 1).padStart(2, "0")}</span><div class="caption"><h3>${escape(level.title)}</h3><p>${escape(blocks[level.pedagogy?.block] || label)}</p></div><span class="budget">${level.idealNodes} nœuds</span></header>${svg(level, "large")}<footer>${svg(level, "small")}<div class="caption"><strong>${escape(level.skill)}</strong><p>${level.solution?.length || 1} contour${level.solution?.length > 1 ? "s" : ""} · ${level.closed ? "fermé" : "ouvert"}<br>64 × 64 px ci-contre</p></div></footer></article>`).join("")}</div></section>`;
}
const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Academy — revue des contours</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f2ee;color:#202a31;font:15px/1.45 system-ui,sans-serif}main{max-width:1680px;margin:auto;padding:36px}h1{font-size:36px;letter-spacing:-1.2px;margin:0}h2{font-size:22px;margin:32px 0 16px}h2 small{font-size:13px;font-weight:400;color:#626c72;margin-left:12px}h3{font-size:16px;margin:0}p{margin:4px 0;color:#626c72}.intro{max-width:850px;margin:12px 0 22px}.controls{display:flex;gap:8px;align-items:center;cursor:pointer}input{width:18px;height:18px;accent-color:#006d70}.catalogs{display:grid;grid-template-columns:1fr 1fr;gap:32px}.cards{display:grid;grid-template-columns:1fr 1fr;gap:14px}article{background:#fff;border:1px solid #dadeda;border-radius:5px;padding:16px;min-width:0}header{display:flex;gap:10px;align-items:start;min-height:64px}.rank{color:#69777d;font:13px ui-monospace,monospace;padding-top:3px}.budget{margin-left:auto;white-space:nowrap;font-size:12px;padding-top:3px}header p{font-size:12px}.large{display:block;width:100%;height:220px;margin:12px 0 18px}.small{display:block;width:64px;height:64px;flex:none}.contour .ink *{fill:none!important;stroke:#24333b;stroke-width:2.4px;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.small .ink *{stroke-width:1.3px}.start{fill:#007d7b}.end{fill:#d16338}footer{display:flex;gap:16px;align-items:center;min-height:80px;border-top:1px solid #edf0ec;padding-top:14px}footer strong{font-size:13px}footer p{font-size:12px}body:has(#blind:checked) .caption{visibility:hidden}.legend{font-size:13px;margin-top:18px}.start-key{color:#007d7b}.end-key{color:#b04e23}@media(max-width:1100px){.cards{grid-template-columns:1fr}}@media(max-width:650px){main{padding:18px}.catalogs{grid-template-columns:1fr}.large{height:250px}}@media print{main{padding:0}.catalogs{gap:12px}.cards{gap:8px}article{break-inside:avoid}.controls{display:none}.large{height:150px}}
</style></head><body><main><h1>Le contour fait le sujet.</h1><p class="intro">Revue Academy / The Bézier Game / Suite Bézier : les cibles du jeu, sans remplissage ni décor, à grande taille et à 64 px. Même cadrage relatif et même épaisseur de trait dans les trois parcours. Les nombres indiquent le budget idéal, pas le budget maximal.</p><label class="controls"><input id="blind" type="checkbox">Masquer les titres et compétences pour juger la reconnaissance</label><p class="legend"><span class="start-key">● Départ</span> · <span class="end-key">● Arrivée ouverte</span> · Pour un contour fermé, l’arrivée rejoint le départ.</p><div class="catalogs">${catalog(scope.window.BEZIER_ACADEMY_LEVELS, "Academy", "")}${catalog(scope.window.BEZIER_GAME_LEVELS, "The Bézier Game", "Parcours original")}${catalog(scope.window.BEZIER_SUITE_LEVELS || [], "Suite Bézier", "Objets & Typo")}</div><p class="legend">Généré depuis levels.js par scripts/build-academy-contours.mjs — aucun chargement externe, utilisable en file: et HTTP.</p></main><script>
for (const svg of document.querySelectorAll('.contour')) {
  const box = svg.querySelector('.ink').getBBox();
  const extent = Math.max(box.width, box.height, 1), pad = extent * .085;
  svg.setAttribute('viewBox', [box.x-pad, box.y-pad, Math.max(box.width, 1)+2*pad, Math.max(box.height, 1)+2*pad].join(' '));
  for (const marker of svg.querySelectorAll('circle')) marker.setAttribute('r', extent * (svg.classList.contains('small') ? .022 : .012));
}
</script></body></html>\n`;
const destination = new URL("../docs/academy-contours.html", import.meta.url);
if (process.argv.includes("--check")) {
  if ((await readFile(destination, "utf8")) !== html)
    throw new Error("Régénérez docs/academy-contours.html avec npm run build:contours.");
  console.log("Planche autonome conforme aux 46 contours du catalogue.");
} else {
  await writeFile(destination, html);
  console.log("docs/academy-contours.html : 22 Academy + 14 originaux + 10 Suite Bézier, grand format et 64 px.");
}
