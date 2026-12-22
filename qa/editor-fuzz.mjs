// Exploration aléatoire rejouable de l’éditeur : des gestes tirés d’une graine,
// puis des règles qui doivent rester vraies après chacun d’eux.
//   node qa/editor-fuzz.mjs                       passe courte (graines fixes)
//   node qa/editor-fuzz.mjs --seeds=60 --steps=400  recherche longue
//   node qa/editor-fuzz.mjs --seed=17 --steps=212   rejouer un échec
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const option = (name, fallback) => {
  const raw = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return raw ? Number(raw.split("=")[1]) : fallback;
};
const steps = option("steps", 220);
const single = option("seed", null);
const seeds = single === null ? Array.from({ length: option("seeds", 10) }, (_, i) => option("from", 1) + i) : [single];
const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

const server = http.createServer(async (request, response) => {
  const relative = decodeURIComponent(new URL(request.url, "http://localhost").pathname).replace(/^\/+/, "");
  const file = path.resolve(root, relative || "index.html");
  try {
    if (!file.startsWith(root + path.sep)) throw new Error("hors dépôt");
    const body = await readFile(file);
    response.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

// S’exécute dans la page. Autonome : aucune variable du module n’y est visible.
async function explore({ seed, steps }) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const lab = window.BezierLab;
  const stage = document.getElementById("game-stage");
  const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const errors = [];
  window.addEventListener("error", (event) => errors.push(event.message));
  window.addEventListener("unhandledrejection", (event) =>
    errors.push(`promesse : ${event.reason?.message || event.reason}`),
  );
  window.confirm = () => true;
  await window.BezierFeatures.load("curriculum");
  await window.BezierFeatures.load("course");
  await window.BezierFeatures.load("continuation");

  const trace = [];
  let pointerId = 1;
  const toScreen = (p) => new DOMPoint(p.x, p.y).matrixTransform(stage.getScreenCTM());
  const fire = (type, p, mods = {}, target = null) => {
    const element = target || document.elementFromPoint(p.x, p.y);
    if (type === "pointerdown" && !stage.contains(element)) return false;
    (type === "pointerdown" ? element : stage).dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId,
        pointerType: "mouse",
        button: type === "pointermove" ? -1 : 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientX: p.x,
        clientY: p.y,
        ...mods,
      }),
    );
    return true;
  };
  const key = (name, mods = {}) => {
    const codes = { " ": "Space" };
    for (const type of ["keydown", "keyup"])
      stage.dispatchEvent(
        new KeyboardEvent(type, {
          key: name,
          code: codes[name] || name,
          bubbles: true,
          cancelable: true,
          composed: true,
          ...mods,
        }),
      );
  };
  const randomStagePoint = () => {
    const level = lab.getCurrentLevel(),
      state = lab.getState();
    const anchors = state.paths.flatMap((p) => p.points);
    const solution = (level.solution || []).flatMap((p) => p.points);
    const roll = rnd();
    if (roll < 0.25 && anchors.length) return pick(anchors);
    if (roll < 0.35 && anchors.length) return pick(anchors)[pick(["in", "out"])];
    if (roll < 0.75 && solution.length) return pick(solution);
    const [x, y, w, h] = level.viewBox || [0, 0, 1000, 700];
    return { x: x + rnd() * w, y: y + rnd() * h };
  };
  const pickMods = () => pick([{}, {}, {}, { shiftKey: true }, { altKey: true }, { ctrlKey: true }]);
  const gesture = (during) => {
    const from = toScreen(randomStagePoint()),
      mods = pickMods();
    pointerId += 1;
    if (!fire("pointerdown", from, mods)) return;
    if (rnd() < 0.6) {
      const to = { x: from.x + (rnd() - 0.5) * 220, y: from.y + (rnd() - 0.5) * 220 };
      fire("pointermove", { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, mods);
      during?.();
      fire("pointermove", to, mods);
      fire("pointerup", to, mods);
    } else {
      during?.();
      fire("pointerup", from, mods);
    }
  };
  const activeKeys = ["Escape", "Enter", "Delete", "Backspace", "ArrowUp", "ArrowLeft", "p", "v", "h", " "];
  const paths = () => lab.getState().paths;
  const operations = {
    geste: [40, () => gesture()],
    "geste+touche": [
      6,
      () => {
        const k = pick(activeKeys);
        trace.push(`  pendant : ${k}`);
        gesture(() => key(k));
      },
    ],
    double: [
      4,
      () => {
        const p = toScreen(randomStagePoint()),
          target = document.elementFromPoint(p.x, p.y);
        if (stage.contains(target))
          target.dispatchEvent(
            new MouseEvent("dblclick", { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y }),
          );
      },
    ],
    supprimer: [
      4,
      () => {
        const anchors = paths().flatMap((p) => p.points);
        if (!anchors.length) return;
        lab.setMode("edit");
        const p = toScreen(pick(anchors));
        pointerId += 1;
        if (fire("pointerdown", p)) fire("pointerup", p);
        trace.push("  Delete");
        key("Delete");
      },
    ],
    touche: [
      14,
      () => {
        const k = pick(activeKeys);
        trace.push(`  ${k}`);
        key(k, rnd() < 0.2 ? { shiftKey: true } : {});
      },
    ],
    annuler: [6, () => key("z", { ctrlKey: true })],
    retablir: [4, () => key("z", { ctrlKey: true, shiftKey: true })],
    mode: [6, () => lab.setMode(pick(["pen", "edit"]))],
    profil: [2, () => lab.setProfile(pick(["bezier-game", "illustrator", "figma", "affinity"]))],
    avance: [1, () => lab.setAdvancedMode(rnd() < 0.7)],
    libre: [1, () => lab.setFreePlay(rnd() < 0.5)],
    miroir: [2, () => lab.setMirrorMode(pick(["none", "angle", "angle-length"]))],
    noeud: [2, () => lab.setAffinityNodeKind(pick(["sharp", "smooth", "smart"]))],
    inserer: [
      3,
      () => {
        const list = paths();
        if (list.length) {
          const i = Math.floor(rnd() * list.length);
          lab.insertNodeAtParameter(i, Math.floor(rnd() * list[i].points.length), rnd());
        }
      },
    ],
    courbure: [
      2,
      () => {
        const list = paths(),
          i = list.length - 1,
          p = list[i];
        if (p)
          lab.smoothPathWithSpline(i, window.BezierCourseCore.solveHobby(p.points, { closed: p.closed }), {
            announce: false,
          });
      },
    ],
    sante: [
      2,
      () => {
        if (lab.previewHealthAction(pick(["reverse-contour", "remove-repeated", "remove-redundant"]), 0))
          (rnd() < 0.7 ? lab.applyHealthPreview : lab.cancelHealthPreview)();
      },
    ],
    terminer: [3, () => lab.finishActivePath({ reason: pick(["escape", "enter", "keyboard"]) })],
    verifier: [3, () => lab.evaluate()],
    aide: [1, () => lab.setHintLevel(Math.floor(rnd() * 4))],
    zoom: [2, () => lab.zoomTo(0.5 + rnd() * 2)],
    niveau: [
      1,
      () => {
        const t = pick(Object.values(window.BEZIER_LEVEL_TRACKS));
        lab.setLevelTrack(t.id);
        lab.loadLevel(pick(t.levels).id);
      },
    ],
  };
  const bag = Object.entries(operations).flatMap(([name, [weight]]) => Array(weight).fill(name));

  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const violations = () => {
    const out = [],
      state = lab.getState();
    if (errors.length) out.push(`erreur : ${errors.splice(0).join(" | ")}`);
    const points = state.paths.reduce((sum, p) => sum + p.points.length, 0);
    state.paths.forEach((p, i) => {
      if (!p.points.length) out.push(`contour ${i} vide`);
      if (!p.points.every((q) => finite(q) && finite(q.in) && finite(q.out)))
        out.push(`coordonnée non finie, contour ${i}`);
      if (!p.finished && state.activePathIndex !== i)
        out.push(`contour ${i} inachevé mais inactif (actif : ${state.activePathIndex})`);
      if (p.finished && state.activePathIndex === i) out.push(`contour ${i} terminé mais encore actif`);
      if (p.closed && (!p.finished || p.points.length < 2))
        out.push(`contour ${i} fermé incohérent (${p.points.length} nœuds)`);
      if (p.closed && p.closeIndex > p.points.length - 2) out.push(`closeIndex ${p.closeIndex} hors contour ${i}`);
      if (p.segmentKinds && p.segmentKinds.length !== p.points.length - (p.closed ? 0 : 1))
        out.push(`segmentKinds ${p.segmentKinds.length} pour ${p.points.length} nœuds, contour ${i}`);
    });
    if (state.activePathIndex !== null && !state.paths[state.activePathIndex]) out.push("contour actif inexistant");
    if (state.selected && !state.paths[state.selected.pathIndex]?.points[state.selected.pointIndex])
      out.push("sélection inexistante");
    const score = state.lastScore;
    if (score && !(score.final >= 0 && score.final <= 100)) out.push(`score ${score.final}`);
    if (!state.settings.freePlay && points > lab.getCurrentLevel().maxNodes && !state.practice?.active && !relaxed)
      out.push(`${points} nœuds pour un budget de ${lab.getCurrentLevel().maxNodes}`);
    return out;
  };
  // Quitter le mode libre avec un tracé trop long est permis : la règle du budget reprend au tracé suivant.
  let relaxed = false;
  const oneStep = new Set(["geste", "geste+touche", "double", "supprimer", "inserer", "courbure", "terminer"]);
  const domPoints = () =>
    new Set(
      [...document.querySelectorAll("#anchors-layer .anchor-hit")].map(
        (n) => `${n.dataset.pathIndex}:${n.dataset.pointIndex}`,
      ),
    ).size;

  for (let step = 0; step < steps; step += 1) {
    const name = pick(bag);
    trace.push(`${step} ${name}`);
    const before = paths();
    let failures;
    try {
      operations[name][1]();
      if (step % 5 === 0 || name === "niveau") await frame();
      if (lab.getState().settings.freePlay) relaxed = true;
      else if (!paths().length) relaxed = false;
      failures = violations();
    } catch (error) {
      failures = [`exception : ${error.stack?.split("\n").slice(0, 3).join(" ")}`];
    }
    // Un geste se défait en une seule annulation, et se rétablit à l’identique.
    if (!failures.length && oneStep.has(name)) {
      const was = JSON.stringify(before),
        now = JSON.stringify(paths());
      if (was !== now) {
        key("z", { ctrlKey: true });
        if (JSON.stringify(paths()) !== was) failures.push("une annulation ne défait pas ce geste");
        key("z", { ctrlKey: true, shiftKey: true });
        if (JSON.stringify(paths()) !== now) failures.push("rétablir ne rend pas ce geste");
      }
    }
    if (!failures.length && step % 7 === 0) {
      await frame();
      const state = lab.getState();
      // En pose, une forme composée ne montre que son contour en cours. Partout ailleurs, tout doit rester saisissable.
      const count =
        stage.classList.contains("is-edit-mode") ||
        state.settings.freePlay ||
        (lab.getCurrentLevel().solution || []).length < 2;
      const expected = count ? state.paths.reduce((sum, p) => sum + p.points.length, 0) : domPoints();
      if (domPoints() !== expected) failures.push(`${domPoints()} ancres affichées pour ${expected} nœuds`);
    }
    if (failures.length)
      return {
        step,
        failures,
        level: lab.getState().levelId,
        settings: { profil: lab.getState().settings.penProfile, libre: lab.getState().settings.freePlay },
        trace: trace.slice(-8),
        before: JSON.stringify(before).slice(0, 700),
      };
  }
  return null;
}

const browser = await chromium
  .launch({ headless: true, channel: "chrome" })
  .catch(() => chromium.launch({ headless: true }));
const found = [];
const queue = [...seeds];
async function worker() {
  for (let seed = queue.shift(); seed !== undefined; seed = queue.shift()) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    try {
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html?testState=clean`, { waitUntil: "load" });
      const failure = await page.evaluate(explore, { seed, steps });
      if (failure) found.push({ seed, ...failure });
    } catch (error) {
      found.push({ seed, failures: [error.message.split("\n")[0]] });
    }
    await context.close();
  }
}
// Quatre pages à la fois : assez pour aller vite, sans saturer la machine.
await Promise.all(Array.from({ length: Math.min(4, seeds.length) }, worker));
found.sort((a, b) => a.seed - b.seed);
await browser.close();
server.close();
for (const f of found)
  console.error(
    `✗ graine ${f.seed}, étape ${f.step} : ${f.failures.join(" ; ")}\n${process.argv.includes("--verbose") ? JSON.stringify(f, null, 1) : (f.trace || []).join(" → ")}`,
  );
if (!found.length)
  console.log(`✓ Exploration éditeur : ${seeds.length} graines × ${steps} gestes, aucune règle enfreinte`);
process.exitCode = found.length ? 1 : 0;
