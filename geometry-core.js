/**
 * Noyau géométrique SVG/Bézier : aplatissement, diagnostics, booléens dérivés et score IoU.
 * API publique : `window.BezierGeometryCore` (contrat) puis `window.BezierGeometry` (chargeur).
 * @typedef {object} FlattenOptions
 * @property {number} [tolerance]
 * @property {number} [maxDepth]
 */
(function attachBezierGeometryCore(global) {
  "use strict";

  if (global.BezierGeometryCore) return;

  const DEFAULT_OPTIONS = Object.freeze({
    tolerance: 0.25,
    maxDepth: 18,
    maxArcSegments: 4096,
    maxInputSegments: 10000,
    maxPoints: 100000,
  });
  const DEFAULT_TOPOLOGY_LIMITS = Object.freeze({
    maxContours: 4096,
    maxVertices: 250000,
    maxCandidatePairs: 2000000,
    maxContainmentTests: 2000000,
    maxContainmentEdges: 4000000,
  });
  const PARAMETER_COUNTS = Object.freeze({ M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 });
  const TAU = Math.PI * 2;

  const point = (x = 0, y = 0) => ({ x: Number(x), y: Number(y) });

  function normalizeOptions(options = {}) {
    const tolerance = Number(options.tolerance ?? DEFAULT_OPTIONS.tolerance);
    const maxDepth = Math.trunc(Number(options.maxDepth ?? DEFAULT_OPTIONS.maxDepth));
    const maxArcSegments = Math.trunc(Number(options.maxArcSegments ?? DEFAULT_OPTIONS.maxArcSegments));
    const maxInputSegments = Math.trunc(Number(options.maxInputSegments ?? DEFAULT_OPTIONS.maxInputSegments));
    const maxPoints = Math.trunc(Number(options.maxPoints ?? DEFAULT_OPTIONS.maxPoints));
    if (!Number.isFinite(tolerance) || tolerance <= 0)
      throw new Error("La tolérance d’aplatissement doit être strictement positive.");
    if (!Number.isFinite(maxDepth) || maxDepth < 1 || maxDepth > 30)
      throw new Error("La profondeur maximale doit être comprise entre 1 et 30.");
    if (!Number.isFinite(maxArcSegments) || maxArcSegments < 1 || maxArcSegments > 65536)
      throw new Error("Le nombre maximal de segments d’arc est invalide.");
    if (!Number.isFinite(maxInputSegments) || maxInputSegments < 1)
      throw new Error("La limite de segments d’entrée est invalide.");
    if (!Number.isFinite(maxPoints) || maxPoints < 2) throw new Error("La limite de points est invalide.");
    return { tolerance, maxDepth, maxArcSegments, maxInputSegments, maxPoints };
  }

  const midpoint = (a, b) => point((a.x + b.x) * 0.5, (a.y + b.y) * 0.5);

  function distancePointToSegmentSquared(sample, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared <= Number.EPSILON) return (sample.x - start.x) ** 2 + (sample.y - start.y) ** 2;
    const t = Math.max(0, Math.min(1, ((sample.x - start.x) * dx + (sample.y - start.y) * dy) / lengthSquared));
    const px = start.x + t * dx;
    const py = start.y + t * dy;
    return (sample.x - px) ** 2 + (sample.y - py) ** 2;
  }

  function distancePointToSegment(sample, start, end) {
    return Math.sqrt(distancePointToSegmentSquared(sample, start, end));
  }

  function appendPoint(points, candidate, maxPoints) {
    if (!Number.isFinite(candidate.x) || !Number.isFinite(candidate.y))
      throw new Error("L’aplatissement a produit un point non fini.");
    const previous = points[points.length - 1];
    if (previous && previous.x === candidate.x && previous.y === candidate.y) return;
    if (points.length >= maxPoints) throw new Error(`L’aplatissement dépasse la limite de ${maxPoints} points.`);
    points.push(point(candidate.x, candidate.y));
  }

  function appendSample(samples, candidate, t, maxPoints) {
    if (!Number.isFinite(candidate.x) || !Number.isFinite(candidate.y) || !Number.isFinite(t)) {
      throw new Error("L’aplatissement a produit un échantillon non fini.");
    }
    const previous = samples[samples.length - 1];
    if (previous && previous.x === candidate.x && previous.y === candidate.y) return;
    if (samples.length >= maxPoints) throw new Error(`L’aplatissement dépasse la limite de ${maxPoints} points.`);
    samples.push({ x: Number(candidate.x), y: Number(candidate.y), t: Number(t) });
  }

  function flattenQuadraticSamples(start, control, end, options = {}) {
    const settings = normalizeOptions(options);
    const output = [{ x: Number(start.x), y: Number(start.y), t: 0 }];
    function visit(a, b, c, t0, t1, depth) {
      const flatness = distancePointToSegment(b, a, c);
      if (flatness <= settings.tolerance) {
        appendSample(output, c, t1, settings.maxPoints);
        return;
      }
      if (depth >= settings.maxDepth) {
        throw new Error(
          `La tolérance de ${settings.tolerance} px exige une profondeur supérieure à ${settings.maxDepth}.`,
        );
      }
      const ab = midpoint(a, b);
      const bc = midpoint(b, c);
      const center = midpoint(ab, bc);
      const middleT = (t0 + t1) * 0.5;
      visit(a, ab, center, t0, middleT, depth + 1);
      visit(center, bc, c, middleT, t1, depth + 1);
    }
    visit(start, control, end, 0, 1, 0);
    return output;
  }

  function flattenQuadratic(start, control, end, options = {}) {
    return flattenQuadraticSamples(start, control, end, options).map((sample) => point(sample.x, sample.y));
  }

  function flattenCubicSamples(start, control1, control2, end, options = {}) {
    const settings = normalizeOptions(options);
    const output = [{ x: Number(start.x), y: Number(start.y), t: 0 }];
    function visit(a, b, c, d, t0, t1, depth) {
      const flatness = Math.max(distancePointToSegment(b, a, d), distancePointToSegment(c, a, d));
      if (flatness <= settings.tolerance) {
        appendSample(output, d, t1, settings.maxPoints);
        return;
      }
      if (depth >= settings.maxDepth) {
        throw new Error(
          `La tolérance de ${settings.tolerance} px exige une profondeur supérieure à ${settings.maxDepth}.`,
        );
      }
      const ab = midpoint(a, b);
      const bc = midpoint(b, c);
      const cd = midpoint(c, d);
      const abc = midpoint(ab, bc);
      const bcd = midpoint(bc, cd);
      const center = midpoint(abc, bcd);
      const middleT = (t0 + t1) * 0.5;
      visit(a, ab, abc, center, t0, middleT, depth + 1);
      visit(center, bcd, cd, d, middleT, t1, depth + 1);
    }
    visit(start, control1, control2, end, 0, 1, 0);
    return output;
  }

  function flattenCubic(start, control1, control2, end, options = {}) {
    return flattenCubicSamples(start, control1, control2, end, options).map((sample) => point(sample.x, sample.y));
  }

  function vectorAngle(ux, uy, vx, vy) {
    return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  }

  function flattenArcSamples(start, rxValue, ryValue, rotationDegrees, largeArcFlag, sweepFlag, end, options = {}) {
    const settings = normalizeOptions(options);
    let rx = Math.abs(Number(rxValue));
    let ry = Math.abs(Number(ryValue));
    const output = [{ x: Number(start.x), y: Number(start.y), t: 0 }];
    if (start.x === end.x && start.y === end.y) return output;
    if (!Number.isFinite(rx) || !Number.isFinite(ry) || rx === 0 || ry === 0) {
      appendSample(output, end, 1, settings.maxPoints);
      return output;
    }

    const phi = (Number(rotationDegrees) * Math.PI) / 180;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const halfDx = (start.x - end.x) * 0.5;
    const halfDy = (start.y - end.y) * 0.5;
    const x1Prime = cosPhi * halfDx + sinPhi * halfDy;
    const y1Prime = -sinPhi * halfDx + cosPhi * halfDy;
    const radiusScale = x1Prime ** 2 / rx ** 2 + y1Prime ** 2 / ry ** 2;
    if (radiusScale > 1) {
      const scale = Math.sqrt(radiusScale);
      rx *= scale;
      ry *= scale;
    }

    const rxSquared = rx * rx;
    const rySquared = ry * ry;
    const xSquared = x1Prime * x1Prime;
    const ySquared = y1Prime * y1Prime;
    const denominator = rxSquared * ySquared + rySquared * xSquared;
    const numerator = Math.max(0, rxSquared * rySquared - denominator);
    const sign = Boolean(largeArcFlag) === Boolean(sweepFlag) ? -1 : 1;
    const coefficient = denominator <= Number.EPSILON ? 0 : sign * Math.sqrt(numerator / denominator);
    const cxPrime = coefficient * ((rx * y1Prime) / ry);
    const cyPrime = coefficient * (-(ry * x1Prime) / rx);
    const centerX = cosPhi * cxPrime - sinPhi * cyPrime + (start.x + end.x) * 0.5;
    const centerY = sinPhi * cxPrime + cosPhi * cyPrime + (start.y + end.y) * 0.5;
    const ux = (x1Prime - cxPrime) / rx;
    const uy = (y1Prime - cyPrime) / ry;
    const vx = (-x1Prime - cxPrime) / rx;
    const vy = (-y1Prime - cyPrime) / ry;
    const startAngle = Math.atan2(uy, ux);
    let deltaAngle = vectorAngle(ux, uy, vx, vy);
    if (!sweepFlag && deltaAngle > 0) deltaAngle -= TAU;
    if (sweepFlag && deltaAngle < 0) deltaAngle += TAU;

    const maximumRadius = Math.max(rx, ry);
    const cosine = Math.max(-1, Math.min(1, 1 - settings.tolerance / maximumRadius));
    const angleStep = Math.max(1e-6, Math.min(Math.PI / 2, 2 * Math.acos(cosine)));
    const requiredSegments = Math.max(1, Math.ceil(Math.abs(deltaAngle) / angleStep));
    if (requiredSegments > settings.maxArcSegments) {
      throw new Error(
        `La tolérance de ${settings.tolerance} px exige ${requiredSegments} segments d’arc, au-delà de la limite de ${settings.maxArcSegments}.`,
      );
    }
    const segmentCount = requiredSegments;
    if (output.length + segmentCount > settings.maxPoints)
      throw new Error(`L’aplatissement dépasse la limite de ${settings.maxPoints} points.`);
    for (let index = 1; index <= segmentCount; index += 1) {
      if (index === segmentCount) {
        appendSample(output, end, 1, settings.maxPoints);
        continue;
      }
      const angle = startAngle + deltaAngle * (index / segmentCount);
      const cosAngle = Math.cos(angle);
      const sinAngle = Math.sin(angle);
      appendSample(
        output,
        point(
          centerX + cosPhi * rx * cosAngle - sinPhi * ry * sinAngle,
          centerY + sinPhi * rx * cosAngle + cosPhi * ry * sinAngle,
        ),
        index / segmentCount,
        settings.maxPoints,
      );
    }
    return output;
  }

  function flattenArc(start, rxValue, ryValue, rotationDegrees, largeArcFlag, sweepFlag, end, options = {}) {
    return flattenArcSamples(start, rxValue, ryValue, rotationDegrees, largeArcFlag, sweepFlag, end, options).map(
      (sample) => point(sample.x, sample.y),
    );
  }

  function flattenPathData(pathData, options = {}) {
    const settings = normalizeOptions(options);
    const tokenizePathData = global.BezierCore?.tokenizePathData;
    if (typeof tokenizePathData !== "function")
      throw new Error("BezierCore doit être chargé avant l’aplatissement d’un chemin SVG.");
    const tokens = tokenizePathData(pathData);
    const subpaths = [];
    let tokenIndex = 0;
    let command = null;
    let current = point(0, 0);
    let start = point(0, 0);
    let active = null;
    let previousUpper = null;
    let lastCubicControl = null;
    let lastQuadraticControl = null;
    let inputSegments = 0;
    let outputPoints = 0;
    let activePathIndex = -1;
    let segmentIndex = 0;

    const isCommand = (token) => /^[A-Za-z]$/.test(token);
    const number = (token) => {
      const value = Number(token);
      if (!Number.isFinite(value)) throw new Error("Une coordonnée SVG n’est pas finie.");
      return value;
    };
    const absolutePoint = (x, y, relative) => point(relative ? current.x + x : x, relative ? current.y + y : y);
    const resetControls = () => {
      lastCubicControl = null;
      lastQuadraticControl = null;
    };
    const countSegment = () => {
      inputSegments += 1;
      if (inputSegments > settings.maxInputSegments)
        throw new Error(`Le chemin dépasse la limite de ${settings.maxInputSegments} segments.`);
      const counted = segmentIndex;
      segmentIndex += 1;
      return counted;
    };
    const appendToActive = (candidate) => {
      const previousLength = active.points.length;
      appendPoint(active.points, candidate, settings.maxPoints);
      if (active.points.length === previousLength) return;
      outputPoints += 1;
      if (outputPoints > settings.maxPoints)
        throw new Error(`L’aplatissement dépasse la limite totale de ${settings.maxPoints} points.`);
    };
    const appendSegment = (samples, sourceSegment) => {
      let edgeStartT = samples[0]?.t ?? 0;
      for (let index = 1; index < samples.length; index += 1) {
        const sample = samples[index];
        const previous = active.points[active.points.length - 1];
        if (previous.x === sample.x && previous.y === sample.y) continue;
        previous.source = Object.freeze({
          path: activePathIndex,
          segment: sourceSegment,
          t0: edgeStartT,
          t1: sample.t,
        });
        appendToActive(sample);
        edgeStartT = sample.t;
      }
    };
    const lineSamples = (from, to) => [
      { x: from.x, y: from.y, t: 0 },
      { x: to.x, y: to.y, t: 1 },
    ];
    const flush = () => {
      if (!active) return;
      if (active.closed && active.points.length > 1) {
        const first = active.points[0];
        const last = active.points[active.points.length - 1];
        if (first.x === last.x && first.y === last.y) {
          active.points.pop();
          outputPoints -= 1;
        }
      }
      if (active.points.length) subpaths.push(active);
      active = null;
    };
    const begin = (destination) => {
      flush();
      current = point(destination.x, destination.y);
      start = point(destination.x, destination.y);
      active = { points: [point(destination.x, destination.y)], closed: false };
      Object.defineProperty(active, "segments", { value: [], enumerable: false });
      activePathIndex = subpaths.length;
      segmentIndex = 0;
      outputPoints += 1;
      if (outputPoints > settings.maxPoints)
        throw new Error(`L’aplatissement dépasse la limite totale de ${settings.maxPoints} points.`);
      resetControls();
    };
    const ensureActive = () => {
      if (!active) throw new Error("Le chemin SVG doit commencer par M ou m.");
    };
    const recordSegment = (index, primitive) => {
      active.segments[index] = Object.freeze(primitive);
    };

    while (tokenIndex < tokens.length) {
      if (isCommand(tokens[tokenIndex])) {
        command = tokens[tokenIndex];
        tokenIndex += 1;
      } else if (!command) throw new Error("Commande SVG manquante avant une coordonnée.");

      const upper = command.toUpperCase();
      const relative = command !== upper;
      const parameterCount = PARAMETER_COUNTS[upper];
      if (parameterCount == null) throw new Error(`Commande SVG non prise en charge : ${command}.`);
      if (upper === "Z") {
        ensureActive();
        const sourceSegment = countSegment();
        recordSegment(sourceSegment, { type: "L", start: point(current.x, current.y), end: point(start.x, start.y) });
        appendSegment(lineSamples(current, start), sourceSegment);
        active.closed = true;
        current = point(start.x, start.y);
        resetControls();
        previousUpper = "Z";
        command = null;
        continue;
      }

      let groupIndex = 0;
      let consumed = false;
      while (tokenIndex < tokens.length && !isCommand(tokens[tokenIndex])) {
        if (tokenIndex + parameterCount > tokens.length) throw new Error(`Paramètres incomplets pour ${command}.`);
        const values = tokens.slice(tokenIndex, tokenIndex + parameterCount).map(number);
        tokenIndex += parameterCount;
        consumed = true;
        if (upper === "M") {
          const destination = absolutePoint(values[0], values[1], relative);
          if (groupIndex === 0) {
            begin(destination);
            previousUpper = "M";
          } else {
            ensureActive();
            const sourceSegment = countSegment();
            recordSegment(sourceSegment, {
              type: "L",
              start: point(current.x, current.y),
              end: point(destination.x, destination.y),
            });
            appendSegment(lineSamples(current, destination), sourceSegment);
            current = destination;
            resetControls();
            previousUpper = "L";
          }
        } else {
          ensureActive();
          const sourceSegment = countSegment();
          if (upper === "L") {
            const destination = absolutePoint(values[0], values[1], relative);
            recordSegment(sourceSegment, {
              type: "L",
              start: point(current.x, current.y),
              end: point(destination.x, destination.y),
            });
            appendSegment(lineSamples(current, destination), sourceSegment);
            current = destination;
            resetControls();
          } else if (upper === "H") {
            const destination = point(relative ? current.x + values[0] : values[0], current.y);
            recordSegment(sourceSegment, {
              type: "L",
              start: point(current.x, current.y),
              end: point(destination.x, destination.y),
            });
            appendSegment(lineSamples(current, destination), sourceSegment);
            current = destination;
            resetControls();
          } else if (upper === "V") {
            const destination = point(current.x, relative ? current.y + values[0] : values[0]);
            recordSegment(sourceSegment, {
              type: "L",
              start: point(current.x, current.y),
              end: point(destination.x, destination.y),
            });
            appendSegment(lineSamples(current, destination), sourceSegment);
            current = destination;
            resetControls();
          } else if (upper === "C") {
            const control1 = absolutePoint(values[0], values[1], relative);
            const control2 = absolutePoint(values[2], values[3], relative);
            const destination = absolutePoint(values[4], values[5], relative);
            recordSegment(sourceSegment, {
              type: "C",
              start: point(current.x, current.y),
              control1,
              control2,
              end: point(destination.x, destination.y),
            });
            appendSegment(flattenCubicSamples(current, control1, control2, destination, settings), sourceSegment);
            current = destination;
            lastCubicControl = control2;
            lastQuadraticControl = null;
          } else if (upper === "S") {
            const control1 =
              previousUpper === "C" || previousUpper === "S"
                ? point(current.x * 2 - lastCubicControl.x, current.y * 2 - lastCubicControl.y)
                : point(current.x, current.y);
            const control2 = absolutePoint(values[0], values[1], relative);
            const destination = absolutePoint(values[2], values[3], relative);
            recordSegment(sourceSegment, {
              type: "C",
              start: point(current.x, current.y),
              control1,
              control2,
              end: point(destination.x, destination.y),
            });
            appendSegment(flattenCubicSamples(current, control1, control2, destination, settings), sourceSegment);
            current = destination;
            lastCubicControl = control2;
            lastQuadraticControl = null;
          } else if (upper === "Q") {
            const control = absolutePoint(values[0], values[1], relative);
            const destination = absolutePoint(values[2], values[3], relative);
            recordSegment(sourceSegment, {
              type: "Q",
              start: point(current.x, current.y),
              control,
              end: point(destination.x, destination.y),
            });
            appendSegment(flattenQuadraticSamples(current, control, destination, settings), sourceSegment);
            current = destination;
            lastQuadraticControl = control;
            lastCubicControl = null;
          } else if (upper === "T") {
            const control =
              previousUpper === "Q" || previousUpper === "T"
                ? point(current.x * 2 - lastQuadraticControl.x, current.y * 2 - lastQuadraticControl.y)
                : point(current.x, current.y);
            const destination = absolutePoint(values[0], values[1], relative);
            recordSegment(sourceSegment, {
              type: "Q",
              start: point(current.x, current.y),
              control,
              end: point(destination.x, destination.y),
            });
            appendSegment(flattenQuadraticSamples(current, control, destination, settings), sourceSegment);
            current = destination;
            lastQuadraticControl = control;
            lastCubicControl = null;
          } else if (upper === "A") {
            if (![0, 1].includes(values[3]) || ![0, 1].includes(values[4]))
              throw new Error("Les drapeaux d’arc SVG doivent valoir 0 ou 1.");
            const destination = absolutePoint(values[5], values[6], relative);
            recordSegment(sourceSegment, {
              type: "A",
              start: point(current.x, current.y),
              rx: values[0],
              ry: values[1],
              rotation: values[2],
              largeArc: values[3] !== 0,
              sweep: values[4] !== 0,
              end: point(destination.x, destination.y),
            });
            appendSegment(
              flattenArcSamples(
                current,
                values[0],
                values[1],
                values[2],
                values[3] !== 0,
                values[4] !== 0,
                destination,
                settings,
              ),
              sourceSegment,
            );
            current = destination;
            resetControls();
          }
          previousUpper = upper;
        }
        groupIndex += 1;
      }
      if (!consumed) throw new Error(`La commande ${command} ne contient aucun paramètre.`);
    }
    flush();
    return subpaths;
  }

  function closestPointOnFlattenedPath(subpaths, sample) {
    if (!Array.isArray(subpaths)) throw new Error("Les sous-chemins aplatis doivent former un tableau.");
    if (!Number.isFinite(sample?.x) || !Number.isFinite(sample?.y))
      throw new Error("Le point de proximité doit être fini.");
    let best = null;
    let bestDistanceSquared = Infinity;

    for (const subpath of subpaths) {
      const points = Array.isArray(subpath?.points) ? subpath.points : [];
      const edgeCount = subpath?.closed ? points.length : Math.max(0, points.length - 1);
      for (let edgeIndex = 0; edgeIndex < edgeCount; edgeIndex += 1) {
        const startPoint = points[edgeIndex];
        const endPoint = points[(edgeIndex + 1) % points.length];
        const source = startPoint?.source;
        if (!source || !endPoint) continue;
        const dx = endPoint.x - startPoint.x;
        const dy = endPoint.y - startPoint.y;
        const lengthSquared = dx * dx + dy * dy;
        const u =
          lengthSquared <= Number.EPSILON
            ? 0
            : Math.max(
                0,
                Math.min(1, ((sample.x - startPoint.x) * dx + (sample.y - startPoint.y) * dy) / lengthSquared),
              );
        const x = startPoint.x + u * dx;
        const y = startPoint.y + u * dy;
        const distanceSquared = (sample.x - x) ** 2 + (sample.y - y) ** 2;
        if (distanceSquared >= bestDistanceSquared) continue;
        bestDistanceSquared = distanceSquared;
        best = {
          point: { x, y },
          distance: Math.sqrt(distanceSquared),
          path: source.path,
          segment: source.segment,
          t0: source.t0,
          t1: source.t1,
          t: source.t0 + (source.t1 - source.t0) * u,
        };
      }
    }
    return best;
  }

  function arcEvaluationParameters(primitive) {
    const startPoint = primitive.start;
    const endPoint = primitive.end;
    let rx = Math.abs(Number(primitive.rx));
    let ry = Math.abs(Number(primitive.ry));
    if (!rx || !ry || (startPoint.x === endPoint.x && startPoint.y === endPoint.y)) return null;
    const phi = (Number(primitive.rotation) * Math.PI) / 180;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const halfDx = (startPoint.x - endPoint.x) * 0.5;
    const halfDy = (startPoint.y - endPoint.y) * 0.5;
    const x1Prime = cosPhi * halfDx + sinPhi * halfDy;
    const y1Prime = -sinPhi * halfDx + cosPhi * halfDy;
    const radiusScale = x1Prime ** 2 / rx ** 2 + y1Prime ** 2 / ry ** 2;
    if (radiusScale > 1) {
      const scale = Math.sqrt(radiusScale);
      rx *= scale;
      ry *= scale;
    }
    const denominator = rx ** 2 * y1Prime ** 2 + ry ** 2 * x1Prime ** 2;
    const numerator = Math.max(0, rx ** 2 * ry ** 2 - denominator);
    const sign = Boolean(primitive.largeArc) === Boolean(primitive.sweep) ? -1 : 1;
    const coefficient = denominator <= Number.EPSILON ? 0 : sign * Math.sqrt(numerator / denominator);
    const cxPrime = (coefficient * rx * y1Prime) / ry;
    const cyPrime = (coefficient * -ry * x1Prime) / rx;
    const centerX = cosPhi * cxPrime - sinPhi * cyPrime + (startPoint.x + endPoint.x) * 0.5;
    const centerY = sinPhi * cxPrime + cosPhi * cyPrime + (startPoint.y + endPoint.y) * 0.5;
    const ux = (x1Prime - cxPrime) / rx;
    const uy = (y1Prime - cyPrime) / ry;
    const vx = (-x1Prime - cxPrime) / rx;
    const vy = (-y1Prime - cyPrime) / ry;
    const startAngle = Math.atan2(uy, ux);
    let deltaAngle = vectorAngle(ux, uy, vx, vy);
    if (!primitive.sweep && deltaAngle > 0) deltaAngle -= TAU;
    if (primitive.sweep && deltaAngle < 0) deltaAngle += TAU;
    return { rx, ry, cosPhi, sinPhi, centerX, centerY, startAngle, deltaAngle };
  }

  function evaluatePrimitive(primitive, t) {
    const u = Math.max(0, Math.min(1, t));
    const mt = 1 - u;
    if (primitive.type === "L") {
      const dx = primitive.end.x - primitive.start.x;
      const dy = primitive.end.y - primitive.start.y;
      return {
        point: { x: primitive.start.x + dx * u, y: primitive.start.y + dy * u },
        derivative: { x: dx, y: dy },
        secondDerivative: { x: 0, y: 0 },
      };
    }
    if (primitive.type === "Q") {
      const x = mt * mt * primitive.start.x + 2 * mt * u * primitive.control.x + u * u * primitive.end.x;
      const y = mt * mt * primitive.start.y + 2 * mt * u * primitive.control.y + u * u * primitive.end.y;
      const dx = 2 * (mt * (primitive.control.x - primitive.start.x) + u * (primitive.end.x - primitive.control.x));
      const dy = 2 * (mt * (primitive.control.y - primitive.start.y) + u * (primitive.end.y - primitive.control.y));
      return {
        point: { x, y },
        derivative: { x: dx, y: dy },
        secondDerivative: {
          x: 2 * (primitive.end.x - 2 * primitive.control.x + primitive.start.x),
          y: 2 * (primitive.end.y - 2 * primitive.control.y + primitive.start.y),
        },
      };
    }
    if (primitive.type === "C") {
      const x =
        mt ** 3 * primitive.start.x +
        3 * mt * mt * u * primitive.control1.x +
        3 * mt * u * u * primitive.control2.x +
        u ** 3 * primitive.end.x;
      const y =
        mt ** 3 * primitive.start.y +
        3 * mt * mt * u * primitive.control1.y +
        3 * mt * u * u * primitive.control2.y +
        u ** 3 * primitive.end.y;
      const dx =
        3 * mt * mt * (primitive.control1.x - primitive.start.x) +
        6 * mt * u * (primitive.control2.x - primitive.control1.x) +
        3 * u * u * (primitive.end.x - primitive.control2.x);
      const dy =
        3 * mt * mt * (primitive.control1.y - primitive.start.y) +
        6 * mt * u * (primitive.control2.y - primitive.control1.y) +
        3 * u * u * (primitive.end.y - primitive.control2.y);
      return {
        point: { x, y },
        derivative: { x: dx, y: dy },
        secondDerivative: {
          x:
            6 * mt * (primitive.control2.x - 2 * primitive.control1.x + primitive.start.x) +
            6 * u * (primitive.end.x - 2 * primitive.control2.x + primitive.control1.x),
          y:
            6 * mt * (primitive.control2.y - 2 * primitive.control1.y + primitive.start.y) +
            6 * u * (primitive.end.y - 2 * primitive.control2.y + primitive.control1.y),
        },
      };
    }
    if (primitive.type === "A") {
      const parameters = arcEvaluationParameters(primitive);
      if (!parameters) return evaluatePrimitive({ type: "L", start: primitive.start, end: primitive.end }, u);
      const angle = parameters.startAngle + parameters.deltaAngle * u;
      const cosAngle = Math.cos(angle);
      const sinAngle = Math.sin(angle);
      const angleRate = parameters.deltaAngle;
      const localDx = -parameters.rx * sinAngle;
      const localDy = parameters.ry * cosAngle;
      const localDdx = -parameters.rx * cosAngle;
      const localDdy = -parameters.ry * sinAngle;
      return {
        point: {
          x:
            parameters.centerX +
            parameters.cosPhi * parameters.rx * cosAngle -
            parameters.sinPhi * parameters.ry * sinAngle,
          y:
            parameters.centerY +
            parameters.sinPhi * parameters.rx * cosAngle +
            parameters.cosPhi * parameters.ry * sinAngle,
        },
        derivative: {
          x: (parameters.cosPhi * localDx - parameters.sinPhi * localDy) * angleRate,
          y: (parameters.sinPhi * localDx + parameters.cosPhi * localDy) * angleRate,
        },
        secondDerivative: {
          x: (parameters.cosPhi * localDdx - parameters.sinPhi * localDdy) * angleRate ** 2,
          y: (parameters.sinPhi * localDdx + parameters.cosPhi * localDdy) * angleRate ** 2,
        },
      };
    }
    throw new Error(`Primitive SVG inconnue : ${primitive.type}.`);
  }

  function closestPointOnPathData(pathData, sample, options = {}) {
    if (!Number.isFinite(sample?.x) || !Number.isFinite(sample?.y))
      throw new Error("Le point de proximité continue doit être fini.");
    const maxIterations = Math.trunc(Number(options.maxClosestIterations ?? 32));
    if (!Number.isFinite(maxIterations) || maxIterations < 8 || maxIterations > 64)
      throw new Error("Le budget de raffinement continu doit être compris entre 8 et 64.");
    const subpaths = flattenPathData(pathData, options);
    const coarse = closestPointOnFlattenedPath(subpaths, sample);
    if (!coarse) return null;
    const primitive = subpaths[coarse.path]?.segments?.[coarse.segment];
    if (!primitive) return coarse;
    if (primitive.type === "L") {
      const evaluated = evaluatePrimitive(primitive, coarse.t);
      const correction = { x: evaluated.point.x - sample.x, y: evaluated.point.y - sample.y };
      const distance = Math.hypot(correction.x, correction.y);
      return {
        ...coarse,
        point: evaluated.point,
        distance,
        correction,
        direction: distance ? { x: correction.x / distance, y: correction.y / distance } : { x: 0, y: 0 },
      };
    }

    const span = Math.max(1e-6, Math.abs(coarse.t1 - coarse.t0));
    let low = Math.max(0, Math.min(coarse.t0, coarse.t1) - span);
    let high = Math.min(1, Math.max(coarse.t0, coarse.t1) + span);
    const distanceSquaredAt = (t) => {
      const candidate = evaluatePrimitive(primitive, t).point;
      return (candidate.x - sample.x) ** 2 + (candidate.y - sample.y) ** 2;
    };
    let t = Math.max(low, Math.min(high, coarse.t));
    for (let iteration = 0; iteration < Math.min(12, maxIterations); iteration += 1) {
      const evaluated = evaluatePrimitive(primitive, t);
      const px = evaluated.point.x - sample.x;
      const py = evaluated.point.y - sample.y;
      const numerator = px * evaluated.derivative.x + py * evaluated.derivative.y;
      const denominator =
        evaluated.derivative.x ** 2 +
        evaluated.derivative.y ** 2 +
        px * evaluated.secondDerivative.x +
        py * evaluated.secondDerivative.y;
      if (Math.abs(denominator) <= 1e-14) break;
      const next = Math.max(low, Math.min(high, t - numerator / denominator));
      if (Math.abs(next - t) <= 1e-12) {
        t = next;
        break;
      }
      t = next;
    }
    const golden = (Math.sqrt(5) - 1) / 2;
    let left = high - (high - low) * golden;
    let right = low + (high - low) * golden;
    let leftDistance = distanceSquaredAt(left);
    let rightDistance = distanceSquaredAt(right);
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      if (leftDistance <= rightDistance) {
        high = right;
        right = left;
        rightDistance = leftDistance;
        left = high - (high - low) * golden;
        leftDistance = distanceSquaredAt(left);
      } else {
        low = left;
        left = right;
        leftDistance = rightDistance;
        right = low + (high - low) * golden;
        rightDistance = distanceSquaredAt(right);
      }
    }
    const candidates = [t, low, high, (low + high) / 2, 0, 1];
    t = candidates.reduce(
      (best, candidate) => (distanceSquaredAt(candidate) < distanceSquaredAt(best) ? candidate : best),
      t,
    );
    const evaluated = evaluatePrimitive(primitive, t);
    const correction = { x: evaluated.point.x - sample.x, y: evaluated.point.y - sample.y };
    const distance = Math.hypot(correction.x, correction.y);
    return {
      point: evaluated.point,
      distance,
      correction,
      direction: distance ? { x: correction.x / distance, y: correction.y / distance } : { x: 0, y: 0 },
      path: coarse.path,
      segment: coarse.segment,
      t0: coarse.t0,
      t1: coarse.t1,
      t,
    };
  }

  function signedArea(points) {
    if (!Array.isArray(points)) throw new Error("Les points de l’aire signée doivent former un tableau.");
    if (!points.length) return 0;
    const origin = points[0];
    if (!Number.isFinite(origin?.x) || !Number.isFinite(origin?.y)) {
      throw new Error("Le calcul d’aire exige des coordonnées finies.");
    }

    // Trianguler dans un repère local évite l’annulation catastrophique de la
    // formule shoelace lorsque toute une petite forme est fortement translatée.
    // La compensation de Neumaier conserve ensuite les termes de faible aire.
    let twiceArea = 0;
    let compensation = 0;
    for (let index = 1; index < points.length; index += 1) {
      const currentPoint = points[index];
      if (!Number.isFinite(currentPoint?.x) || !Number.isFinite(currentPoint?.y)) {
        throw new Error("Le calcul d’aire exige des coordonnées finies.");
      }
      if (index >= points.length - 1) continue;
      const nextPoint = points[index + 1];
      if (!Number.isFinite(nextPoint?.x) || !Number.isFinite(nextPoint?.y)) {
        throw new Error("Le calcul d’aire exige des coordonnées finies.");
      }
      const currentX = currentPoint.x - origin.x;
      const currentY = currentPoint.y - origin.y;
      const nextX = nextPoint.x - origin.x;
      const nextY = nextPoint.y - origin.y;
      const term = currentX * nextY - nextX * currentY;
      if (!Number.isFinite(term)) throw new Error("Le calcul d’aire a produit une valeur non finie.");
      const nextArea = twiceArea + term;
      compensation += Math.abs(twiceArea) >= Math.abs(term) ? twiceArea - nextArea + term : term - nextArea + twiceArea;
      if (!Number.isFinite(nextArea) || !Number.isFinite(compensation)) {
        throw new Error("Le calcul d’aire a produit une valeur non finie.");
      }
      twiceArea = nextArea;
    }
    const area = (twiceArea + compensation) * 0.5;
    if (!Number.isFinite(area)) throw new Error("Le calcul d’aire a produit une valeur non finie.");
    return Object.is(area, -0) ? 0 : area;
  }

  function cloneVertex(vertex) {
    const cloned = point(vertex.x, vertex.y);
    if (vertex.source) cloned.source = Object.freeze({ ...vertex.source });
    return cloned;
  }

  function positionsEqual(a, b, epsilon) {
    return Math.abs(a.x - b.x) <= epsilon && Math.abs(a.y - b.y) <= epsilon;
  }

  function removeRepeatedVertices(points, closed, epsilon) {
    const cleaned = [];
    for (const candidate of points) {
      if (!Number.isFinite(candidate?.x) || !Number.isFinite(candidate?.y))
        throw new Error("Un contour contient une coordonnée non finie.");
      const previous = cleaned[cleaned.length - 1];
      if (previous && positionsEqual(previous, candidate, epsilon)) {
        if (candidate.source) previous.source = Object.freeze({ ...candidate.source });
        continue;
      }
      cleaned.push(cloneVertex(candidate));
    }
    if (closed && cleaned.length > 1 && positionsEqual(cleaned[0], cleaned.at(-1), epsilon)) cleaned.pop();
    return cleaned;
  }

  function pointOnSegment(sample, startPoint, endPoint, epsilon) {
    const cross =
      (endPoint.x - startPoint.x) * (sample.y - startPoint.y) - (endPoint.y - startPoint.y) * (sample.x - startPoint.x);
    const scale = Math.max(1, Math.abs(endPoint.x - startPoint.x), Math.abs(endPoint.y - startPoint.y));
    if (Math.abs(cross) > epsilon * scale) return false;
    return (
      sample.x >= Math.min(startPoint.x, endPoint.x) - epsilon &&
      sample.x <= Math.max(startPoint.x, endPoint.x) + epsilon &&
      sample.y >= Math.min(startPoint.y, endPoint.y) - epsilon &&
      sample.y <= Math.max(startPoint.y, endPoint.y) + epsilon
    );
  }

  function pointInRing(sample, points, epsilon) {
    let inside = false;
    for (let index = 0, previousIndex = points.length - 1; index < points.length; previousIndex = index, index += 1) {
      const currentPoint = points[index];
      const previousPoint = points[previousIndex];
      if (pointOnSegment(sample, previousPoint, currentPoint, epsilon)) return "boundary";
      const crosses =
        currentPoint.y > sample.y !== previousPoint.y > sample.y &&
        sample.x <
          ((previousPoint.x - currentPoint.x) * (sample.y - currentPoint.y)) / (previousPoint.y - currentPoint.y) +
            currentPoint.x;
      if (crosses) inside = !inside;
    }
    return inside ? "inside" : "outside";
  }

  function segmentsIntersect(a, b, c, d, epsilon) {
    const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const abC = cross(a, b, c);
    const abD = cross(a, b, d);
    const cdA = cross(c, d, a);
    const cdB = cross(c, d, b);
    const scale = Math.max(1, Math.abs(b.x - a.x), Math.abs(b.y - a.y), Math.abs(d.x - c.x), Math.abs(d.y - c.y));
    const threshold = epsilon * scale;
    if (
      ((abC > threshold && abD < -threshold) || (abC < -threshold && abD > threshold)) &&
      ((cdA > threshold && cdB < -threshold) || (cdA < -threshold && cdB > threshold))
    )
      return true;
    return (
      (Math.abs(abC) <= threshold && pointOnSegment(c, a, b, epsilon)) ||
      (Math.abs(abD) <= threshold && pointOnSegment(d, a, b, epsilon)) ||
      (Math.abs(cdA) <= threshold && pointOnSegment(a, c, d, epsilon)) ||
      (Math.abs(cdB) <= threshold && pointOnSegment(b, c, d, epsilon))
    );
  }

  function segmentIntersectionDetails(a, b, c, d, epsilon) {
    const rx = b.x - a.x;
    const ry = b.y - a.y;
    const sx = d.x - c.x;
    const sy = d.y - c.y;
    const cross = (x1, y1, x2, y2) => x1 * y2 - y1 * x2;
    const denominator = cross(rx, ry, sx, sy);
    const qx = c.x - a.x;
    const qy = c.y - a.y;
    const scale = Math.max(1, Math.hypot(rx, ry), Math.hypot(sx, sy));
    const threshold = epsilon * scale;
    if (Math.abs(denominator) > threshold) {
      const firstT = cross(qx, qy, sx, sy) / denominator;
      const secondT = cross(qx, qy, rx, ry) / denominator;
      const parameterEpsilon = epsilon / scale;
      if (
        firstT < -parameterEpsilon ||
        firstT > 1 + parameterEpsilon ||
        secondT < -parameterEpsilon ||
        secondT > 1 + parameterEpsilon
      )
        return null;
      const u = Math.max(0, Math.min(1, firstT));
      const v = Math.max(0, Math.min(1, secondT));
      return {
        kind:
          u <= parameterEpsilon || u >= 1 - parameterEpsilon || v <= parameterEpsilon || v >= 1 - parameterEpsilon
            ? "touch"
            : "crossing",
        point: { x: a.x + rx * u, y: a.y + ry * u },
        firstT: u,
        secondT: v,
      };
    }

    if (Math.abs(cross(qx, qy, rx, ry)) > threshold) return null;
    const useX = Math.abs(rx) >= Math.abs(ry);
    const divisor = useX ? rx : ry;
    if (Math.abs(divisor) <= epsilon) return null;
    const start = (useX ? c.x - a.x : c.y - a.y) / divisor;
    const end = (useX ? d.x - a.x : d.y - a.y) / divisor;
    const overlapStart = Math.max(0, Math.min(start, end));
    const overlapEnd = Math.min(1, Math.max(start, end));
    const parameterEpsilon = epsilon / scale;
    if (overlapEnd < overlapStart - parameterEpsilon) return null;
    const firstT = Math.max(0, Math.min(1, (overlapStart + overlapEnd) / 2));
    const x = a.x + rx * firstT;
    const y = a.y + ry * firstT;
    const secondLengthSquared = sx * sx + sy * sy;
    const secondT =
      secondLengthSquared <= Number.EPSILON
        ? 0
        : Math.max(0, Math.min(1, ((x - c.x) * sx + (y - c.y) * sy) / secondLengthSquared));
    return {
      kind: overlapEnd - overlapStart <= parameterEpsilon ? "touch" : "overlap",
      point: { x, y },
      firstT,
      secondT,
    };
  }

  function findSelfIntersections(subpaths, options = {}) {
    if (!Array.isArray(subpaths)) throw new Error("Les sous-chemins à inspecter doivent former un tableau.");
    const epsilon = Number(options.positionEpsilon ?? 1e-8);
    const maxIntersections = Math.trunc(Number(options.maxIntersections ?? 1000));
    const maxCandidatePairs = Math.trunc(Number(options.maxCandidatePairs ?? 2000000));
    if (!Number.isFinite(epsilon) || epsilon <= 0)
      throw new Error("La tolérance d’intersection doit être strictement positive.");
    if (!Number.isFinite(maxIntersections) || maxIntersections < 1)
      throw new Error("Le budget d’intersections est invalide.");
    if (!Number.isFinite(maxCandidatePairs) || maxCandidatePairs < 1)
      throw new Error("Le budget de paires candidates est invalide.");
    const intersections = [];
    let candidatePairs = 0;

    subpaths.forEach((subpath, pathIndex) => {
      const points = Array.isArray(subpath?.points) ? subpath.points : [];
      const edgeCount = subpath?.closed ? points.length : Math.max(0, points.length - 1);
      const edges = [];
      for (let edgeIndex = 0; edgeIndex < edgeCount; edgeIndex += 1) {
        const start = points[edgeIndex];
        const end = points[(edgeIndex + 1) % points.length];
        if (!start || !end || positionsEqual(start, end, epsilon)) continue;
        edges.push({
          edgeIndex,
          start,
          end,
          minX: Math.min(start.x, end.x),
          maxX: Math.max(start.x, end.x),
          minY: Math.min(start.y, end.y),
          maxY: Math.max(start.y, end.y),
        });
      }
      edges.sort((a, b) => a.minX - b.minX || a.minY - b.minY || a.edgeIndex - b.edgeIndex);
      for (let firstIndex = 0; firstIndex < edges.length; firstIndex += 1) {
        const first = edges[firstIndex];
        for (let secondIndex = firstIndex + 1; secondIndex < edges.length; secondIndex += 1) {
          const second = edges[secondIndex];
          if (second.minX > first.maxX + epsilon) break;
          if (second.minY > first.maxY + epsilon || second.maxY < first.minY - epsilon) continue;
          const distance = Math.abs(first.edgeIndex - second.edgeIndex);
          const adjacent = distance === 1 || (Boolean(subpath?.closed) && distance === edgeCount - 1);
          if (adjacent) continue;
          candidatePairs += 1;
          if (candidatePairs > maxCandidatePairs)
            throw new Error("Budget de paires candidates d’intersection dépassé.");
          const detail = segmentIntersectionDetails(first.start, first.end, second.start, second.end, epsilon);
          if (!detail) continue;
          const branch = (edge, u) => {
            const source = edge.start.source || { path: pathIndex, segment: edge.edgeIndex, t0: 0, t1: 1 };
            return {
              path: source.path ?? pathIndex,
              segment: source.segment,
              edge: edge.edgeIndex,
              t0: source.t0,
              t1: source.t1,
              t: source.t0 + (source.t1 - source.t0) * u,
            };
          };
          const branches = [branch(first, detail.firstT), branch(second, detail.secondT)].sort(
            (a, b) => a.path - b.path || a.segment - b.segment || a.t - b.t || a.edge - b.edge,
          );
          const duplicate = intersections.some(
            (item) =>
              Math.hypot(item.point.x - detail.point.x, item.point.y - detail.point.y) <= epsilon &&
              item.branches.every((existing, index) => {
                const candidate = branches[index];
                return (
                  candidate &&
                  existing.path === candidate.path &&
                  existing.segment === candidate.segment &&
                  Math.abs(existing.t - candidate.t) <= epsilon
                );
              }),
          );
          if (duplicate) continue;
          intersections.push({
            id: `intersection:${pathIndex}:${first.edgeIndex}:${second.edgeIndex}`,
            kind: detail.kind,
            point: detail.point,
            path: pathIndex,
            branches,
          });
          if (intersections.length > maxIntersections) throw new Error("Budget d’intersections dépassé.");
        }
      }
    });
    return intersections.sort(
      (a, b) =>
        a.path - b.path ||
        a.branches[0].segment - b.branches[0].segment ||
        a.branches[0].t - b.branches[0].t ||
        a.branches[1].segment - b.branches[1].segment ||
        a.branches[1].t - b.branches[1].t,
    );
  }

  function inspectRingBoundaries(candidates, epsilon, maxCandidatePairs) {
    const edges = [];
    candidates.forEach((candidate, ringIndex) => {
      candidate.ringIndex = ringIndex;
      candidate.bounds = {
        minX: Infinity,
        minY: Infinity,
        maxX: -Infinity,
        maxY: -Infinity,
      };
      for (let edgeIndex = 0; edgeIndex < candidate.points.length; edgeIndex += 1) {
        const start = candidate.points[edgeIndex];
        const end = candidate.points[(edgeIndex + 1) % candidate.points.length];
        const minX = Math.min(start.x, end.x);
        const minY = Math.min(start.y, end.y);
        const maxX = Math.max(start.x, end.x);
        const maxY = Math.max(start.y, end.y);
        candidate.bounds.minX = Math.min(candidate.bounds.minX, minX);
        candidate.bounds.minY = Math.min(candidate.bounds.minY, minY);
        candidate.bounds.maxX = Math.max(candidate.bounds.maxX, maxX);
        candidate.bounds.maxY = Math.max(candidate.bounds.maxY, maxY);
        edges.push({ ringIndex, edgeIndex, start, end, minX, minY, maxX, maxY });
      }
    });

    edges.sort((a, b) => a.minX - b.minX || a.minY - b.minY || a.ringIndex - b.ringIndex || a.edgeIndex - b.edgeIndex);
    const selfIntersections = new Set();
    const boundaryIntersections = new Map();
    let candidatePairs = 0;
    const recordBoundaryIntersection = (firstRing, secondRing) => {
      if (!boundaryIntersections.has(firstRing)) boundaryIntersections.set(firstRing, new Set());
      if (!boundaryIntersections.has(secondRing)) boundaryIntersections.set(secondRing, new Set());
      boundaryIntersections.get(firstRing).add(secondRing);
      boundaryIntersections.get(secondRing).add(firstRing);
    };

    for (let firstIndex = 0; firstIndex < edges.length; firstIndex += 1) {
      const first = edges[firstIndex];
      for (let secondIndex = firstIndex + 1; secondIndex < edges.length; secondIndex += 1) {
        const second = edges[secondIndex];
        if (second.minX > first.maxX + epsilon) break;
        if (first.ringIndex === second.ringIndex) {
          const edgeCount = candidates[first.ringIndex].points.length;
          const distance = Math.abs(first.edgeIndex - second.edgeIndex);
          if (distance === 1 || distance === edgeCount - 1) continue;
        }
        candidatePairs += 1;
        if (candidatePairs > maxCandidatePairs) {
          throw new Error("Budget de paires candidates de normalisation dépassé.");
        }
        if (second.minY > first.maxY + epsilon || second.maxY < first.minY - epsilon) continue;
        if (!segmentsIntersect(first.start, first.end, second.start, second.end, epsilon)) continue;
        if (first.ringIndex === second.ringIndex) selfIntersections.add(first.ringIndex);
        else recordBoundaryIntersection(first.ringIndex, second.ringIndex);
      }
    }
    return { selfIntersections, boundaryIntersections };
  }

  function reverseClosedVertices(points) {
    const count = points.length;
    return Array.from({ length: count }, (_unused, index) => {
      const originalIndex = count - 1 - index;
      const vertex = point(points[originalIndex].x, points[originalIndex].y);
      const originalSource = points[(originalIndex - 1 + count) % count].source;
      if (originalSource)
        vertex.source = Object.freeze({
          ...originalSource,
          t0: originalSource.t1,
          t1: originalSource.t0,
        });
      return vertex;
    });
  }

  function normalizeContours(subpaths, options = {}) {
    if (!Array.isArray(subpaths)) throw new Error("Les sous-chemins à normaliser doivent former un tableau.");
    const positionEpsilon = Number(options.positionEpsilon ?? 1e-8);
    const areaEpsilon = Number(options.areaEpsilon ?? 1e-8);
    const maxContours = Math.trunc(Number(options.maxContours ?? DEFAULT_TOPOLOGY_LIMITS.maxContours));
    const maxVertices = Math.trunc(Number(options.maxVertices ?? DEFAULT_TOPOLOGY_LIMITS.maxVertices));
    const maxCandidatePairs = Math.trunc(
      Number(options.maxCandidatePairs ?? DEFAULT_TOPOLOGY_LIMITS.maxCandidatePairs),
    );
    const maxContainmentTests = Math.trunc(
      Number(options.maxContainmentTests ?? DEFAULT_TOPOLOGY_LIMITS.maxContainmentTests),
    );
    const maxContainmentEdges = Math.trunc(
      Number(options.maxContainmentEdges ?? DEFAULT_TOPOLOGY_LIMITS.maxContainmentEdges),
    );
    if (!Number.isFinite(positionEpsilon) || positionEpsilon <= 0)
      throw new Error("La tolérance de position doit être strictement positive.");
    if (!Number.isFinite(areaEpsilon) || areaEpsilon < 0) throw new Error("La tolérance d’aire est invalide.");
    if (!Number.isFinite(maxContours) || maxContours < 1) throw new Error("La limite de contours est invalide.");
    if (!Number.isFinite(maxVertices) || maxVertices < 2) throw new Error("La limite agrégée de sommets est invalide.");
    if (!Number.isFinite(maxCandidatePairs) || maxCandidatePairs < 1)
      throw new Error("Le budget de paires candidates est invalide.");
    if (!Number.isFinite(maxContainmentTests) || maxContainmentTests < 1)
      throw new Error("Le budget de tests d’imbrication est invalide.");
    if (!Number.isFinite(maxContainmentEdges) || maxContainmentEdges < 1)
      throw new Error("Le budget d’arêtes d’imbrication est invalide.");
    if (subpaths.length > maxContours)
      throw new Error(`La normalisation dépasse la limite de ${maxContours} contours.`);

    const openContours = [];
    const rejected = [];
    const candidates = [];
    let inputVertices = 0;
    subpaths.forEach((subpath, pathIndex) => {
      const closed = Boolean(subpath?.closed);
      const inputPoints = Array.isArray(subpath?.points) ? subpath.points : [];
      inputVertices += inputPoints.length;
      if (inputVertices > maxVertices)
        throw new Error(`La normalisation dépasse la limite agrégée de ${maxVertices} sommets.`);
      const points = removeRepeatedVertices(inputPoints, closed, positionEpsilon);
      if (!closed) {
        if (points.length >= 2) openContours.push({ path: pathIndex, points, closed: false });
        else rejected.push({ path: pathIndex, reason: "open-too-short" });
        return;
      }
      if (points.length < 3) {
        rejected.push({ path: pathIndex, reason: "closed-too-short" });
        return;
      }
      const area = signedArea(points);
      if (Math.abs(area) <= areaEpsilon) {
        rejected.push({ path: pathIndex, reason: "degenerate-area" });
        return;
      }
      candidates.push({ path: pathIndex, points, originalArea: area, absoluteArea: Math.abs(area) });
    });

    const { selfIntersections, boundaryIntersections } = inspectRingBoundaries(
      candidates,
      positionEpsilon,
      maxCandidatePairs,
    );
    selfIntersections.forEach((ringIndex) => {
      rejected.push({ path: candidates[ringIndex].path, reason: "self-intersection" });
    });

    const accepted = [];
    const byArea = candidates
      .filter((candidate) => !selfIntersections.has(candidate.ringIndex))
      .sort((a, b) => b.absoluteArea - a.absoluteArea || a.path - b.path);
    let containmentTests = 0;
    let containmentEdges = 0;
    for (const candidate of byArea) {
      const collidingRings = boundaryIntersections.get(candidate.ringIndex);
      if (collidingRings && accepted.some((other) => collidingRings.has(other.ringIndex))) {
        rejected.push({ path: candidate.path, reason: "ambiguous-boundary" });
        continue;
      }
      const parents = [];
      for (const other of accepted) {
        containmentTests += 1;
        if (containmentTests > maxContainmentTests) {
          throw new Error("Budget de tests d’imbrication de normalisation dépassé.");
        }
        if (other.absoluteArea <= candidate.absoluteArea + areaEpsilon) continue;
        const sample = candidate.points[0];
        if (
          sample.x < other.bounds.minX - positionEpsilon ||
          sample.x > other.bounds.maxX + positionEpsilon ||
          sample.y < other.bounds.minY - positionEpsilon ||
          sample.y > other.bounds.maxY + positionEpsilon
        )
          continue;
        containmentEdges += other.points.length;
        if (containmentEdges > maxContainmentEdges) {
          throw new Error("Budget d’arêtes d’imbrication de normalisation dépassé.");
        }
        if (pointInRing(sample, other.points, positionEpsilon) === "inside") parents.push(other);
      }
      parents.sort((a, b) => a.absoluteArea - b.absoluteArea || a.path - b.path);
      const parent = parents[0] || null;
      const depth = parent ? parent.depth + 1 : 0;
      const shouldBeCounterClockwise = depth % 2 === 0;
      const isCounterClockwise = candidate.originalArea > 0;
      const points =
        shouldBeCounterClockwise === isCounterClockwise ? candidate.points : reverseClosedVertices(candidate.points);
      const area = signedArea(points);
      accepted.push({
        ringIndex: candidate.ringIndex,
        bounds: candidate.bounds,
        path: candidate.path,
        points,
        closed: true,
        area: Math.abs(area),
        signedArea: area,
        orientation: area > 0 ? "counterClockwise" : "clockwise",
        role: depth % 2 === 0 ? "exterior" : "hole",
        depth,
        parent: parent?.path ?? null,
        absoluteArea: candidate.absoluteArea,
      });
    }

    const contours = accepted
      .sort((a, b) => a.path - b.path)
      .map(({ absoluteArea: _absoluteArea, ringIndex: _ringIndex, bounds: _bounds, ...contour }) => contour);
    rejected.sort((a, b) => a.path - b.path || a.reason.localeCompare(b.reason));
    openContours.sort((a, b) => a.path - b.path);
    return { contours, openContours, rejected };
  }

  function diagnoseContours(subpaths, options = {}) {
    if (!Array.isArray(subpaths)) throw new Error("Les sous-chemins à diagnostiquer doivent former un tableau.");
    const epsilon = Number(options.positionEpsilon ?? 1e-8);
    const redundancyEpsilon = Number(options.redundancyEpsilon ?? 1e-8);
    const expectedClosed = options.expectedClosed !== false;
    if (!Number.isFinite(redundancyEpsilon) || redundancyEpsilon < 0)
      throw new Error("La tolérance de redondance est invalide.");
    const issues = [];
    const addIssue = (issue) =>
      issues.push({
        id: `${issue.code}:${issue.path}:${issues.length}`,
        segments: [],
        ...issue,
      });

    subpaths.forEach((subpath, pathIndex) => {
      const points = Array.isArray(subpath?.points) ? subpath.points : [];
      if (!subpath?.closed && expectedClosed) {
        addIssue({
          code: "open-contour",
          severity: "warning",
          path: pathIndex,
          message: "Ce contour est ouvert.",
          recommendation: "Fermez-le seulement si la forme doit délimiter une région.",
          action: { id: "close-contour", label: "Fermer le contour" },
        });
      }
      for (let index = 1; index < points.length; index += 1) {
        if (!positionsEqual(points[index - 1], points[index], epsilon)) continue;
        addIssue({
          code: "repeated-vertex",
          severity: "warning",
          path: pathIndex,
          vertex: index,
          segments: [Math.max(0, index - 1), index],
          message: "Deux sommets consécutifs occupent la même position.",
          recommendation: "Supprimez le sommet répété pour éviter un segment nul.",
          action: { id: "remove-repeated", label: "Supprimer le doublon" },
        });
      }
      if (subpath?.closed && points.length > 1 && positionsEqual(points[0], points.at(-1), epsilon)) {
        addIssue({
          code: "repeated-closing-vertex",
          severity: "warning",
          path: pathIndex,
          vertex: points.length - 1,
          segments: [points.length - 1, 0],
          message: "Le sommet de fermeture est dupliqué.",
          recommendation: "Conservez la fermeture topologique sans répéter le premier sommet.",
          action: { id: "remove-repeated", label: "Supprimer le doublon" },
        });
      }

      const edgeCount = subpath?.closed ? points.length : Math.max(0, points.length - 1);
      const firstVertex = subpath?.closed ? 0 : 1;
      const lastVertex = subpath?.closed ? points.length : Math.max(1, points.length - 1);
      for (let index = firstVertex; index < lastVertex; index += 1) {
        const previousIndex = (index - 1 + points.length) % points.length;
        const nextIndex = (index + 1) % points.length;
        const previous = points[previousIndex];
        const current = points[index];
        const next = points[nextIndex];
        if (
          !previous ||
          !current ||
          !next ||
          positionsEqual(previous, current, epsilon) ||
          positionsEqual(current, next, epsilon)
        )
          continue;
        if (previous.source && current.source && previous.source.segment === current.source.segment) continue;
        if (!pointOnSegment(current, previous, next, redundancyEpsilon)) continue;
        addIssue({
          code: "redundant-segment",
          severity: "info",
          path: pathIndex,
          vertex: index,
          segments: [previous.source?.segment ?? previousIndex, current.source?.segment ?? index],
          message: "Un sommet est strictement aligné entre ses deux voisins.",
          recommendation: "Vous pouvez le supprimer sans changer le contour.",
          action: { id: "remove-redundant", label: "Simplifier" },
        });
      }
      if (edgeCount === 0 && points.length) {
        addIssue({
          code: "too-short",
          severity: "error",
          path: pathIndex,
          message: "Ce contour ne contient aucun segment exploitable.",
          recommendation: "Redessinez le contour avec au moins deux positions distinctes.",
          action: { id: "redraw", label: "Redessiner" },
        });
      }
    });

    const intersections = findSelfIntersections(subpaths, options);
    intersections.forEach((intersection, index) =>
      addIssue({
        code: "self-intersection",
        severity: "error",
        path: intersection.path,
        segments: intersection.branches.map((branch) => branch.segment),
        intersection: index,
        point: intersection.point,
        message:
          intersection.kind === "overlap"
            ? "Deux portions du contour se chevauchent."
            : "Le contour se croise lui-même.",
        recommendation: "Déplacez les segments concernés pour obtenir une frontière non ambiguë.",
        action: { id: "focus-intersection", label: "Voir l’intersection" },
      }),
    );

    const normalized = normalizeContours(subpaths, options);
    const acceptedByPath = new Map(normalized.contours.map((contour) => [contour.path, contour]));
    subpaths.forEach((subpath, pathIndex) => {
      const accepted = acceptedByPath.get(pathIndex);
      if (!accepted) return;
      const cleaned = removeRepeatedVertices(subpath.points || [], Boolean(subpath.closed), epsilon);
      const originalOrientation = signedArea(cleaned) >= 0 ? "counterClockwise" : "clockwise";
      if (originalOrientation !== accepted.orientation) {
        addIssue({
          code: "orientation",
          severity: "warning",
          path: pathIndex,
          message:
            accepted.role === "hole"
              ? "Ce trou tourne dans le sens d’un contour extérieur."
              : "Ce contour extérieur tourne dans le sens d’un trou.",
          recommendation: `Inversez le sens pour obtenir une orientation ${accepted.orientation === "clockwise" ? "horaire" : "anti-horaire"}.`,
          action: { id: "reverse-contour", label: "Inverser le sens" },
        });
      }
      if (accepted.role === "hole") {
        addIssue({
          code: "hole",
          severity: "info",
          path: pathIndex,
          message: "Ce contour est reconnu comme un trou.",
          recommendation: "Conservez son emboîtement et son sens horaire lors des opérations constructives.",
          action: { id: "none", label: "Aucune action requise" },
        });
      }
    });
    const rejectionMessages = {
      "open-too-short": ["error", "Ce chemin ouvert est trop court.", "Ajoutez un second sommet distinct."],
      "closed-too-short": [
        "error",
        "Cet anneau ne contient pas assez de sommets.",
        "Ajoutez au moins trois sommets distincts.",
      ],
      "degenerate-area": [
        "error",
        "Cet anneau ne délimite aucune aire mesurable.",
        "Écartez les sommets alignés ou redessinez la région.",
      ],
      "ambiguous-boundary": [
        "error",
        "Deux frontières se touchent ou se chevauchent de façon ambiguë.",
        "Séparez légèrement les contours avant l’opération.",
      ],
    };
    normalized.rejected.forEach((rejected) => {
      if (rejected.reason === "self-intersection") return;
      const [severity, message, recommendation] = rejectionMessages[rejected.reason] || [
        "error",
        "Ce contour n’est pas exploitable.",
        "Redessinez le contour.",
      ];
      addIssue({
        code: rejected.reason,
        severity,
        path: rejected.path,
        message,
        recommendation,
        action: { id: "redraw", label: "Redessiner" },
      });
    });

    const severityOrder = { error: 0, warning: 1, info: 2 };
    issues.sort(
      (a, b) =>
        a.path - b.path ||
        severityOrder[a.severity] - severityOrder[b.severity] ||
        a.code.localeCompare(b.code) ||
        a.id.localeCompare(b.id),
    );
    issues.forEach((issue, index) => {
      issue.id = `${issue.code}:${issue.path}:${index}`;
    });
    const perimeter = subpaths.reduce((total, subpath) => {
      const points = removeRepeatedVertices(
        Array.isArray(subpath?.points) ? subpath.points : [],
        Boolean(subpath?.closed),
        epsilon,
      );
      const edgeCount = subpath?.closed ? points.length : Math.max(0, points.length - 1);
      for (let index = 0; index < edgeCount; index += 1)
        total += Math.hypot(
          points[(index + 1) % points.length].x - points[index].x,
          points[(index + 1) % points.length].y - points[index].y,
        );
      return total;
    }, 0);
    const filledArea = normalized.contours.reduce((total, contour) => total + contour.signedArea, 0);
    return {
      issues,
      intersections,
      normalized,
      summary: {
        errors: issues.filter((issue) => issue.severity === "error").length,
        warnings: issues.filter((issue) => issue.severity === "warning").length,
        info: issues.filter((issue) => issue.severity === "info").length,
        regions: normalized.contours.filter((contour) => contour.role === "exterior").length,
        holes: normalized.contours.filter((contour) => contour.role === "hole").length,
        signedArea: filledArea,
        area: Math.abs(filledArea),
        perimeter,
        orientation:
          normalized.contours.length === 1
            ? normalized.contours[0].orientation
            : normalized.contours.length
              ? "compound"
              : "none",
      },
    };
  }

  function normalizeSvgSerializationOptions(options = {}) {
    const precision = Math.trunc(Number(options.precision ?? 12));
    const bulgeEpsilon = Number(options.bulgeEpsilon ?? 1e-10);
    if (!Number.isFinite(precision) || precision < 0 || precision > 15)
      throw new Error("La précision SVG doit être comprise entre 0 et 15.");
    if (!Number.isFinite(bulgeEpsilon) || bulgeEpsilon < 0) throw new Error("La tolérance de bulge est invalide.");
    return { precision, bulgeEpsilon };
  }

  function formatSvgNumber(value, precision) {
    if (!Number.isFinite(value)) throw new Error("Une géométrie Cavalier contient une valeur non finie.");
    const rounded = Number(value.toFixed(precision));
    return Object.is(rounded, -0) ? "0" : String(rounded);
  }

  function arcFromBulge(startPoint, endPoint, bulge, options = {}) {
    const settings = normalizeSvgSerializationOptions(options);
    if (!Number.isFinite(bulge)) throw new Error("Le bulge Cavalier doit être fini.");
    if (Math.abs(bulge) <= settings.bulgeEpsilon) return null;
    const chord = Math.hypot(endPoint.x - startPoint.x, endPoint.y - startPoint.y);
    if (!Number.isFinite(chord) || chord <= settings.bulgeEpsilon)
      throw new Error("Un arc Cavalier ne peut pas relier deux positions identiques.");
    const radius = (chord * (1 + bulge * bulge)) / (4 * Math.abs(bulge));
    const sweepAngle = 4 * Math.atan(bulge);
    return {
      radius,
      rotation: 0,
      largeArc: Math.abs(sweepAngle) > Math.PI ? 1 : 0,
      sweep: bulge > 0 ? 1 : 0,
      end: point(endPoint.x, endPoint.y),
    };
  }

  function cavalierPolylineToPathData(polyline, options = {}) {
    const settings = normalizeSvgSerializationOptions(options);
    if (!polyline || typeof polyline.at !== "function" || !Number.isInteger(polyline.vertexCount)) {
      throw new Error("Polyline Cavalier invalide.");
    }
    if (polyline.vertexCount < 2) throw new Error("Une polyline Cavalier doit contenir au moins deux sommets.");
    const vertices = Array.from({ length: polyline.vertexCount }, (_unused, index) => polyline.at(index));
    const format = (value) => formatSvgNumber(value, settings.precision);
    const commands = [`M ${format(vertices[0].x)} ${format(vertices[0].y)}`];
    const segmentCount = polyline.isClosed ? vertices.length : vertices.length - 1;
    for (let index = 0; index < segmentCount; index += 1) {
      const startPoint = vertices[index];
      const endPoint = vertices[(index + 1) % vertices.length];
      const arc = arcFromBulge(startPoint, endPoint, startPoint.bulge, settings);
      const isClosingSegment = Boolean(polyline.isClosed) && index === vertices.length - 1;
      if (!arc) {
        if (!isClosingSegment) commands.push(`L ${format(endPoint.x)} ${format(endPoint.y)}`);
        continue;
      }
      commands.push(
        `A ${format(arc.radius)} ${format(arc.radius)} 0 ${arc.largeArc} ${arc.sweep} ${format(endPoint.x)} ${format(endPoint.y)}`,
      );
    }
    if (polyline.isClosed) commands.push("Z");
    return commands.join(" ");
  }

  function cavalierShapeToPathData(shape, options = {}) {
    if (!shape || !Array.isArray(shape.ccwPlines) || !Array.isArray(shape.cwPlines))
      throw new Error("Shape Cavalier invalide.");
    const extract = (indexed, label) => {
      const polyline = indexed?.polyline;
      if (!polyline) throw new Error(`Contour ${label} Cavalier invalide.`);
      return cavalierPolylineToPathData(polyline, options);
    };
    return [
      ...shape.ccwPlines.map((indexed) => extract(indexed, "extérieur")),
      ...shape.cwPlines.map((indexed) => extract(indexed, "trou")),
    ].join(" ");
  }

  function createGeometryRevisionCache(options = {}) {
    const maxEntries = Math.trunc(Number(options.maxEntries ?? 256));
    if (!Number.isFinite(maxEntries) || maxEntries < 1)
      throw new Error("La capacité du cache géométrique doit être positive.");
    const revisions = new Map();
    const entries = new Map();
    let hits = 0;
    let misses = 0;
    let invalidations = 0;
    let evictions = 0;

    const revision = (key) => revisions.get(key) || 0;
    const trim = () => {
      while (entries.size > maxEntries) {
        entries.delete(entries.keys().next().value);
        evictions += 1;
      }
    };
    const get = (key, compute) => {
      if (typeof compute !== "function") throw new Error("Le calcul du cache géométrique doit être une fonction.");
      const currentRevision = revision(key);
      const cached = entries.get(key);
      if (cached && cached.revision === currentRevision) {
        hits += 1;
        entries.delete(key);
        entries.set(key, cached);
        return cached.value;
      }
      misses += 1;
      const value = compute({ key, revision: currentRevision });
      entries.set(key, { revision: currentRevision, value });
      trim();
      return value;
    };
    const invalidate = (key) => {
      const nextRevision = revision(key) + 1;
      revisions.set(key, nextRevision);
      entries.delete(key);
      invalidations += 1;
      return nextRevision;
    };
    const remove = (key) => {
      const removedEntry = entries.delete(key);
      const removedRevision = revisions.delete(key);
      const existed = removedEntry || removedRevision;
      if (existed) invalidations += 1;
      return existed;
    };
    const clear = () => {
      if (entries.size || revisions.size) invalidations += 1;
      entries.clear();
      revisions.clear();
    };
    const snapshot = () =>
      Object.freeze({
        entries: entries.size,
        revisions: revisions.size,
        hits,
        misses,
        invalidations,
        evictions,
        maxEntries,
      });
    return Object.freeze({ get, invalidate, remove, clear, revision, snapshot });
  }

  function requireFinitePoint(candidate, label) {
    if (!Number.isFinite(candidate?.x) || !Number.isFinite(candidate?.y)) {
      throw new Error(`${label} doit être un point fini.`);
    }
    return point(candidate.x, candidate.y);
  }

  function lerpPoint(start, end, t = 0.5) {
    const a = requireFinitePoint(start, "Le départ");
    const b = requireFinitePoint(end, "L’arrivée");
    const u = Number(t);
    if (!Number.isFinite(u)) throw new Error("Le paramètre t doit être fini.");
    return point(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
  }

  function splitCubic(points, t = 0.5) {
    if (!Array.isArray(points) || points.length !== 4) throw new Error("Une cubique exige quatre points.");
    const p0 = requireFinitePoint(points[0], "P0");
    const p1 = requireFinitePoint(points[1], "P1");
    const p2 = requireFinitePoint(points[2], "P2");
    const p3 = requireFinitePoint(points[3], "P3");
    const u = Math.max(0, Math.min(1, Number(t)));
    if (!Number.isFinite(Number(t))) throw new Error("Le paramètre t doit être fini.");
    const a = lerpPoint(p0, p1, u);
    const b = lerpPoint(p1, p2, u);
    const c = lerpPoint(p2, p3, u);
    const d = lerpPoint(a, b, u);
    const e = lerpPoint(b, c, u);
    const junction = lerpPoint(d, e, u);
    return {
      left: [p0, a, d, junction],
      right: [junction, e, c, p3],
    };
  }

  function splitQuadratic(points, t = 0.5) {
    if (!Array.isArray(points) || points.length !== 3) throw new Error("Une quadratique exige trois points.");
    const p0 = requireFinitePoint(points[0], "P0");
    const p1 = requireFinitePoint(points[1], "P1");
    const p2 = requireFinitePoint(points[2], "P2");
    const u = Math.max(0, Math.min(1, Number(t)));
    if (!Number.isFinite(Number(t))) throw new Error("Le paramètre t doit être fini.");
    const a = lerpPoint(p0, p1, u);
    const b = lerpPoint(p1, p2, u);
    const junction = lerpPoint(a, b, u);
    return {
      left: [p0, a, junction],
      right: [junction, b, p2],
    };
  }

  function maxPathDeviation(fromPathData, toPathData, options = {}) {
    const settings = normalizeOptions(options);
    const sampleTolerance = Math.min(settings.tolerance, 0.05);
    const samples = flattenPathData(fromPathData, { ...settings, tolerance: sampleTolerance });
    let maximum = 0;
    for (const subpath of samples) {
      for (const candidate of subpath.points || []) {
        const hit = closestPointOnPathData(toPathData, candidate, settings);
        if (!hit || !Number.isFinite(hit.distance)) return Number.POSITIVE_INFINITY;
        maximum = Math.max(maximum, hit.distance);
      }
    }
    return maximum;
  }

  function pathsCoincide(firstPathData, secondPathData, options = {}) {
    const settings = normalizeOptions(options);
    if (!firstPathData || !secondPathData) return false;
    const forward = maxPathDeviation(firstPathData, secondPathData, settings);
    const backward = maxPathDeviation(secondPathData, firstPathData, settings);
    return forward <= settings.tolerance && backward <= settings.tolerance;
  }

  function elevateQuadraticToCubic(points) {
    if (!Array.isArray(points) || points.length !== 3) throw new Error("Une quadratique exige trois points.");
    const p0 = requireFinitePoint(points[0], "P0");
    const p1 = requireFinitePoint(points[1], "P1");
    const p2 = requireFinitePoint(points[2], "P2");
    return [
      p0,
      point((p0.x + 2 * p1.x) / 3, (p0.y + 2 * p1.y) / 3),
      point((2 * p1.x + p2.x) / 3, (2 * p1.y + p2.y) / 3),
      p2,
    ];
  }

  function cubicQuarterCircleKappa() {
    return (4 / 3) * Math.tan(Math.PI / 8);
  }

  function rationalQuarterCircleWeight() {
    return Math.SQRT1_2;
  }

  function quarterCircleControls(center, radius, family = "cubic") {
    const origin = requireFinitePoint(center, "Le centre");
    const safeRadius = Number(radius);
    if (!Number.isFinite(safeRadius) || safeRadius <= 0)
      throw new Error("Le rayon du quart de cercle doit être positif.");
    const east = point(origin.x + safeRadius, origin.y);
    const north = point(origin.x, origin.y - safeRadius);
    if (family === "rational") {
      return [east, point(origin.x + safeRadius, origin.y - safeRadius), north];
    }
    const kappa = cubicQuarterCircleKappa();
    return [
      east,
      point(origin.x + safeRadius, origin.y - kappa * safeRadius),
      point(origin.x + kappa * safeRadius, origin.y - safeRadius),
      north,
    ];
  }

  function maxRadialDeviation(samples, center, radius) {
    const origin = requireFinitePoint(center, "Le centre");
    const safeRadius = Number(radius);
    if (!Number.isFinite(safeRadius) || safeRadius <= 0)
      throw new Error("Le rayon du quart de cercle doit être positif.");
    if (!Array.isArray(samples) || samples.length === 0) return Number.POSITIVE_INFINITY;
    let maximum = 0;
    for (const sample of samples) {
      const candidate = requireFinitePoint(sample, "L’échantillon");
      maximum = Math.max(maximum, Math.abs(Math.hypot(candidate.x - origin.x, candidate.y - origin.y) - safeRadius));
    }
    return maximum;
  }

  function requireCubicPoints(points) {
    if (!Array.isArray(points) || points.length !== 4) throw new Error("Une cubique exige quatre points.");
    return [
      requireFinitePoint(points[0], "P0"),
      requireFinitePoint(points[1], "P1"),
      requireFinitePoint(points[2], "P2"),
      requireFinitePoint(points[3], "P3"),
    ];
  }

  function cubicFirstDerivative(points, t = 0) {
    const [p0, p1, p2, p3] = requireCubicPoints(points);
    const u = Math.max(0, Math.min(1, Number(t)));
    if (!Number.isFinite(Number(t))) throw new Error("Le paramètre t doit être fini.");
    const uu = (1 - u) * (1 - u);
    const tt = u * u;
    return point(
      3 * uu * (p1.x - p0.x) + 6 * (1 - u) * u * (p2.x - p1.x) + 3 * tt * (p3.x - p2.x),
      3 * uu * (p1.y - p0.y) + 6 * (1 - u) * u * (p2.y - p1.y) + 3 * tt * (p3.y - p2.y),
    );
  }

  function cubicSecondDerivative(points, t = 0) {
    const [p0, p1, p2, p3] = requireCubicPoints(points);
    const u = Math.max(0, Math.min(1, Number(t)));
    if (!Number.isFinite(Number(t))) throw new Error("Le paramètre t doit être fini.");
    return point(
      6 * (1 - u) * (p2.x - 2 * p1.x + p0.x) + 6 * u * (p3.x - 2 * p2.x + p1.x),
      6 * (1 - u) * (p2.y - 2 * p1.y + p0.y) + 6 * u * (p3.y - 2 * p2.y + p1.y),
    );
  }

  function signedCurvature(points, t = 0) {
    const d1 = cubicFirstDerivative(points, t);
    const d2 = cubicSecondDerivative(points, t);
    const speed = d1.x * d1.x + d1.y * d1.y;
    if (speed < 1e-12) return 0;
    return (d1.x * d2.y - d1.y * d2.x) / speed ** 1.5;
  }

  function junctionContinuity(left, right, options = {}) {
    const start = requireCubicPoints(left)[3];
    const end = requireCubicPoints(right)[0];
    const positionGap = Math.hypot(start.x - end.x, start.y - end.y);
    const incoming = cubicFirstDerivative(left, 1);
    const outgoing = cubicFirstDerivative(right, 0);
    const inLen = Math.hypot(incoming.x, incoming.y);
    const outLen = Math.hypot(outgoing.x, outgoing.y);
    const inNorm = inLen > 1e-9 ? { x: incoming.x / inLen, y: incoming.y / inLen } : { x: 1, y: 0 };
    const outNorm = outLen > 1e-9 ? { x: outgoing.x / outLen, y: outgoing.y / outLen } : { x: 1, y: 0 };
    const tangentError =
      (Math.acos(Math.max(-1, Math.min(1, inNorm.x * outNorm.x + inNorm.y * outNorm.y))) * 180) / Math.PI;
    const lengthDifference = Math.abs(inLen - outLen);
    const relativeDifference = lengthDifference / Math.max(1, inLen, outLen);
    const leftKappa = signedCurvature(left, 1);
    const rightKappa = signedCurvature(right, 0);
    const kappaGap = Math.abs(leftKappa - rightKappa);
    const kappaRel = kappaGap / Math.max(1e-6, Math.abs(leftKappa), Math.abs(rightKappa));
    const angleTol = Number(options.angleTol) || 2;
    const lengthTol = Number(options.lengthTol) || 0.02;
    const kappaTol = Number(options.kappaTol) || 0.002;
    const g0 = positionGap <= (Number(options.positionTol) || 0.25);
    const g1 = g0 && tangentError <= angleTol;
    const c1 = g1 && relativeDifference <= lengthTol;
    const g2 = g1 && kappaGap <= kappaTol && kappaRel <= 0.04;
    return {
      g0,
      g1,
      c1,
      g2,
      positionGap,
      tangentError,
      lengthDifference,
      relativeDifference,
      leftKappa,
      rightKappa,
      kappaGap,
    };
  }

  global.BezierGeometryCore = Object.freeze({
    DEFAULT_OPTIONS,
    arcFromBulge,
    cavalierPolylineToPathData,
    cavalierShapeToPathData,
    createGeometryRevisionCache,
    closestPointOnFlattenedPath,
    closestPointOnPathData,
    cubicFirstDerivative,
    cubicQuarterCircleKappa,
    cubicSecondDerivative,
    diagnoseContours,
    findSelfIntersections,
    distancePointToSegment,
    distancePointToSegmentSquared,
    flattenArc,
    flattenCubic,
    flattenPathData,
    flattenQuadratic,
    elevateQuadraticToCubic,
    junctionContinuity,
    lerpPoint,
    maxPathDeviation,
    maxRadialDeviation,
    normalizeOptions,
    normalizeContours,
    pathsCoincide,
    pointInRing,
    quarterCircleControls,
    rationalQuarterCircleWeight,
    signedArea,
    signedCurvature,
    splitCubic,
    splitQuadratic,
  });
})(window);
