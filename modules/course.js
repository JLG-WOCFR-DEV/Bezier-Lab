(function startBezierGeneralCourse() {
  "use strict";

  const _SVG_NS = "http://www.w3.org/2000/svg";
  const STORAGE_KEY = "bezier-lab-course-v1";
  const VIEWBOX = Object.freeze({ width: 820, height: 520 });
  const CHAPTER_ORDER = Object.freeze([
    "anatomy",
    "casteljau",
    "parameter",
    "zoom",
    "svg",
    "paint",
    "mirrors",
    "software",
    "beyond",
  ]);

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number(value) || 0));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpPoint(a, b, t) {
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
  }

  function demoViewBox(home, zoom, center, limits = { min: 0.5, max: 8 }) {
    const safeZoom = clamp(zoom, limits.min, limits.max);
    const width = home.width / safeZoom;
    const height = home.height / safeZoom;
    const cx = Number.isFinite(center?.x) ? center.x : home.width / 2;
    const cy = Number.isFinite(center?.y) ? center.y : home.height / 2;
    return { x: cx - width / 2, y: cy - height / 2, width, height, zoom: safeZoom };
  }

  function setAriaCurrentStep(element, current) {
    if (current) element.setAttribute("aria-current", "step");
    else element.removeAttribute("aria-current");
  }

  function quadraticPoint(points, t) {
    const [p0, p1, p2] = points;
    const parameter = clamp(t, 0, 1);
    const u = 1 - parameter;
    return {
      x: u * u * p0.x + 2 * u * parameter * p1.x + parameter * parameter * p2.x,
      y: u * u * p0.y + 2 * u * parameter * p1.y + parameter * parameter * p2.y,
    };
  }

  function cubicWeights(t) {
    const normalized = clamp(t, 0, 1);
    const u = 1 - normalized;
    return [u * u * u, 3 * u * u * normalized, 3 * u * normalized * normalized, normalized * normalized * normalized];
  }

  function cubicPoint(points, t) {
    const [p0, p1, p2, p3] = points;
    const parameter = clamp(t, 0, 1);
    const u = 1 - parameter;
    const uu = u * u;
    const tt = parameter * parameter;
    return {
      x: uu * u * p0.x + 3 * uu * parameter * p1.x + 3 * u * tt * p2.x + tt * parameter * p3.x,
      y: uu * u * p0.y + 3 * uu * parameter * p1.y + 3 * u * tt * p2.y + tt * parameter * p3.y,
    };
  }

  function cubicDerivative(points, t) {
    const [p0, p1, p2, p3] = points;
    const parameter = clamp(t, 0, 1);
    const u = 1 - parameter;
    return {
      x: 3 * u * u * (p1.x - p0.x) + 6 * u * parameter * (p2.x - p1.x) + 3 * parameter * parameter * (p3.x - p2.x),
      y: 3 * u * u * (p1.y - p0.y) + 6 * u * parameter * (p2.y - p1.y) + 3 * parameter * parameter * (p3.y - p2.y),
    };
  }

  function cubicSecondDerivative(points, t) {
    const [p0, p1, p2, p3] = points;
    const parameter = clamp(t, 0, 1);
    const u = 1 - parameter;
    return {
      x: 6 * u * (p2.x - 2 * p1.x + p0.x) + 6 * parameter * (p3.x - 2 * p2.x + p1.x),
      y: 6 * u * (p2.y - 2 * p1.y + p0.y) + 6 * parameter * (p3.y - 2 * p2.y + p1.y),
    };
  }

  function signedCurvature(points, t) {
    const d1 = cubicDerivative(points, t);
    const d2 = cubicSecondDerivative(points, t);
    const speed = d1.x * d1.x + d1.y * d1.y;
    if (speed < 1e-12) return 0;
    return (d1.x * d2.y - d1.y * d2.x) / speed ** 1.5;
  }

  function unitNormal(points, t) {
    const d1 = cubicDerivative(points, t);
    const length = Math.hypot(d1.x, d1.y) || 1;
    return { x: -d1.y / length, y: d1.x / length };
  }

  function curvatureComb(points, samples = 20, scale = 1) {
    const teeth = [];
    const safeSamples = Math.max(4, Math.round(Number(samples) || 20));
    for (let index = 0; index <= safeSamples; index += 1) {
      const t = index / safeSamples;
      const base = cubicPoint(points, t);
      const kappa = signedCurvature(points, t);
      const normal = unitNormal(points, t);
      teeth.push({
        t,
        kappa,
        base,
        tip: { x: base.x + normal.x * kappa * scale, y: base.y + normal.y * kappa * scale },
      });
    }
    return teeth;
  }

  function junctionContinuity(left, right, options = {}) {
    const Geometry = window.BezierGeometryCore;
    if (Geometry?.junctionContinuity) return Geometry.junctionContinuity(left, right, options);
    const incoming = cubicDerivative(left, 1);
    const outgoing = cubicDerivative(right, 0);
    const inLen = Math.hypot(incoming.x, incoming.y);
    const outLen = Math.hypot(outgoing.x, outgoing.y);
    const inNorm = inLen > 1e-9 ? { x: incoming.x / inLen, y: incoming.y / inLen } : { x: 1, y: 0 };
    const outNorm = outLen > 1e-9 ? { x: outgoing.x / outLen, y: outgoing.y / outLen } : { x: 1, y: 0 };
    const tangentError = (Math.acos(clamp(inNorm.x * outNorm.x + inNorm.y * outNorm.y, -1, 1)) * 180) / Math.PI;
    const leftKappa = signedCurvature(left, 1);
    const rightKappa = signedCurvature(right, 0);
    const kappaGap = Math.abs(leftKappa - rightKappa);
    const start = left[3];
    const end = right[0];
    const positionGap = start && end ? Math.hypot(start.x - end.x, start.y - end.y) : Number.POSITIVE_INFINITY;
    const g0 = positionGap <= (Number(options.positionTol) || 0.25);
    const g1 = g0 && tangentError <= (Number(options.angleTol) || 2);
    return {
      g0,
      g1,
      c1: g1 && Math.abs(inLen - outLen) / Math.max(1, inLen, outLen) <= (Number(options.lengthTol) || 0.02),
      g2: g1 && kappaGap <= (Number(options.kappaTol) || 0.002),
      tangentError,
      leftKappa,
      rightKappa,
      kappaGap,
    };
  }

  function mirrorSegmentCubics(item) {
    return {
      left: [item.start, { x: 150, y: 215 }, item.left, item.anchor],
      right: [item.anchor, item.right, { x: 610, y: 225 }, item.end],
    };
  }

  function g2SplitExample() {
    const source = [
      { x: 80, y: 400 },
      { x: 200, y: 48 },
      { x: 620, y: 48 },
      { x: 740, y: 400 },
    ];
    return { source, ...splitCubic(source, 0.5) };
  }

  function deCasteljauLevels(points, t) {
    const parameter = clamp(t, 0, 1);
    const levels = [points.map((point) => ({ x: point.x, y: point.y }))];
    while (levels[levels.length - 1].length > 1) {
      const previous = levels[levels.length - 1];
      const next = [];
      for (let index = 0; index < previous.length - 1; index += 1) {
        next.push(lerpPoint(previous[index], previous[index + 1], parameter));
      }
      levels.push(next);
    }
    return levels;
  }

  function splitCubic(points, t = 0.5) {
    const levels = deCasteljauLevels(points, t);
    return {
      left: [levels[0][0], levels[1][0], levels[2][0], levels[3][0]],
      right: [levels[3][0], levels[2][1], levels[1][2], levels[0][3]],
    };
  }

  function splitDeviation(points, t, samples = 96) {
    const split = splitCubic(points, t);
    const safeT = clamp(Number(t) || 0, 1e-6, 1 - 1e-6);
    let maximum = 0;
    for (let index = 0; index <= samples; index += 1) {
      const u = index / samples;
      const original = cubicPoint(points, u);
      const onSplit =
        u <= safeT ? cubicPoint(split.left, u / safeT) : cubicPoint(split.right, (u - safeT) / (1 - safeT));
      maximum = Math.max(maximum, distance(original, onSplit));
    }
    return maximum;
  }

  function pointLineDistance(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const denominator = dx * dx + dy * dy;
    if (denominator < 1e-12) return Math.hypot(point.x - start.x, point.y - start.y);
    const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / denominator, 0, 1);
    const projection = { x: start.x + dx * t, y: start.y + dy * t };
    return Math.hypot(point.x - projection.x, point.y - projection.y);
  }

  function cubicFlatness(points) {
    return Math.max(
      pointLineDistance(points[1], points[0], points[3]),
      pointLineDistance(points[2], points[0], points[3]),
    );
  }

  function flattenCubic(points, tolerance = 1, maxDepth = 18) {
    const safeTolerance = Math.max(1e-6, Number(tolerance) || 1);
    const output = [{ x: points[0].x, y: points[0].y }];
    function visit(curve, depth) {
      if (depth >= maxDepth || cubicFlatness(curve) <= safeTolerance) {
        output.push({ x: curve[3].x, y: curve[3].y });
        return;
      }
      const split = splitCubic(curve, 0.5);
      visit(split.left, depth + 1);
      visit(split.right, depth + 1);
    }
    visit(points, 0);
    return output;
  }

  function sampleCubic(points, count = 120) {
    const safeCount = Math.max(2, Math.round(count));
    return Array.from({ length: safeCount + 1 }, (_, index) => cubicPoint(points, index / safeCount));
  }

  function polylineLength(points) {
    let length = 0;
    for (let index = 1; index < points.length; index += 1) {
      length += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
    }
    return length;
  }

  function arcLengthTable(points, count = 320) {
    const samples = sampleCubic(points, count);
    const table = [{ t: 0, length: 0, point: samples[0] }];
    let total = 0;
    for (let index = 1; index < samples.length; index += 1) {
      total += Math.hypot(samples[index].x - samples[index - 1].x, samples[index].y - samples[index - 1].y);
      table.push({ t: index / count, length: total, point: samples[index] });
    }
    return { total, table };
  }

  function pointAtArcFraction(points, fraction, precomputed = null) {
    const lookup = precomputed || arcLengthTable(points);
    const target = clamp(fraction, 0, 1) * lookup.total;
    let low = 0;
    let high = lookup.table.length - 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (lookup.table[middle].length < target) low = middle + 1;
      else high = middle;
    }
    const right = lookup.table[low];
    const left = lookup.table[Math.max(0, low - 1)];
    const span = Math.max(1e-9, right.length - left.length);
    const local = clamp((target - left.length) / span, 0, 1);
    const t = lerp(left.t, right.t, local);
    return { t, point: cubicPoint(points, t), length: target };
  }

  function arcFractionAtT(points, t, precomputed = null) {
    const lookup = precomputed || arcLengthTable(points);
    const targetT = clamp(t, 0, 1);
    const exactIndex = targetT * (lookup.table.length - 1);
    const leftIndex = Math.floor(exactIndex);
    const rightIndex = Math.min(lookup.table.length - 1, Math.ceil(exactIndex));
    const local = exactIndex - leftIndex;
    const length = lerp(lookup.table[leftIndex].length, lookup.table[rightIndex].length, local);
    return lookup.total > 0 ? length / lookup.total : 0;
  }

  function pointsSignature(points) {
    return (points || []).map((point) => `${point.x},${point.y}`).join("|");
  }

  function parameterMotionCache(item, count = 360) {
    const signature = `${count}:${pointsSignature(item.points)}`;
    if (item.motionCache?.signature === signature) return item.motionCache;
    const lookup = arcLengthTable(item.points, count);
    const speedSamples = Array.from({ length: 81 }, (_, index) => {
      const velocity = cubicDerivative(item.points, index / 80);
      return Math.hypot(velocity.x, velocity.y);
    });
    item.motionCache = {
      signature,
      lookup,
      speedSamples,
      maxSpeed: Math.max(...speedSamples),
    };
    return item.motionCache;
  }

  function rationalQuadraticPoint(points, weight, t) {
    const [p0, p1, p2] = points;
    const parameter = clamp(t, 0, 1);
    const u = 1 - parameter;
    const w0 = u * u;
    const w1 = 2 * u * parameter * weight;
    const w2 = parameter * parameter;
    const denominator = w0 + w1 + w2;
    return {
      x: (w0 * p0.x + w1 * p1.x + w2 * p2.x) / denominator,
      y: (w0 * p0.y + w1 * p1.y + w2 * p2.y) / denominator,
    };
  }

  function elevateQuadraticToCubic(points) {
    if (!Array.isArray(points) || points.length !== 3) throw new Error("Une quadratique exige trois points.");
    const [p0, p1, p2] = points;
    return [
      { x: p0.x, y: p0.y },
      { x: (p0.x + 2 * p1.x) / 3, y: (p0.y + 2 * p1.y) / 3 },
      { x: (2 * p1.x + p2.x) / 3, y: (2 * p1.y + p2.y) / 3 },
      { x: p2.x, y: p2.y },
    ];
  }

  function elevationDeviation(points, samples = 96) {
    const cubic = elevateQuadraticToCubic(points);
    const safeSamples = Math.max(8, Math.round(Number(samples) || 96));
    let maximum = 0;
    for (let index = 0; index <= safeSamples; index += 1) {
      const t = index / safeSamples;
      maximum = Math.max(maximum, distance(quadraticPoint(points, t), cubicPoint(cubic, t)));
    }
    return maximum;
  }

  function cubicQuarterCircleKappa() {
    return (4 / 3) * Math.tan(Math.PI / 8);
  }

  function rationalQuarterCircleWeight() {
    return Math.SQRT1_2;
  }

  function quarterCircleGeometry(center, radius) {
    const origin = { x: Number(center?.x), y: Number(center?.y) };
    const safeRadius = Number(radius);
    if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(safeRadius) || safeRadius <= 0) {
      throw new Error("Le quart de cercle exige un centre fini et un rayon positif.");
    }
    const kappa = cubicQuarterCircleKappa();
    const east = { x: origin.x + safeRadius, y: origin.y };
    const north = { x: origin.x, y: origin.y - safeRadius };
    return {
      center: origin,
      radius: safeRadius,
      kappa,
      weight: rationalQuarterCircleWeight(),
      rational: [east, { x: origin.x + safeRadius, y: origin.y - safeRadius }, north],
      cubic: [
        east,
        { x: origin.x + safeRadius, y: origin.y - kappa * safeRadius },
        { x: origin.x + kappa * safeRadius, y: origin.y - safeRadius },
        north,
      ],
    };
  }

  function maxRadialDeviation(samples, center, radius) {
    let maximum = 0;
    for (const sample of samples) {
      maximum = Math.max(maximum, Math.abs(Math.hypot(sample.x - center.x, sample.y - center.y) - radius));
    }
    return maximum;
  }

  function quarterCircleCompare(center, radius, samples = 96) {
    const geometry = quarterCircleGeometry(center, radius);
    const safeSamples = Math.max(8, Math.round(Number(samples) || 96));
    const exact = [];
    const rationalSamples = [];
    const cubicSamples = [];
    for (let index = 0; index <= safeSamples; index += 1) {
      const t = index / safeSamples;
      const angle = (t * Math.PI) / 2;
      exact.push({
        x: geometry.center.x + geometry.radius * Math.cos(angle),
        y: geometry.center.y - geometry.radius * Math.sin(angle),
      });
      rationalSamples.push(rationalQuadraticPoint(geometry.rational, geometry.weight, t));
      cubicSamples.push(cubicPoint(geometry.cubic, t));
    }
    return {
      ...geometry,
      exact,
      rationalError: maxRadialDeviation(rationalSamples, geometry.center, geometry.radius),
      cubicError: maxRadialDeviation(cubicSamples, geometry.center, geometry.radius),
    };
  }

  function catmullRomPoint(points, t, tension = 0.5) {
    const [p0, p1, p2, p3] = points;
    const s = clamp(tension, 0, 1);
    const parameter = clamp(t, 0, 1);
    const t2 = parameter * parameter;
    const t3 = t2 * parameter;
    const m1 = { x: (p2.x - p0.x) * s, y: (p2.y - p0.y) * s };
    const m2 = { x: (p3.x - p1.x) * s, y: (p3.y - p1.y) * s };
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + parameter;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return {
      x: h00 * p1.x + h10 * m1.x + h01 * p2.x + h11 * m2.x,
      y: h00 * p1.y + h10 * m1.y + h01 * p2.y + h11 * m2.y,
    };
  }

  function uniformCubicBSplinePoint(points, segment, t) {
    const p0 = points[segment];
    const p1 = points[segment + 1];
    const p2 = points[segment + 2];
    const p3 = points[segment + 3];
    const t2 = t * t;
    const t3 = t2 * t;
    const b0 = (-t3 + 3 * t2 - 3 * t + 1) / 6;
    const b1 = (3 * t3 - 6 * t2 + 4) / 6;
    const b2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
    const b3 = t3 / 6;
    return {
      x: b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
      y: b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
    };
  }

  function sampleFunction(fn, count = 120) {
    return Array.from({ length: count + 1 }, (_, index) => fn(index / count));
  }

  function sampleCatmullPath(points, tension = 0.5) {
    if (!Array.isArray(points) || points.length < 4) return "";
    const samples = [];
    for (let segment = 0; segment < points.length - 3; segment += 1) {
      const local = sampleFunction((t) => catmullRomPoint(points.slice(segment, segment + 4), t, tension), 80);
      samples.push(...(segment ? local.slice(1) : local));
    }
    return pointsToPath(samples);
  }

  function sampleBSplinePath(points) {
    if (!Array.isArray(points) || points.length < 4) return "";
    const samples = [];
    for (let segment = 0; segment < points.length - 3; segment += 1) {
      const local = sampleFunction((t) => uniformCubicBSplinePoint(points, segment, t), 70);
      samples.push(...(segment ? local.slice(1) : local));
    }
    return pointsToPath(samples);
  }

  function overlayFamilyPaths(points, tension = 0.5) {
    if (!Array.isArray(points) || points.length < 4) {
      return { quadratic: "", cubic: "", catmull: "" };
    }
    const [p0, p1, p2, p3] = points;
    return {
      quadratic: `M ${p0.x} ${p0.y} Q ${p1.x} ${p1.y} ${p3.x} ${p3.y}`,
      cubic: `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}`,
      catmull: sampleCatmullPath(points, tension),
    };
  }

  // ---------------------------------------------------------------------------
  // Solveurs de splines d’interpolation (CubicC2, Hobby, Adobe κ-Curves).
  // Portage JavaScript fidèle de https://github.com/aurimasg/splines
  // (Licence MIT — Aurimas Gasiulis), exécuté uniquement dans ce module différé.
  // ---------------------------------------------------------------------------

  function deduplicateKnots(points, closed = false, eps = 1e-6) {
    const clean = [];
    for (const pt of points || []) {
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      const prev = clean[clean.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > eps) {
        clean.push({ x: Number(pt.x), y: Number(pt.y) });
      }
    }
    if (closed && clean.length > 1) {
      const first = clean[0];
      const last = clean[clean.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y) <= eps) clean.pop();
    }
    return clean;
  }

  function linearCubicSegment(a, b) {
    return [a, lerpPoint(a, b, 1 / 3), lerpPoint(a, b, 2 / 3), b];
  }

  function solveTridiagonal(a, b, c, d) {
    const n = b.length;
    const cPrime = new Float64Array(n);
    const dPrime = new Float64Array(n);
    const x = new Float64Array(n);
    const b0 = Math.abs(b[0]) > 1e-12 ? b[0] : 1e-12;
    cPrime[0] = n > 1 ? c[0] / b0 : 0;
    dPrime[0] = d[0] / b0;
    for (let i = 1; i < n; i += 1) {
      const denom = b[i] - a[i] * cPrime[i - 1];
      const safe = Math.abs(denom) > 1e-12 ? denom : 1e-12;
      cPrime[i] = i < n - 1 ? c[i] / safe : 0;
      dPrime[i] = (d[i] - a[i] * dPrime[i - 1]) / safe;
    }
    x[n - 1] = dPrime[n - 1];
    for (let i = n - 2; i >= 0; i -= 1) {
      x[i] = dPrime[i] - cPrime[i] * x[i + 1];
    }
    return x;
  }

  function solveTridiagonalCyclic(a, b, c, d) {
    const n = b.length;
    if (n <= 1) return solveTridiagonal(a, b, c, d);
    if (n === 2) {
      return solveTridiagonal(Float64Array.from([0, a[1] + c[1]]), b, Float64Array.from([a[0] + c[0], 0]), d);
    }
    const firstSub = a[0];
    const lastSuper = c[n - 1];
    if (Math.abs(firstSub) < 1e-12 && Math.abs(lastSuper) < 1e-12) {
      return solveTridiagonal(a, b, c, d);
    }
    const diag = Float64Array.from(b);
    diag[0] -= firstSub;
    diag[n - 1] -= lastSuper;
    const update = new Float64Array(n);
    update[0] = firstSub;
    update[n - 1] = lastSuper;
    const z = solveTridiagonal(a, diag, c, update);
    const x = solveTridiagonal(a, diag, c, d);
    const denom = 1 + z[0] + z[n - 1];
    const factor = Math.abs(denom) > 1e-12 ? (x[0] + x[n - 1]) / denom : 0;
    for (let i = 0; i < n; i += 1) x[i] -= factor * z[i];
    return x;
  }

  function solveCubicC2(points, { closed = false } = {}) {
    const knots = deduplicateKnots(points, closed);
    if (knots.length < 2) return [];
    if (knots.length < 3) {
      return closed
        ? [linearCubicSegment(knots[0], knots[1]), linearCubicSegment(knots[1], knots[0])]
        : [linearCubicSegment(knots[0], knots[1])];
    }
    if (closed) {
      const n = knots.length;
      const a = new Float64Array(n).fill(1);
      const b = new Float64Array(n).fill(4);
      const c = new Float64Array(n).fill(1);
      const dx = new Float64Array(n);
      const dy = new Float64Array(n);
      for (let i = 0; i < n; i += 1) {
        const next = knots[(i + 1) % n];
        dx[i] = 4 * knots[i].x + 2 * next.x;
        dy[i] = 4 * knots[i].y + 2 * next.y;
      }
      const p1x = solveTridiagonalCyclic(a, b, c, dx);
      const p1y = solveTridiagonalCyclic(a, b, c, dy);
      return Array.from({ length: n }, (_, i) => {
        const j = (i + 1) % n;
        return [
          knots[i],
          { x: p1x[i], y: p1y[i] },
          { x: 2 * knots[j].x - p1x[j], y: 2 * knots[j].y - p1y[j] },
          knots[j],
        ];
      });
    }
    const n = knots.length - 1;
    const a = new Float64Array(n);
    const b = new Float64Array(n);
    const c = new Float64Array(n);
    const dx = new Float64Array(n);
    const dy = new Float64Array(n);
    a[0] = 0;
    b[0] = 2;
    c[0] = 1;
    dx[0] = knots[0].x + 2 * knots[1].x;
    dy[0] = knots[0].y + 2 * knots[1].y;
    for (let i = 1; i < n - 1; i += 1) {
      a[i] = 1;
      b[i] = 4;
      c[i] = 1;
      dx[i] = 4 * knots[i].x + 2 * knots[i + 1].x;
      dy[i] = 4 * knots[i].y + 2 * knots[i + 1].y;
    }
    const r = n - 1;
    a[r] = 2;
    b[r] = 7;
    c[r] = 0;
    dx[r] = 8 * knots[r].x + knots[n].x;
    dy[r] = 8 * knots[r].y + knots[n].y;
    const p1x = solveTridiagonal(a, b, c, dx);
    const p1y = solveTridiagonal(a, b, c, dy);
    return Array.from({ length: n }, (_, i) => {
      const cp1 = { x: p1x[i], y: p1y[i] };
      const cp2 =
        i < r
          ? { x: 2 * knots[i + 1].x - p1x[i + 1], y: 2 * knots[i + 1].y - p1y[i + 1] }
          : { x: (knots[n].x + p1x[r]) / 2, y: (knots[n].y + p1y[r]) / 2 };
      return [knots[i], cp1, cp2, knots[i + 1]];
    });
  }

  function hobbyVelocity(a, b) {
    const sa = Math.sin(a);
    const sb = Math.sin(b);
    const ca = Math.cos(a);
    const cb = Math.cos(b);
    const s5 = Math.sqrt(5);
    const num = 4 + Math.SQRT2 * 2 * (sa - sb / 16) * (sb - sa / 16) * (ca - cb);
    const den = 2 + (s5 - 1) * ca + (3 - s5) * cb;
    return Math.abs(den) > 1e-12 ? num / den : 1;
  }

  function rotateVector(x, y, sin, cos) {
    return { x: x * cos - y * sin, y: x * sin + y * cos };
  }

  function solveHobby(points, { closed = false, omega = 1 } = {}) {
    const knots = deduplicateKnots(points, closed);
    if (knots.length < 2) return [];
    if (knots.length < 3) {
      return closed
        ? [linearCubicSegment(knots[0], knots[1]), linearCubicSegment(knots[1], knots[0])]
        : [linearCubicSegment(knots[0], knots[1])];
    }
    const segCount = closed ? knots.length : knots.length - 1;
    const dx = new Float64Array(segCount);
    const dy = new Float64Array(segCount);
    const D = new Float64Array(segCount);
    for (let i = 0; i < segCount; i += 1) {
      const next = knots[(i + 1) % knots.length];
      dx[i] = next.x - knots[i].x;
      dy[i] = next.y - knots[i].y;
      D[i] = Math.max(1e-9, Math.hypot(dx[i], dy[i]));
    }
    if (closed) {
      const n = knots.length;
      const gamma = new Float64Array(n);
      for (let i = 0; i < n; i += 1) {
        const k = (i + n - 1) % n;
        const rot = rotateVector(dx[i], dy[i], -dy[k] / D[k], dx[k] / D[k]);
        gamma[i] = Math.atan2(rot.y, rot.x);
      }
      const a = new Float64Array(n);
      const b = new Float64Array(n);
      const c = new Float64Array(n);
      const d = new Float64Array(n);
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n;
        const k = (i + n - 1) % n;
        a[i] = 1 / D[k];
        b[i] = (2 * D[k] + 2 * D[i]) / (D[k] * D[i]);
        c[i] = 1 / D[i];
        d[i] = -(2 * gamma[i] * D[i] + gamma[j] * D[k]) / (D[k] * D[i]);
      }
      const alpha = solveTridiagonalCyclic(a, b, c, d);
      return Array.from({ length: n }, (_, i) => {
        const j = (i + 1) % n;
        const beta = -gamma[j] - alpha[j];
        const lenA = (hobbyVelocity(alpha[i], beta) * D[i]) / 3;
        const lenB = (hobbyVelocity(beta, alpha[i]) * D[i]) / 3;
        const u0 = normalizeVector(rotateVector(dx[i], dy[i], Math.sin(alpha[i]), Math.cos(alpha[i])));
        const u1 = normalizeVector(rotateVector(dx[i], dy[i], Math.sin(-beta), Math.cos(-beta)));
        return [
          knots[i],
          { x: knots[i].x + u0.x * lenA, y: knots[i].y + u0.y * lenA },
          { x: knots[j].x - u1.x * lenB, y: knots[j].y - u1.y * lenB },
          knots[j],
        ];
      });
    }
    const n = segCount;
    const gamma = new Float64Array(n + 1);
    for (let i = 1; i < n; i += 1) {
      const rot = rotateVector(dx[i], dy[i], -dy[i - 1] / D[i - 1], dx[i - 1] / D[i - 1]);
      gamma[i] = Math.atan2(rot.y, rot.x);
    }
    const a = new Float64Array(n + 1);
    const b = new Float64Array(n + 1);
    const c = new Float64Array(n + 1);
    const d = new Float64Array(n + 1);
    const safeOmega = Number.isFinite(omega) ? clamp(omega, 0, 1) : 1;
    a[0] = 0;
    b[0] = 2 + safeOmega;
    c[0] = 2 * safeOmega + 1;
    d[0] = -c[0] * gamma[1];
    for (let i = 1; i < n; i += 1) {
      a[i] = 1 / D[i - 1];
      b[i] = (2 * D[i - 1] + 2 * D[i]) / (D[i - 1] * D[i]);
      c[i] = 1 / D[i];
      d[i] = -(2 * gamma[i] * D[i] + gamma[i + 1] * D[i - 1]) / (D[i - 1] * D[i]);
    }
    a[n] = 2 * safeOmega + 1;
    b[n] = 2 + safeOmega;
    c[n] = 0;
    d[n] = 0;
    const alpha = solveTridiagonal(a, b, c, d);
    return Array.from({ length: n }, (_, i) => {
      const beta = i < n - 1 ? -gamma[i + 1] - alpha[i + 1] : -alpha[n];
      const lenA = (hobbyVelocity(alpha[i], beta) * D[i]) / 3;
      const lenB = (hobbyVelocity(beta, alpha[i]) * D[i]) / 3;
      const u0 = normalizeVector(rotateVector(dx[i], dy[i], Math.sin(alpha[i]), Math.cos(alpha[i])));
      const u1 = normalizeVector(rotateVector(dx[i], dy[i], Math.sin(-beta), Math.cos(-beta)));
      return [
        knots[i],
        { x: knots[i].x + u0.x * lenA, y: knots[i].y + u0.y * lenA },
        { x: knots[i + 1].x - u1.x * lenB, y: knots[i + 1].y - u1.y * lenB },
        knots[i + 1],
      ];
    });
  }

  function kappaUnitCubicRoot(coe0, coe1, coe2, coe3) {
    if (Math.abs(coe0) < 1e-12) {
      const delta = coe2 * coe2 - 4 * coe1 * coe3;
      if (delta < 0) return 0.5;
      if (Math.abs(coe1) < 1e-12) return 0.5;
      const root = Math.sqrt(delta);
      const q = -0.5 * (coe2 + (coe2 < 0 ? -root : root));
      const r0 = Math.abs(coe1) > 1e-12 ? q / coe1 : 0.5;
      const r1 = Math.abs(q) > 1e-12 ? coe3 / q : r0;
      if (r0 >= 0 && r0 <= 1) return r0;
      return clamp(r1, 0, 1);
    }
    const a = coe1 / coe0;
    const b = coe2 / coe0;
    const c = coe3 / coe0;
    const Q = (a * a - 3 * b) / 9;
    const R = (2 * a * a * a - 9 * a * b + 27 * c) / 54;
    const disc = R * R - Q * Q * Q;
    const a3 = a / 3;
    if (disc < 0 && Q > 0) {
      const theta = Math.acos(clamp(R / Math.sqrt(Q * Q * Q), -1, 1));
      const scale = -2 * Math.sqrt(Q);
      for (const shift of [0, 2 * Math.PI, -2 * Math.PI]) {
        const root = scale * Math.cos((theta + shift) / 3) - a3;
        if (root >= 0 && root <= 1) return root;
      }
    }
    let A = Math.cbrt(Math.abs(R) + Math.sqrt(Math.max(0, disc)));
    if (R > 0) A = -A;
    if (Math.abs(A) > 1e-12) A += Q / A;
    return clamp(A - a3, 0, 1);
  }

  function kappaMaxParam(c0, cp, c2) {
    const ux = c2.x - c0.x;
    const uy = c2.y - c0.y;
    const vx = c0.x - cp.x;
    const vy = c0.y - cp.y;
    const wx = 3 * c0.x - 2 * cp.x - c2.x;
    const wy = 3 * c0.y - 2 * cp.y - c2.y;
    return kappaUnitCubicRoot(ux * ux + uy * uy, 3 * (ux * vx + uy * vy), wx * vx + wy * vy, -(vx * vx + vy * vy));
  }

  function kappaLambda(c0, c1, c3, c4) {
    const area1 = Math.abs(c0.x * (c1.y - c3.y) + c1.x * (c3.y - c0.y) + c3.x * (c0.y - c1.y)) / 2;
    const area2 = Math.abs(c1.x * (c3.y - c4.y) + c3.x * (c4.y - c1.y) + c4.x * (c1.y - c3.y)) / 2;
    const s1 = Math.sqrt(area1);
    const s2 = Math.sqrt(area2);
    const sum = s1 + s2;
    return sum > 1e-12 ? clamp(s1 / sum, 1e-4, 1 - 1e-4) : 0.5;
  }

  // La convergence est lente quand un sommet approche une extrémité : on s’arrête sur la précision, pas sur un quota.
  const KAPPA_ITERATIONS = 600;
  const KAPPA_TOLERANCE = 1e-10;

  function solveKappa(points, { closed = false } = {}) {
    const knots = deduplicateKnots(points, closed);
    if (knots.length < 2) return [];
    if ((!closed && knots.length < 4) || (closed && knots.length < 3)) {
      const segs = [];
      const count = closed ? knots.length : knots.length - 1;
      for (let i = 0; i < count; i += 1) {
        const a = knots[i];
        const b = knots[(i + 1) % knots.length];
        segs.push([a, lerpPoint(a, b, 0.5), b]);
      }
      return segs;
    }
    if (closed) {
      const n = knots.length;
      const quads = Array.from({ length: n }, (_, i) => {
        const prev = knots[(i + n - 1) % n];
        const curr = knots[i];
        const next = knots[(i + 1) % n];
        return [lerpPoint(prev, curr, 0.5), { ...curr }, lerpPoint(curr, next, 0.5)];
      });
      const m = new Float64Array(n);
      const l = new Float64Array(n);
      const A = new Float64Array(n);
      const B = new Float64Array(n);
      const C = new Float64Array(n);
      const X = Float64Array.from(knots, (p) => p.x);
      const Y = Float64Array.from(knots, (p) => p.y);
      for (let iter = 0; iter < KAPPA_ITERATIONS; iter += 1) {
        for (let i = 0; i < n; i += 1) {
          const next = quads[(i + 1) % n];
          m[i] = kappaMaxParam(quads[i][0], knots[i], quads[i][2]);
          l[i] = kappaLambda(quads[i][0], quads[i][1], next[1], next[2]);
        }
        for (let i = 0; i < n; i += 1) {
          const prevL = l[(i + n - 1) % n];
          const om = 1 - m[i];
          A[i] = (1 - prevL) * om * om;
          B[i] = prevL * om * om + 2 * om * m[i] + (1 - l[i]) * m[i] * m[i];
          C[i] = l[i] * m[i] * m[i];
        }
        const bx = solveTridiagonalCyclic(A, B, C, X);
        const by = solveTridiagonalCyclic(A, B, C, Y);
        for (let i = 0; i < n; i += 1) {
          if (!Number.isFinite(bx[i]) || !Number.isFinite(by[i])) return [];
          quads[i][1] = { x: bx[i], y: by[i] };
        }
        let maxError = 0;
        for (let i = 0; i < n; i += 1) {
          const j = (i + 1) % n;
          const join = lerpPoint(quads[i][1], quads[j][1], l[i]);
          const dx = quads[j][0].x - join.x;
          const dy = quads[j][0].y - join.y;
          maxError = Math.max(maxError, dx * dx + dy * dy);
          quads[i][2] = join;
          quads[j][0] = join;
        }
        if (maxError <= KAPPA_TOLERANCE) break;
      }
      return quads;
    }
    const n = knots.length - 2;
    const quads = Array.from({ length: n }, (_, idx) => {
      const i = idx + 1;
      return [
        idx === 0 ? { ...knots[0] } : lerpPoint(knots[i - 1], knots[i], 0.5),
        { ...knots[i] },
        idx === n - 1 ? { ...knots[n + 1] } : lerpPoint(knots[i], knots[i + 1], 0.5),
      ];
    });
    const t = new Float64Array(n);
    const ld = new Float64Array(Math.max(1, n - 1));
    const A = new Float64Array(n);
    const B = new Float64Array(n);
    const C = new Float64Array(n);
    const X = new Float64Array(n);
    const Y = new Float64Array(n);
    for (let iter = 0; iter < KAPPA_ITERATIONS; iter += 1) {
      for (let i = 0; i < n; i += 1) t[i] = kappaMaxParam(quads[i][0], knots[i + 1], quads[i][2]);
      for (let i = 0; i < n - 1; i += 1)
        ld[i] = kappaLambda(quads[i][0], quads[i][1], quads[i + 1][1], quads[i + 1][2]);
      for (let i = 0; i < n; i += 1) {
        X[i] = knots[i + 1].x;
        Y[i] = knots[i + 1].y;
      }
      const ot0 = 1 - t[0];
      A[0] = 0;
      B[0] = 2 * ot0 * t[0] + (1 - ld[0]) * t[0] * t[0];
      C[0] = ld[0] * t[0] * t[0];
      for (let i = 1; i < n - 1; i += 1) {
        const oti = 1 - t[i];
        A[i] = (1 - ld[i - 1]) * oti * oti;
        B[i] = ld[i - 1] * oti * oti + 2 * oti * t[i] + (1 - ld[i]) * t[i] * t[i];
        C[i] = ld[i] * t[i] * t[i];
      }
      const otn = 1 - t[n - 1];
      A[n - 1] = (1 - ld[n - 2]) * otn * otn;
      B[n - 1] = ld[n - 2] * otn * otn + 2 * otn * t[n - 1];
      C[n - 1] = 0;
      X[0] = knots[1].x - ot0 * ot0 * knots[0].x;
      Y[0] = knots[1].y - ot0 * ot0 * knots[0].y;
      X[n - 1] = knots[n].x - t[n - 1] * t[n - 1] * knots[n + 1].x;
      Y[n - 1] = knots[n].y - t[n - 1] * t[n - 1] * knots[n + 1].y;
      const bx = solveTridiagonal(A, B, C, X);
      const by = solveTridiagonal(A, B, C, Y);
      for (let i = 0; i < n; i += 1) {
        if (!Number.isFinite(bx[i]) || !Number.isFinite(by[i])) return [];
        quads[i][1] = { x: bx[i], y: by[i] };
      }
      let maxError = 0;
      for (let i = 0; i < n - 1; i += 1) {
        const join = lerpPoint(quads[i][1], quads[i + 1][1], ld[i]);
        const dx = quads[i][2].x - join.x;
        const dy = quads[i][2].y - join.y;
        maxError = Math.max(maxError, dx * dx + dy * dy);
        quads[i][2] = join;
        quads[i + 1][0] = join;
      }
      if (iter > 0 && maxError <= KAPPA_TOLERANCE) break;
    }
    return quads;
  }

  function splinesToPath(segments, { closed = false } = {}) {
    if (!Array.isArray(segments) || !segments.length) return "";
    const start = segments[0][0];
    const parts = [`M ${start.x.toFixed(2)} ${start.y.toFixed(2)}`];
    for (const seg of segments) {
      if (seg.length === 3) {
        parts.push(`Q ${seg[1].x.toFixed(2)} ${seg[1].y.toFixed(2)} ${seg[2].x.toFixed(2)} ${seg[2].y.toFixed(2)}`);
      } else if (seg.length === 4) {
        parts.push(
          `C ${seg[1].x.toFixed(2)} ${seg[1].y.toFixed(2)} ${seg[2].x.toFixed(2)} ${seg[2].y.toFixed(2)} ${seg[3].x.toFixed(2)} ${seg[3].y.toFixed(2)}`,
        );
      }
    }
    if (closed) parts.push("Z");
    return parts.join(" ");
  }

  function splineAsCubics(segments) {
    return (segments || []).map((seg) => (seg.length === 3 ? elevateQuadraticToCubic(seg) : seg));
  }

  function splineCurvatureComb(cubics, samples = 14, budget = 50) {
    if (!Array.isArray(cubics) || !cubics.length) return { segments: [], scale: 1 };
    const raw = cubics.map((seg) => curvatureComb(seg, samples, 1));
    const magnitudes = raw
      .flat()
      .map((tooth) => Math.abs(tooth.kappa))
      .filter(Number.isFinite);
    const peak = Math.max(1e-6, ...magnitudes);
    const scale = budget / peak;
    return {
      segments: cubics.map((seg) => curvatureComb(seg, samples, scale)),
      scale,
    };
  }

  function splineContinuitySummary(cubics, { closed = false } = {}) {
    if (!Array.isArray(cubics) || cubics.length < 2) {
      return { junctions: 0, maxAngle: 0, maxKappaGap: 0, allG1: true, allG2: true };
    }
    const count = closed ? cubics.length : cubics.length - 1;
    let maxAngle = 0;
    let maxKappaGap = 0;
    let allG1 = true;
    let allG2 = true;
    for (let i = 0; i < count; i += 1) {
      const report = junctionContinuity(cubics[i], cubics[(i + 1) % cubics.length]);
      maxAngle = Math.max(maxAngle, report.tangentError);
      maxKappaGap = Math.max(maxKappaGap, report.kappaGap);
      if (!report.g1) allG1 = false;
      if (!report.g2) allG2 = false;
    }
    return { junctions: count, maxAngle, maxKappaGap, allG1, allG2 };
  }

  function defaultSplinePoints() {
    return [
      { x: 110, y: 345 },
      { x: 255, y: 125 },
      { x: 430, y: 315 },
      { x: 590, y: 120 },
      { x: 715, y: 340 },
    ];
  }

  function pointRolesForFamily(family, count) {
    const safeCount = Math.max(0, Math.round(Number(count) || 0));
    if (family === "catmull") {
      return Array.from({ length: safeCount }, (_, index) =>
        index === 0 || index === safeCount - 1 ? "phantom" : "interpolated",
      );
    }
    if (family === "bspline") {
      return Array.from({ length: safeCount }, () => "control");
    }
    if (family === "cubicc2" || family === "hobby" || family === "kappa") {
      return Array.from({ length: safeCount }, () => "anchor");
    }
    return Array.from({ length: safeCount }, (_, index) =>
      index === 0 || index === safeCount - 1 ? "anchor" : "control",
    );
  }

  function defaultFamilyPoints(family) {
    if (family === "line")
      return [
        { x: 105, y: 390 },
        { x: 715, y: 120 },
      ];
    if (family === "quadratic")
      return [
        { x: 95, y: 390 },
        { x: 410, y: 55 },
        { x: 725, y: 390 },
      ];
    if (family === "rational")
      return [
        { x: 120, y: 390 },
        { x: 410, y: 30 },
        { x: 700, y: 390 },
      ];
    if (family === "arc")
      return [
        { x: 120, y: 390 },
        { x: 700, y: 390 },
      ];
    if (family === "catmull")
      return [
        { x: 60, y: 390 },
        { x: 190, y: 330 },
        { x: 360, y: 90 },
        { x: 560, y: 250 },
        { x: 760, y: 105 },
      ];
    if (family === "bspline")
      return [
        { x: 42, y: 390 },
        { x: 120, y: 170 },
        { x: 270, y: 72 },
        { x: 430, y: 360 },
        { x: 610, y: 210 },
        { x: 770, y: 88 },
      ];
    if (family === "cubicc2" || family === "hobby" || family === "kappa") return defaultSplinePoints();
    return defaultCubicPoints();
  }

  function arcPathFromEnds(start, end) {
    const chord = Math.hypot(end.x - start.x, end.y - start.y);
    const rx = Math.max(80, chord * 0.5);
    const ry = Math.max(80, chord * 0.42);
    return `M ${start.x} ${start.y} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${end.x} ${end.y}`;
  }

  function pointsToPath(points) {
    if (!points.length) return "";
    return `M ${points.map((point) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" L ")}`;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function paintHoleVisible(rule, direction) {
    if (rule === "evenodd") return true;
    return direction === "opposite";
  }

  function distance(a, b) {
    return Math.hypot((b.x || 0) - (a.x || 0), (b.y || 0) - (a.y || 0));
  }

  function normalizeVector(vector) {
    const length = Math.hypot(vector.x, vector.y) || 1;
    return { x: vector.x / length, y: vector.y / length, length };
  }

  function mirrorProfiles() {
    return Object.freeze([
      Object.freeze({
        id: "figma",
        label: "Figma",
        sharp: "Aucun miroir",
        smooth: "Miroir d’angle",
        smart: "Pas un mode Figma",
      }),
      Object.freeze({
        id: "illustrator",
        label: "Illustrator",
        sharp: "Point d’angle",
        smooth: "Point lisse",
        smart: "Pas un mode Illustrator",
      }),
      Object.freeze({ id: "affinity", label: "Affinity", sharp: "Sharp", smooth: "Smooth", smart: "Smart" }),
    ]);
  }

  function mirrorNodeKinds() {
    return Object.freeze(["sharp", "smooth", "smart"]);
  }

  function mirrorProfile(id) {
    return mirrorProfiles().find((item) => item.id === id) || mirrorProfiles()[0];
  }

  function mirrorKindNative(profileId, kind) {
    if (kind === "smart") return profileId === "affinity";
    return true;
  }

  function applyMirrorOpposite(anchor, moved, opposite, kind) {
    if (kind === "sharp" || !anchor || !moved) return opposite ? { x: opposite.x, y: opposite.y } : null;
    const vector = { x: moved.x - anchor.x, y: moved.y - anchor.y };
    if (kind === "smart") {
      return { x: anchor.x - vector.x, y: anchor.y - vector.y };
    }
    const oppositeLength = opposite ? distance(anchor, opposite) : Math.hypot(vector.x, vector.y);
    const normalized = normalizeVector(vector);
    return {
      x: anchor.x - normalized.x * oppositeLength,
      y: anchor.y - normalized.y * oppositeLength,
    };
  }

  function smartAssistCopy() {
    return "Smart est une assistance Affinity : il propose un lissage. Ce n’est pas une magie, ni une contrainte que Figma ou Illustrator exposent sous ce nom.";
  }

  const CourseCore = Object.freeze({
    clamp,
    lerp,
    lerpPoint,
    quadraticPoint,
    cubicWeights,
    cubicPoint,
    cubicDerivative,
    cubicSecondDerivative,
    signedCurvature,
    curvatureComb,
    junctionContinuity,
    mirrorSegmentCubics,
    g2SplitExample,
    deCasteljauLevels,
    splitCubic,
    splitDeviation,
    cubicFlatness,
    flattenCubic,
    sampleCubic,
    polylineLength,
    arcLengthTable,
    parameterMotionCache,
    pointAtArcFraction,
    arcFractionAtT,
    rationalQuadraticPoint,
    elevateQuadraticToCubic,
    elevationDeviation,
    cubicQuarterCircleKappa,
    rationalQuarterCircleWeight,
    quarterCircleCompare,
    catmullRomPoint,
    uniformCubicBSplinePoint,
    sampleCatmullPath,
    overlayFamilyPaths,
    pointRolesForFamily,
    defaultFamilyPoints,
    demoViewBox,
    paintHoleVisible,
    mirrorProfiles,
    mirrorNodeKinds,
    mirrorProfile,
    mirrorKindNative,
    applyMirrorOpposite,
    smartAssistCopy,
    solveCubicC2,
    solveHobby,
    solveKappa,
    splinesToPath,
    splineAsCubics,
    splineCurvatureComb,
    splineContinuitySummary,
  });
  window.BezierCourseCore = CourseCore;

  const CHAPTERS = Object.freeze([
    Object.freeze({
      id: "anatomy",
      number: "01",
      navTitle: "Anatomie",
      navMeta: "Points, degré, poignées",
      kicker: "Géométrie",
      title: "Qu’est-ce qu’une courbe de Bézier ?",
      theoryTitle: "Des points de contrôle, pas une suite de pixels",
      summary:
        "Une courbe de Bézier est une courbe paramétrique définie par quelques points de contrôle. Les extrémités appartiennent à la courbe ; les points intermédiaires l’attirent sans être nécessairement traversés.",
      keyPoints: Object.freeze([
        ["Degré", "Une droite est de degré 1, une quadratique de degré 2 et une cubique de degré 3."],
        [
          "Contrôle",
          "Une cubique possède quatre points P₀, P₁, P₂ et P₃. P₁ et P₂ déterminent les tangentes aux extrémités.",
        ],
        [
          "Élévation",
          "Toute quadratique se réécrit en cubique exacte : P₁′ = (P₀+2P₁)/3 et P₂′ = (2P₁+P₂)/3. La courbe ne change pas.",
        ],
        ["Segment", "Les logiciels assemblent généralement plusieurs segments cubiques pour former un chemin complet."],
      ]),
      formulaLabel: "Bézier cubique",
      formula: "B(t) = (1−t)³P₀ + 3(1−t)²tP₁\n     + 3(1−t)t²P₂ + t³P₃\n\nt ∈ [0, 1]",
      formulaNote: "Les coefficients sont les polynômes de Bernstein. Leur somme vaut toujours 1.",
      technicalTitle: "Enveloppe convexe et invariance affine",
      technicalCopy:
        "La courbe reste dans l’enveloppe convexe de ses points de contrôle et réagit correctement aux transformations affines : translation, rotation, mise à l’échelle et cisaillement peuvent être appliqués aux points avant ou après l’évaluation. Élever une quadratique en cubique est une réécriture polynomiale, pas une approximation : les deux évaluations coïncident pour tout t.",
      quiz: Object.freeze({
        question: "Combien de points de contrôle définissent un segment de Bézier cubique ?",
        options: Object.freeze(["Deux", "Trois", "Quatre", "Un nombre variable de pixels"]),
        answer: 2,
        explanation: "Une cubique utilise P₀ et P₃ comme extrémités, plus P₁ et P₂ comme contrôles de tangente.",
      }),
      sources: Object.freeze([
        ["SVG 2 — commandes de chemin", "https://www.w3.org/TR/SVG/paths.html"],
        ["Cours Berkeley — courbes de Bézier", "https://cs184.eecs.berkeley.edu/sp26/hw/hw2/section1/"],
      ]),
    }),
    Object.freeze({
      id: "casteljau",
      number: "02",
      navTitle: "De Casteljau",
      navMeta: "Interpolation récursive",
      kicker: "Algorithme",
      title: "Calculer la courbe avec De Casteljau",
      theoryTitle: "Interpoler, puis recommencer",
      summary:
        "L’algorithme de De Casteljau construit un point de la courbe par interpolations linéaires successives. Il est géométrique, stable numériquement et permet aussi de subdiviser exactement un segment.",
      keyPoints: Object.freeze([
        ["Niveau 1", "On interpole entre chaque paire de points de contrôle voisins."],
        ["Niveaux suivants", "On répète l’opération jusqu’à ne conserver qu’un seul point : B(t)."],
        [
          "Subdivision",
          "Les bords du triangle d’interpolation fournissent deux nouvelles courbes qui reproduisent exactement l’originale.",
        ],
        [
          "Insertion",
          "Le point B(t) devient un nœud éditable. La silhouette ne change pas : seules les poignées sont redistribuées.",
        ],
      ]),
      formulaLabel: "Interpolation",
      formula:
        "Lerp(A, B, t) = (1−t)A + tB\n\nA = Lerp(P₀,P₁,t)\nB = Lerp(P₁,P₂,t)\nC = Lerp(P₂,P₃,t)\nD = Lerp(A,B,t)\nE = Lerp(B,C,t)\nB(t) = Lerp(D,E,t)",
      formulaNote: "Le même principe fonctionne pour n’importe quel degré.",
      technicalTitle: "Évaluation contre subdivision",
      technicalCopy:
        "La forme polynomiale est rapide pour évaluer directement B(t). De Casteljau est particulièrement utile pour la subdivision adaptative, l’insertion de nœuds, les tests de proximité et les rendus qui doivent raffiner seulement les zones courbes. Insérer un nœud à t produit deux cubiques qui reproduisent la courbe d’origine : ce n’est pas une approximation. Dans l’éditeur, un clic sur le trait fait le même geste.",
      quiz: Object.freeze({
        question: "Que produit le dernier niveau de l’algorithme de De Casteljau ?",
        options: Object.freeze([
          "Une poignée",
          "Le point B(t) sur la courbe",
          "La longueur exacte",
          "Un pixel déjà coloré",
        ]),
        answer: 1,
        explanation:
          "Chaque niveau réduit le nombre de points d’une unité ; le dernier niveau contient l’unique point B(t).",
      }),
      sources: Object.freeze([
        ["Cours Berkeley — De Casteljau", "https://cs184.eecs.berkeley.edu/sp26/hw/hw2/section1/"],
        ["SVG 2 — géométrie des chemins", "https://www.w3.org/TR/SVG/paths.html"],
      ]),
    }),
    Object.freeze({
      id: "parameter",
      number: "03",
      navTitle: "Paramètre & longueur",
      navMeta: "Tangente, vitesse, distance",
      kicker: "Paramétrage",
      title: "Le paramètre t n’est pas une distance",
      theoryTitle: "Même temps, distances différentes",
      summary:
        "Le paramètre t progresse de 0 à 1, mais une progression uniforme de t ne produit généralement pas une vitesse uniforme le long de la courbe. Les animations à vitesse constante utilisent une approximation de la longueur d’arc.",
      keyPoints: Object.freeze([
        [
          "Tangentes",
          "B′(0) = 3(P₁−P₀) et B′(1) = 3(P₃−P₂). Les poignées déterminent donc direction et intensité initiales.",
        ],
        [
          "Vitesse",
          "La norme de B′(t) varie : le point peut accélérer puis ralentir alors que t avance régulièrement.",
        ],
        [
          "Longueur d’arc",
          "On échantillonne ou intègre la courbe, puis on construit une table distance → t pour déplacer un objet à vitesse quasi constante.",
        ],
      ]),
      formulaLabel: "Dérivée cubique",
      formula: "B′(t) = 3(1−t)²(P₁−P₀)\n      + 6(1−t)t(P₂−P₁)\n      + 3t²(P₃−P₂)",
      formulaNote: "La direction de B′(t) donne la tangente ; sa norme donne la vitesse paramétrique.",
      technicalTitle: "Pourquoi la longueur n’a pas de formule simple",
      technicalCopy:
        "La longueur est l’intégrale de ‖B′(t)‖ entre 0 et 1. Pour une cubique générale, cette intégrale n’a pas de primitive élémentaire pratique ; les moteurs utilisent donc quadrature numérique, subdivision ou tables d’échantillonnage.",
      quiz: Object.freeze({
        question: "À t = 0,5, le point est-il toujours à la moitié de la longueur du tracé ?",
        options: Object.freeze([
          "Oui, par définition",
          "Non, sauf cas particuliers",
          "Seulement dans SVG",
          "Seulement avec quatre points",
        ]),
        answer: 1,
        explanation:
          "t mesure l’avancement paramétrique, pas la distance parcourue. La moitié de la longueur correspond souvent à une autre valeur de t.",
      }),
      sources: Object.freeze([
        [
          "SVGGeometryElement.getTotalLength()",
          "https://developer.mozilla.org/en-US/docs/Web/API/SVGGeometryElement/getTotalLength",
        ],
        [
          "SVGGeometryElement.getPointAtLength()",
          "https://developer.mozilla.org/en-US/docs/Web/API/SVGGeometryElement/getPointAtLength",
        ],
      ]),
    }),
    Object.freeze({
      id: "zoom",
      number: "04",
      navTitle: "Zoom vectoriel",
      navMeta: "Tessellation & pixels",
      kicker: "Rendu",
      title: "Pourquoi le vectoriel reste net au zoom",
      theoryTitle: "Résolution indépendante, mais pas réellement infinie",
      summary:
        "Une courbe vectorielle conserve ses points et son équation au lieu de mémoriser une grille de pixels. À chaque zoom, le moteur recalcule une approximation adaptée à l’échelle puis rasterise cette géométrie sur l’écran.",
      keyPoints: Object.freeze([
        [
          "Géométrie",
          "Les quatre points restent identiques quel que soit le zoom. Aucun nouveau détail inventé n’est nécessaire.",
        ],
        [
          "Tessellation",
          "Le moteur subdivise la courbe jusqu’à ce que chaque petit segment droit soit suffisamment proche de la courbe à l’échelle de l’écran.",
        ],
        [
          "Limites",
          "Précision flottante, profondeur de subdivision, GPU, taille du viewport et pixels physiques empêchent un zoom littéralement infini.",
        ],
      ]),
      formulaLabel: "Tolérance écran",
      formula:
        "tolérance_objet = tolérance_pixels / zoom\n\nzoom ↑  ⇒  tolérance objet ↓\n          ⇒  davantage de segments",
      formulaNote: "Le nombre de segments peut donc augmenter sans modifier les quatre points de contrôle d’origine.",
      technicalTitle: "Du chemin aux fragments",
      technicalCopy:
        "Après aplatissement ou tessellation, le rasterizer détermine quels pixels sont couverts et avec quelle intensité d’anticrénelage. Des moteurs différents peuvent choisir des tolérances et des pipelines différents tout en respectant la même géométrie.",
      quiz: Object.freeze({
        question: "Que signifie correctement « zoom infini » pour une courbe vectorielle ?",
        options: Object.freeze([
          "Le fichier contient une infinité de pixels",
          "La géométrie peut être recalculée à toute échelle utile, avec des limites numériques et matérielles",
          "Le trait ne change jamais d’épaisseur",
          "Le moteur n’effectue aucun calcul",
        ]),
        answer: 1,
        explanation:
          "La représentation est indépendante de la résolution, mais l’évaluation et le rendu restent limités par les nombres, les algorithmes et l’écran.",
      }),
      sources: Object.freeze([
        ["SVG 2 — modèle de rendu", "https://www.w3.org/TR/SVG/render.html"],
        ["SVG 2 — chemins", "https://www.w3.org/TR/SVG/paths.html"],
      ]),
    }),
    Object.freeze({
      id: "svg",
      number: "05",
      navTitle: "SVG & chemins",
      navMeta: "M, L, Q, C, A, Z",
      kicker: "Format",
      title: "Comment une courbe est stockée dans un SVG",
      theoryTitle: "Une suite de commandes géométriques",
      summary:
        "Un chemin SVG est une chaîne de commandes : déplacer la plume, tracer une ligne, une quadratique, une cubique, un arc ou fermer un sous-chemin. Le même élément peut contenir plusieurs sous-chemins.",
      keyPoints: Object.freeze([
        [
          "M / m",
          "Commence un nouveau sous-chemin. La majuscule utilise des coordonnées absolues, la minuscule des déplacements relatifs.",
        ],
        ["L, Q, C, A", "Décrivent respectivement ligne, Bézier quadratique, Bézier cubique et arc elliptique."],
        ["Z / z", "Ferme le sous-chemin en reliant le point courant à son point de départ."],
      ]),
      formulaLabel: "Exemple de path",
      formula: '<path d="M 80 380 C 220 70 600 70 740 380 Z" />',
      formulaNote:
        "Le chemin ne fixe pas seul son apparence : fill, stroke, linejoin et transformations sont des propriétés distinctes.",
      technicalTitle: "Normalisation et interopérabilité",
      technicalCopy:
        "Les éditeurs peuvent écrire des commandes relatives, des raccourcis S/T, des arcs A ou des transformations de groupes. Un importeur robuste normalise ces variantes sans modifier la géométrie ni la règle de remplissage des sous-chemins composés.",
      quiz: Object.freeze({
        question: "Quelle commande SVG ferme le sous-chemin courant ?",
        options: Object.freeze(["M", "C", "A", "Z"]),
        answer: 3,
        explanation: "Z (ou z) relie le point courant au point de départ du sous-chemin.",
      }),
      sources: Object.freeze([
        ["W3C SVG 2 — Paths", "https://www.w3.org/TR/SVG/paths.html"],
        ["W3C SVG 2 — Painting", "https://www.w3.org/TR/SVG/painting.html"],
      ]),
    }),
    Object.freeze({
      id: "paint",
      number: "06",
      navTitle: "Chemin & peinture",
      navMeta: "Contour, fill, couches",
      kicker: "Peinture",
      title: "Chemin, contour et remplissage",
      theoryTitle: "Trois couches, une seule silhouette",
      summary:
        "Le chemin est la géométrie. Le contour peint une bande autour de ce chemin. Le remplissage décide quels points sont à l’intérieur. Un trou n’est pas une épaisseur de trait : c’est un jugement de fill.",
      keyPoints: Object.freeze([
        [
          "Chemin",
          "Les commandes M, C, Z décrivent seulement où passe la plume. Sans fill ni stroke, rien n’est peint.",
        ],
        [
          "Contour",
          "En SVG le trait est toujours centré sur le chemin. Son épaisseur, ses jointures et ses extrémités ne déplacent pas les nœuds.",
        ],
        [
          "Remplissage",
          "nonzero additionne les windings ; evenodd compte les traversées. Le sens des sous-chemins peut ouvrir un trou.",
        ],
      ]),
      formulaLabel: "Trois lectures",
      formula:
        "chemin  = géométrie\ncontour = peinture du trait\nfill    = intérieur selon une règle\n\nSVG : stroke toujours centré\nFigma : fill par région (autre UI)",
      formulaNote:
        "Aligner un trait à l’intérieur ou à l’extérieur ne déplace pas le chemin : c’est un clip de peinture. Un offset, lui, crée une nouvelle géométrie.",
      technicalTitle: "SVG ferme implicitement, Figma peint des régions",
      technicalCopy:
        "SVG ferme un sous-chemin ouvert au moment du fill, ce qui peut afficher un trou visuel sur un fichier mal construit. Figma n’expose pas fill-rule comme commande principale : on clique une région du réseau. Les deux modèles décrivent le même anneau, avec des interfaces différentes. Le laboratoire Académie « Régions Figma » et le profil Figma de l’éditeur permettent de peindre une cellule. Le Shape Builder assemble ensuite des cellules ; ce n’est pas Join (chemins) ni Unite (aires).",
      quiz: Object.freeze({
        question: "Dans cette silhouette, d’où vient le trou au centre ?",
        options: Object.freeze([
          "De l’épaisseur du contour, qui recouvre le centre",
          "De la règle de remplissage et du sens des sous-chemins",
          "D’une commande Z manquante sur le contour extérieur",
          "Du zoom, qui ignore l’intérieur des formes",
        ]),
        answer: 1,
        explanation:
          "Le contour peint une bande autour du chemin. Le trou est un jugement de fill : nonzero annule le winding si les sous-chemins sont opposés ; evenodd compte les traversées.",
      }),
      sources: Object.freeze([
        ["W3C SVG 2 — Filling, Stroking and Markers", "https://www.w3.org/TR/SVG/painting.html"],
        [
          "Figma — Apply and adjust stroke properties",
          "https://help.figma.com/hc/en-us/articles/360041064114-Apply-and-adjust-stroke-properties",
        ],
        ["Adobe Illustrator — Align a stroke", "https://helpx.adobe.com/illustrator/using/stroke-object.html"],
      ]),
    }),
    Object.freeze({
      id: "mirrors",
      number: "07",
      navTitle: "Miroirs",
      navMeta: "Sharp, Smooth, Smart",
      kicker: "Poignées",
      title: "Le même geste, trois profils de nœuds",
      theoryTitle: "Sharp, Smooth, Smart : un vocabulaire, trois contrats",
      summary:
        "Déplacer une poignée n’a pas le même effet selon le type de nœud. Sharp laisse les poignées indépendantes. Smooth les aligne. Smart, chez Affinity, assiste le lissage : ce n’est pas une magie, et Figma comme Illustrator n’exposent pas ce mode.",
      keyPoints: Object.freeze([
        [
          "Sharp",
          "Figma : aucun miroir. Illustrator : point d’angle. Affinity : Sharp. Chaque poignée se déplace seule.",
        ],
        [
          "Smooth",
          "Figma : miroir d’angle. Illustrator : point lisse. Affinity : Smooth. Les poignées restent colinéaires ; les longueurs peuvent différer. C’est G1, pas G2.",
        ],
        [
          "Smart",
          "Assistance Affinity seulement. Elle propose un lissage (souvent angle et longueur). On peut ensuite convertir le nœud en Smooth ou Sharp.",
        ],
        [
          "Peigne / G2",
          "Le peigne de courbure rend G1 et G2 visibles. Une symétrie locale C1 n’égalise pas les dents au nœud : C1 ne prétend pas G2.",
        ],
      ]),
      formulaLabel: "Trois lectures du même nœud",
      formula:
        "Sharp  = poignées indépendantes\nSmooth = même axe, longueurs libres\nSmart  = assistance Affinity\n         (lissage proposé, pas une magie)",
      formulaNote:
        "G1 exige seulement une tangente continue. Smart peut forcer aussi les longueurs : C1 local, sans G2. Une subdivision De Casteljau, elle, est G2.",
      technicalTitle: "C1 local ne prétend pas G2",
      technicalCopy:
        "Le segment reste une cubique SVG. Smart ajuste les poignées pendant le geste pour proposer une courbe plus régulière. Une paire de poignées égales et colinéaires équilibre les dérivées au nœud (C1 local) mais la courbure dépend aussi des contrôles plus loin : le peigne saute encore. Seule une subdivision exacte de la même cubique aligne les dents : G2, sans magie. Le laboratoire Académie « Miroirs » rejoue le geste et le peigne en vocabulaire Figma.",
      quiz: Object.freeze({
        question: "Que fait le mode Smart d’Affinity ?",
        options: Object.freeze([
          "Il remplace la cubique par une NURBS magique",
          "Il assiste le lissage automatiquement ; ce n’est pas une contrainte magique",
          "Il est le nom Figma du miroir d’angle",
          "Il interdit de déplacer les poignées",
        ]),
        answer: 1,
        explanation:
          "Smart propose un lissage. Figma et Illustrator n’ont pas ce mode. On peut ensuite passer en Smooth ou Sharp et reprendre le contrôle manuel.",
      }),
      sources: Object.freeze([
        [
          "Affinity Designer — Pen tool and node types",
          "https://affinity.help/designer2/English.lproj/pages/Tools/tools_pen.html",
        ],
        [
          "Figma — Edit vector layers (mirroring)",
          "https://help.figma.com/hc/en-us/articles/360040450233-Edit-vector-layers",
        ],
        ["Adobe Illustrator — Adjust path segments", "https://helpx.adobe.com/illustrator/using/editing-paths.html"],
      ]),
    }),
    Object.freeze({
      id: "software",
      number: "08",
      navTitle: "Implémentations",
      navMeta: "Illustrator, Figma…",
      kicker: "Comparaison",
      title: "Pourquoi les outils Plume se comportent différemment",
      theoryTitle: "Même Bézier cubique, modèles d’édition différents",
      summary:
        "La plupart des éditeurs utilisent des segments cubiques comparables. Les divergences viennent surtout de la topologie du document, des types de nœuds, des raccourcis, des règles de fermeture, du snapping et du rôle du chemin dans le logiciel.",
      keyPoints: Object.freeze([
        [
          "Chemin orienté",
          "Illustrator, Sketch, Inkscape ou Affinity raisonnent principalement en suites ordonnées de segments avec début et fin.",
        ],
        [
          "Réseau vectoriel",
          "Figma autorise plusieurs branches et régions dans une même couche, sans direction unique obligatoire.",
        ],
        [
          "Join ≠ Unite ≠ Merge",
          "Join concatène des chemins ouverts. Unite fusionne des aires (Pathfinder). Merge fusionne des régions Figma déjà peintes.",
        ],
      ]),
      formulaLabel: "Trois verbes, trois couches",
      formula:
        "Join  = concaténer des chemins ouverts\nUnite = fusionner des aires (Pathfinder)\nMerge = fusionner des régions Figma\n\nCe n’est pas une jointure de contour.",
      formulaNote: "La silhouette peut se ressembler. Le document (chemin, aire ou région) change.",
      technicalTitle: "Une comparaison nécessairement datée",
      technicalCopy:
        "Les logiciels évoluent. Le tableau décrit les comportements officiellement documentés en juillet 2026. Paper est notamment en phase d’extension de son édition vectorielle, tandis que Figma a récemment enrichi son mode d’édition avec Bend, Cut, Paint et Shape Builder.",
      quiz: Object.freeze({
        question: "Quel outil est explicitement fondé sur des réseaux vectoriels pouvant comporter des branches ?",
        options: Object.freeze(["Figma", "Illustrator", "Photoshop", "Penpot"]),
        answer: 0,
        explanation:
          "Figma documente un modèle de vector networks sans direction unique et pouvant contenir plusieurs branches.",
      }),
      sources: Object.freeze([
        ["Figma — Vector networks", "https://help.figma.com/hc/en-us/articles/360040450213-Vector-networks"],
        [
          "Adobe Illustrator — Pen tool",
          "https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/draw-shapes/draw-curves-with-the-pen-tool.html",
        ],
        ["Penpot — Paths", "https://help.penpot.app/user-guide/designing/layers/"],
        ["Paper — Vector editing", "https://paper.design/docs/svg"],
        ["Paper.js — Path API", "https://paperjs.org/reference/path/"],
        [
          "Linearity Curve — Pen & node types",
          "https://www.linearity.io/academy/curve/mac/user-guide/vector-editing/drawing-tools/",
        ],
      ]),
    }),
    Object.freeze({
      id: "beyond",
      number: "09",
      navTitle: "Au-delà",
      navMeta: "Arcs, splines, NURBS",
      kicker: "Familles",
      title: "Les courbes de Bézier ne sont pas seules",
      theoryTitle: "Choisir la bonne famille de courbes",
      summary:
        "Une Bézier cubique est idéale pour les segments éditables et l’échange SVG, mais d’autres familles répondent à d’autres besoins : arcs exacts, interpolation fluide de nombreux points, contrôle local ou coniques rationnelles.",
      keyPoints: Object.freeze([
        [
          "Bézier rationnelle / NURBS",
          "Des poids supplémentaires permettent de représenter exactement des coniques et d’obtenir un contrôle local via une suite de morceaux.",
        ],
        [
          "Quart de cercle",
          "Une quadratique rationnelle de poids √2/2 trace le quart de cercle exact. Une cubique à poignées κ ≈ 0,552 n’est qu’une approximation.",
        ],
        [
          "Élévation Q → C",
          "La cubique élevée superpose la quadratique. Ce n’est pas le même geste que l’approximation d’un cercle.",
        ],
        [
          "B-spline",
          "Les points de contrôle influencent une portion locale de la courbe, ce qui convient aux longs tracés et aux surfaces CAD.",
        ],
        [
          "Catmull–Rom",
          "La courbe passe par les points intérieurs. Le premier et le dernier point sont des fantômes : ils tendent les extrémités sans être traversés.",
        ],
        [
          "Splines C², Hobby et κ-Curves",
          "Ces solveurs interpolent chaque point posé sans tirer de poignées : CubicC2 garantit une courbure C² continue, Hobby équilibre angles et tension (MetaFont), et les κ-Curves relient des quadratiques G² (famille de l’outil Courbure d’Illustrator).",
        ],
        [
          "Polices OpenType",
          "Les contours TrueType glyf emploient des Bézier quadratiques ; les tables CFF/CFF2 utilisent des cubiques. Une conversion peut donc ajouter ou redistribuer des points.",
        ],
      ]),
      formulaLabel: "Bézier rationnelle",
      formula:
        "R(t) = Σ wᵢ Bᵢ(t) Pᵢ / Σ wᵢ Bᵢ(t)\n\nLes poids wᵢ modifient l’attraction exercée\npar chaque point de contrôle.",
      formulaNote:
        "SVG possède une commande d’arc elliptique A, mais pas de commande B-spline ou NURBS native dans path d.",
      technicalTitle: "Conversion et perte d’intention",
      technicalCopy:
        "Exporter une spline, une forme paramétrique, un arc ou un glyphe vers des cubiques préserve généralement l’apparence dans une tolérance donnée, mais peut perdre les paramètres de construction d’origine. L’élévation quadratique → cubique est l’exception exacte : la courbe ne change pas. Un quart de cercle cubique, même avec κ = 4/3 tan(π/8), reste une approximation ; seule la rationnelle de poids √2/2 est le cercle. Les fontes illustrent le compromis habituel : TrueType glyf décrit des quadratiques, CFF/CFF2 des cubiques.",
      quiz: Object.freeze({
        question: "Quelle famille ajoute des poids aux fonctions de base pour représenter des coniques exactes ?",
        options: Object.freeze([
          "Polylignes",
          "Bézier rationnelles / NURBS",
          "Catmull–Rom uniquement",
          "Pixels bicubiques",
        ]),
        answer: 1,
        explanation:
          "Les courbes rationnelles utilisent des poids homogènes ; les NURBS étendent ce principe à des splines par morceaux.",
      }),
      sources: Object.freeze([
        ["SVG 2 — arcs et courbes", "https://www.w3.org/TR/SVG/paths.html"],
        [
          "Affinity Designer — modes de Plume",
          "https://affinity.help/designer2/English.lproj/pages/Tools/tools_pen.html",
        ],
        ["Aurimas Gasiulis — Interpolating Splines (MIT)", "https://github.com/aurimasg/splines"],
        ["OpenType — contours glyf quadratiques", "https://learn.microsoft.com/en-us/typography/opentype/spec/glyf"],
        ["OpenType — contours CFF/CFF2 cubiques", "https://learn.microsoft.com/en-us/typography/opentype/spec/cff2"],
      ]),
    }),
  ]);
  const CHAPTER_BY_ID = new Map(CHAPTERS.map((chapter) => [chapter.id, chapter]));

  const IMPLEMENTATIONS = Object.freeze([
    Object.freeze({
      id: "illustrator",
      name: "Adobe Illustrator",
      mark: "Ai",
      group: "classic",
      family: "PAO vectorielle",
      topology: "Chemins orientés et tracés composés",
      nodes: "Points d’angle et points lisses ; Alt/Option casse les poignées",
      finish: "Fermer sur le premier point ; laisser ouvert par Ctrl/Cmd-clic, changement d’outil ou désélection",
      model: "Objet vectoriel natif, apparences et tracés composés",
      strength: "Référence historique pour le dessin précis, l’imprimerie et les opérations de chemin",
      caveat:
        "Le geste dépend de Rubber Band et de plusieurs modificateurs ; Bézier Lab termine ouvert par Échap lorsque l’aperçu élastique est visible.",
      url: "https://helpx.adobe.com/illustrator/desktop/draw-shapes-and-paths/draw-shapes/draw-curves-with-the-pen-tool.html",
    }),
    Object.freeze({
      id: "figma",
      name: "Figma",
      mark: "F",
      group: "network",
      family: "Réseau vectoriel",
      topology: "Réseau sans direction unique obligatoire, avec branches et régions",
      nodes: "Aucun miroir, miroir d’angle, miroir d’angle + longueur",
      finish: "Échap laisse ouvert ; fermeture sur n’importe quel point existant du réseau",
      model: "Couche vectorielle avec remplissage possible par région fermée",
      strength: "Topologie flexible pour icônes et formes UI complexes",
      caveat:
        "Les habitudes d’un chemin strictement linéaire ne s’y transposent pas toujours ; une couche peut contenir plusieurs branches.",
      url: "https://help.figma.com/hc/en-us/articles/360040450213-Vector-networks",
    }),
    Object.freeze({
      id: "penpot",
      name: "Penpot",
      mark: "Pp",
      group: "svg",
      family: "Design open source / SVG",
      topology: "Chemins conventionnels composés de nœuds et segments",
      nodes: "Nœuds d’angle ou courbes ; contrainte à 45° avec Maj",
      finish: "Clic sur le nœud initial pour fermer ; Échap ou Entrée pour laisser ouvert",
      model: "Plateforme open source orientée standards web et SVG",
      strength: "Interopérabilité web, inspection et auto-hébergement",
      caveat:
        "Le modèle documenté est plus classique que le réseau Figma ; les fonctions avancées peuvent évoluer rapidement.",
      url: "https://help.penpot.app/user-guide/designing/layers/",
    }),
    Object.freeze({
      id: "paper",
      name: "Paper Design",
      mark: "Pa",
      group: "svg",
      family: "Canvas web / SVG",
      topology: "Édition de paths à l’intérieur d’éléments SVG",
      nodes: "Pen P et Move M ; ajout, suppression, déplacement et incurvation",
      finish: "Entrée ouvre l’édition ; Échap la quitte ; création dans un SVG existant ou nouveau",
      model: "SVG conservé dans un canvas web mêlant design et contenu HTML",
      strength: "Préservation du SVG et continuité directe avec les workflows web",
      caveat:
        "L’édition vectorielle est récente et encore annoncée comme en développement ; réseaux et mirroring avancé figurent sur la roadmap.",
      url: "https://paper.design/docs/svg",
    }),
    Object.freeze({
      id: "paperjs",
      name: "Paper.js",
      mark: "P.js",
      group: "svg",
      family: "Bibliothèque JavaScript vectorielle",
      topology: "Path composé de Segment ; chaque segment contient un point, handleIn et handleOut",
      nodes:
        "Poignées stockées relativement à l’ancre ; APIs de lissage, simplification, longueur, tangentes et intersections",
      finish: "path.closed ou closePath() relie le dernier segment au premier",
      model: "Scene graph JavaScript rendu sur Canvas ; géométrie interne constituée de cubiques",
      strength:
        "Implémentation programmable complète pour construire des éditeurs et traitements géométriques dans le navigateur",
      caveat: "Paper.js est une bibliothèque de code distincte de Paper Design, le logiciel de design collaboratif.",
      url: "https://paperjs.org/reference/path/",
    }),
    Object.freeze({
      id: "sketch",
      name: "Sketch",
      mark: "Sk",
      group: "classic",
      family: "Design UI macOS",
      topology: "Chemins orientés de formes vectorielles",
      nodes: "Straight, Mirror angle + length, Independent, Mirror angle",
      finish: "Cliquer à nouveau sur le premier point pour fermer",
      model: "Shape paths avec réglages de points et snapping configurable",
      strength: "Types de points très explicites et raccourcis 1–4",
      caveat: "Disponible principalement dans l’écosystème macOS ; le modèle reste celui d’un chemin traditionnel.",
      url: "https://www.sketch.com/docs/designing/vector-editing/",
    }),
    Object.freeze({
      id: "affinity",
      name: "Affinity Designer",
      mark: "Af",
      group: "classic",
      family: "Illustration / PAO",
      topology: "Courbes orientées, plusieurs courbes possibles dans un même objet",
      nodes: "Sharp, Smooth et Smart ; modes Pen, Smart, Polygon et Line",
      finish: "Fermer sur le point initial ou via Close Curve ; Break, Join et Reverse explicites",
      model: "Objet Curve, Personas vectorielle et pixel, snapping de construction",
      strength: "Modes spécialisés et snapping géométrique très complet",
      caveat:
        "Smart Mode ajuste automatiquement la courbe : il faut distinguer cette assistance du contrôle manuel par poignées.",
      url: "https://affinity.help/designer2/English.lproj/pages/Tools/tools_pen.html",
    }),
    Object.freeze({
      id: "linearity",
      name: "Linearity Curve",
      mark: "Li",
      group: "classic",
      family: "Illustration vectorielle multi-appareil",
      topology: "Chemins orientés avec nœuds de début, intermédiaires et de fin identifiés",
      nodes: "Single, Mirrored, Asymmetric et Disconnected",
      finish: "Close Path pour fermer ; Finish Path, double-clic près du dernier nœud ou Échap pour terminer",
      model: "Objet vectoriel centré sur Mac et iPad, anciennement Vectornator",
      strength: "Types de nœuds explicites, gestes tactiles et continuité entre stylet et clavier",
      caveat:
        "Le vocabulaire des quatre types est propre à Curve ; Asymmetric y signifie même angle avec longueurs différentes.",
      url: "https://www.linearity.io/academy/curve/mac/user-guide/vector-editing/drawing-tools/",
    }),
    Object.freeze({
      id: "inkscape",
      name: "Inkscape",
      mark: "In",
      group: "svg",
      family: "Éditeur SVG open source",
      topology: "Chemins SVG avec sous-chemins combinables",
      nodes: "Cusp, smooth, symmetric et auto-smooth",
      finish: "Entrée termine ; Échap annule le tracé en cours ; reprise par les extrémités",
      model: "Document SVG exposé jusqu’à l’éditeur XML",
      strength: "Transparence du format, édition de nœuds, Spiro/B-spline et outils de chemin",
      caveat:
        "Les raccourcis et la terminologie diffèrent des conventions Adobe ; Ctrl contraint souvent par incréments de 15°.",
      url: "https://inkscape.org/fr/doc/advanced/tutorial-advanced.fr.html",
    }),
    Object.freeze({
      id: "photoshop",
      name: "Adobe Photoshop",
      mark: "Ps",
      group: "hybrid",
      family: "Raster avec chemins",
      topology: "Chemins ordonnés utilisés comme objets auxiliaires ou masques",
      nodes: "Comportement de Plume proche d’Illustrator ; modes Shape, Path et Pixels",
      finish: "Fermer sur le premier point ; Ctrl/Cmd+clic hors du tracé pour laisser ouvert",
      model: "Work path temporaire, path sauvegardé ou masque vectoriel lié à un calque",
      strength: "Détourage, masques précis et conversion vers sélections dans un workflow raster",
      caveat: "Le chemin n’est pas toujours l’objet final : son rôle dépend du mode de dessin choisi.",
      url: "https://helpx.adobe.com/photoshop/desktop/draw-shapes-paths/draw-lines-curves/overview-of-pen-tool-settings.html",
    }),
    Object.freeze({
      id: "coreldraw",
      name: "CorelDRAW",
      mark: "Co",
      group: "classic",
      family: "Illustration / impression",
      topology: "Objets courbes et segments orientés",
      nodes: "Cusp, smooth, symmetrical et line",
      finish: "Outils Bézier/Plume plus opérations de fermeture et de jonction",
      model: "Curve objects avec visualisation personnalisable des nœuds et du sens",
      strength: "Flux historique d’impression, types de nœuds clairs et options de façonnage",
      caveat:
        "La terminologie et les outils sont plus nombreux qu’un simple Pen tool ; certaines fonctions varient selon l’édition.",
      url: "https://product.corel.com/help/CorelDRAW/540240626/Main/EN/Doc/CorelDRAW-Using-node-types.html",
    }),
    Object.freeze({
      id: "bezier-game",
      name: "The Bézier Game",
      mark: "B",
      group: "guided",
      family: "Apprentissage guidé",
      topology: "Chemin imposé par un départ, un budget de nœuds et une arrivée",
      nodes: "Poignées liées avec modificateurs pédagogiques",
      finish: "Fermeture ou arrivée déclenchée quand la zone finale est atteinte",
      model: "Exercice plutôt qu’éditeur de document généraliste",
      strength: "Apprentissage progressif de la Plume et économie de nœuds",
      caveat:
        "Les automatismes de validation ne doivent pas être confondus avec le comportement exact d’un logiciel de production.",
      url: "https://bezier.method.ac/",
    }),
  ]);
  const IMPLEMENTATION_BY_ID = new Map(IMPLEMENTATIONS.map((tool) => [tool.id, tool]));

  const FAMILY_META = Object.freeze({
    line: Object.freeze({
      label: "Ligne",
      badge: "degré 1",
      detail: "Deux extrémités, aucune courbure.",
      local: "Contrôle direct",
      svg: "L",
    }),
    quadratic: Object.freeze({
      label: "Bézier quadratique",
      badge: "degré 2",
      detail: "Un seul point de contrôle intermédiaire.",
      local: "Un segment",
      svg: "Q",
    }),
    cubic: Object.freeze({
      label: "Bézier cubique",
      badge: "degré 3",
      detail: "Deux contrôles de tangente, standard des éditeurs vectoriels.",
      local: "Un segment",
      svg: "C",
    }),
    rational: Object.freeze({
      label: "Bézier rationnelle",
      badge: "poids",
      detail: "Le poids du contrôle permet de représenter des coniques exactes.",
      local: "Un segment pondéré",
      svg: "Pas de commande dédiée",
    }),
    arc: Object.freeze({
      label: "Arc elliptique",
      badge: "conique",
      detail: "Rayons, rotation et drapeaux décrivent directement une portion d’ellipse.",
      local: "Paramètres géométriques",
      svg: "A",
    }),
    catmull: Object.freeze({
      label: "Catmull–Rom",
      badge: "interpolante",
      detail: "Passe par les points intérieurs ; P0 et le dernier point sont des fantômes.",
      local: "Voisinage de quatre points",
      svg: "Conversion en C",
    }),
    bspline: Object.freeze({
      label: "B-spline cubique",
      badge: "contrôle local",
      detail: "Chaque contrôle influence seulement une portion de la longue courbe.",
      local: "Support local",
      svg: "Conversion en C",
    }),
    cubicc2: Object.freeze({
      label: "Spline C²",
      badge: "C² · globale",
      detail: "Interpole tous les points avec dérivées première et seconde continues (C²) à chaque nœud.",
      local: "Système global C²",
      svg: "Conversion en C",
    }),
    hobby: Object.freeze({
      label: "Hobby",
      badge: "G¹ · tendue",
      detail: "Calcule automatiquement des poignées équilibrées selon les angles et cordes (MetaFont).",
      local: "Système global Hobby",
      svg: "Conversion en C",
    }),
    kappa: Object.freeze({
      label: "κ-Curve",
      badge: "G² · Courbure",
      detail: "Enchaîne des quadratiques G² dont les sommets de courbure passent par vos points.",
      local: "Quadratiques G²",
      svg: "Conversion en Q",
    }),
  });

  window.BezierCourseCatalog = Object.freeze({
    chapters: CHAPTERS,
    implementations: IMPLEMENTATIONS,
    families: FAMILY_META,
  });

  const dialog = document.getElementById("course-dialog");
  if (!dialog) return;

  const elements = {
    dialog,
    openButton: document.getElementById("course-button"),
    sessionButton: document.getElementById("course-session-button"),
    closeButton: document.getElementById("course-close-button"),
    resetProgressButton: document.getElementById("course-reset-progress"),
    manipulateButton: document.getElementById("course-manipulate-toggle"),
    headerCount: document.getElementById("course-header-count"),
    headerProgressBar: document.getElementById("course-header-progress-bar"),
    entryProgress: document.getElementById("course-entry-progress"),
    depthButtons: Array.from(document.querySelectorAll("[data-course-depth]")),
    moduleList: document.getElementById("course-module-list"),
    chapterKicker: document.getElementById("course-chapter-kicker"),
    chapterTitle: document.getElementById("course-chapter-title"),
    chapterSummary: document.getElementById("course-chapter-summary"),
    chapterState: document.getElementById("course-chapter-state"),
    chapterIndex: document.getElementById("course-chapter-index"),
    theoryKicker: document.getElementById("course-theory-kicker"),
    theoryTitle: document.getElementById("course-theory-title"),
    keyPoints: document.getElementById("course-key-points"),
    formulaLabel: document.getElementById("course-formula-label"),
    formula: document.getElementById("course-formula"),
    formulaNote: document.getElementById("course-formula-note"),
    technicalCard: document.getElementById("course-technical-card"),
    technicalTitle: document.getElementById("course-technical-title"),
    technicalCopy: document.getElementById("course-technical-copy"),
    sources: document.getElementById("course-sources"),
    stageToolbar: document.getElementById("course-stage-toolbar"),
    stage: document.getElementById("course-stage"),
    controls: document.getElementById("course-controls"),
    quizQuestion: document.getElementById("course-quiz-question"),
    quizOptions: document.getElementById("course-quiz-options"),
    quizFeedback: document.getElementById("course-quiz-feedback"),
    quizSubmit: document.getElementById("course-quiz-submit"),
    previousButton: document.getElementById("course-previous-button"),
    nextButton: document.getElementById("course-next-button"),
    footerStatus: document.getElementById("course-footer-status"),
  };

  function readProgress() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return {
        version: 1,
        completed: parsed?.completed && typeof parsed.completed === "object" ? parsed.completed : {},
        depth: parsed?.depth === "technical" ? "technical" : "essential",
        manipulateOnly: Boolean(parsed?.manipulateOnly),
      };
    } catch (_error) {
      return { version: 1, completed: {}, depth: "essential", manipulateOnly: false };
    }
  }

  let progressPersistWarned = false;

  function writeProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
      return true;
    } catch (_error) {
      if (!progressPersistWarned) {
        progressPersistWarned = true;
        window.BezierLab?.notify?.(
          "Progression du cours non enregistrée",
          "Le stockage du navigateur est plein ou indisponible. La validation reste affichée ici, mais elle peut disparaître au rechargement.",
          "error",
        );
      }
      return false;
    }
  }

  function defaultCubicPoints() {
    return [
      { x: 95, y: 395 },
      { x: 235, y: 72 },
      { x: 585, y: 88 },
      { x: 725, y: 395 },
    ];
  }

  function createDefaultLab(chapterId) {
    if (chapterId === "anatomy") return { degree: 3, showHull: true, elevated: false, points: defaultCubicPoints() };
    if (chapterId === "casteljau") return { t: 0.34, playing: false, inserted: false, points: defaultCubicPoints() };
    if (chapterId === "parameter")
      return {
        phase: 0.34,
        playing: false,
        showTangent: true,
        points: [
          { x: 82, y: 328 },
          { x: 142, y: 72 },
          { x: 620, y: 455 },
          { x: 736, y: 150 },
        ],
      };
    if (chapterId === "zoom") return { zoomExponent: 3, tolerance: 0.7, showSegments: true };
    if (chapterId === "svg") return { command: "C", closed: false, relative: false, points: defaultCubicPoints() };
    if (chapterId === "paint")
      return {
        showPath: true,
        showStroke: true,
        showFill: true,
        rule: "nonzero",
        direction: "opposite",
        strokeWidth: 28,
      };
    if (chapterId === "mirrors") {
      return {
        profile: "affinity",
        kind: "smooth",
        showComb: false,
        compareSplit: false,
        start: { x: 72, y: 370 },
        end: { x: 688, y: 370 },
        anchor: { x: 380, y: 272 },
        left: { x: 258, y: 360 },
        right: { x: 535, y: 160 },
      };
    }
    if (chapterId === "software") return { selected: "figma", filter: "all" };
    return {
      family: "cubic",
      weight: Math.SQRT1_2,
      tension: 0.5,
      overlay: true,
      compare: "overlay",
      splineClosed: false,
      splineComb: true,
      familyPoints: {},
      overlayPoints: defaultCubicPoints(),
      splinePoints: defaultSplinePoints(),
    };
  }

  const state = {
    chapterId: "anatomy",
    progress: readProgress(),
    labs: {},
    quizSelections: {},
    cameras: {},
    selectedPointIndex: null,
    drag: null,
    cameraPointers: new Map(),
    animationFrame: 0,
    animationStartedAt: 0,
    animationChapter: null,
    animationRenderedAt: 0,
    demoFrame: 0,
    pendingDemoRender: null,
    pendingPointFocusIndex: null,
  };
  let returnFocusElement = null;

  function lab(chapterId = state.chapterId) {
    if (!state.labs[chapterId]) state.labs[chapterId] = createDefaultLab(chapterId);
    return state.labs[chapterId];
  }

  const COURSE_CAMERA = Object.freeze({ min: 0.5, max: 8, step: 1.25 });
  const CAMERA_CHAPTERS = new Set(["anatomy", "casteljau", "parameter", "svg", "paint", "mirrors", "beyond"]);

  function demoHome(chapterId = state.chapterId) {
    if (chapterId === "svg") return { width: VIEWBOX.width, height: 440 };
    return { width: VIEWBOX.width, height: VIEWBOX.height };
  }

  function chapterSupportsCamera(chapterId = state.chapterId) {
    return CAMERA_CHAPTERS.has(chapterId);
  }

  function demoCamera(chapterId = state.chapterId) {
    if (!state.cameras[chapterId]) {
      const home = demoHome(chapterId);
      state.cameras[chapterId] = {
        zoom: 1,
        center: { x: home.width / 2, y: home.height / 2 },
        panned: false,
      };
    }
    return state.cameras[chapterId];
  }

  function currentDemoView(chapterId = state.chapterId) {
    const camera = demoCamera(chapterId);
    return demoViewBox(demoHome(chapterId), camera.zoom, camera.center, COURSE_CAMERA);
  }

  function applyDemoCamera(svg = elements.stage.querySelector("svg.course-demo-svg, svg.course-svg-command-canvas")) {
    if (!svg || !chapterSupportsCamera()) return currentDemoView();
    const view = currentDemoView();
    svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.width} ${view.height}`);
    const background = svg.querySelector(".course-svg-background");
    if (background) {
      background.setAttribute("x", String(view.x));
      background.setAttribute("y", String(view.y));
      background.setAttribute("width", String(view.width));
      background.setAttribute("height", String(view.height));
    }
    elements.stage.dataset.zoom = String(view.zoom);
    const readout = elements.stageToolbar.querySelector("[data-course-zoom-readout]");
    if (readout) readout.textContent = `${Math.round(view.zoom * 100)} %`;
    const zoomOut = elements.stageToolbar.querySelector("[data-course-zoom='out']");
    const zoomIn = elements.stageToolbar.querySelector("[data-course-zoom='in']");
    if (zoomOut) zoomOut.disabled = view.zoom <= COURSE_CAMERA.min + 0.001;
    if (zoomIn) zoomIn.disabled = view.zoom >= COURSE_CAMERA.max - 0.001;
    return view;
  }

  function setDemoZoom(nextZoom, { anchor = null } = {}) {
    if (!chapterSupportsCamera()) return false;
    const camera = demoCamera();
    const previous = camera.zoom;
    const zoom = clamp(nextZoom, COURSE_CAMERA.min, COURSE_CAMERA.max);
    if (Math.abs(zoom - previous) < 0.0001) return false;
    if (anchor) {
      const ratio = previous / zoom;
      camera.center = {
        x: anchor.x - (anchor.x - camera.center.x) * ratio,
        y: anchor.y - (anchor.y - camera.center.y) * ratio,
      };
    }
    camera.zoom = zoom;
    camera.panned = camera.panned || Math.abs(zoom - 1) > 0.001;
    applyDemoCamera();
    return true;
  }

  function resetDemoView() {
    if (!chapterSupportsCamera()) return false;
    const home = demoHome();
    const camera = demoCamera();
    camera.zoom = 1;
    camera.center = { x: home.width / 2, y: home.height / 2 };
    camera.panned = false;
    applyDemoCamera();
    return true;
  }

  function demoSvg() {
    return elements.stage.querySelector("svg.course-demo-svg, svg.course-svg-command-canvas");
  }

  function demoPointAtClient(svg, clientX, clientY, view = currentDemoView()) {
    const rect = svg.getBoundingClientRect();
    return {
      x: view.x + ((clientX - rect.left) / Math.max(1, rect.width)) * view.width,
      y: view.y + ((clientY - rect.top) / Math.max(1, rect.height)) * view.height,
    };
  }

  function releaseCoursePointerCapture(target, pointerId) {
    if (!target || !Number.isInteger(pointerId)) return;
    try {
      if (!target.hasPointerCapture || target.hasPointerCapture(pointerId)) target.releasePointerCapture?.(pointerId);
    } catch (_error) {
      /* capture déjà relâchée ou cible démontée */
    }
  }

  function clearCameraPointers() {
    state.cameraPointers.forEach((pointer, pointerId) => {
      releaseCoursePointerCapture(pointer.target, pointerId);
    });
    state.cameraPointers.clear();
  }

  function beginDemoPan(svg, event) {
    const rect = svg.getBoundingClientRect();
    const view = currentDemoView();
    state.drag = {
      kind: "pan",
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      target: svg,
      startClient: { x: event.clientX, y: event.clientY },
      startCenter: { ...demoCamera().center },
      unitsPerPixelX: view.width / Math.max(1, rect.width),
      unitsPerPixelY: view.height / Math.max(1, rect.height),
    };
    try {
      svg.setPointerCapture?.(event.pointerId);
    } catch (_error) {
      /* capture optionnelle */
    }
    elements.stage.classList.add("is-panning");
  }

  function beginDemoPinch(svg) {
    const pointers = Array.from(state.cameraPointers.values()).slice(0, 2);
    if (pointers.length !== 2) return false;
    const [first, second] = pointers;
    const midpoint = {
      x: (first.clientX + second.clientX) / 2,
      y: (first.clientY + second.clientY) / 2,
    };
    state.drag = {
      kind: "pinch",
      target: svg,
      chapterId: state.chapterId,
      pointerIds: [first.pointerId, second.pointerId],
      startDistance: Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY)),
      startZoom: demoCamera().zoom,
      anchor: demoPointAtClient(svg, midpoint.x, midpoint.y),
    };
    elements.stage.classList.add("is-panning");
    return true;
  }

  function updateDemoPinch(event) {
    const drag = state.drag;
    if (drag?.kind !== "pinch" || drag.chapterId !== state.chapterId || !drag.target?.isConnected) return false;
    if (!drag.pointerIds.includes(event.pointerId)) return false;
    const first = state.cameraPointers.get(drag.pointerIds[0]);
    const second = state.cameraPointers.get(drag.pointerIds[1]);
    if (!first || !second) return false;
    const distance = Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
    const zoom = clamp((drag.startZoom * distance) / drag.startDistance, COURSE_CAMERA.min, COURSE_CAMERA.max);
    const midpoint = {
      x: (first.clientX + second.clientX) / 2,
      y: (first.clientY + second.clientY) / 2,
    };
    const rect = drag.target.getBoundingClientRect();
    const fractionX = (midpoint.x - rect.left) / Math.max(1, rect.width);
    const fractionY = (midpoint.y - rect.top) / Math.max(1, rect.height);
    const home = demoHome();
    const width = home.width / zoom;
    const height = home.height / zoom;
    const camera = demoCamera();
    camera.zoom = zoom;
    camera.center = {
      x: drag.anchor.x + (0.5 - fractionX) * width,
      y: drag.anchor.y + (0.5 - fractionY) * height,
    };
    camera.panned = true;
    applyDemoCamera(drag.target);
    return true;
  }

  function handleDemoCameraPointerDown(svg, event) {
    if (!dialog.open || !chapterSupportsCamera() || event.target.closest?.("[data-course-point-index]")) return;
    if (event.pointerType !== "touch" && event.button !== 0 && event.button !== 1) return;
    if (state.drag?.kind === "point") return;
    if (event.pointerType !== "touch") {
      if (state.drag || state.cameraPointers.size) return;
      event.preventDefault();
      stopAnimation();
      beginDemoPan(svg, event);
      return;
    }
    if (
      state.cameraPointers.has(event.pointerId) ||
      state.cameraPointers.size >= 2 ||
      (state.drag?.kind === "pan" && state.drag.pointerType !== "touch") ||
      (state.drag && !["pan", "pinch"].includes(state.drag.kind)) ||
      Array.from(state.cameraPointers.values()).some((pointer) => pointer.target !== svg)
    )
      return;
    event.preventDefault();
    stopAnimation();
    const pointer = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      target: svg,
    };
    state.cameraPointers.set(event.pointerId, pointer);
    try {
      svg.setPointerCapture?.(event.pointerId);
    } catch (_error) {
      /* capture optionnelle */
    }
    if (state.cameraPointers.size === 1) beginDemoPan(svg, event);
    else beginDemoPinch(svg);
  }

  function bindDemoCameraGestures(svg = demoSvg()) {
    if (!svg || !chapterSupportsCamera() || svg.dataset.courseCameraGestures === "true") return;
    svg.dataset.courseCameraGestures = "true";
    svg.addEventListener("pointerdown", (event) => handleDemoCameraPointerDown(svg, event));
  }

  function applyMirrorLab(item, movedIndex) {
    if (movedIndex === 2) return;
    if (movedIndex === 1) item.right = applyMirrorOpposite(item.anchor, item.left, item.right, item.kind) || item.right;
    if (movedIndex === 3) item.left = applyMirrorOpposite(item.anchor, item.right, item.left, item.kind) || item.left;
  }

  function applyManipulateMode() {
    const active = Boolean(state.progress.manipulateOnly);
    dialog.dataset.courseMode = active ? "manipulate" : "study";
    const button = elements.manipulateButton;
    if (!button) return;
    button.setAttribute("aria-pressed", String(active));
    button.textContent = active ? "Théorie" : "Manipuler";
    button.setAttribute(
      "aria-label",
      active ? "Réafficher la théorie et le quiz" : "Masquer la théorie et le quiz pour manipuler la démonstration",
    );
  }

  function setManipulateOnly(enabled) {
    state.progress.manipulateOnly = Boolean(enabled);
    writeProgress();
    applyManipulateMode();
    return state.progress.manipulateOnly;
  }

  function chapter() {
    return CHAPTER_BY_ID.get(state.chapterId);
  }

  function completedCount() {
    return CHAPTER_ORDER.filter((id) => Boolean(state.progress.completed[id])).length;
  }

  function badge(text, tone = "neutral") {
    return `<span class="course-stage-badge" data-tone="${tone}">${escapeHtml(text)}</span>`;
  }

  function gridDefs(id) {
    return `<defs><pattern id="${id}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" class="course-grid-line"></path></pattern><marker id="${id}-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8Z" class="course-arrow-head"></path></marker></defs><rect width="${VIEWBOX.width}" height="${VIEWBOX.height}" fill="url(#${id})" class="course-svg-background"></rect>`;
  }

  function pointMarkup(point, index, options = {}) {
    const className = options.className || "course-control-point";
    const label = options.label ?? `P${index}`;
    const draggable = options.draggable !== false;
    const selected = draggable && state.selectedPointIndex === index;
    return `<g class="course-point-group${draggable ? " is-draggable" : ""}${selected ? " is-selected" : ""}"${draggable ? ` data-course-point-index="${index}" tabindex="0" role="slider" aria-label="${escapeHtml(`Point ${label}`)}" aria-valuemin="18" aria-valuemax="${VIEWBOX.width - 18}" aria-valuenow="${Math.round(point.x)}" aria-valuetext="${escapeHtml(`${Math.round(point.x)}, ${Math.round(point.y)}`)}"` : ""}><circle cx="${point.x}" cy="${point.y}" r="${options.radius || 7}" class="${className}"></circle><text x="${point.x + 12}" y="${point.y - 12}" class="course-point-label" aria-hidden="true">${escapeHtml(label)}</text></g>`;
  }

  function pathForDegree(points, degree) {
    if (degree === 1) return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
    if (degree === 2)
      return `M ${points[0].x} ${points[0].y} Q ${points[1].x} ${points[1].y} ${points[2].x} ${points[2].y}`;
    return `M ${points[0].x} ${points[0].y} C ${points[1].x} ${points[1].y} ${points[2].x} ${points[2].y} ${points[3].x} ${points[3].y}`;
  }

  function activePointsForDegree(item) {
    const count = item.degree + 1;
    if (item.points.length === count) return item.points;
    const presets = {
      1: [
        { x: 120, y: 390 },
        { x: 700, y: 125 },
      ],
      2: [
        { x: 100, y: 390 },
        { x: 410, y: 55 },
        { x: 720, y: 390 },
      ],
      3: defaultCubicPoints(),
    };
    item.points = presets[item.degree].map((point) => ({ ...point }));
    return item.points;
  }

  function setStageToolbar(...items) {
    const camera = chapterSupportsCamera()
      ? `<div class="course-camera-tools" role="group" aria-label="Vue de la démonstration"><button type="button" data-course-zoom="out" aria-label="Réduire la vue">−</button><span data-course-zoom-readout>100 %</span><button type="button" data-course-zoom="in" aria-label="Agrandir la vue">+</button><button type="button" data-course-zoom-fit aria-label="Recadrer la démonstration">Recadrer</button></div>`
      : "";
    elements.stageToolbar.innerHTML = `${items.join("")}${camera}`;
    elements.stageToolbar
      .querySelector("[data-course-zoom='out']")
      ?.addEventListener("click", () => setDemoZoom(demoCamera().zoom / COURSE_CAMERA.step));
    elements.stageToolbar
      .querySelector("[data-course-zoom='in']")
      ?.addEventListener("click", () => setDemoZoom(demoCamera().zoom * COURSE_CAMERA.step));
    elements.stageToolbar.querySelector("[data-course-zoom-fit]")?.addEventListener("click", () => resetDemoView());
    const svg = demoSvg();
    bindDemoCameraGestures(svg);
    applyDemoCamera(svg);
  }

  function setControls(html) {
    elements.controls.innerHTML = html;
  }

  function scheduleDemoRender(callback) {
    state.pendingDemoRender = callback;
    if (state.demoFrame) return;
    state.demoFrame = requestAnimationFrame(() => {
      state.demoFrame = 0;
      const pending = state.pendingDemoRender;
      state.pendingDemoRender = null;
      if (!pending) return;
      const focusIndex = state.pendingPointFocusIndex;
      state.pendingPointFocusIndex = null;
      const render = () => {
        pending();
        if (!Number.isInteger(focusIndex)) return;
        if (!dialog.open || state.selectedPointIndex !== focusIndex) return;
        const active = document.activeElement;
        if (active && active !== document.body && active !== dialog) return;
        elements.stage.querySelector(`[data-course-point-index="${focusIndex}"]`)?.focus?.({ preventScroll: true });
      };
      if (window.BezierPerf?.measure) window.BezierPerf.measure("course.interaction", render);
      else render();
    });
  }

  function cancelScheduledDemoRender() {
    if (state.demoFrame) cancelAnimationFrame(state.demoFrame);
    state.demoFrame = 0;
    state.pendingDemoRender = null;
    state.pendingPointFocusIndex = null;
  }

  function cancelCourseInteraction() {
    releaseCoursePointerCapture(state.drag?.target, state.drag?.pointerId);
    clearCameraPointers();
    elements.stage?.classList.remove("is-panning");
    state.drag = null;
    cancelScheduledDemoRender();
  }

  function bindPointDrag(svg, update, readPoint) {
    if (!svg) return;
    svg.querySelectorAll("[data-course-point-index]").forEach((group) => {
      const selectPoint = () => {
        state.selectedPointIndex = Number(group.dataset.coursePointIndex);
        svg.querySelectorAll("[data-course-point-index]").forEach((candidate) => {
          candidate.classList.toggle("is-selected", candidate === group);
        });
      };
      group.addEventListener("focus", selectPoint);
      group.addEventListener("pointerdown", (event) => {
        if (state.drag && state.drag.pointerId !== event.pointerId) return;
        event.preventDefault();
        event.stopPropagation();
        stopAnimation();
        selectPoint();
        group.focus?.({ preventScroll: true });
        try {
          group.setPointerCapture(event.pointerId);
        } catch (_error) {
          /* capture optionnelle */
        }
        const rect = svg.getBoundingClientRect();
        const viewBox = svg.viewBox?.baseVal;
        const home = demoHome();
        const view = {
          x: viewBox?.x || 0,
          y: viewBox?.y || 0,
          width: viewBox?.width || home.width,
          height: viewBox?.height || home.height,
        };
        const pointer = pointerToView(event, rect, view, home);
        const current = readPoint?.(state.selectedPointIndex);
        state.drag = {
          kind: "point",
          pointerId: event.pointerId,
          target: group,
          index: state.selectedPointIndex,
          rect,
          home,
          view,
          // Le clic peut commencer sur le bord du gros point. Garder cette
          // distance évite que son centre « saute » sous le pointeur au 1er move.
          grabOffset: current ? { x: current.x - pointer.x, y: current.y - pointer.y } : { x: 0, y: 0 },
          update,
        };
      });
      group.addEventListener("keydown", (event) => {
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
        const pointIndex = Number(group.dataset.coursePointIndex);
        const current = readPoint?.(pointIndex);
        if (!current || !Number.isFinite(current.x) || !Number.isFinite(current.y)) return;
        event.preventDefault();
        event.stopPropagation();
        selectPoint();
        const home = demoHome();
        const step = event.shiftKey ? 10 : 1;
        const next = {
          x: clamp(
            current.x + (event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0),
            18,
            home.width - 18,
          ),
          y: clamp(
            current.y + (event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0),
            18,
            home.height - 18,
          ),
        };
        group.setAttribute("aria-valuenow", String(Math.round(next.x)));
        group.setAttribute("aria-valuetext", `${Math.round(next.x)}, ${Math.round(next.y)}`);
        state.pendingPointFocusIndex = state.selectedPointIndex;
        update(pointIndex, next, event);
      });
    });
    applyDemoCamera(svg);
  }

  function pointerToView(event, rect, view = VIEWBOX, home = VIEWBOX, offset = { x: 0, y: 0 }) {
    const originX = Number.isFinite(view.x) ? view.x : 0;
    const originY = Number.isFinite(view.y) ? view.y : 0;
    const width = view.width || home.width || VIEWBOX.width;
    const height = view.height || home.height || VIEWBOX.height;
    return {
      x: clamp(
        originX + ((event.clientX - rect.left) / Math.max(1, rect.width)) * width + offset.x,
        18,
        (home.width || VIEWBOX.width) - 18,
      ),
      y: clamp(
        originY + ((event.clientY - rect.top) / Math.max(1, rect.height)) * height + offset.y,
        18,
        (home.height || VIEWBOX.height) - 18,
      ),
    };
  }

  function renderAnatomy({ controls = true } = {}) {
    const item = lab();
    const points = activePointsForDegree(item);
    const elevated = item.degree === 2 && Boolean(item.elevated);
    const cubic = elevated ? elevateQuadraticToCubic(points) : null;
    const path = pathForDegree(points, item.degree);
    const hull = pointsToPath(points);
    const sampledPoint =
      item.degree === 1
        ? lerpPoint(points[0], points[1], 0.5)
        : item.degree === 2
          ? quadraticPoint(points, 0.5)
          : cubicPoint(points, 0.5);
    const elevatedMarkup = elevated
      ? `<path d="${pathForDegree(cubic, 3)}" class="course-main-curve is-overlay is-cubic is-primary" data-course-elevate="cubic"></path><path d="${pointsToPath(cubic)}" class="course-control-polygon is-elevated"></path>${cubic
          .slice(1, 3)
          .map((point, index) =>
            pointMarkup(point, 10 + index, {
              className: "course-handle-point",
              label: `P${index + 1}′`,
              draggable: false,
            }),
          )
          .join("")}`
      : "";
    const curveMarkup = elevated
      ? `<path d="${path}" class="course-main-curve is-overlay is-quadratic" data-course-elevate="quadratic"></path>${elevatedMarkup}`
      : `<path d="${path}" class="course-main-curve"></path>`;
    elements.stage.innerHTML = `<svg class="course-demo-svg" role="application" aria-label="Courbe de Bézier manipulable" viewBox="0 0 ${VIEWBOX.width} ${VIEWBOX.height}">${gridDefs("course-anatomy-grid")}${item.showHull ? `<path d="${hull}" class="course-control-polygon"></path>` : ""}${curveMarkup}<circle cx="${sampledPoint.x}" cy="${sampledPoint.y}" r="5" class="course-evaluated-point"></circle>${points.map((point, index) => pointMarkup(point, index, { className: index === 0 || index === points.length - 1 ? "course-anchor-point" : "course-handle-point" })).join("")}</svg>`;
    const deviation = elevated ? elevationDeviation(points) : 0;
    setStageToolbar(
      badge(`Degré ${item.degree}`, "accent"),
      badge(elevated ? "Q + cubique élevée" : `${points.length} points de contrôle`),
      badge(elevated ? "Courbe inchangée" : "t = 0,5", "success"),
    );
    const svg = elements.stage.querySelector("svg");
    bindPointDrag(
      svg,
      (index, point) => {
        item.points[index] = point;
        scheduleDemoRender(() => renderAnatomy({ controls: false }));
      },
      (index) => item.points[index],
    );
    if (!controls) return;
    const elevateControl =
      item.degree === 2
        ? `<button class="button ${elevated ? "button-quiet" : "button-secondary"}" data-course-elevate-quadratic type="button">${elevated ? "Retirer l’élévation" : "Élever en cubique"}</button>`
        : "";
    const elevateNote =
      item.degree === 2
        ? `<p class="course-control-note" data-course-elevate-note="${elevated ? "true" : "false"}">${elevated ? `La cubique élevée superpose la quadratique. Écart max ${deviation.toExponential(1)} — la courbe est inchangée.` : "Élever en cubique réécrit Q en C sans changer la silhouette. Ce n’est pas une approximation."}</p>`
        : "";
    setControls(
      `<div class="course-control-stack"><div class="course-control-row"><div class="course-control-block"><span>Degré de la courbe</span><div class="course-segmented" role="radiogroup" aria-label="Degré"><button data-course-degree="1" aria-checked="${item.degree === 1}" class="${item.degree === 1 ? "is-active" : ""}" role="radio" type="button">1 · ligne</button><button data-course-degree="2" aria-checked="${item.degree === 2}" class="${item.degree === 2 ? "is-active" : ""}" role="radio" type="button">2 · quadratique</button><button data-course-degree="3" aria-checked="${item.degree === 3}" class="${item.degree === 3 ? "is-active" : ""}" role="radio" type="button">3 · cubique</button></div></div><label class="course-check"><input type="checkbox" id="course-anatomy-hull" ${item.showHull ? "checked" : ""}/><span>Afficher le polygone de contrôle</span></label>${elevateControl}</div>${elevateNote}</div>`,
    );
    elements.controls.querySelectorAll("[data-course-degree]").forEach((button) =>
      button.addEventListener("click", () => {
        item.degree = Number(button.dataset.courseDegree);
        item.points = [];
        item.elevated = false;
        renderDemo();
      }),
    );
    elements.controls.querySelector("#course-anatomy-hull")?.addEventListener("change", (event) => {
      item.showHull = event.currentTarget.checked;
      scheduleDemoRender(() => renderAnatomy({ controls: false }));
    });
    elements.controls.querySelector("[data-course-elevate-quadratic]")?.addEventListener("click", () => {
      item.elevated = !item.elevated;
      renderAnatomy();
    });
  }

  function stopAnimation() {
    if (state.animationFrame) cancelAnimationFrame(state.animationFrame);
    cancelScheduledDemoRender();
    state.animationFrame = 0;
    state.animationChapter = null;
    CHAPTER_ORDER.forEach((id) => {
      if (state.labs[id] && "playing" in state.labs[id]) state.labs[id].playing = false;
    });
  }

  function startAnimation(chapterId) {
    stopAnimation();
    const item = lab(chapterId);
    item.playing = true;
    state.animationChapter = chapterId;
    state.animationRenderedAt = 0;
    state.animationStartedAt = performance.now() - (chapterId === "casteljau" ? item.t : item.phase) * 4800;
    function frame(now) {
      if (!dialog.open || state.chapterId !== chapterId || !item.playing) {
        stopAnimation();
        return;
      }
      const fraction = ((now - state.animationStartedAt) % 4800) / 4800;
      if (chapterId === "casteljau") item.t = fraction;
      else item.phase = fraction;
      const minimumInterval = window.BezierPerf?.quality?.() === "economy" ? 32 : 14;
      if (now - state.animationRenderedAt >= minimumInterval) {
        state.animationRenderedAt = now;
        const renderFrame = () => {
          if (chapterId === "casteljau") renderCasteljau({ controls: false });
          else renderParameter({ controls: false });
        };
        if (window.BezierPerf?.measure) window.BezierPerf.measure("course.animation", renderFrame);
        else renderFrame();
        const range = elements.controls.querySelector("input[type=range]");
        const output = elements.controls.querySelector("output");
        if (range) range.value = String(fraction);
        if (output) output.textContent = `${Math.round(fraction * 100)} %`;
      }
      state.animationFrame = requestAnimationFrame(frame);
    }
    const playButton = elements.controls.querySelector(".course-play-button");
    if (playButton) playButton.textContent = "Pause";
    state.animationFrame = requestAnimationFrame(frame);
  }

  function renderCasteljau({ controls = true } = {}) {
    const item = lab();
    const levels = deCasteljauLevels(item.points, item.t);
    const curve = pathForDegree(item.points, 3);
    const leftSplit = splitCubic(item.points, item.t).left;
    const rightSplit = splitCubic(item.points, item.t).right;
    const point = levels[3][0];
    const levelMarkup = [
      `<path d="${pointsToPath(levels[0])}" class="course-casteljau-line is-level-0"></path>`,
      `<path d="${pointsToPath(levels[1])}" class="course-casteljau-line is-level-1"></path>`,
      `<path d="${pointsToPath(levels[2])}" class="course-casteljau-line is-level-2"></path>`,
    ].join("");
    const helperPoints = levels
      .slice(1, 3)
      .flat()
      .map(
        (candidate, index) =>
          `<circle cx="${candidate.x}" cy="${candidate.y}" r="4" class="course-casteljau-point is-helper-${index < 3 ? 1 : 2}"></circle>`,
      )
      .join("");
    const insertedHandles = item.inserted
      ? `${pointMarkup(leftSplit[1], 4, { className: "course-handle-point", label: "L1", draggable: false })}${pointMarkup(leftSplit[2], 5, { className: "course-handle-point", label: "L2", draggable: false })}${pointMarkup(rightSplit[1], 6, { className: "course-handle-point", label: "R1", draggable: false })}${pointMarkup(rightSplit[2], 7, { className: "course-handle-point", label: "R2", draggable: false })}`
      : "";
    const junctionClass = item.inserted ? "course-anchor-point is-inserted-node" : "course-evaluated-point";
    elements.stage.innerHTML = `<svg class="course-demo-svg" role="application" aria-label="Algorithme de De Casteljau" viewBox="0 0 ${VIEWBOX.width} ${VIEWBOX.height}">${gridDefs("course-casteljau-grid")}<path d="${curve}" class="course-main-curve is-muted"></path><path d="${pathForDegree(leftSplit, 3)}" class="course-main-curve is-left-split"></path><path d="${pathForDegree(rightSplit, 3)}" class="course-main-curve is-right-split"></path>${item.inserted ? "" : levelMarkup}${item.inserted ? "" : helperPoints}<circle cx="${point.x}" cy="${point.y}" r="${item.inserted ? 8 : 7}" class="${junctionClass}"></circle>${item.points.map((candidate, index) => pointMarkup(candidate, index, { className: index === 0 || index === 3 ? "course-anchor-point" : "course-handle-point" })).join("")}${insertedHandles}<text x="${point.x + 14}" y="${point.y - 12}" class="course-point-label is-evaluated">${item.inserted ? "N" : `B(${item.t.toFixed(2)})`}</text></svg>`;
    const deviation = splitDeviation(item.points, item.t);
    setStageToolbar(
      badge(`t = ${item.t.toFixed(2)}`, "accent"),
      badge(item.inserted ? "Nœud inséré" : "3 interpolations"),
      badge(item.inserted ? "Courbe inchangée" : "Subdivision exacte", "success"),
    );
    const svg = elements.stage.querySelector("svg");
    bindPointDrag(
      svg,
      (index, nextPoint) => {
        item.points[index] = nextPoint;
        scheduleDemoRender(() => renderCasteljau({ controls: false }));
      },
      (index) => item.points[index],
    );
    if (!controls) return;
    setControls(
      `<div class="course-control-stack"><div class="course-control-row"><label class="course-range-control"><span>Paramètre t <output>${Math.round(item.t * 100)} %</output></span><input type="range" min="0" max="1" step="0.001" value="${item.t}"/></label><button class="button button-secondary course-play-button" type="button">${item.playing ? "Pause" : "Animer"}</button><button class="button ${item.inserted ? "button-quiet" : "button-secondary"}" data-course-insert-node type="button">${item.inserted ? "Retirer le nœud" : "Insérer le nœud"}</button><button class="button button-quiet course-reset-demo" type="button">Réinitialiser</button></div><p class="course-control-note" data-course-insert-note="${item.inserted ? "true" : "false"}">${item.inserted ? `B(t) est devenu un nœud. Écart max ${deviation.toExponential(1)} — la courbe est inchangée.` : "Insérer le nœud place B(t) sur le chemin sans modifier la silhouette. C’est le même geste que le clic sur le trait dans l’éditeur."}</p></div>`,
    );
    const range = elements.controls.querySelector("input[type=range]");
    range?.addEventListener("input", (event) => {
      stopAnimation();
      item.t = Number(event.currentTarget.value);
      elements.controls.querySelector("output").textContent = `${Math.round(item.t * 100)} %`;
      scheduleDemoRender(() => renderCasteljau({ controls: false }));
    });
    elements.controls.querySelector(".course-play-button")?.addEventListener("click", () => {
      if (item.playing) {
        stopAnimation();
        renderCasteljau();
      } else startAnimation("casteljau");
    });
    elements.controls.querySelector("[data-course-insert-node]")?.addEventListener("click", () => {
      stopAnimation();
      item.inserted = !item.inserted;
      renderCasteljau();
    });
    elements.controls.querySelector(".course-reset-demo")?.addEventListener("click", () => {
      stopAnimation();
      state.labs.casteljau = createDefaultLab("casteljau");
      renderDemo();
    });
  }

  function renderParameter({ controls = true } = {}) {
    const item = lab();
    const motion = parameterMotionCache(item, 360);
    const lookup = motion.lookup;
    const tPoint = cubicPoint(item.points, item.phase);
    const distancePoint = pointAtArcFraction(item.points, item.phase, lookup);
    const distanceAtT = arcFractionAtT(item.points, item.phase, lookup);
    const derivative = cubicDerivative(item.points, item.phase);
    const derivativeLength = Math.max(1e-9, Math.hypot(derivative.x, derivative.y));
    const tangentEnd = {
      x: tPoint.x + (derivative.x / derivativeLength) * 72,
      y: tPoint.y + (derivative.y / derivativeLength) * 72,
    };
    const curve = pathForDegree(item.points, 3);
    const speedSamples = motion.speedSamples;
    const maxSpeed = motion.maxSpeed;
    const speedPoints = speedSamples.map((speed, index) => ({
      x: 70 + (index / 80) * 680,
      y: 485 - (speed / maxSpeed) * 62,
    }));
    const speedCursor = {
      x: 70 + item.phase * 680,
      y: 485 - (speedSamples[Math.round(item.phase * 80)] / maxSpeed) * 62,
    };
    elements.stage.innerHTML = `<svg class="course-demo-svg" role="application" aria-label="Comparaison paramètre et longueur d’arc" viewBox="0 0 ${VIEWBOX.width} ${VIEWBOX.height}">${gridDefs("course-parameter-grid")}<path d="${pointsToPath(item.points)}" class="course-control-polygon"></path><path d="${curve}" class="course-main-curve"></path>${item.showTangent ? `<path d="M ${tPoint.x} ${tPoint.y} L ${tangentEnd.x} ${tangentEnd.y}" class="course-tangent-vector" marker-end="url(#course-parameter-grid-arrow)"></path>` : ""}<circle cx="${tPoint.x}" cy="${tPoint.y}" r="8" class="course-time-point"></circle><circle cx="${distancePoint.point.x}" cy="${distancePoint.point.y}" r="7" class="course-distance-point"></circle>${item.points.map((candidate, index) => pointMarkup(candidate, index, { className: index === 0 || index === 3 ? "course-anchor-point" : "course-handle-point" })).join("")}<g class="course-speed-chart"><path d="M70 485H750M70 423V485" class="course-chart-axis"></path><path d="${pointsToPath(speedPoints)}" class="course-speed-line"></path><circle cx="${speedCursor.x}" cy="${speedCursor.y}" r="4" class="course-speed-cursor"></circle><text x="70" y="414" class="course-chart-label">‖B′(t)‖</text><text x="744" y="503" class="course-chart-label">t</text></g></svg>`;
    setStageToolbar(
      badge(`Horloge ${Math.round(item.phase * 100)} %`, "accent"),
      badge(`t uniforme : ${Math.round(distanceAtT * 100)} % de distance`),
      badge(`distance uniforme : t ≈ ${distancePoint.t.toFixed(2)}`, "success"),
    );
    const svg = elements.stage.querySelector("svg");
    bindPointDrag(
      svg,
      (index, nextPoint) => {
        item.points[index] = nextPoint;
        scheduleDemoRender(() => renderParameter({ controls: false }));
      },
      (index) => item.points[index],
    );
    if (!controls) return;
    setControls(
      `<div class="course-control-row"><label class="course-range-control"><span>Temps de l’animation <output>${Math.round(item.phase * 100)} %</output></span><input type="range" min="0" max="1" step="0.001" value="${item.phase}"/></label><button class="button button-secondary course-play-button" type="button">${item.playing ? "Pause" : "Animer"}</button><label class="course-check"><input type="checkbox" id="course-tangent-toggle" ${item.showTangent ? "checked" : ""}/><span>Afficher la tangente</span></label></div>`,
    );
    const range = elements.controls.querySelector("input[type=range]");
    range?.addEventListener("input", (event) => {
      stopAnimation();
      item.phase = Number(event.currentTarget.value);
      elements.controls.querySelector("output").textContent = `${Math.round(item.phase * 100)} %`;
      scheduleDemoRender(() => renderParameter({ controls: false }));
    });
    elements.controls.querySelector(".course-play-button")?.addEventListener("click", () => {
      if (item.playing) {
        stopAnimation();
        renderParameter();
      } else startAnimation("parameter");
    });
    elements.controls.querySelector("#course-tangent-toggle")?.addEventListener("change", (event) => {
      item.showTangent = event.currentTarget.checked;
      scheduleDemoRender(() => renderParameter({ controls: false }));
    });
  }

  function drawRasterCurve(canvas) {
    const context = canvas.getContext("2d");
    if (!context) return;
    const styles = getComputedStyle(document.documentElement);
    const background = styles.getPropertyValue("--stage").trim() || "#1b212b";
    const grid = styles.getPropertyValue("--stage-grid").trim() || "#414957";
    const pathColor = styles.getPropertyValue("--path").trim() || "#8baaff";
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = grid;
    context.lineWidth = 0.5;
    for (let x = 0; x <= 160; x += 16) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, 120);
      context.stroke();
    }
    for (let y = 0; y <= 120; y += 16) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(160, y);
      context.stroke();
    }
    context.strokeStyle = pathColor;
    context.lineWidth = 3;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(15, 94);
    context.bezierCurveTo(42, 10, 116, 16, 145, 92);
    context.stroke();
  }

  function renderZoom({ controls = true } = {}) {
    const item = lab();
    const zoom = 2 ** item.zoomExponent;
    const sourcePoints = [
      { x: 15, y: 94 },
      { x: 42, y: 10 },
      { x: 116, y: 16 },
      { x: 145, y: 92 },
    ];
    const objectTolerance = item.tolerance / zoom;
    const flattened = flattenCubic(sourcePoints, objectTolerance, 20);
    const center = cubicPoint(sourcePoints, 0.5);
    const viewWidth = 160 / zoom;
    const viewHeight = 120 / zoom;
    const vectorViewBox = `${center.x - viewWidth / 2} ${center.y - viewHeight / 2} ${viewWidth} ${viewHeight}`;
    const polyline = pointsToPath(flattened);
    elements.stage.innerHTML = `<div class="course-zoom-demo"><article class="course-zoom-pane"><header><div><span>Vectoriel recalculé</span><strong>4 contrôles</strong></div><span class="course-pane-status is-good">net</span></header><div class="course-zoom-viewport"><svg aria-label="Courbe vectorielle zoomée" viewBox="${vectorViewBox}" preserveAspectRatio="xMidYMid meet"><rect x="0" y="0" width="160" height="120" class="course-zoom-svg-bg"></rect><path d="M 15 94 C 42 10 116 16 145 92" class="course-zoom-vector-path"></path>${item.showSegments ? `<path d="${polyline}" class="course-zoom-polyline"></path>${flattened.map((point) => `<circle cx="${point.x}" cy="${point.y}" r="${Math.max(0.08, 1.5 / zoom)}" class="course-zoom-segment-point"></circle>`).join("")}` : ""}</svg></div><footer>${flattened.length - 1} segments à cette tolérance</footer></article><article class="course-zoom-pane"><header><div><span>Bitmap agrandi</span><strong>160 × 120 px fixes</strong></div><span class="course-pane-status is-warning">pixels</span></header><div class="course-zoom-viewport is-raster"><canvas id="course-raster-canvas" width="160" height="120" style="width:${160 * zoom}px;height:${120 * zoom}px;left:calc(50% - ${center.x * zoom}px);top:calc(50% - ${center.y * zoom}px)"></canvas></div><footer>Les pixels sources sont seulement agrandis</footer></article></div><div class="course-zoom-truth"><strong>« Zoom infini » est un raccourci.</strong><span>La géométrie est indépendante de la résolution ; l’évaluation et le rendu ont toujours des limites numériques et matérielles.</span></div>`;
    setStageToolbar(
      badge(`Zoom ×${zoom >= 16 ? Math.round(zoom) : zoom.toFixed(1)}`, "accent"),
      badge(`Tolérance ${item.tolerance.toFixed(2)} px`),
      badge(`${flattened.length - 1} segments adaptatifs`, "success"),
    );
    requestAnimationFrame(() => {
      const canvas = elements.stage.querySelector("#course-raster-canvas");
      if (canvas) drawRasterCurve(canvas);
    });
    if (!controls) return;
    setControls(
      `<div class="course-control-row"><label class="course-range-control"><span>Zoom <output>×${zoom >= 16 ? Math.round(zoom) : zoom.toFixed(1)}</output></span><input id="course-zoom-range" type="range" min="0" max="9" step="0.25" value="${item.zoomExponent}"/></label><label class="course-range-control is-short"><span>Tolérance écran <output>${item.tolerance.toFixed(2)} px</output></span><input id="course-tolerance-range" type="range" min="0.15" max="4" step="0.05" value="${item.tolerance}"/></label><label class="course-check"><input type="checkbox" id="course-segments-toggle" ${item.showSegments ? "checked" : ""}/><span>Voir la tessellation</span></label></div>`,
    );
    elements.controls.querySelector("#course-zoom-range")?.addEventListener("input", (event) => {
      item.zoomExponent = Number(event.currentTarget.value);
      const nextZoom = 2 ** item.zoomExponent;
      event.currentTarget
        .closest("label")
        .querySelector("output").textContent = `×${nextZoom >= 16 ? Math.round(nextZoom) : nextZoom.toFixed(1)}`;
      scheduleDemoRender(() => renderZoom({ controls: false }));
    });
    elements.controls.querySelector("#course-tolerance-range")?.addEventListener("input", (event) => {
      item.tolerance = Number(event.currentTarget.value);
      event.currentTarget.closest("label").querySelector("output").textContent = `${item.tolerance.toFixed(2)} px`;
      scheduleDemoRender(() => renderZoom({ controls: false }));
    });
    elements.controls.querySelector("#course-segments-toggle")?.addEventListener("change", (event) => {
      item.showSegments = event.currentTarget.checked;
      scheduleDemoRender(() => renderZoom({ controls: false }));
    });
  }

  function svgPathData(item) {
    const [p0, p1, p2, p3] = item.points;
    const command = item.command;
    if (command === "compound") {
      return "M 120 90 H 700 V 430 H 120 Z M 300 185 C 300 115 520 115 520 185 V 335 C 520 405 300 405 300 335 Z";
    }
    let data = `M ${Math.round(p0.x)} ${Math.round(p0.y)}`;
    if (item.relative) {
      if (command === "L") data += ` l ${Math.round(p3.x - p0.x)} ${Math.round(p3.y - p0.y)}`;
      if (command === "Q")
        data += ` q ${Math.round(p1.x - p0.x)} ${Math.round(p1.y - p0.y)} ${Math.round(p3.x - p0.x)} ${Math.round(p3.y - p0.y)}`;
      if (command === "C")
        data += ` c ${Math.round(p1.x - p0.x)} ${Math.round(p1.y - p0.y)} ${Math.round(p2.x - p0.x)} ${Math.round(p2.y - p0.y)} ${Math.round(p3.x - p0.x)} ${Math.round(p3.y - p0.y)}`;
      if (command === "A") data += ` a 310 210 0 0 1 ${Math.round(p3.x - p0.x)} ${Math.round(p3.y - p0.y)}`;
    } else {
      if (command === "L") data += ` L ${Math.round(p3.x)} ${Math.round(p3.y)}`;
      if (command === "Q") data += ` Q ${Math.round(p1.x)} ${Math.round(p1.y)} ${Math.round(p3.x)} ${Math.round(p3.y)}`;
      if (command === "C")
        data += ` C ${Math.round(p1.x)} ${Math.round(p1.y)} ${Math.round(p2.x)} ${Math.round(p2.y)} ${Math.round(p3.x)} ${Math.round(p3.y)}`;
      if (command === "A") data += ` A 310 210 0 0 1 ${Math.round(p3.x)} ${Math.round(p3.y)}`;
    }
    if (item.closed) data += " Z";
    return data;
  }

  function renderSvg({ controls = true } = {}) {
    const item = lab();
    const data = svgPathData(item);
    const visiblePointIndices =
      item.command === "L" || item.command === "A"
        ? [0, 3]
        : item.command === "Q"
          ? [0, 1, 3]
          : item.command === "C"
            ? [0, 1, 2, 3]
            : [];
    const controlPath =
      visiblePointIndices.length > 1 ? pointsToPath(visiblePointIndices.map((index) => item.points[index])) : "";
    const fillRule = item.command === "compound" ? "evenodd" : "nonzero";
    elements.stage.innerHTML = `<div class="course-svg-demo"><svg class="course-svg-command-canvas" role="application" aria-label="Commande SVG manipulable" viewBox="0 0 ${VIEWBOX.width} 440">${gridDefs("course-svg-grid")} ${controlPath ? `<path d="${controlPath}" class="course-control-polygon"></path>` : ""}<path d="${data}" class="course-main-curve course-svg-path" fill-rule="${fillRule}"></path>${visiblePointIndices.map((pointIndex) => pointMarkup(item.points[pointIndex], pointIndex, { className: pointIndex === 0 || pointIndex === 3 ? "course-anchor-point" : "course-handle-point" })).join("")}</svg><div class="course-svg-code"><span>Attribut <code>d</code></span><code>${escapeHtml(data)}</code></div></div>`;
    setStageToolbar(
      badge(item.command === "compound" ? "2 sous-chemins" : `M + ${item.command}`, "accent"),
      badge(item.relative && item.command !== "compound" ? "Coordonnées relatives" : "Coordonnées absolues"),
      badge(
        item.command === "compound" ? "evenodd" : item.closed ? "Fermé par Z" : "Ouvert",
        item.closed || item.command === "compound" ? "success" : "neutral",
      ),
    );
    const svg = elements.stage.querySelector("svg");
    if (svg && visiblePointIndices.length) {
      bindPointDrag(
        svg,
        (pointIndex, nextPoint) => {
          item.points[pointIndex] = { x: nextPoint.x, y: clamp(nextPoint.y, 18, 420) };
          scheduleDemoRender(() => renderSvg({ controls: false }));
        },
        (pointIndex) => item.points[pointIndex],
      );
    }
    if (!controls) return;
    setControls(
      `<div class="course-control-row"><div class="course-control-block"><span>Commande principale</span><div class="course-segmented is-scrollable" role="radiogroup">${["L", "Q", "C", "A", "compound"].map((command) => `<button data-svg-command="${command}" class="${item.command === command ? "is-active" : ""}" aria-checked="${item.command === command}" role="radio" type="button">${command === "compound" ? "Composé" : command}</button>`).join("")}</div></div><label class="course-check"><input id="course-svg-relative" type="checkbox" ${item.relative ? "checked" : ""} ${item.command === "compound" ? "disabled" : ""}/><span>Relatif</span></label><label class="course-check"><input id="course-svg-close" type="checkbox" ${item.closed || item.command === "compound" ? "checked" : ""} ${item.command === "compound" ? "disabled" : ""}/><span>Fermer avec Z</span></label></div>`,
    );
    elements.controls.querySelectorAll("[data-svg-command]").forEach((button) =>
      button.addEventListener("click", () => {
        item.command = button.dataset.svgCommand;
        if (item.command === "compound") item.closed = true;
        renderDemo();
      }),
    );
    elements.controls.querySelector("#course-svg-relative")?.addEventListener("change", (event) => {
      item.relative = event.currentTarget.checked;
      scheduleDemoRender(() => renderSvg({ controls: false }));
    });
    elements.controls.querySelector("#course-svg-close")?.addEventListener("change", (event) => {
      item.closed = event.currentTarget.checked;
      scheduleDemoRender(() => renderSvg({ controls: false }));
    });
  }

  function paintPaths(item) {
    const outer = "M 150 95 H 670 V 425 H 150 Z";
    const inner = item.direction === "same" ? "M 285 185 H 535 V 335 H 285 Z" : "M 285 185 V 335 H 535 V 185 Z";
    return { outer, inner, combined: `${outer} ${inner}` };
  }

  function renderPaint({ controls = true } = {}) {
    const item = lab();
    const paths = paintPaths(item);
    const hole = paintHoleVisible(item.rule, item.direction);
    const layers = [
      item.showFill ? "fill" : null,
      item.showStroke ? "contour" : null,
      item.showPath ? "chemin" : null,
    ].filter(Boolean);
    const fillMarkup = item.showFill
      ? `<path d="${paths.combined}" class="course-paint-fill" fill-rule="${item.rule}" data-course-paint-layer="fill"></path>`
      : "";
    const strokeMarkup = item.showStroke
      ? `<path d="${paths.combined}" class="course-paint-stroke" stroke-width="${item.strokeWidth}" data-course-paint-layer="stroke"></path>`
      : "";
    const pathMarkup = item.showPath
      ? `<path d="${paths.outer}" class="course-paint-path" data-course-paint-layer="path"></path><path d="${paths.inner}" class="course-paint-path is-inner" data-course-paint-layer="path"></path>`
      : "";
    elements.stage.innerHTML = `<svg class="course-demo-svg" role="img" aria-label="Trois couches : chemin, contour et remplissage" viewBox="0 0 ${VIEWBOX.width} ${VIEWBOX.height}">${gridDefs("course-paint-grid")}${fillMarkup}${strokeMarkup}${pathMarkup}<text x="410" y="72" class="course-paint-caption" text-anchor="middle">${hole ? "Le centre est un trou de fill" : "Le centre reste rempli"}</text><text x="410" y="268" class="course-paint-center" text-anchor="middle" data-course-paint-hole="${hole}">${hole ? "VIDE" : "PLEIN"}</text></svg>`;
    setStageToolbar(
      badge(layers.length ? layers.join(" · ") : "Aucune couche", layers.length ? "accent" : "neutral"),
      badge(item.rule),
      badge(item.direction === "opposite" ? "Sens opposés" : "Même sens", hole ? "success" : "neutral"),
    );
    if (!controls) return;
    setControls(
      `<div class="course-control-row"><label class="course-check"><input id="course-paint-path" type="checkbox" ${item.showPath ? "checked" : ""}/><span>Chemin</span></label><label class="course-check"><input id="course-paint-stroke" type="checkbox" ${item.showStroke ? "checked" : ""}/><span>Contour</span></label><label class="course-check"><input id="course-paint-fill" type="checkbox" ${item.showFill ? "checked" : ""}/><span>Remplissage</span></label><div class="course-control-block"><span>Règle</span><div class="course-segmented" role="radiogroup">${[
        ["nonzero", "nonzero"],
        ["evenodd", "evenodd"],
      ]
        .map(
          ([id, label]) =>
            `<button data-paint-rule="${id}" class="${item.rule === id ? "is-active" : ""}" aria-checked="${item.rule === id}" role="radio" type="button">${label}</button>`,
        )
        .join(
          "",
        )}</div></div><div class="course-control-block"><span>Sens intérieur</span><div class="course-segmented" role="radiogroup">${[
        ["opposite", "Opposé"],
        ["same", "Même"],
      ]
        .map(
          ([id, label]) =>
            `<button data-paint-direction="${id}" class="${item.direction === id ? "is-active" : ""}" aria-checked="${item.direction === id}" role="radio" type="button">${label}</button>`,
        )
        .join(
          "",
        )}</div></div><label class="course-range-control is-short"><span>Épaisseur <output>${item.strokeWidth} px</output></span><input id="course-paint-width" type="range" min="8" max="56" step="2" value="${item.strokeWidth}"/></label></div>`,
    );
    elements.controls.querySelector("#course-paint-path")?.addEventListener("change", (event) => {
      item.showPath = event.currentTarget.checked;
      scheduleDemoRender(() => renderPaint({ controls: false }));
    });
    elements.controls.querySelector("#course-paint-stroke")?.addEventListener("change", (event) => {
      item.showStroke = event.currentTarget.checked;
      scheduleDemoRender(() => renderPaint({ controls: false }));
    });
    elements.controls.querySelector("#course-paint-fill")?.addEventListener("change", (event) => {
      item.showFill = event.currentTarget.checked;
      scheduleDemoRender(() => renderPaint({ controls: false }));
    });
    elements.controls.querySelectorAll("[data-paint-rule]").forEach((button) =>
      button.addEventListener("click", () => {
        item.rule = button.dataset.paintRule;
        renderDemo();
      }),
    );
    elements.controls.querySelectorAll("[data-paint-direction]").forEach((button) =>
      button.addEventListener("click", () => {
        item.direction = button.dataset.paintDirection;
        renderDemo();
      }),
    );
    elements.controls.querySelector("#course-paint-width")?.addEventListener("input", (event) => {
      item.strokeWidth = Number(event.currentTarget.value);
      const output = event.currentTarget.closest("label")?.querySelector("output");
      if (output) output.textContent = `${item.strokeWidth} px`;
      scheduleDemoRender(() => renderPaint({ controls: false }));
    });
  }

  function combMarkup(teeth, className) {
    const envelope = pointsToPath(teeth.map((tooth) => tooth.tip));
    const lines = teeth
      .map(
        (tooth) =>
          `<line x1="${tooth.base.x}" y1="${tooth.base.y}" x2="${tooth.tip.x}" y2="${tooth.tip.y}" class="${className}"></line>`,
      )
      .join("");
    return `${lines}<path d="${envelope}" class="${className}-envelope"></path>`;
  }

  function scaledCombs(leftCubic, rightCubic, samples = 18, budget = 62) {
    const preview = [...curvatureComb(leftCubic, samples, 1), ...curvatureComb(rightCubic, samples, 1)];
    const peak = Math.max(1e-6, ...preview.map((tooth) => Math.abs(tooth.kappa)));
    const scale = budget / peak;
    return {
      left: curvatureComb(leftCubic, samples, scale),
      right: curvatureComb(rightCubic, samples, scale),
      scale,
    };
  }

  function continuityBadge(junction) {
    if (junction.g2) return badge("G2 · courbure continue", "success");
    if (junction.c1) return badge("C1 local · pas G2", "warning");
    if (junction.g1) return badge("G1 · pas G2", "warning");
    return badge("G0 · cassure", "warning");
  }

  function renderMirrors({ controls = true } = {}) {
    const item = lab();
    const profile = mirrorProfile(item.profile);
    const native = mirrorKindNative(item.profile, item.kind);
    const split = item.compareSplit ? g2SplitExample() : null;
    const cubics = split ? { left: split.left, right: split.right } : mirrorSegmentCubics(item);
    const junction = junctionContinuity(cubics.left, cubics.right);
    const d = split
      ? `${pathForDegree(split.left, 3)} ${pathForDegree(split.right, 3).replace(/^M[^C]+/, "")}`
      : `M ${item.start.x} ${item.start.y} C 150 215 ${item.left.x} ${item.left.y} ${item.anchor.x} ${item.anchor.y} C ${item.right.x} ${item.right.y} 610 225 ${item.end.x} ${item.end.y}`;
    const combs = item.showComb ? scaledCombs(cubics.left, cubics.right) : null;
    const combLayer = combs
      ? `<g class="course-curvature-comb" data-course-comb="true" aria-hidden="true">${combMarkup(combs.left, "course-curvature-tooth is-left")}${combMarkup(combs.right, "course-curvature-tooth is-right")}</g>`
      : "";
    const kindLabel = { sharp: "Sharp", smooth: "Smooth", smart: "Smart" }[item.kind];
    const localName = profile[item.kind];
    const pointsLayer = split
      ? `${pointMarkup(split.source[0], 0, { className: "course-anchor-point", label: "P0", draggable: false })}${pointMarkup(split.left[3], 1, { className: "course-anchor-point is-inserted-node", label: "N", draggable: false })}${pointMarkup(split.source[3], 2, { className: "course-anchor-point", label: "P3", draggable: false })}`
      : `${pointMarkup(item.start, 0, { className: "course-anchor-point", label: "A" })}${pointMarkup(item.left, 1, { className: "course-handle-point", label: "In" })}${pointMarkup(item.anchor, 2, { className: "course-anchor-point", label: "N" })}${pointMarkup(item.right, 3, { className: "course-handle-point", label: "Out" })}${pointMarkup(item.end, 4, { className: "course-anchor-point", label: "B" })}`;
    const handleLines = split
      ? ""
      : `<line x1="${item.anchor.x}" y1="${item.anchor.y}" x2="${item.left.x}" y2="${item.left.y}" class="course-control-polygon"></line><line x1="${item.anchor.x}" y1="${item.anchor.y}" x2="${item.right.x}" y2="${item.right.y}" class="course-control-polygon"></line>`;
    const ariaLabel = split
      ? "Subdivision exacte : le peigne de courbure est continu au nœud"
      : "Même geste de poignée sur trois profils";
    elements.stage.innerHTML = `<svg class="course-demo-svg" role="application" aria-label="${escapeHtml(ariaLabel)}" viewBox="0 0 ${VIEWBOX.width} ${VIEWBOX.height}">${gridDefs("course-mirrors-grid")}<path d="${d}" class="course-main-curve"></path>${combLayer}${handleLines}${pointsLayer}</svg>`;
    setStageToolbar(
      badge(split ? "Subdivision exacte" : profile.label, "accent"),
      badge(split ? "Même cubique, deux morceaux" : `${kindLabel} · ${localName}`),
      continuityBadge(junction),
    );
    const svg = elements.stage.querySelector("svg");
    if (!split) {
      const pointKeys = ["start", "left", "anchor", "right", "end"];
      bindPointDrag(
        svg,
        (index, point) => {
          const key = pointKeys[index];
          if (key === "anchor") {
            const dx = point.x - item.anchor.x;
            const dy = point.y - item.anchor.y;
            item.anchor = point;
            item.left = { x: item.left.x + dx, y: item.left.y + dy };
            item.right = { x: item.right.x + dx, y: item.right.y + dy };
          } else {
            item[key] = point;
            applyMirrorLab(item, index);
          }
          scheduleDemoRender(() => renderMirrors({ controls: false }));
        },
        (index) => item[pointKeys[index]],
      );
    }
    const combNote = item.showComb
      ? junction.g2
        ? `Le peigne est continu au nœud : G2. ${split ? "La subdivision De Casteljau ne change pas la courbe." : ""}`
        : junction.c1
          ? `C1 local : les dérivées s’équilibrent, mais le peigne saute encore (écart κ ${junction.kappaGap.toExponential(1)}). C1 ne prétend pas G2.`
          : junction.g1
            ? `G1 : la tangente est continue, les dents n’ont pas la même hauteur. Ce n’est pas G2.`
            : `G0 : la tangente casse, le peigne change de direction.`
      : item.kind === "smart"
        ? smartAssistCopy()
        : `Chez ${profile.label}, ce geste s’appelle « ${localName} ».`;
    const noteTitle = split ? "G2 visible" : native ? localName : `${kindLabel} n’est pas natif ici`;
    if (!controls) {
      const note = elements.controls.querySelector("[data-course-comb-note]");
      if (note) {
        note.innerHTML = `<strong>${noteTitle}</strong> ${escapeHtml(combNote)}`;
        note.dataset.courseG2 = String(Boolean(junction.g2));
      }
      return;
    }
    const profileButtons = mirrorProfiles()
      .map(
        (entry) =>
          `<button data-mirror-profile="${entry.id}" class="${item.profile === entry.id ? "is-active" : ""}" aria-checked="${item.profile === entry.id}" role="radio" type="button">${entry.label}</button>`,
      )
      .join("");
    const kindButtons = [
      ["sharp", "Sharp"],
      ["smooth", "Smooth"],
      ["smart", "Smart"],
    ]
      .map(
        ([id, label]) =>
          `<button data-mirror-kind="${id}" class="${item.kind === id ? "is-active" : ""}" aria-checked="${item.kind === id}" role="radio" type="button">${label}</button>`,
      )
      .join("");
    setControls(
      `<div class="course-control-stack"><div class="course-control-row"><div class="course-control-block"><span>Profil</span><div class="course-segmented" role="radiogroup" aria-label="Profil logiciel">${profileButtons}</div></div><div class="course-control-block"><span>Type de nœud</span><div class="course-segmented" role="radiogroup" aria-label="Sharp Smooth Smart">${kindButtons}</div></div></div><div class="course-control-row"><label class="course-check"><input id="course-comb-toggle" type="checkbox" ${item.showComb ? "checked" : ""}/><span>Peigne de courbure</span></label><label class="course-check"><input id="course-g2-split-toggle" type="checkbox" ${item.compareSplit ? "checked" : ""}/><span>Subdivision exacte (G2)</span></label></div><p class="course-control-note" data-mirror-assist="${item.kind === "smart" && !item.showComb && !item.compareSplit ? "true" : "false"}" data-course-comb-note="${item.showComb ? "true" : "false"}" data-course-g2="${junction.g2 ? "true" : "false"}"><strong>${noteTitle}</strong> ${escapeHtml(combNote)}</p></div>`,
    );
    elements.controls.querySelectorAll("[data-mirror-profile]").forEach((button) =>
      button.addEventListener("click", () => {
        item.profile = button.dataset.mirrorProfile;
        renderDemo();
      }),
    );
    elements.controls.querySelectorAll("[data-mirror-kind]").forEach((button) =>
      button.addEventListener("click", () => {
        item.kind = button.dataset.mirrorKind;
        applyMirrorLab(item, 3);
        renderDemo();
      }),
    );
    elements.controls.querySelector("#course-comb-toggle")?.addEventListener("change", (event) => {
      item.showComb = event.currentTarget.checked;
      renderMirrors();
    });
    elements.controls.querySelector("#course-g2-split-toggle")?.addEventListener("change", (event) => {
      item.compareSplit = event.currentTarget.checked;
      if (item.compareSplit) item.showComb = true;
      renderMirrors();
    });
  }

  function renderSoftware({ controls = true } = {}) {
    const item = lab();
    const filtered =
      item.filter === "all" ? IMPLEMENTATIONS : IMPLEMENTATIONS.filter((tool) => tool.group === item.filter);
    if (!filtered.some((tool) => tool.id === item.selected)) item.selected = filtered[0]?.id || "figma";
    const selected = IMPLEMENTATION_BY_ID.get(item.selected);
    elements.stage.innerHTML = `<div class="course-software-demo"><div class="course-software-list" role="listbox" aria-label="Logiciels comparés">${filtered.map((tool) => `<button type="button" role="option" aria-selected="${tool.id === selected.id}" class="course-software-item ${tool.id === selected.id ? "is-active" : ""}" data-course-tool="${tool.id}"><span>${escapeHtml(tool.mark)}</span><div><strong>${escapeHtml(tool.name)}</strong><small>${escapeHtml(tool.family)}</small></div></button>`).join("")}</div><div class="course-software-detail"><header><span class="course-software-mark">${escapeHtml(selected.mark)}</span><div><span>${escapeHtml(selected.family)}</span><h4>${escapeHtml(selected.name)}</h4></div><a href="${selected.url}" target="_blank" rel="noopener noreferrer">Documentation officielle ↗</a></header><div class="course-software-facts"><div><span>Topologie</span><strong>${escapeHtml(selected.topology)}</strong></div><div><span>Nœuds / poignées</span><strong>${escapeHtml(selected.nodes)}</strong></div><div><span>Fin du tracé</span><strong>${escapeHtml(selected.finish)}</strong></div><div><span>Modèle de document</span><strong>${escapeHtml(selected.model)}</strong></div></div><section class="course-software-strength"><div><span>Point fort</span><p>${escapeHtml(selected.strength)}</p></div><div><span>À ne pas confondre</span><p>${escapeHtml(selected.caveat)}</p></div></section><div class="course-software-matrix-wrap"><table><thead><tr><th>Outil</th><th>Topologie</th><th>Type distinctif</th></tr></thead><tbody>${filtered.map((tool) => `<tr class="${tool.id === selected.id ? "is-selected" : ""}"><td>${escapeHtml(tool.name)}</td><td>${escapeHtml(tool.topology)}</td><td>${escapeHtml(tool.nodes)}</td></tr>`).join("")}</tbody></table></div></div></div>`;
    setStageToolbar(
      badge(`${IMPLEMENTATIONS.length} implémentations`, "accent"),
      badge(selected.family),
      badge("Même courbe · conventions différentes", "success"),
    );
    elements.stage.querySelectorAll("[data-course-tool]").forEach((button) =>
      button.addEventListener("click", () => {
        item.selected = button.dataset.courseTool;
        scheduleDemoRender(() => renderSoftware({ controls: false }));
      }),
    );
    if (!controls) return;
    const filters = [
      ["all", "Toutes"],
      ["classic", "Chemins"],
      ["network", "Réseau"],
      ["svg", "SVG / web"],
      ["hybrid", "Raster hybride"],
      ["guided", "Pédagogique"],
    ];
    setControls(
      `<div class="course-control-row"><div class="course-control-block"><span>Filtrer par modèle</span><div class="course-segmented is-scrollable" role="radiogroup">${filters.map(([id, label]) => `<button data-software-filter="${id}" class="${item.filter === id ? "is-active" : ""}" aria-checked="${item.filter === id}" role="radio" type="button">${label}</button>`).join("")}</div></div></div>`,
    );
    elements.controls.querySelectorAll("[data-software-filter]").forEach((button) =>
      button.addEventListener("click", () => {
        item.filter = button.dataset.softwareFilter;
        renderDemo();
      }),
    );
  }

  function ensureFamilyPoints(item, family = item.family) {
    if (!item.familyPoints) item.familyPoints = {};
    if (!item.familyPoints[family]) {
      item.familyPoints[family] = defaultFamilyPoints(family).map((point) => ({ ...point }));
    }
    return item.familyPoints[family];
  }

  function ensureOverlayPoints(item) {
    if (!Array.isArray(item.overlayPoints) || item.overlayPoints.length !== 4) {
      item.overlayPoints = defaultCubicPoints().map((point) => ({ ...point }));
    }
    return item.overlayPoints;
  }

  function ensureSplinePoints(item) {
    if (!Array.isArray(item.splinePoints) || item.splinePoints.length < 4) {
      item.splinePoints = defaultSplinePoints().map((point) => ({ ...point }));
    }
    return item.splinePoints;
  }

  function isInterpolatingSpline(family) {
    return family === "cubicc2" || family === "hobby" || family === "kappa";
  }

  function solveSplineFamily(family, points, closed) {
    if (family === "cubicc2") {
      const segs = solveCubicC2(points, { closed });
      return { segments: segs, cubics: segs, path: splinesToPath(segs, { closed }) };
    }
    if (family === "hobby") {
      const segs = solveHobby(points, { closed });
      return { segments: segs, cubics: segs, path: splinesToPath(segs, { closed }) };
    }
    const segs = solveKappa(points, { closed });
    return { segments: segs, cubics: splineAsCubics(segs), path: splinesToPath(segs, { closed }) };
  }

  function familyCurveData(item) {
    const family = item.family;
    const overlay = Boolean(item.overlay);
    const points = overlay
      ? ensureOverlayPoints(item)
      : isInterpolatingSpline(family)
        ? ensureSplinePoints(item)
        : ensureFamilyPoints(item);
    if (overlay) {
      const paths = overlayFamilyPaths(points, item.tension);
      return { points, path: paths[family] || paths.cubic, helpers: points, overlay: paths };
    }
    if (family === "line") return { points, path: pointsToPath(points), helpers: points };
    if (family === "quadratic") return { points, path: pathForDegree(points, 2), helpers: points };
    if (family === "cubic") return { points, path: pathForDegree(points, 3), helpers: points };
    if (family === "rational") {
      const samples = sampleFunction((t) => rationalQuadraticPoint(points, item.weight, t), 160);
      return { points, path: pointsToPath(samples), helpers: points };
    }
    if (family === "arc") return { points, path: arcPathFromEnds(points[0], points[1]), helpers: points };
    if (family === "catmull") return { points, path: sampleCatmullPath(points, item.tension), helpers: points };
    if (isInterpolatingSpline(family)) {
      const solved = solveSplineFamily(family, points, Boolean(item.splineClosed));
      const helpers = item.splineClosed ? [...points, points[0]] : points;
      return { points, path: solved.path, helpers, cubics: solved.cubics };
    }
    return { points, path: sampleBSplinePath(points), helpers: points };
  }

  function familyPointLabel(family, index, count, overlay) {
    if (overlay && (index === 0 || index === 3)) return `P${index} · fantôme CR`;
    if (!overlay && family === "catmull" && (index === 0 || index === count - 1)) return `P${index} · fantôme`;
    return `P${index}`;
  }

  function beyondCompare(item) {
    if (item.compare === "elevate" || item.compare === "circle" || item.compare === "splines") return item.compare;
    return item.overlay ? "overlay" : "none";
  }

  function setBeyondCompare(item, mode) {
    item.compare = mode === "overlay" || mode === "elevate" || mode === "circle" || mode === "splines" ? mode : "none";
    item.overlay = item.compare === "overlay";
  }

  function formatCourseDeviation(value) {
    if (!Number.isFinite(value) || value < 1e-12) return "≈ 0";
    if (value < 1e-4) return value.toExponential(1);
    return value.toFixed(3).replace(".", ",");
  }

  function projectToInset(source, mid, inset, magnification) {
    return {
      x: inset.x + inset.width / 2 + (source.x - mid.x) * magnification,
      y: inset.y + inset.height / 2 + (source.y - mid.y) * magnification,
    };
  }

  function renderBeyondElevate(item) {
    const points = ensureFamilyPoints(item, "quadratic");
    const cubic = elevateQuadraticToCubic(points);
    const deviation = elevationDeviation(points);
    const quadraticPath = pathForDegree(points, 2);
    const cubicPath = pathForDegree(cubic, 3);
    const markup = `<path d="${pointsToPath(points)}" class="course-control-polygon"></path><path d="${pointsToPath(cubic)}" class="course-control-polygon is-elevated"></path><path d="${quadraticPath}" class="course-main-curve is-overlay is-quadratic" data-course-elevate="quadratic"></path><path d="${cubicPath}" class="course-main-curve is-overlay is-cubic is-primary" data-course-elevate="cubic"></path>${points.map((point, index) => pointMarkup(point, index, { className: index === 0 || index === 2 ? "course-anchor-point" : "course-handle-point", label: `P${index}` })).join("")}${cubic
      .slice(1, 3)
      .map((point, index) =>
        pointMarkup(point, 10 + index, { className: "course-handle-point", label: `P${index + 1}′`, draggable: false }),
      )
      .join(
        "",
      )}<g class="course-overlay-legend" aria-hidden="true"><text x="54" y="28" class="is-quadratic">Q · P0 P1 P2</text><text x="220" y="28" class="is-cubic">C élevée · P0 P1′ P2′ P2</text></g><g class="course-family-caption"><text x="54" y="474">La cubique élevée superpose la quadratique.</text><text x="54" y="496">Réécriture exacte, pas une approximation.</text></g>`;
    return {
      markup,
      ariaLabel: "Superposition d’une quadratique et de sa cubique élevée",
      points,
      badges: [badge("Élévation Q → C", "accent"), badge("3 points → 4"), badge("Courbe inchangée", "success")],
      note: `La cubique élevée superpose la quadratique. Écart max ${deviation.toExponential(1)} — la courbe est inchangée.`,
    };
  }

  function renderBeyondCircle() {
    const compare = quarterCircleCompare({ x: 268, y: 368 }, 196, 120);
    const exactPath = pointsToPath(compare.exact);
    const rationalPath = pointsToPath(
      compare.exact.map((_, index) =>
        rationalQuadraticPoint(compare.rational, compare.weight, index / (compare.exact.length - 1)),
      ),
    );
    const cubicPath = pathForDegree(compare.cubic, 3);
    const mid = compare.exact[Math.floor(compare.exact.length / 2)];
    const midCubic = cubicPoint(compare.cubic, 0.5);
    const inset = { x: 528, y: 36, width: 256, height: 256 };
    const magnification = 90;
    const insetExact = compare.exact.map((point) => projectToInset(point, mid, inset, magnification));
    const insetRational = compare.exact.map((_, index) =>
      projectToInset(
        rationalQuadraticPoint(compare.rational, compare.weight, index / (compare.exact.length - 1)),
        mid,
        inset,
        magnification,
      ),
    );
    const insetCubic = compare.exact.map((_, index) =>
      projectToInset(cubicPoint(compare.cubic, index / (compare.exact.length - 1)), mid, inset, magnification),
    );
    const insetMidCubic = projectToInset(midCubic, mid, inset, magnification);
    const insetMid = { x: inset.x + inset.width / 2, y: inset.y + inset.height / 2 };
    const markup = `<path d="${pointsToPath(compare.rational)}" class="course-control-polygon"></path><path d="${exactPath}" class="course-main-curve is-overlay is-exact" data-course-circle="exact"></path><path d="${rationalPath}" class="course-main-curve is-overlay is-rational is-primary" data-course-circle="rational"></path><path d="${cubicPath}" class="course-main-curve is-overlay is-circle-cubic" data-course-circle="cubic"></path>${compare.rational.map((point, index) => pointMarkup(point, index, { className: index === 1 ? "course-handle-point" : "course-anchor-point", label: `P${index}`, draggable: false })).join("")}<circle cx="${mid.x}" cy="${mid.y}" r="16" class="course-circle-loupe"></circle><g class="course-overlay-legend" aria-hidden="true"><text x="54" y="28" class="is-rational">Rationnelle · w = √2/2</text><text x="280" y="28" class="is-circle-cubic">Cubique κ ≈ 0,552</text></g><g class="course-circle-inset" aria-hidden="true"><rect x="${inset.x}" y="${inset.y}" width="${inset.width}" height="${inset.height}" class="course-circle-inset-frame"></rect><clipPath id="course-circle-inset-clip"><rect x="${inset.x}" y="${inset.y}" width="${inset.width}" height="${inset.height}"></rect></clipPath><g clip-path="url(#course-circle-inset-clip)"><path d="${pointsToPath(insetExact)}" class="course-main-curve is-overlay is-exact"></path><path d="${pointsToPath(insetRational)}" class="course-main-curve is-overlay is-rational is-primary"></path><path d="${pointsToPath(insetCubic)}" class="course-main-curve is-overlay is-circle-cubic"></path><circle cx="${insetMid.x}" cy="${insetMid.y}" r="4" class="course-evaluated-point"></circle><circle cx="${insetMidCubic.x}" cy="${insetMidCubic.y}" r="4" class="course-time-point"></circle></g><text x="${inset.x + 12}" y="${inset.y + 22}" class="course-chart-label">Loupe ×90 au milieu de l’arc</text></g><g class="course-family-caption"><text x="54" y="474">Rationnelle : écart ${formatCourseDeviation(compare.rationalError)} · cubique : ${formatCourseDeviation(compare.cubicError)}</text><text x="54" y="496">Seul le poids √2/2 est le cercle ; κ approxime.</text></g>`;
    return {
      markup,
      ariaLabel: "Quart de cercle rationnel exact superposé à l’approximation cubique",
      points: null,
      badges: [
        badge("Quart de cercle", "accent"),
        badge("Rationnelle exacte", "success"),
        badge("Cubique approchée", "warning"),
      ],
      note: `Rationnelle : écart radial ${formatCourseDeviation(compare.rationalError)}. Cubique κ : ${formatCourseDeviation(compare.cubicError)} — ce n’est pas le même cercle.`,
    };
  }

  function renderSplineCombLayer(cubics, active) {
    if (!active || !Array.isArray(cubics) || !cubics.length) return "";
    const comb = splineCurvatureComb(cubics, 14, 48);
    const inner = comb.segments
      .map((teeth, idx) => combMarkup(teeth, `course-curvature-tooth ${idx % 2 === 0 ? "is-left" : "is-right"}`))
      .join("");
    return `<g class="course-curvature-comb" data-course-comb="true" aria-hidden="true">${inner}</g>`;
  }

  function renderBeyondSplines(item) {
    const points = ensureSplinePoints(item);
    const closed = Boolean(item.splineClosed);
    const activeFamily = isInterpolatingSpline(item.family) ? item.family : "hobby";
    const solved = {
      cubicc2: solveSplineFamily("cubicc2", points, closed),
      hobby: solveSplineFamily("hobby", points, closed),
      kappa: solveSplineFamily("kappa", points, closed),
    };
    const activeData = solved[activeFamily];
    const continuity = splineContinuitySummary(activeData.cubics, { closed });
    const combLayer = renderSplineCombLayer(activeData.cubics, Boolean(item.splineComb));
    const helpers = closed ? [...points, points[0]] : points;
    const curvesMarkup = ["cubicc2", "hobby", "kappa"]
      .map(
        (id) =>
          `<path d="${solved[id].path}" class="course-main-curve is-overlay is-${id}${id === activeFamily ? " is-primary" : ""}" data-course-spline="${id}"></path>`,
      )
      .join("");
    const pointsMarkup = points
      .map((point, index) =>
        pointMarkup(point, index, {
          draggable: true,
          className: "course-anchor-point",
          label: `P${index}`,
          radius: 7,
        }),
      )
      .join("");
    const activeLabel = FAMILY_META[activeFamily].label;
    const markup = `<g class="course-overlay-legend" aria-hidden="true"><text x="54" y="28" class="is-cubicc2">C² · CubicC2</text><text x="210" y="28" class="is-hobby">Hobby · MetaFont</text><text x="395" y="28" class="is-kappa">κ-Curve · G² Courbure</text></g><path d="${pointsToPath(helpers)}" class="course-control-polygon"></path>${combLayer}${curvesMarkup}${pointsMarkup}<g class="course-family-caption"><text x="54" y="474">Mêmes ${points.length} nœuds interpolés (${closed ? "boucle fermée" : "courbe ouverte"}) · peigne sur ${escapeHtml(activeLabel)}.</text><text x="54" y="496">Écart κ max aux raccords : ${formatCourseDeviation(continuity.maxKappaGap)} (${continuity.allG2 ? "G2 continu" : "G1 lisse"}).</text></g>`;
    return {
      markup,
      ariaLabel: "Comparaison des splines d’interpolation CubicC2, Hobby et κ-Curve avec peigne de courbure",
      points,
      badges: [
        badge("Splines C² / Hobby / κ", "accent"),
        badge(closed ? "Contour fermé" : "Courbe ouverte"),
        badge(
          continuity.allG2 ? `${activeLabel} · G2 continu` : `${activeLabel} · G1 tendu`,
          continuity.allG2 ? "success" : "warning",
        ),
      ],
      note: `${activeLabel} : ${activeData.segments.length} segments ${activeFamily === "kappa" ? "quadratiques (G²)" : "cubiques"}, écart de courbure max ${formatCourseDeviation(continuity.maxKappaGap)}. Glissez un point ou cliquez C² / Hobby / κ-Curve pour déplacer le peigne.`,
    };
  }

  function renderBeyond({ controls = true } = {}) {
    const item = lab();
    const meta = FAMILY_META[item.family];
    const compare = beyondCompare(item);
    const overlay = compare === "overlay";
    let stageMarkup = "";
    let ariaLabel = "";
    let dragPoints = null;
    let toolbarBadges = [];
    let compareNote = "";
    if (compare === "elevate") {
      const view = renderBeyondElevate(item);
      stageMarkup = view.markup;
      ariaLabel = view.ariaLabel;
      dragPoints = view.points;
      toolbarBadges = view.badges;
      compareNote = view.note;
    } else if (compare === "circle") {
      const view = renderBeyondCircle();
      stageMarkup = view.markup;
      ariaLabel = view.ariaLabel;
      toolbarBadges = view.badges;
      compareNote = view.note;
    } else if (compare === "splines") {
      const view = renderBeyondSplines(item);
      stageMarkup = view.markup;
      ariaLabel = view.ariaLabel;
      dragPoints = view.points;
      toolbarBadges = view.badges;
      compareNote = view.note;
    } else {
      const data = familyCurveData(item);
      dragPoints = data.points;
      const roles = overlay
        ? pointRolesForFamily("catmull", data.points.length)
        : pointRolesForFamily(item.family, data.points.length);
      const splineMode = !overlay && isInterpolatingSpline(item.family);
      const combLayer = splineMode ? renderSplineCombLayer(data.cubics, Boolean(item.splineComb)) : "";
      const continuity = splineMode
        ? splineContinuitySummary(data.cubics, { closed: Boolean(item.splineClosed) })
        : null;
      const overlayMarkup =
        overlay && data.overlay
          ? ["quadratic", "cubic", "catmull"]
              .map(
                (family) =>
                  `<path d="${data.overlay[family]}" class="course-main-curve is-overlay is-${family}${family === item.family ? " is-primary" : ""}" data-course-overlay="${family}"></path>`,
              )
              .join("")
          : `<path d="${data.path}" class="course-main-curve is-family${splineMode ? ` is-${item.family}` : ""}"></path>`;
      const legend = overlay
        ? `<g class="course-overlay-legend" aria-hidden="true"><text x="54" y="28" class="is-quadratic">Q · P0 P1 P3</text><text x="220" y="28" class="is-cubic">C · P0 à P3</text><text x="400" y="28" class="is-catmull">CR · P1 P2 · P0/P3 fantômes</text></g>`
        : "";
      const caption = overlay
        ? [
            "Mêmes quatre points, trois lectures.",
            "Cubique : extrémités. Quadratique : un contrôle. Catmull–Rom : intérieurs ; extrémités fantômes.",
          ]
        : splineMode
          ? [
              `${meta.label} (${item.splineClosed ? "fermée" : "ouverte"}) · écart κ max ${formatCourseDeviation(continuity.maxKappaGap)}`,
              meta.detail,
            ]
          : [meta.label, meta.detail];
      ariaLabel = overlay
        ? "Superposition quadratique, cubique et Catmull–Rom sur les mêmes quatre points"
        : `Comparaison de familles de courbes : ${meta.label}`;
      stageMarkup = `${legend}<path d="${pointsToPath(data.helpers)}" class="course-control-polygon"></path>${combLayer}${overlayMarkup}${data.points.map((point, index) => pointMarkup(point, index, { draggable: true, className: roles[index] === "phantom" ? "course-family-point is-phantom" : roles[index] === "anchor" ? "course-anchor-point" : "course-family-point", label: familyPointLabel(item.family, index, data.points.length, overlay), radius: 7 })).join("")}<g class="course-family-caption"><text x="54" y="474">${escapeHtml(caption[0])}</text><text x="54" y="496">${escapeHtml(caption[1])}</text></g>`;
      toolbarBadges = [
        badge(overlay ? "Superposition Q / C / CR" : meta.label, "accent"),
        badge(overlay ? "4 points partagés" : meta.badge),
        badge(
          overlay
            ? "Glisser un point"
            : splineMode && continuity
              ? continuity.allG2
                ? "G2 continu"
                : "G1 lisse"
              : meta.svg === "C" || meta.svg === "Q" || meta.svg === "A"
                ? `SVG ${meta.svg}`
                : meta.svg,
          overlay || (!splineMode && meta.svg.startsWith("Conversion")) || (splineMode && !continuity?.allG2)
            ? "warning"
            : "success",
        ),
      ];
    }
    elements.stage.innerHTML = `<svg class="course-demo-svg" role="application" aria-label="${escapeHtml(ariaLabel)}" viewBox="0 0 ${VIEWBOX.width} ${VIEWBOX.height}" data-course-compare="${compare}">${gridDefs("course-beyond-grid")}${stageMarkup}</svg>`;
    setStageToolbar(...toolbarBadges);
    const svg = elements.stage.querySelector("svg");
    if (dragPoints) {
      bindPointDrag(
        svg,
        (index, nextPoint) => {
          dragPoints[index] = nextPoint;
          scheduleDemoRender(() => renderBeyond({ controls: false }));
        },
        (index) => dragPoints[index],
      );
    }
    if (!controls) return;
    const familyButtons = Object.entries(FAMILY_META)
      .map(
        ([id, definition]) =>
          `<button data-course-family="${id}" class="${item.family === id ? "is-active" : ""}" aria-checked="${item.family === id}" role="radio" type="button">${escapeHtml(definition.label)}</button>`,
      )
      .join("");
    const tensionLabel = `τ ${item.tension.toFixed(2)}${Math.abs(item.tension - 0.5) < 0.001 ? " · CR" : ""}`;
    const showSplineToggles = compare === "splines" || (!overlay && isInterpolatingSpline(item.family));
    const conditional = showSplineToggles
      ? `<label class="course-check"><input id="course-spline-closed-toggle" type="checkbox" ${item.splineClosed ? "checked" : ""}/><span>Boucle fermée</span></label><label class="course-check"><input id="course-spline-comb-toggle" type="checkbox" ${item.splineComb ? "checked" : ""}/><span>Peigne de courbure</span></label>`
      : compare !== "none" && compare !== "overlay"
        ? `<div class="course-family-readout"><span>Lecture</span><strong>${compare === "elevate" ? "Réécriture exacte" : "Cercle vs approximation"}</strong></div>`
        : item.family === "rational" && !overlay
          ? `<label class="course-range-control is-short"><span>Poids central <output>${item.weight.toFixed(2)}</output></span><input id="course-weight-range" type="range" min="0.15" max="2.5" step="0.01" value="${item.weight}"/></label>`
          : item.family === "catmull" || overlay
            ? `<label class="course-range-control is-short"><span>τ Catmull–Rom <output>${tensionLabel}</output></span><input id="course-tension-range" type="range" min="0" max="1" step="0.01" value="${item.tension}"/></label>`
            : `<div class="course-family-readout"><span>Influence</span><strong>${escapeHtml(meta.local)}</strong></div>`;
    const note =
      compare === "elevate"
        ? `<p class="course-control-note" data-course-elevate-note="true">${escapeHtml(compareNote)}</p>`
        : compare === "circle"
          ? `<p class="course-control-note" data-course-circle-note="true">${escapeHtml(compareNote)}</p>`
          : compare === "splines"
            ? `<p class="course-control-note" data-course-splines-note="true">${escapeHtml(compareNote)}</p>`
            : "";
    setControls(
      `<div class="course-control-stack"><div class="course-segmented is-scrollable" role="radiogroup" aria-label="Famille de courbes">${familyButtons}</div><div class="course-control-row is-wrap">${conditional}<label class="course-check"><input id="course-overlay-toggle" type="checkbox" ${overlay ? "checked" : ""}/><span>Q / C / Catmull–Rom</span></label><label class="course-check"><input id="course-splines-toggle" type="checkbox" ${compare === "splines" ? "checked" : ""}/><span>C² / Hobby / κ-Curve</span></label><label class="course-check"><input id="course-elevate-toggle" type="checkbox" ${compare === "elevate" ? "checked" : ""}/><span>Q → C élevée</span></label><label class="course-check"><input id="course-circle-toggle" type="checkbox" ${compare === "circle" ? "checked" : ""}/><span>Quart de cercle</span></label></div>${note}</div>`,
    );
    elements.controls.querySelectorAll("[data-course-family]").forEach((button) =>
      button.addEventListener("click", () => {
        item.family = button.dataset.courseFamily;
        if (compare === "elevate" || compare === "circle") setBeyondCompare(item, "none");
        else if (compare === "splines" && !isInterpolatingSpline(item.family)) setBeyondCompare(item, "none");
        else if (compare === "overlay" && isInterpolatingSpline(item.family)) setBeyondCompare(item, "none");
        renderDemo();
      }),
    );
    elements.controls.querySelector("#course-overlay-toggle")?.addEventListener("change", (event) => {
      setBeyondCompare(item, event.currentTarget.checked ? "overlay" : "none");
      renderDemo();
    });
    elements.controls.querySelector("#course-splines-toggle")?.addEventListener("change", (event) => {
      if (event.currentTarget.checked && !isInterpolatingSpline(item.family)) item.family = "hobby";
      setBeyondCompare(item, event.currentTarget.checked ? "splines" : "none");
      renderDemo();
    });
    elements.controls.querySelector("#course-spline-closed-toggle")?.addEventListener("change", (event) => {
      item.splineClosed = event.currentTarget.checked;
      renderDemo();
    });
    elements.controls.querySelector("#course-spline-comb-toggle")?.addEventListener("change", (event) => {
      item.splineComb = event.currentTarget.checked;
      renderDemo();
    });
    elements.controls.querySelector("#course-elevate-toggle")?.addEventListener("change", (event) => {
      setBeyondCompare(item, event.currentTarget.checked ? "elevate" : "none");
      renderDemo();
    });
    elements.controls.querySelector("#course-circle-toggle")?.addEventListener("change", (event) => {
      setBeyondCompare(item, event.currentTarget.checked ? "circle" : "none");
      renderDemo();
    });
    elements.controls.querySelector("#course-weight-range")?.addEventListener("input", (event) => {
      item.weight = Number(event.currentTarget.value);
      event.currentTarget.closest("label").querySelector("output").textContent = item.weight.toFixed(2);
      scheduleDemoRender(() => renderBeyond({ controls: false }));
    });
    elements.controls.querySelector("#course-tension-range")?.addEventListener("input", (event) => {
      item.tension = Number(event.currentTarget.value);
      const output = event.currentTarget.closest("label").querySelector("output");
      if (output)
        output.textContent = `τ ${item.tension.toFixed(2)}${Math.abs(item.tension - 0.5) < 0.001 ? " · CR" : ""}`;
      scheduleDemoRender(() => renderBeyond({ controls: false }));
    });
  }

  function renderDemo(options = {}) {
    if (state.chapterId === "anatomy") renderAnatomy(options);
    else if (state.chapterId === "casteljau") renderCasteljau(options);
    else if (state.chapterId === "parameter") renderParameter(options);
    else if (state.chapterId === "zoom") renderZoom(options);
    else if (state.chapterId === "svg") renderSvg(options);
    else if (state.chapterId === "paint") renderPaint(options);
    else if (state.chapterId === "mirrors") renderMirrors(options);
    else if (state.chapterId === "software") renderSoftware(options);
    else renderBeyond(options);
  }

  function updateProgressUi() {
    const count = completedCount();
    const percent = (count / CHAPTER_ORDER.length) * 100;
    elements.headerCount.textContent = `${count} / ${CHAPTER_ORDER.length} chapitres`;
    elements.headerProgressBar.style.width = `${percent}%`;
    // Le compteur de la fiche d’entrée est facultatif : l’espace Apprendre
    // remplace désormais les anciennes fiches Cours et Académie de l’inspecteur.
    if (elements.entryProgress) {
      elements.entryProgress.textContent = `${count} / ${CHAPTER_ORDER.length}`;
    }
    elements.openButton?.classList.toggle("has-course-progress", count > 0);
    elements.sessionButton?.classList.toggle("has-course-progress", count > 0);
  }

  function renderNav() {
    elements.moduleList.replaceChildren();
    CHAPTERS.forEach((item) => {
      const listItem = document.createElement("li");
      const button = document.createElement("button");
      const active = item.id === state.chapterId;
      const complete = Boolean(state.progress.completed[item.id]);
      button.type = "button";
      button.className = `course-nav-item${active ? " is-active" : ""}${complete ? " is-complete" : ""}`;
      button.dataset.courseChapter = item.id;
      setAriaCurrentStep(button, active);
      button.innerHTML = `<span class="course-nav-index">${item.number}</span><span class="course-nav-copy"><strong>${escapeHtml(item.navTitle)}</strong><small>${escapeHtml(item.navMeta)}</small></span><span class="course-nav-check" aria-hidden="true">✓</span>`;
      button.addEventListener("click", () => setChapter(item.id));
      listItem.append(button);
      elements.moduleList.append(listItem);
    });
  }

  function renderQuiz() {
    const item = chapter();
    const selection = state.quizSelections[item.id];
    const complete = Boolean(state.progress.completed[item.id]);
    elements.quizQuestion.textContent = item.quiz.question;
    elements.quizOptions.innerHTML = item.quiz.options
      .map(
        (option, index) =>
          `<button type="button" data-course-answer="${index}" class="course-quiz-option${selection === index ? " is-selected" : ""}" aria-pressed="${selection === index}"><span>${String.fromCharCode(65 + index)}</span><strong>${escapeHtml(option)}</strong></button>`,
      )
      .join("");
    elements.quizFeedback.hidden = !complete;
    elements.quizFeedback.className = "course-quiz-feedback is-success";
    elements.quizFeedback.textContent = complete ? `Chapitre validé. ${item.quiz.explanation}` : "";
    elements.quizSubmit.textContent = complete ? "Revalider la réponse" : "Valider la réponse";
    elements.quizOptions.querySelectorAll("[data-course-answer]").forEach((button) =>
      button.addEventListener("click", () => {
        state.quizSelections[item.id] = Number(button.dataset.courseAnswer);
        renderQuiz();
      }),
    );
  }

  function renderChapter() {
    cancelCourseInteraction();
    stopAnimation();
    const item = chapter();
    const index = CHAPTER_ORDER.indexOf(item.id);
    const complete = Boolean(state.progress.completed[item.id]);
    dialog.dataset.courseDepth = state.progress.depth;
    applyManipulateMode();
    elements.depthButtons.forEach((button) => {
      const active = button.dataset.courseDepth === state.progress.depth;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    elements.chapterKicker.textContent = `${item.number} · ${item.kicker}`;
    elements.chapterTitle.textContent = item.title;
    elements.chapterSummary.textContent = item.summary;
    elements.chapterState.textContent = complete ? "Validé" : "À découvrir";
    elements.chapterState.classList.toggle("is-complete", complete);
    elements.chapterIndex.textContent = item.number;
    elements.theoryKicker.textContent = item.kicker;
    elements.theoryTitle.textContent = item.theoryTitle;
    elements.keyPoints.innerHTML = item.keyPoints
      .map(
        ([title, copy]) =>
          `<article><span aria-hidden="true"></span><div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(copy)}</p></div></article>`,
      )
      .join("");
    elements.formulaLabel.textContent = item.formulaLabel;
    elements.formula.textContent = item.formula;
    elements.formulaNote.textContent = item.formulaNote;
    elements.technicalTitle.textContent = item.technicalTitle;
    elements.technicalCopy.textContent = item.technicalCopy;
    elements.sources.innerHTML = item.sources
      .map(
        ([label, url]) =>
          `<a href="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}<span aria-hidden="true">↗</span></a>`,
      )
      .join("");
    elements.previousButton.disabled = index === 0;
    elements.nextButton.disabled = index === CHAPTER_ORDER.length - 1;
    elements.footerStatus.textContent = `${item.number} / ${String(CHAPTER_ORDER.length).padStart(2, "0")}`;
    renderNav();
    renderQuiz();
    renderDemo();
  }

  function setChapter(chapterId) {
    if (!CHAPTER_BY_ID.has(chapterId)) return;
    state.chapterId = chapterId;
    renderChapter();
    elements.chapterTitle.scrollIntoView({ block: "nearest" });
  }

  function setDepth(depth) {
    if (!["essential", "technical"].includes(depth)) return;
    state.progress.depth = depth;
    writeProgress();
    renderChapter();
  }

  function validateAnswer(answer = state.quizSelections[state.chapterId]) {
    const item = chapter();
    const selected = Number(answer);
    if (!Number.isInteger(selected)) {
      elements.quizFeedback.hidden = false;
      elements.quizFeedback.className = "course-quiz-feedback is-warning";
      elements.quizFeedback.textContent = "Sélectionnez une réponse avant de valider.";
      return false;
    }
    if (selected !== item.quiz.answer) {
      elements.quizFeedback.hidden = false;
      elements.quizFeedback.className = "course-quiz-feedback is-error";
      elements.quizFeedback.textContent =
        "Ce n’est pas la bonne réponse. Relisez les trois idées clés et manipulez la démonstration.";
      return false;
    }
    state.progress.completed[item.id] = { completedAt: new Date().toISOString() };
    writeProgress();
    updateProgressUi();
    renderNav();
    elements.chapterState.textContent = "Validé";
    elements.chapterState.classList.add("is-complete");
    elements.quizFeedback.hidden = false;
    elements.quizFeedback.className = "course-quiz-feedback is-success";
    elements.quizFeedback.textContent = `Bonne réponse. ${item.quiz.explanation}`;
    dialog.classList.remove("course-celebrate");
    requestAnimationFrame(() => dialog.classList.add("course-celebrate"));
    window.setTimeout(() => dialog.classList.remove("course-celebrate"), 650);
    return true;
  }

  function canOpenCourse() {
    const appState = window.BezierLab?.getState?.();
    if (appState?.authoring?.active) {
      window.BezierLab?.notify?.(
        "Solution experte active",
        "Terminez ou annulez l’enregistrement avant d’ouvrir le cours.",
        "info",
      );
      return false;
    }
    if (appState?.practice?.active) {
      window.BezierLab?.notify?.(
        "Pratique guidée active",
        "Quittez la pratique avant d’ouvrir le cours généraliste.",
        "info",
      );
      return false;
    }
    const workshop = document.getElementById("workshop-dialog");
    if (workshop?.open) {
      window.BezierLab?.notify?.("Atelier ouvert", "Enregistrez ou annulez le niveau avant d’ouvrir le cours.", "info");
      return false;
    }
    return true;
  }

  function closeOtherDialogs() {
    ["tutorial-dialog", "shortcuts-dialog", "academy-dialog", "learning-dialog"].forEach((id) => {
      const candidate = document.getElementById(id);
      if (candidate?.open) candidate.close();
    });
  }

  function openCourse(chapterId = state.chapterId) {
    if (!canOpenCourse()) return false;
    closeOtherDialogs();
    if (CHAPTER_BY_ID.has(chapterId)) state.chapterId = chapterId;
    renderChapter();
    if (!dialog.open) {
      returnFocusElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    }
    document.documentElement.dataset.courseOpen = "true";
    requestAnimationFrame(() => elements.moduleList.querySelector(".is-active")?.focus({ preventScroll: true }));
    return true;
  }

  function closeCourse() {
    stopAnimation();
    cancelCourseInteraction();
    if (dialog.open) dialog.close();
    delete document.documentElement.dataset.courseOpen;
    const target = returnFocusElement;
    returnFocusElement = null;
    requestAnimationFrame(() => target?.focus?.({ preventScroll: true }));
  }

  function resetProgress() {
    const accepted = window.confirm("Réinitialiser les neuf chapitres du cours généraliste ?");
    if (!accepted) return;
    state.progress.completed = {};
    writeProgress();
    updateProgressUi();
    renderChapter();
  }

  elements.openButton?.addEventListener("click", () => openCourse());
  elements.sessionButton?.addEventListener("click", () => openCourse());
  elements.closeButton?.addEventListener("click", closeCourse);
  elements.resetProgressButton?.addEventListener("click", resetProgress);
  elements.manipulateButton?.addEventListener("click", () => setManipulateOnly(!state.progress.manipulateOnly));
  elements.depthButtons.forEach((button) =>
    button.addEventListener("click", () => setDepth(button.dataset.courseDepth)),
  );
  elements.quizSubmit?.addEventListener("click", () => validateAnswer());
  elements.previousButton?.addEventListener("click", () => {
    const index = CHAPTER_ORDER.indexOf(state.chapterId);
    if (index > 0) setChapter(CHAPTER_ORDER[index - 1]);
  });
  elements.nextButton?.addEventListener("click", () => {
    const index = CHAPTER_ORDER.indexOf(state.chapterId);
    if (index < CHAPTER_ORDER.length - 1) setChapter(CHAPTER_ORDER[index + 1]);
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeCourse();
  });
  dialog.addEventListener("close", () => {
    stopAnimation();
    cancelCourseInteraction();
    delete document.documentElement.dataset.courseOpen;
  });

  document.addEventListener(
    "pointermove",
    (event) => {
      const cameraPointer = state.cameraPointers.get(event.pointerId);
      if (cameraPointer) {
        cameraPointer.clientX = event.clientX;
        cameraPointer.clientY = event.clientY;
      }
      if (updateDemoPinch(event)) {
        event.preventDefault();
        return;
      }
      if (!state.drag || state.drag.pointerId !== event.pointerId) return;
      if (state.drag.kind === "pan") {
        event.preventDefault();
        const camera = demoCamera();
        camera.center = {
          x: state.drag.startCenter.x - (event.clientX - state.drag.startClient.x) * state.drag.unitsPerPixelX,
          y: state.drag.startCenter.y - (event.clientY - state.drag.startClient.y) * state.drag.unitsPerPixelY,
        };
        camera.panned = true;
        applyDemoCamera();
        return;
      }
      if (typeof state.drag.update === "function") {
        if (event.pointerType === "touch") event.preventDefault();
        state.drag.update(
          state.drag.index,
          pointerToView(event, state.drag.rect, state.drag.view, state.drag.home, state.drag.grabOffset),
          event,
        );
      }
    },
    { passive: false },
  );

  function finishCoursePointer(event) {
    const drag = state.drag;
    const ownsDrag =
      drag?.kind === "pinch" ? drag.pointerIds.includes(event.pointerId) : drag?.pointerId === event.pointerId;
    if (!ownsDrag) {
      const cameraPointer = state.cameraPointers.get(event.pointerId);
      if (cameraPointer) {
        releaseCoursePointerCapture(cameraPointer.target, event.pointerId);
        state.cameraPointers.delete(event.pointerId);
      }
      return;
    }
    const restorePointFocus = drag.kind === "point" ? drag.index : null;
    releaseCoursePointerCapture(drag.target, event.pointerId);
    clearCameraPointers();
    elements.stage.classList.remove("is-panning");
    state.drag = null;
    if (Number.isInteger(restorePointFocus)) {
      requestAnimationFrame(() => {
        if (!dialog.open || state.selectedPointIndex !== restorePointFocus) return;
        elements.stage
          .querySelector(`[data-course-point-index="${restorePointFocus}"]`)
          ?.focus?.({ preventScroll: true });
      });
    }
  }

  document.addEventListener("pointerup", finishCoursePointer);
  document.addEventListener("pointercancel", finishCoursePointer);
  elements.stage.addEventListener(
    "wheel",
    (event) => {
      if (!dialog.open || !chapterSupportsCamera()) return;
      event.preventDefault();
      if (state.drag) return;
      const svg = demoSvg();
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const view = currentDemoView();
      const anchor = {
        x: view.x + ((event.clientX - rect.left) / Math.max(1, rect.width)) * view.width,
        y: view.y + ((event.clientY - rect.top) / Math.max(1, rect.height)) * view.height,
      };
      setDemoZoom(demoCamera().zoom * Math.exp(-event.deltaY * 0.00135), { anchor });
    },
    { passive: false },
  );

  const COURSE_KEYBOARD_WIDGET_ROLES = new Set([
    "application",
    "button",
    "checkbox",
    "combobox",
    "grid",
    "gridcell",
    "link",
    "listbox",
    "menu",
    "menubar",
    "menuitem",
    "menuitemcheckbox",
    "menuitemradio",
    "option",
    "radio",
    "scrollbar",
    "searchbox",
    "slider",
    "spinbutton",
    "switch",
    "tab",
    "tablist",
    "textbox",
    "tree",
    "treegrid",
    "treeitem",
  ]);

  function courseElementOwnsKeyboard(candidate) {
    if (!(candidate instanceof Element)) return false;
    if (
      candidate.closest(
        "button, a[href], input, textarea, select, summary, audio[controls], video[controls], [contenteditable]:not([contenteditable='false'])",
      )
    )
      return true;
    const roleOwner = candidate.closest("[role]");
    if (!roleOwner) return false;
    return String(roleOwner.getAttribute("role") || "")
      .toLowerCase()
      .split(/\s+/)
      .some((role) => COURSE_KEYBOARD_WIDGET_ROLES.has(role));
  }

  function courseHasProtectedKeyboardOwner(event) {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return true;
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];
    return [...path, event.target, document.activeElement].some(courseElementOwnsKeyboard);
  }

  document.addEventListener(
    "keydown",
    (event) => {
      if (!dialog.open || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeCourse();
        return;
      }
      if (courseHasProtectedKeyboardOwner(event)) return;
      const commandModifier = event.ctrlKey || event.metaKey;
      if (!commandModifier && !event.altKey && /^[1-9]$/.test(event.key)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setChapter(CHAPTER_ORDER[Number(event.key) - 1]);
        return;
      }
      if (!commandModifier && event.altKey && event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopImmediatePropagation();
        elements.previousButton.click();
        return;
      }
      if (!commandModifier && event.altKey && event.key === "ArrowRight") {
        event.preventDefault();
        event.stopImmediatePropagation();
        elements.nextButton.click();
        return;
      }
      if (!commandModifier && !event.altKey && (event.key === "+" || event.key === "=") && chapterSupportsCamera()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setDemoZoom(demoCamera().zoom * COURSE_CAMERA.step);
        return;
      }
      if (!commandModifier && !event.altKey && event.key === "-" && chapterSupportsCamera()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setDemoZoom(demoCamera().zoom / COURSE_CAMERA.step);
        return;
      }
      if (!commandModifier && !event.altKey && event.key === "0" && chapterSupportsCamera()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        resetDemoView();
        return;
      }
      if (
        !commandModifier &&
        !event.altKey &&
        !event.shiftKey &&
        event.code === "Space" &&
        ["casteljau", "parameter"].includes(state.chapterId)
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        elements.controls.querySelector(".course-play-button")?.click();
        return;
      }
    },
    true,
  );

  const themeObserver = new MutationObserver(() => {
    if (dialog.open && state.chapterId === "zoom") scheduleDemoRender(() => renderZoom({ controls: false }));
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  updateProgressUi();
  renderChapter();

  window.BezierCourse = Object.freeze({
    open: openCourse,
    close: closeCourse,
    setChapter,
    setDepth,
    setManipulateOnly,
    setDemoZoom: (value) => setDemoZoom(Number(value) || 1),
    resetDemoView,
    validateAnswer,
    resetProgress: () => {
      state.progress.completed = {};
      writeProgress();
      updateProgressUi();
      renderChapter();
    },
    getState: () =>
      JSON.parse(
        JSON.stringify({
          chapterId: state.chapterId,
          depth: state.progress.depth,
          completed: state.progress.completed,
          lab: lab(),
          quizSelection: state.quizSelections[state.chapterId] ?? null,
          selectedPointIndex: state.selectedPointIndex,
          manipulateOnly: Boolean(state.progress.manipulateOnly),
          camera: chapterSupportsCamera() ? { ...demoCamera(), view: currentDemoView() } : null,
        }),
      ),
    core: CourseCore,
  });
})();
