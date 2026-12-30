// Solutions du défi « Un point de moins » : les tracés les plus courts que la tolérance permet vraiment.
//   node scripts/build-one-less.mjs  →  table de modules/one-less.js (environ une minute)
// À relancer quand une silhouette change ; la QA trace chaque solution et échoue si elle ne passe plus.
//
// Le long de chaque contour, on place n nœuds parmi des positions candidates (nœuds de la cible et points
// réguliers), avec les tangentes de la cible et des longueurs de poignées ajustées par moindres carrés.
// La programmation dynamique garde le découpage dont le pire écart est le plus petit.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HARD_LIMIT = 0.0261; // écart maximal d’une réussite, en fraction de la diagonale
const COMFORT = 0.0055; // pire écart accepté pour une solution : il reste une vraie marge à la main
const NODE_SPACING = 0.06; // deux nœuds plus proches seraient pénibles à saisir

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v) => Math.hypot(v.x, v.y);
const unit = (v) => ({ x: v.x / (len(v) || 1), y: v.y / (len(v) || 1) });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const mix = (points, weights) => ({
  x: points.reduce((sum, p, i) => sum + p.x * weights[i], 0),
  y: points.reduce((sum, p, i) => sum + p.y * weights[i], 0),
});
const pointAt = (c, t) => mix(c, [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3]);
const speedAt = (c, t) =>
  mix([sub(c[1], c[0]), sub(c[2], c[1]), sub(c[3], c[2])], [3 * (1 - t) ** 2, 6 * (1 - t) * t, 3 * t * t]);

function endDirections(c) {
  const first = (...vectors) => unit(vectors.find((v) => len(v) > 1e-6) || { x: 1, y: 0 });
  return [
    first(sub(c[1], c[0]), sub(c[2], c[0]), sub(c[3], c[0])),
    first(sub(c[3], c[2]), sub(c[3], c[1]), sub(c[3], c[0])),
  ];
}

/** Contours d’un tracé SVG (M, L, H, V, C, S, Z), sous la forme des solutions de levels.js. */
function parseTarget(data) {
  const tokens = data.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g);
  const contours = [];
  let i = 0;
  let command = "";
  let at = { x: 0, y: 0 };
  let start = at;
  let reflected = null;
  let segments;
  const next = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    const kind = command.toUpperCase();
    const base = relative ? at : { x: 0, y: 0 };
    const read = () => ({ x: base.x + next(), y: base.y + next() });
    let handle = null;
    if (kind === "M") {
      at = start = read();
      segments = [];
      contours.push({ segments, closed: false });
      command = relative ? "l" : "L";
    } else if (kind === "Z") {
      if (len(sub(at, start)) > 0.01) segments.push([at, at, start, start]);
      at = start;
      contours.at(-1).closed = true;
    } else if (["L", "H", "V"].includes(kind)) {
      const end =
        kind === "L" ? read() : kind === "H" ? { x: base.x + next(), y: at.y } : { x: at.x, y: base.y + next() };
      segments.push([at, at, end, end]);
      at = end;
    } else if (kind === "C" || kind === "S") {
      const out = kind === "C" ? read() : reflected ? { x: 2 * at.x - reflected.x, y: 2 * at.y - reflected.y } : at;
      handle = read();
      const end = read();
      segments.push([at, out, handle, end]);
      at = end;
    } else throw new Error(`Commande SVG non prise en charge : ${command}`);
    reflected = handle;
  }
  return contours
    .filter((contour) => contour.segments.length)
    .map(({ segments: list, closed }) => {
      const points = list.map((c, k) => ({
        ...c[0],
        out: c[1],
        in: k ? list[k - 1][2] : closed ? list.at(-1)[2] : c[0],
      }));
      if (!closed) points.push({ ...list.at(-1)[3], in: list.at(-1)[2], out: list.at(-1)[3] });
      return { closed, points };
    });
}

function contoursOf(level) {
  if (level.solution?.length) return level.solution;
  const contours = parseTarget([...level.targetMarkup.matchAll(/\bd="([^"]+)"/g)].map((match) => match[1]).join(" "));
  contours.forEach((contour) => (contour.closed = level.closed));
  if (level.closed) {
    // Le tracé de l’élève part du repère : la solution aussi.
    const { points } = contours[0];
    const nearest = points.reduce(
      (best, p, i) => (len(sub(p, level.starts[0])) < len(sub(points[best], level.starts[0])) ? i : best),
      0,
    );
    points.push(...points.splice(0, nearest));
  }
  return contours;
}

function candidatesFor({ points, closed }, diagonal) {
  const segments = points.slice(0, closed ? undefined : -1).map((a, i) => {
    const b = points[(i + 1) % points.length];
    return [a, a.out, b.in, b].map(({ x, y }) => ({ x, y }));
  });
  const samples = [];
  const candidates = [];
  segments.forEach((c, k) => {
    let length = 0;
    for (let i = 1; i <= 40; i += 1) length += len(sub(pointAt(c, i / 40), pointAt(c, (i - 1) / 40)));
    const count = Math.max(8, Math.ceil(length / (diagonal * 0.007)));
    const gap = Math.max(1, Math.round((diagonal * 0.02) / (length / count)));
    const [out, end] = endDirections(c);
    const before = closed || k ? endDirections(segments.at(k - 1))[1] : null;
    candidates.push({ index: samples.length, in: before, out });
    for (let i = 0; i < count; i += 1) {
      if (i && i % gap === 0 && count - i > gap / 2) {
        const direction = unit(speedAt(c, i / count));
        candidates.push({ index: samples.length, in: direction, out: direction });
      }
      samples.push(pointAt(c, i / count));
    }
    if (k === segments.length - 1) {
      candidates.push({ index: samples.length, in: end, out: null });
      samples.push(c[3]);
    }
  });
  return { samples, candidates };
}

/** Meilleure courbe entre deux candidats, tangentes imposées, et son pire écart. */
function fit(samples, from, to, limit) {
  const p0 = samples[from.index];
  const p3 = samples[to.index];
  const step = Math.max(1, Math.floor((to.index - from.index) / 45));
  const points = [];
  for (let i = from.index; i < to.index; i += step) points.push(samples[i]);
  points.push(p3);
  const chord = sub(p3, p0);
  if (len(chord) > 1e-6) {
    const axis = unit(chord);
    const straight = points.every((p) => dot(sub(p, p0), axis) >= -1 && dot(sub(p, p0), axis) <= len(chord) + 1);
    const error = Math.max(...points.map((p) => Math.abs(sub(p, p0).x * axis.y - sub(p, p0).y * axis.x)));
    if (straight && error < limit * 0.03) return { error, curve: [p0, p0, p3, p3] };
  }
  const t1 = from.out;
  const t2 = { x: -to.in.x, y: -to.in.y };
  const travelled = [0];
  for (let i = 1; i < points.length; i += 1) travelled.push(travelled[i - 1] + len(sub(points[i], points[i - 1])));
  const length = travelled.at(-1) || 1;
  const params = travelled.map((value) => value / length);
  let best = { error: Infinity };
  for (let pass = 0; pass < 14; pass += 1) {
    let [a, b, c, x, y] = [0, 0, 0, 0, 0];
    points.forEach((p, i) => {
      const t = params[i];
      const u = 1 - t;
      const w1 = 3 * u * u * t;
      const w2 = 3 * u * t * t;
      const rest = sub(p, mix([p0, p3], [u ** 3 + w1, t ** 3 + w2]));
      a += w1 * w1;
      b += w1 * w2 * dot(t1, t2);
      c += w2 * w2;
      x += w1 * dot(t1, rest);
      y += w2 * dot(t2, rest);
    });
    const determinant = a * c - b * b;
    let first = Math.abs(determinant) > 1e-9 ? (x * c - y * b) / determinant : length / 3;
    let second = Math.abs(determinant) > 1e-9 ? (a * y - b * x) / determinant : length / 3;
    if (first < 0) [first, second] = [0, Math.max(0, y / c)];
    if (second < 0) [first, second] = [Math.max(0, x / a), 0];
    first = Math.min(first, length * 1.2);
    second = Math.min(second, length * 1.2);
    const curve = [
      p0,
      { x: p0.x + t1.x * first, y: p0.y + t1.y * first },
      { x: p3.x + t2.x * second, y: p3.y + t2.y * second },
      p3,
    ];
    for (let i = 1; i < points.length - 1; i += 1) {
      for (let k = 0; k < 2; k += 1) {
        const speed = speedAt(curve, params[i]);
        const shift = dot(sub(pointAt(curve, params[i]), points[i]), speed) / (dot(speed, speed) || 1);
        params[i] = Math.min(1, Math.max(0, params[i] - shift));
      }
    }
    const error = Math.max(...points.map((p, i) => len(sub(pointAt(curve, params[i]), p))));
    if (error < best.error) best = { error, curve };
    if (pass === 3 && best.error > limit * 4) break;
  }
  return best;
}

/** Pour chaque nombre de nœuds possible, le meilleur découpage du contour. */
function solveContour(contour, diagonal, maxSegments) {
  const limit = diagonal * HARD_LIMIT;
  const { samples, candidates } = candidatesFor(contour, diagonal);
  const size = candidates.length;
  const memo = new Map();
  const cost = (i, j) => {
    const key = i * size + j;
    if (!memo.has(key)) memo.set(key, fit(samples, candidates[i], candidates[j], limit));
    return memo.get(key);
  };
  let previous = Array(size).fill(Infinity);
  previous[0] = 0;
  const origins = [];
  const options = [];
  for (let count = 1; count <= maxSegments; count += 1) {
    const current = Array(size).fill(Infinity);
    origins[count] = Array(size).fill(-1);
    for (let i = 0; i < size - 1; i += 1) {
      if (previous[i] > limit) continue;
      let hopeless = 0;
      for (let j = i + 1; j < size && hopeless <= 12; j += 1) {
        const { error } = cost(i, j);
        hopeless = error > limit * 6 ? hopeless + 1 : 0;
        const worst = Math.max(previous[i], error);
        if (worst < current[j]) {
          current[j] = worst;
          origins[count][j] = i;
        }
      }
    }
    previous = current;
    if (current.at(-1) > diagonal * COMFORT) continue;
    const curves = [];
    for (let k = count, j = size - 1; k > 0; k -= 1) {
      curves.unshift(cost(origins[k][j], j).curve);
      j = origins[k][j];
    }
    const nodes = curves.map((c) => c[0]).concat(contour.closed ? [] : [curves.at(-1)[3]]);
    const spaced = nodes.every((a, i) => nodes.every((b, j) => i >= j || len(sub(a, b)) >= diagonal * NODE_SPACING));
    if (nodes.length >= 2 && spaced) options.push({ nodes: nodes.length, error: current.at(-1), curves });
  }
  return options;
}

function pathData(curves, closed, digits) {
  const text = ({ x, y }) => `${+x.toFixed(digits)} ${+y.toFixed(digits)}`;
  const flat = (a, b) => len(sub(a, b)) < 0.01;
  const steps = curves.map((c) =>
    flat(c[0], c[1]) && flat(c[2], c[3]) ? `L${text(c[3])}` : `C${c.slice(1).map(text).join(" ")}`,
  );
  return `M${text(curves[0][0])}${steps.join("")}${closed ? "Z" : ""}`;
}

/** Les solutions du niveau, du par − 1 vers le minimum, sans trou dans la suite. */
function solveLevel(level) {
  const contours = contoursOf(level);
  const all = contours.flatMap((contour) => contour.points);
  const span = (axis) => Math.max(...all.map((p) => p[axis])) - Math.min(...all.map((p) => p[axis]));
  const diagonal = Math.hypot(span("x"), span("y")) * (level.toleranceScale || 1);
  const choices = contours.map((contour) => {
    const own = contour.points.length;
    const options = solveContour(contour, diagonal, (contour.closed ? own : own - 1) - (level.solution ? 1 : 0));
    if (contours.length > 1) options.push({ nodes: own, error: 0, curves: null });
    return options;
  });
  const best = new Map();
  const combine = (index, nodes, error, picked) => {
    if (index < choices.length)
      for (const option of choices[index])
        combine(index + 1, nodes + option.nodes, Math.max(error, option.error), [...picked, option]);
    else if (nodes < level.idealNodes && error < (best.get(nodes)?.error ?? Infinity))
      best.set(nodes, { error, picked });
  };
  combine(0, 0, 0, []);
  const chain = [];
  for (let nodes = level.idealNodes - 1; best.has(nodes); nodes -= 1)
    chain.push(
      best
        .get(nodes)
        .picked.map(({ curves }, i) => (curves ? pathData(curves, contours[i].closed, diagonal < 420 ? 1 : 0) : "")),
    );
  return chain;
}

async function loadLevels() {
  const quiet = { addEventListener() {}, dispatchEvent() {}, getElementById: () => null, querySelector: () => null };
  const context = vm.createContext({ document: quiet, addEventListener() {}, CustomEvent: class {} });
  context.window = context;
  vm.runInContext(await readFile(path.join(root, "levels.js"), "utf8"), context);
  return Object.values(context.BEZIER_LEVEL_TRACKS).flatMap((track) => Array.from(track.levels));
}

if (isMainThread) {
  const jobs = 4;
  const parts = await Promise.all(
    Array.from(
      { length: jobs },
      (_, shard) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { shard, jobs } });
          worker.once("message", resolve);
          worker.once("error", reject);
        }),
    ),
  );
  const found = Object.assign({}, ...parts);
  const table = {};
  for (const { id } of await loadLevels()) if (found[id].length) table[id] = found[id];
  const file = path.join(root, "modules", "one-less.js");
  const source = await readFile(file, "utf8");
  const lines = Object.entries(table).map(([id, chain]) => `    ${JSON.stringify(id)}: ${JSON.stringify(chain)},`);
  const block = `// <solutions>\n  // oxfmt-ignore\n  const SOLUTIONS = {\n${lines.join("\n")}\n  };\n  // </solutions>`;
  await writeFile(
    file,
    source.replace(/\/\/ <solutions>[\s\S]*\/\/ <\/solutions>/, () => block),
  );
  const total = Object.values(table).reduce((sum, chain) => sum + chain.length, 0);
  console.log(`✓ modules/one-less.js : ${Object.keys(table).length} niveaux, ${total} solutions`);
} else {
  const { shard, jobs } = workerData;
  const levels = (await loadLevels()).filter((_, index) => index % jobs === shard);
  parentPort.postMessage(Object.fromEntries(levels.map((level) => [level.id, solveLevel(level)])));
}
