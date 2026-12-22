(function attachBezierCore(global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const SAFE_LEVEL_ID = /^[a-z0-9][a-z0-9._:-]{0,127}$/i;
  const RESERVED_LEVEL_IDS = new Set(["__proto__", "constructor", "prototype"]);
  const EDITABLE_SEGMENT_KINDS = new Set(["quadratic", "cubic"]);
  const QUADRATIC_CONTROL_EPSILON = 1e-9;

  // `segmentKinds[i]` décrit le segment qui part du nœud i. Cette métadonnée
  // doit suivre chaque insertion, suppression ou inversion : deux poignées
  // confondues ne suffisent jamais à transformer implicitement une cubique en Q.

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round(value, digits = 2) {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
  }

  function clone(value) {
    if (typeof structuredClone === "function") {
      return structuredClone(value);
    }
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeStoredRecord(value, fallback = {}) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
  }

  function point(x = 0, y = 0) {
    return { x: Number(x), y: Number(y) };
  }

  function distanceSquared(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  }

  function distance(a, b) {
    return Math.sqrt(distanceSquared(a, b));
  }

  function vectorLength(vector) {
    return Math.hypot(vector.x, vector.y);
  }

  function isCollapsed(control, anchor, epsilon = 0.01) {
    return !control || distanceSquared(control, anchor) <= epsilon * epsilon;
  }

  function constrainPoint(anchor, candidate, angleStepDegrees = 45) {
    const dx = candidate.x - anchor.x;
    const dy = candidate.y - anchor.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) return point(anchor.x, anchor.y);

    const step = (angleStepDegrees * Math.PI) / 180;
    const angle = Math.atan2(dy, dx);
    const constrainedAngle = Math.round(angle / step) * step;
    return point(anchor.x + Math.cos(constrainedAngle) * length, anchor.y + Math.sin(constrainedAngle) * length);
  }

  // Déplace B(t) du delta demandé en répartissant l’effort entre les deux
  // contrôles cubiques, selon leur influence au point saisi.
  function bendSegment(start, end, parameter, dx, dy) {
    const t = clamp(parameter, 0.08, 0.92);
    const w1 = 3 * (1 - t) ** 2 * t;
    const w2 = 3 * (1 - t) * t ** 2;
    const denom = w1 * w1 + w2 * w2;
    start.out = point(start.out.x + dx * (w1 / denom), start.out.y + dy * (w1 / denom));
    end.in = point(end.in.x + dx * (w2 / denom), end.in.y + dy * (w2 / denom));
  }

  function reflectHandle(anchor, movedHandle, oppositeLength) {
    const dx = movedHandle.x - anchor.x;
    const dy = movedHandle.y - anchor.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) return point(anchor.x, anchor.y);
    const scale = (oppositeLength || length) / length;
    return point(anchor.x - dx * scale, anchor.y - dy * scale);
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) {
      throw new Error("Coordonnée non finie : la géométrie ne peut pas être sérialisée.");
    }
    return String(Math.round(value * 1000) / 1000);
  }

  function explicitSegmentKind(path, startIndex) {
    const value = path?.segmentKinds?.[startIndex];
    if (value == null) return null;
    if (EDITABLE_SEGMENT_KINDS.has(value)) return value;
    throw new Error(`Primitive de segment inconnue à l’index ${startIndex}.`);
  }

  function segmentEndIndex(path, startIndex) {
    const count = path.points.length;
    const closeIndex = path.closed
      ? clamp(Number.isInteger(path.closeIndex) ? path.closeIndex : 0, 0, Math.max(0, count - 2))
      : 0;
    if (path.closed && closeIndex > 0 && startIndex === count - 1) return closeIndex;
    if (path.closed && closeIndex === 0) return (startIndex + 1) % count;
    return startIndex + 1;
  }

  function classifyEditableSegment(path, startIndex) {
    if (!path || !Array.isArray(path.points) || path.points.length < 2) {
      throw new Error("La classification exige un chemin d’au moins deux nœuds.");
    }
    const safeStartIndex = Math.trunc(Number(startIndex));
    const endIndex = segmentEndIndex(path, safeStartIndex);
    if (
      !Number.isInteger(safeStartIndex) ||
      safeStartIndex < 0 ||
      safeStartIndex >= path.points.length ||
      !path.points[endIndex]
    ) {
      throw new Error("L’index de segment est hors limites.");
    }
    const start = path.points[safeStartIndex];
    const end = path.points[endIndex];
    const previousOut = start.out || start;
    const currentIn = end.in || end;
    const explicitKind = explicitSegmentKind(path, safeStartIndex);
    if (explicitKind === "quadratic") {
      if (
        ![start.x, start.y, end.x, end.y, previousOut.x, previousOut.y, currentIn.x, currentIn.y].every(Number.isFinite)
      ) {
        throw new Error(`Le segment quadratique ${safeStartIndex} contient une coordonnée non finie.`);
      }
      if (distance(previousOut, currentIn) > QUADRATIC_CONTROL_EPSILON) {
        throw new Error(`Le segment quadratique ${safeStartIndex} n’a pas de contrôle unique prouvé.`);
      }
      return {
        kind: "quadratic",
        explicit: true,
        startIndex: safeStartIndex,
        endIndex,
        control: point(previousOut.x, previousOut.y),
      };
    }
    const straight = explicitKind !== "cubic" && isCollapsed(previousOut, start) && isCollapsed(currentIn, end);
    return {
      kind: straight ? "line" : "cubic",
      explicit: explicitKind === "cubic",
      startIndex: safeStartIndex,
      endIndex,
      control: null,
    };
  }

  function buildSegment(previous, current, descriptor = null) {
    const previousOut = previous.out || previous;
    const currentIn = current.in || current;
    if (descriptor?.kind === "quadratic") {
      return [
        "Q",
        formatNumber(descriptor.control.x),
        formatNumber(descriptor.control.y),
        formatNumber(current.x),
        formatNumber(current.y),
      ].join(" ");
    }

    if (descriptor?.kind === "line") {
      return `L ${formatNumber(current.x)} ${formatNumber(current.y)}`;
    }

    return [
      "C",
      formatNumber(previousOut.x),
      formatNumber(previousOut.y),
      formatNumber(currentIn.x),
      formatNumber(currentIn.y),
      formatNumber(current.x),
      formatNumber(current.y),
    ].join(" ");
  }

  function buildSubpath(path) {
    if (!path || !Array.isArray(path.points) || path.points.length === 0) return "";
    const points = path.points;
    const closeIndex = path.closed
      ? clamp(Number.isInteger(path.closeIndex) ? path.closeIndex : 0, 0, Math.max(0, points.length - 2))
      : 0;

    // Figma can close a simple vector-network branch on an interior node. SVG's
    // Z command only closes to the current M point, so we serialize the incoming
    // branch and the resulting loop as two subpaths sharing the selected anchor.
    if (path.closed && closeIndex > 0 && points.length > closeIndex + 1) {
      const branch = [`M ${formatNumber(points[0].x)} ${formatNumber(points[0].y)}`];
      for (let index = 1; index <= closeIndex; index += 1) {
        branch.push(buildSegment(points[index - 1], points[index], classifyEditableSegment(path, index - 1)));
      }

      const loop = [`M ${formatNumber(points[closeIndex].x)} ${formatNumber(points[closeIndex].y)}`];
      for (let index = closeIndex + 1; index < points.length; index += 1) {
        loop.push(buildSegment(points[index - 1], points[index], classifyEditableSegment(path, index - 1)));
      }
      loop.push(
        buildSegment(points[points.length - 1], points[closeIndex], classifyEditableSegment(path, points.length - 1)),
      );
      loop.push("Z");
      return `${branch.join(" ")} ${loop.join(" ")}`;
    }

    const commands = [`M ${formatNumber(points[0].x)} ${formatNumber(points[0].y)}`];
    for (let index = 1; index < points.length; index += 1) {
      commands.push(buildSegment(points[index - 1], points[index], classifyEditableSegment(path, index - 1)));
    }

    if (path.closed && points.length > 1) {
      commands.push(
        buildSegment(points[points.length - 1], points[0], classifyEditableSegment(path, points.length - 1)),
      );
      commands.push("Z");
    }

    return commands.join(" ");
  }

  function buildCompoundPath(paths) {
    if (!Array.isArray(paths)) return "";
    return paths.map(buildSubpath).filter(Boolean).join(" ");
  }

  function countNodes(paths) {
    if (!Array.isArray(paths)) return 0;
    return paths.reduce((sum, pathItem) => sum + (pathItem.points?.length || 0), 0);
  }

  function copyEditablePoint(source) {
    return {
      x: Number(source.x),
      y: Number(source.y),
      in: point(source.in?.x ?? source.x, source.in?.y ?? source.y),
      out: point(source.out?.x ?? source.x, source.out?.y ?? source.y),
      linked: Boolean(source.linked),
      mirror: source.mirror || "none",
    };
  }

  function copyEditablePointWithMetadata(source) {
    return {
      ...source,
      x: Number(source.x),
      y: Number(source.y),
      in: point(source.in?.x ?? source.x, source.in?.y ?? source.y),
      out: point(source.out?.x ?? source.x, source.out?.y ?? source.y),
      linked: Boolean(source.linked),
      mirror: source.mirror || "none",
    };
  }

  function segmentCount(path) {
    const count = Array.isArray(path?.points) ? path.points.length : 0;
    if (count < 2) return 0;
    return path.closed ? count : count - 1;
  }

  function remapSegmentKinds(sourcePath, nextPath, originalIndices, { reversed = false } = {}) {
    if (!Array.isArray(sourcePath.segmentKinds)) return null;
    const sourceEdges = new Map();
    for (let startIndex = 0; startIndex < segmentCount(sourcePath); startIndex += 1) {
      const endIndex = segmentEndIndex(sourcePath, startIndex);
      sourceEdges.set(`${startIndex}:${endIndex}`, sourcePath.segmentKinds[startIndex] ?? null);
    }
    const nextKinds = new Array(segmentCount(nextPath)).fill(null);
    for (let startIndex = 0; startIndex < nextKinds.length; startIndex += 1) {
      const endIndex = segmentEndIndex(nextPath, startIndex);
      const originalStart = originalIndices[startIndex];
      const originalEnd = originalIndices[endIndex];
      const edgeKey = reversed ? `${originalEnd}:${originalStart}` : `${originalStart}:${originalEnd}`;
      if (sourceEdges.has(edgeKey)) nextKinds[startIndex] = sourceEdges.get(edgeKey);
    }
    return nextKinds;
  }

  function reverseEditablePath(path) {
    if (!path || !Array.isArray(path.points)) throw new Error("Le chemin à inverser est invalide.");
    if (path.closed && Number(path.closeIndex) > 0) {
      throw new Error("La fermeture intérieure Figma ne peut pas être inversée comme un contour simple.");
    }
    const originalIndices = path.points.map((_item, index) => index).reverse();
    const points = originalIndices.map((index) => {
      const source = copyEditablePointWithMetadata(path.points[index]);
      return {
        ...source,
        in: point(source.out.x, source.out.y),
        out: point(source.in.x, source.in.y),
      };
    });
    const nextPath = {
      ...path,
      points,
      closeIndex: 0,
    };
    const segmentKinds = remapSegmentKinds(path, nextPath, originalIndices, { reversed: true });
    if (segmentKinds) nextPath.segmentKinds = segmentKinds;
    return nextPath;
  }

  function removeEditablePoint(path, pointIndex) {
    if (!path || !Array.isArray(path.points)) throw new Error("Le chemin à modifier est invalide.");
    const index = Math.trunc(Number(pointIndex));
    if (!Number.isInteger(index) || index < 0 || index >= path.points.length) {
      throw new Error("L’index du nœud à supprimer est hors limites.");
    }
    const originalIndices = path.points
      .map((_item, candidateIndex) => candidateIndex)
      .filter((candidateIndex) => candidateIndex !== index);
    const points = originalIndices.map((candidateIndex) => copyEditablePointWithMetadata(path.points[candidateIndex]));
    const closed = Boolean(path.closed) && points.length >= 2;
    const previousCloseIndex = path.closed
      ? clamp(Number.isInteger(path.closeIndex) ? path.closeIndex : 0, 0, Math.max(0, path.points.length - 2))
      : 0;
    const shiftedCloseIndex = index < previousCloseIndex ? previousCloseIndex - 1 : previousCloseIndex;
    const nextPath = {
      ...path,
      points,
      closed,
      finished: points.length < 2 ? false : path.finished !== false,
      closeIndex: closed ? clamp(shiftedCloseIndex, 0, Math.max(0, points.length - 2)) : 0,
    };
    const segmentKinds = remapSegmentKinds(path, nextPath, originalIndices);
    if (segmentKinds) nextPath.segmentKinds = segmentKinds;
    return nextPath;
  }

  function insertNodeAtT(path, segmentIndex, t) {
    if (!path || !Array.isArray(path.points) || path.points.length < 2) {
      throw new Error("L’insertion exige un chemin d’au moins deux nœuds.");
    }
    if (Number(path.closeIndex) > 0) {
      throw new Error("La fermeture intérieure Figma n’est pas subdivisée nœud par nœud.");
    }
    const startIndex = Math.trunc(Number(segmentIndex));
    const endIndex = segmentEndIndex(path, startIndex);
    if (!Number.isInteger(startIndex) || startIndex < 0 || startIndex >= path.points.length || !path.points[endIndex]) {
      throw new Error("L’index de segment est hors limites.");
    }
    const parameter = Number(t);
    if (!Number.isFinite(parameter) || parameter <= 0 || parameter >= 1) {
      throw new Error("Le paramètre t d’insertion doit être strictement entre 0 et 1.");
    }
    const Geometry = global.BezierGeometryCore;
    if (!Geometry?.splitCubic) throw new Error("Le noyau géométrique est requis pour subdiviser un segment.");
    const start = copyEditablePoint(path.points[startIndex]);
    const end = copyEditablePoint(path.points[endIndex]);
    const descriptor = classifyEditableSegment(path, startIndex);
    if (descriptor.kind === "quadratic") {
      if (!Geometry.elevateQuadraticToCubic) {
        throw new Error("Le noyau géométrique est requis pour subdiviser une quadratique.");
      }
      const elevated = Geometry.elevateQuadraticToCubic([
        point(start.x, start.y),
        descriptor.control,
        point(end.x, end.y),
      ]);
      start.out = point(elevated[1].x, elevated[1].y);
      end.in = point(elevated[2].x, elevated[2].y);
    }
    const straight = descriptor.kind === "line";
    const split = Geometry.splitCubic([point(start.x, start.y), start.out, end.in, point(end.x, end.y)], parameter);
    const junction = split.left[3];
    const inserted = {
      x: junction.x,
      y: junction.y,
      in: straight ? point(junction.x, junction.y) : point(split.left[2].x, split.left[2].y),
      out: straight ? point(junction.x, junction.y) : point(split.right[1].x, split.right[1].y),
      linked: !straight,
      mirror: straight ? "none" : "angle",
    };
    start.out = straight ? point(start.x, start.y) : point(split.left[1].x, split.left[1].y);
    end.in = straight ? point(end.x, end.y) : point(split.right[2].x, split.right[2].y);
    const points = path.points.map((item, index) => {
      if (index === startIndex) return start;
      if (index === endIndex) return end;
      return copyEditablePoint(item);
    });
    const insertedIndex = endIndex === 0 ? points.length : startIndex + 1;
    points.splice(insertedIndex, 0, inserted);
    let segmentKinds = null;
    if (Array.isArray(path.segmentKinds)) {
      segmentKinds = path.segmentKinds.slice();
      const splitKind = descriptor.explicit || descriptor.kind === "quadratic" ? "cubic" : null;
      segmentKinds[startIndex] = splitKind;
      segmentKinds.splice(insertedIndex, 0, splitKind);
    }
    const nextPath = {
      ...path,
      points,
      closed: Boolean(path.closed),
      finished: path.finished !== false,
      closeIndex: Number(path.closeIndex) || 0,
    };
    if (segmentKinds) nextPath.segmentKinds = segmentKinds;
    return {
      path: nextPath,
      insertedIndex,
      t: parameter,
    };
  }

  function elevateQuadraticSegments(path) {
    if (!path || !Array.isArray(path.points) || path.points.length < 2) {
      throw new Error("L’élévation exige un chemin d’au moins deux nœuds.");
    }
    const Geometry = global.BezierGeometryCore;
    if (!Geometry?.elevateQuadraticToCubic) {
      throw new Error("Le noyau géométrique est requis pour élever une quadratique.");
    }
    const points = path.points.map(copyEditablePoint);
    const segmentKinds = Array.isArray(path.segmentKinds) ? path.segmentKinds.slice() : [];
    const lastStart = path.closed ? points.length - 1 : points.length - 2;
    let elevated = 0;
    for (let startIndex = 0; startIndex <= lastStart; startIndex += 1) {
      const endIndex = segmentEndIndex({ ...path, points }, startIndex);
      if (!points[endIndex]) continue;
      const descriptor = classifyEditableSegment({ ...path, points }, startIndex);
      if (descriptor.kind !== "quadratic") continue;
      const start = points[startIndex];
      const end = points[endIndex];
      const cubic = Geometry.elevateQuadraticToCubic([
        point(start.x, start.y),
        descriptor.control,
        point(end.x, end.y),
      ]);
      start.out = point(cubic[1].x, cubic[1].y);
      end.in = point(cubic[2].x, cubic[2].y);
      start.linked = false;
      end.linked = false;
      if (start.mirror !== "none") start.mirror = "none";
      if (end.mirror !== "none") end.mirror = "none";
      segmentKinds[startIndex] = "cubic";
      elevated += 1;
    }
    if (!elevated) throw new Error("Aucun segment quadratique à élever.");
    return {
      path: {
        ...path,
        points,
        closed: Boolean(path.closed),
        finished: path.finished !== false,
        closeIndex: Number(path.closeIndex) || 0,
        segmentKinds,
      },
      elevated,
    };
  }

  function sampleBounds(samples) {
    if (!samples?.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0, diagonal: 0 };
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const sample of samples) {
      if (!sample || !Number.isFinite(sample.x) || !Number.isFinite(sample.y)) continue;
      minX = Math.min(minX, sample.x);
      minY = Math.min(minY, sample.y);
      maxX = Math.max(maxX, sample.x);
      maxY = Math.max(maxY, sample.y);
    }
    if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0, diagonal: 0 };
    const width = Math.max(0, maxX - minX);
    const height = Math.max(0, maxY - minY);
    return { minX, minY, maxX, maxY, width, height, diagonal: Math.hypot(width, height) };
  }

  function createSpatialIndex(samples, options = {}) {
    const safeSamples = Array.isArray(samples) ? samples.slice() : Array.from(samples || []);
    const bounds = sampleBounds(safeSamples);
    const count = Math.max(1, safeSamples.length);
    const targetOccupancy = clamp(Math.round(Number(options.targetOccupancy) || 4), 1, 32);
    const estimatedCells = Math.max(1, count / targetOccupancy);
    const spanX = Math.max(bounds.width, 1e-6);
    const spanY = Math.max(bounds.height, 1e-6);
    const aspect = clamp(spanX / spanY, 0.1, 10);
    const columns = clamp(Math.round(Math.sqrt(estimatedCells * aspect)), 1, 96);
    const rows = clamp(Math.round(estimatedCells / columns), 1, 96);
    const cellWidth = spanX / columns;
    const cellHeight = spanY / rows;
    const cells = new Map();

    function cellCoordinate(value, minimum, cellSize, maximum) {
      return clamp(Math.floor((value - minimum) / cellSize), 0, maximum - 1);
    }

    for (let index = 0; index < safeSamples.length; index += 1) {
      const sample = safeSamples[index];
      if (!sample || !Number.isFinite(sample.x) || !Number.isFinite(sample.y)) continue;
      const column = cellCoordinate(sample.x, bounds.minX, cellWidth, columns);
      const row = cellCoordinate(sample.y, bounds.minY, cellHeight, rows);
      const key = row * columns + column;
      let bucket = cells.get(key);
      if (!bucket) {
        bucket = [];
        cells.set(key, bucket);
      }
      bucket.push(index);
    }

    return Object.freeze({
      type: "uniform-grid",
      samples: safeSamples,
      bounds,
      columns,
      rows,
      cellWidth,
      cellHeight,
      cells,
      targetOccupancy,
      options: Object.freeze({ ...options }),
    });
  }

  function distanceToRectangleSquared(sample, left, top, right, bottom) {
    const dx = sample.x < left ? left - sample.x : sample.x > right ? sample.x - right : 0;
    const dy = sample.y < top ? top - sample.y : sample.y > bottom ? sample.y - bottom : 0;
    return dx * dx + dy * dy;
  }

  function nearestInSpatialIndex(sample, index) {
    if (!sample || !index?.samples?.length || !index?.cells?.size) {
      return { nearest: null, index: -1, distance: Number.POSITIVE_INFINITY };
    }

    const { bounds, columns, rows, cellWidth, cellHeight, cells, samples } = index;
    const queryColumn = clamp(Math.floor((sample.x - bounds.minX) / cellWidth), 0, columns - 1);
    const queryRow = clamp(Math.floor((sample.y - bounds.minY) / cellHeight), 0, rows - 1);
    let bestSquared = Number.POSITIVE_INFINITY;
    let bestIndex = -1;

    function inspectCell(column, row) {
      if (column < 0 || column >= columns || row < 0 || row >= rows) return;
      const bucket = cells.get(row * columns + column);
      if (!bucket) return;
      for (const candidateIndex of bucket) {
        const candidate = samples[candidateIndex];
        const squared = distanceSquared(sample, candidate);
        if (squared < bestSquared) {
          bestSquared = squared;
          bestIndex = candidateIndex;
        }
      }
    }

    const maximumRing = Math.max(columns, rows);
    for (let ring = 0; ring <= maximumRing; ring += 1) {
      if (ring === 0) {
        inspectCell(queryColumn, queryRow);
      } else {
        const leftColumn = queryColumn - ring;
        const rightColumn = queryColumn + ring;
        const topRow = queryRow - ring;
        const bottomRow = queryRow + ring;
        for (let row = topRow; row <= bottomRow; row += 1) {
          inspectCell(leftColumn, row);
          if (rightColumn !== leftColumn) inspectCell(rightColumn, row);
        }
        for (let column = leftColumn + 1; column < rightColumn; column += 1) {
          inspectCell(column, topRow);
          if (bottomRow !== topRow) inspectCell(column, bottomRow);
        }
      }

      if (!Number.isFinite(bestSquared)) continue;

      const minColumn = Math.max(0, queryColumn - ring);
      const maxColumn = Math.min(columns - 1, queryColumn + ring);
      const minRow = Math.max(0, queryRow - ring);
      const maxRow = Math.min(rows - 1, queryRow + ring);
      const searchLeft = bounds.minX + minColumn * cellWidth;
      const searchRight = bounds.minX + (maxColumn + 1) * cellWidth;
      const searchTop = bounds.minY + minRow * cellHeight;
      const searchBottom = bounds.minY + (maxRow + 1) * cellHeight;
      let unsearchedLowerBound = Number.POSITIVE_INFINITY;

      if (minColumn > 0) {
        unsearchedLowerBound = Math.min(
          unsearchedLowerBound,
          distanceToRectangleSquared(sample, bounds.minX, bounds.minY, searchLeft, bounds.maxY),
        );
      }
      if (maxColumn < columns - 1) {
        unsearchedLowerBound = Math.min(
          unsearchedLowerBound,
          distanceToRectangleSquared(sample, searchRight, bounds.minY, bounds.maxX, bounds.maxY),
        );
      }
      if (minRow > 0) {
        unsearchedLowerBound = Math.min(
          unsearchedLowerBound,
          distanceToRectangleSquared(sample, bounds.minX, bounds.minY, bounds.maxX, searchTop),
        );
      }
      if (maxRow < rows - 1) {
        unsearchedLowerBound = Math.min(
          unsearchedLowerBound,
          distanceToRectangleSquared(sample, bounds.minX, searchBottom, bounds.maxX, bounds.maxY),
        );
      }

      if (unsearchedLowerBound === Number.POSITIVE_INFINITY || unsearchedLowerBound >= bestSquared) break;
    }

    const nearest = bestIndex >= 0 ? samples[bestIndex] : null;
    return { nearest, index: bestIndex, distance: Math.sqrt(bestSquared) };
  }

  function nearestDistances(samplesA, samplesBOrIndex) {
    if (!samplesA?.length) return [];
    const index =
      samplesBOrIndex?.type === "uniform-grid" && samplesBOrIndex?.cells
        ? samplesBOrIndex
        : createSpatialIndex(samplesBOrIndex || []);
    if (!index.samples.length) return [];
    return Array.from(samplesA, (sample) => nearestInSpatialIndex(sample, index).distance);
  }

  function compareSampleSets(userSamples = [], targetSamples = [], options = {}) {
    if (userSamples.length < 1 || targetSamples.length < 1) {
      return {
        forwardDistances: new Float64Array(),
        reverseDistances: new Float64Array(),
        forwardNearest: new Int32Array(),
        reverseNearest: new Int32Array(),
        meanError: Number.POSITIVE_INFINITY,
        p95Error: Number.POSITIVE_INFINITY,
        maxError: Number.POSITIVE_INFINITY,
        worstDirection: null,
        worstIndex: -1,
        targetIndex: options.targetIndex || null,
        userIndex: options.userIndex || null,
      };
    }

    const targetIndex =
      options.targetIndex?.samples?.length === targetSamples.length
        ? options.targetIndex
        : createSpatialIndex(targetSamples, options.targetIndexOptions);
    const userIndex =
      options.userIndex?.samples?.length === userSamples.length
        ? options.userIndex
        : createSpatialIndex(userSamples, options.userIndexOptions);
    const forwardDistances = new Float64Array(userSamples.length);
    const reverseDistances = new Float64Array(targetSamples.length);
    const forwardNearest = new Int32Array(userSamples.length);
    const reverseNearest = new Int32Array(targetSamples.length);
    let sum = 0;
    let maxError = -1;
    let worstDirection = "forward";
    let worstIndex = 0;

    for (let index = 0; index < userSamples.length; index += 1) {
      const detail = nearestInSpatialIndex(userSamples[index], targetIndex);
      forwardDistances[index] = detail.distance;
      forwardNearest[index] = detail.index;
      sum += detail.distance;
      if (detail.distance > maxError) {
        maxError = detail.distance;
        worstDirection = "forward";
        worstIndex = index;
      }
    }
    for (let index = 0; index < targetSamples.length; index += 1) {
      const detail = nearestInSpatialIndex(targetSamples[index], userIndex);
      reverseDistances[index] = detail.distance;
      reverseNearest[index] = detail.index;
      sum += detail.distance;
      if (detail.distance > maxError) {
        maxError = detail.distance;
        worstDirection = "reverse";
        worstIndex = index;
      }
    }
    const all = new Float64Array(forwardDistances.length + reverseDistances.length);
    all.set(forwardDistances, 0);
    all.set(reverseDistances, forwardDistances.length);
    return {
      forwardDistances,
      reverseDistances,
      forwardNearest,
      reverseNearest,
      meanError: sum / Math.max(1, all.length),
      p95Error: percentile(all, 0.95),
      maxError: Math.max(0, maxError),
      worstDirection,
      worstIndex,
      targetIndex,
      userIndex,
    };
  }

  function percentile(values, percentileValue) {
    if (!values.length) return 0;
    const sorted = Array.from(values).sort((a, b) => a - b);
    const position = clamp(percentileValue, 0, 1) * (sorted.length - 1);
    const lowerIndex = Math.floor(position);
    const upperIndex = Math.ceil(position);
    if (lowerIndex === upperIndex) return sorted[lowerIndex];
    const weight = position - lowerIndex;
    return sorted[lowerIndex] * (1 - weight) + sorted[upperIndex] * weight;
  }

  // Convertit un écart local en bande de couleur sans modifier le score.
  // Les verts sont confortables, l’orange approche la tolérance et les deux
  // rouges la dépassent. Une mesure invalide reste volontairement rouge.
  function deviationBand(distanceValue, toleranceValue) {
    const localDistance = Number(distanceValue);
    const tolerance = Number(toleranceValue);
    if (!Number.isFinite(localDistance) || localDistance < 0 || !Number.isFinite(tolerance) || tolerance <= 0) return 4;
    const ratio = localDistance / tolerance;
    return ratio <= 0.35 ? 0 : ratio <= 0.7 ? 1 : ratio <= 1 ? 2 : ratio <= 1.4 ? 3 : 4;
  }

  function average(values) {
    if (!values.length) return 0;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  function scoreFromSamples(options) {
    const {
      targetSamples = [],
      userSamples = [],
      diagonal = 1,
      silhouetteIou = null,
      nodes = 0,
      idealNodes = 1,
      closed = true,
      closedUserPath = true,
    } = options || {};

    if (targetSamples.length < 2 || userSamples.length < 2) {
      return {
        final: 0,
        contour: 0,
        silhouette: closed ? 0 : 100,
        efficiency: 0,
        meanError: diagonal,
        p95Error: diagonal,
        distances: [],
      };
    }

    const comparison =
      options.comparison ||
      compareSampleSets(userSamples, targetSamples, {
        targetIndex: options.targetIndex,
        userIndex: options.userIndex,
      });
    const userToTarget = Array.from(comparison.forwardDistances);
    const meanError = comparison.meanError;
    const p95Error = comparison.p95Error;

    const safeDiagonal = Math.max(1, diagonal);
    const meanScore = clamp(100 * (1 - meanError / (safeDiagonal * 0.038)), 0, 100);
    const localScore = clamp(100 * (1 - p95Error / (safeDiagonal * 0.075)), 0, 100);
    let contour = meanScore * 0.68 + localScore * 0.32;

    if (closed && !closedUserPath) {
      contour *= 0.72;
    }

    const silhouette = closed ? clamp((Number.isFinite(silhouetteIou) ? silhouetteIou : 0) * 100, 0, 100) : 100;

    const overBudget = Math.max(0, nodes - Math.max(1, idealNodes));
    const underBudgetBonus = nodes > 0 && nodes <= idealNodes ? 100 : 0;
    const efficiency = nodes === 0 ? 0 : overBudget === 0 ? underBudgetBonus : clamp(100 - overBudget * 14, 0, 100);

    const final = closed ? contour * 0.64 + silhouette * 0.26 + efficiency * 0.1 : contour * 0.88 + efficiency * 0.12;

    return {
      final: Math.round(clamp(final, 0, 100)),
      contour: Math.round(clamp(contour, 0, 100)),
      silhouette: Math.round(clamp(silhouette, 0, 100)),
      efficiency: Math.round(clamp(efficiency, 0, 100)),
      meanError,
      p95Error,
      distances: userToTarget,
    };
  }

  function scoreDescriptor(score) {
    if (score >= 92) {
      return {
        stars: 3,
        title: "Tracé remarquable",
        verdict: "La forme et l’économie de nœuds sont très proches d’une solution experte.",
      };
    }
    if (score >= 80) {
      return {
        stars: 2,
        title: "Très bon tracé",
        verdict: "Le contour est solide. Quelques poignées peuvent encore être affinées.",
      };
    }
    if (score >= 68) {
      return {
        stars: 1,
        title: "Niveau validé",
        verdict: "La structure est correcte. Corrigez les zones signalées pour gagner en précision.",
      };
    }
    if (score >= 45) {
      return {
        stars: 0,
        title: "Encore un ajustement",
        verdict: "Le tracé est reconnaissable, mais certaines courbes s’éloignent nettement de la cible.",
      };
    }
    return {
      stars: 0,
      title: "Reprenez les points clés",
      verdict: "Commencez par placer moins de nœuds aux changements de direction du contour.",
    };
  }

  function parseViewBox(svgRoot) {
    const raw = svgRoot?.getAttribute?.("viewBox") || "";
    const values = raw
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (values.length === 4 && values.every(Number.isFinite) && values[2] > 0 && values[3] > 0) {
      return values;
    }

    // Sans viewBox, une unité utilisateur vaut un pixel CSS ; « 100 % » ne dit rien du dessin.
    const width = userUnits(svgRoot?.getAttribute?.("width"));
    const height = userUnits(svgRoot?.getAttribute?.("height"));
    if (width > 0 && height > 0) return [0, 0, width, height];

    return [0, 0, 1000, 700];
  }

  const PIXELS_PER_UNIT = Object.freeze({
    "": 1,
    px: 1,
    pt: 96 / 72,
    pc: 16,
    mm: 96 / 25.4,
    cm: 96 / 2.54,
    in: 96,
  });

  /** Longueur SVG en unités utilisateur ; `percentOf` est la référence des pourcentages. */
  function userUnits(value, percentOf = Number.NaN) {
    const match = /^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)(px|pt|pc|mm|cm|in|%)?\s*$/i.exec(value || "");
    if (!match) return Number.NaN;
    const unit = (match[2] || "").toLowerCase();
    return unit === "%" ? (Number(match[1]) / 100) * percentOf : Number(match[1]) * PIXELS_PER_UNIT[unit];
  }

  /** Cadre réel du dessin lorsque le fichier n’en déclare pas un qui le contient. */
  function measureGeometryBounds(root) {
    if (!document.body) return null;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden");
    svg.appendChild(root.cloneNode(true));
    document.body.appendChild(svg);
    try {
      const box = svg.firstChild.getBBox();
      return [box.x, box.y, box.width, box.height].every(Number.isFinite) && (box.width > 0 || box.height > 0)
        ? box
        : null;
    } catch (_error) {
      return null;
    } finally {
      svg.remove();
    }
  }

  function isSafeNumberList(value) {
    return /^[-+0-9eE.,\s]+$/.test(value);
  }

  function isSafePathData(value) {
    return value.length <= 250000 && /^[MmZzLlHhVvCcSsQqTtAa0-9eE+.,\s-]+$/.test(value);
  }

  function isSafeTransform(value) {
    if (value.length > 1000 || /url|javascript|data:/i.test(value)) return false;
    if (!/^[a-zA-Z0-9eE+.,()\s-]+$/.test(value)) return false;
    const names = value.match(/[a-zA-Z]+/g) || [];
    return names.every((name) => ["matrix", "translate", "scale", "rotate", "skewX", "skewY", "e", "E"].includes(name));
  }

  function copySafeAttribute(source, target, name, validator) {
    const value = source.getAttribute(name);
    if (value == null || value === "") return false;
    if (validator && !validator(value)) return false;
    target.setAttribute(name, value);
    return true;
  }

  function countPointPairs(value) {
    const numbers = value
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter(Number.isFinite);
    return Math.floor(numbers.length / 2);
  }

  function estimatePathNodes(data) {
    if (!data) return 0;
    const commands = data.match(/[MmLlHhVvCcSsQqTtAa]/g) || [];
    const closeCommands = data.match(/[Zz]/g) || [];
    return Math.max(1, commands.length - Math.max(0, closeCommands.length - 1));
  }

  const PATH_PARAMETER_COUNTS = Object.freeze({
    M: 2,
    L: 2,
    H: 1,
    V: 1,
    C: 6,
    S: 4,
    Q: 4,
    T: 2,
    A: 7,
    Z: 0,
  });

  /** « a10 10 0 0110 10 » : les deux drapeaux d’arc tiennent sur un caractère et peuvent être collés (SVGO). */
  function separateArcFlags(data) {
    const number = "[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?";
    const gap = "[\\s,]*";
    const arc = new RegExp(
      `${gap}(${number})${gap}(${number})${gap}(${number})${gap}([01])${gap}([01])${gap}(${number})${gap}(${number})`,
      "y",
    );
    return data.replace(/([Aa])([^A-DF-Za-df-z]*)/g, (whole, command, values) => {
      const groups = [];
      arc.lastIndex = 0;
      let consumed = 0;
      for (let match = arc.exec(values); match; match = arc.exec(values)) {
        groups.push(match.slice(1).join(" "));
        consumed = arc.lastIndex;
      }
      return groups.length && !values.slice(consumed).trim() ? `${command} ${groups.join(" ")} ` : whole;
    });
  }

  function tokenizePathData(data) {
    const input = separateArcFlags(String(data || ""));
    const tokens = input.match(/[AaCcHhLlMmQqSsTtVvZz]|[-+]?(?:(?:\d+\.?\d*)|(?:\.\d+))(?:[eE][-+]?\d+)?/g) || [];
    const compactSource = input.replace(/[\s,]+/g, "");
    const compactTokens = tokens.join("").replace(/\+/g, "+");
    if (!tokens.length || compactTokens.length !== compactSource.length) {
      throw new Error("Les données du chemin SVG contiennent une syntaxe non prise en charge.");
    }
    return tokens;
  }

  function splitPathData(data) {
    const tokens = tokenizePathData(data);
    const subpaths = [];
    let tokenIndex = 0;
    let command = null;
    let currentX = 0;
    let currentY = 0;
    let startX = 0;
    let startY = 0;
    let active = null;

    const isCommandToken = (token) => /^[A-Za-z]$/.test(token);
    const asNumber = (token) => {
      const value = Number(token);
      if (!Number.isFinite(value)) throw new Error("Une coordonnée du chemin SVG n’est pas valide.");
      return value;
    };
    const absolutePair = (x, y, relative) => point(relative ? currentX + x : x, relative ? currentY + y : y);
    const flush = () => {
      if (!active || active.commands.length === 0) return;
      active.d = active.commands.join(" ");
      active.estimatedNodes = estimatePathNodes(active.d);
      delete active.commands;
      subpaths.push(active);
      active = null;
    };
    const begin = (x, y) => {
      flush();
      currentX = x;
      currentY = y;
      startX = x;
      startY = y;
      active = {
        commands: [`M ${formatNumber(x)} ${formatNumber(y)}`],
        closed: false,
        start: point(x, y),
      };
    };
    const ensureActive = () => {
      if (!active) throw new Error("Le chemin SVG doit commencer par une commande M ou m.");
    };

    while (tokenIndex < tokens.length) {
      if (isCommandToken(tokens[tokenIndex])) {
        command = tokens[tokenIndex];
        tokenIndex += 1;
      } else if (!command) {
        throw new Error("Commande SVG manquante avant une coordonnée.");
      }

      const upper = command.toUpperCase();
      const relative = command !== upper;
      const parameterCount = PATH_PARAMETER_COUNTS[upper];
      if (parameterCount == null) throw new Error(`Commande SVG non prise en charge : ${command}.`);

      if (upper === "Z") {
        ensureActive();
        active.commands.push("Z");
        active.closed = true;
        currentX = startX;
        currentY = startY;
        command = null;
        continue;
      }

      let groupIndex = 0;
      let consumed = false;
      while (tokenIndex < tokens.length && !isCommandToken(tokens[tokenIndex])) {
        if (tokenIndex + parameterCount > tokens.length) {
          throw new Error(`Paramètres incomplets pour la commande ${command}.`);
        }
        const values = tokens.slice(tokenIndex, tokenIndex + parameterCount).map(asNumber);
        if (values.length !== parameterCount) throw new Error(`Paramètres incomplets pour la commande ${command}.`);
        tokenIndex += parameterCount;
        consumed = true;

        if (upper === "M") {
          const destination = absolutePair(values[0], values[1], relative);
          if (groupIndex === 0) {
            begin(destination.x, destination.y);
          } else {
            ensureActive();
            active.commands.push(`L ${formatNumber(destination.x)} ${formatNumber(destination.y)}`);
            currentX = destination.x;
            currentY = destination.y;
          }
        } else {
          ensureActive();
          if (upper === "L") {
            const destination = absolutePair(values[0], values[1], relative);
            active.commands.push(`L ${formatNumber(destination.x)} ${formatNumber(destination.y)}`);
            currentX = destination.x;
            currentY = destination.y;
          } else if (upper === "H") {
            const x = relative ? currentX + values[0] : values[0];
            active.commands.push(`L ${formatNumber(x)} ${formatNumber(currentY)}`);
            currentX = x;
          } else if (upper === "V") {
            const y = relative ? currentY + values[0] : values[0];
            active.commands.push(`L ${formatNumber(currentX)} ${formatNumber(y)}`);
            currentY = y;
          } else if (upper === "C") {
            const c1 = absolutePair(values[0], values[1], relative);
            const c2 = point(relative ? currentX + values[2] : values[2], relative ? currentY + values[3] : values[3]);
            const destination = point(
              relative ? currentX + values[4] : values[4],
              relative ? currentY + values[5] : values[5],
            );
            active.commands.push(
              `C ${formatNumber(c1.x)} ${formatNumber(c1.y)} ${formatNumber(c2.x)} ${formatNumber(c2.y)} ${formatNumber(destination.x)} ${formatNumber(destination.y)}`,
            );
            currentX = destination.x;
            currentY = destination.y;
          } else if (upper === "S") {
            const c2 = absolutePair(values[0], values[1], relative);
            const destination = point(
              relative ? currentX + values[2] : values[2],
              relative ? currentY + values[3] : values[3],
            );
            active.commands.push(
              `S ${formatNumber(c2.x)} ${formatNumber(c2.y)} ${formatNumber(destination.x)} ${formatNumber(destination.y)}`,
            );
            currentX = destination.x;
            currentY = destination.y;
          } else if (upper === "Q") {
            const control = absolutePair(values[0], values[1], relative);
            const destination = point(
              relative ? currentX + values[2] : values[2],
              relative ? currentY + values[3] : values[3],
            );
            active.commands.push(
              `Q ${formatNumber(control.x)} ${formatNumber(control.y)} ${formatNumber(destination.x)} ${formatNumber(destination.y)}`,
            );
            currentX = destination.x;
            currentY = destination.y;
          } else if (upper === "T") {
            const destination = absolutePair(values[0], values[1], relative);
            active.commands.push(`T ${formatNumber(destination.x)} ${formatNumber(destination.y)}`);
            currentX = destination.x;
            currentY = destination.y;
          } else if (upper === "A") {
            const destination = point(
              relative ? currentX + values[5] : values[5],
              relative ? currentY + values[6] : values[6],
            );
            active.commands.push(
              `A ${formatNumber(Math.abs(values[0]))} ${formatNumber(Math.abs(values[1]))} ${formatNumber(values[2])} ${values[3] ? 1 : 0} ${values[4] ? 1 : 0} ${formatNumber(destination.x)} ${formatNumber(destination.y)}`,
            );
            currentX = destination.x;
            currentY = destination.y;
          }
        }

        groupIndex += 1;
        if (upper === "M" && groupIndex === 1) command = relative ? "l" : "L";
      }

      if (!consumed) throw new Error(`La commande ${command} ne contient aucun paramètre.`);
    }

    flush();
    return subpaths;
  }

  const MAX_SVG_CHARS = 2_000_000;
  const MAX_PACK_CHARS = 5_000_000;
  const MAX_LEVEL_MARKUP_CHARS = 1_500_000;

  function sanitizeSvg(svgText) {
    if (typeof DOMParser === "undefined" || typeof document === "undefined") {
      throw new Error("L’import SVG requiert un navigateur.");
    }
    const source = String(svgText);
    if (source.length > MAX_SVG_CHARS) {
      throw new Error("Le fichier SVG dépasse 2 Mo et a été refusé.");
    }

    const parser = new DOMParser();
    const parsed = parser.parseFromString(source, "image/svg+xml");
    if (parsed.querySelector("parsererror")) {
      throw new Error("Le fichier SVG n’est pas un document XML valide.");
    }

    const sourceRoot = parsed.documentElement;
    if (!sourceRoot || sourceRoot.localName.toLowerCase() !== "svg") {
      throw new Error("Le fichier ne contient pas de racine <svg>.");
    }

    let [minX, minY, width, height] = parseViewBox(sourceRoot);
    const declaredFrame =
      (sourceRoot.getAttribute("viewBox") || "").trim().split(/[\s,]+/).length === 4 ||
      (userUnits(sourceRoot.getAttribute("width")) > 0 && userUnits(sourceRoot.getAttribute("height")) > 0);
    // Référence des pourcentages selon l’axe de l’attribut (SVG 2, § 8.9).
    const percentBase = (name) =>
      ["x", "x1", "x2", "cx", "rx", "width"].includes(name)
        ? width
        : name === "r"
          ? Math.hypot(width, height) / Math.SQRT2
          : height;
    const lengthOf = (source, name) => userUnits(source.getAttribute(name), percentBase(name));

    function copyLength(source, target, name, { fallback = null, positive = false } = {}) {
      const raw = source.getAttribute(name);
      const value = raw == null || raw === "" ? fallback : lengthOf(source, name);
      if (value == null || !Number.isFinite(value) || (positive && value <= 0)) return false;
      target.setAttribute(name, formatNumber(value));
      return true;
    }

    /** `fill-rule` s’hérite : Sketch et Illustrator le posent souvent sur le groupe. */
    function inheritedFillRule(source) {
      for (let node = source; node?.getAttribute; node = node.parentElement) {
        const value = node.style?.fillRule || node.getAttribute("fill-rule");
        if (value === "evenodd" || value === "nonzero") return value;
      }
      return null;
    }

    const safeRoot = document.createElementNS(SVG_NS, "g");
    safeRoot.setAttribute("data-import-root", "true");

    let geometryCount = 0;
    let unsupportedCount = 0;
    let transformedCount = 0;
    let estimatedNodes = 0;
    let allClosed = true;
    let hasOpenGeometry = false;
    let compoundPathCount = 0;
    let splitSubpathCount = 0;
    let firstStart = null;
    const geometries = [];

    const geometryTags = new Set(["path", "circle", "ellipse", "rect", "line", "polyline", "polygon"]);
    const containerTags = new Set(["g"]);

    function geometryStart(tag, source) {
      if (source.hasAttribute("transform")) return null;
      const number = (name) => lengthOf(source, name) || 0;
      if (tag === "path") {
        const data = source.getAttribute("d") || "";
        const match = data.match(
          /[Mm]\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*[, ]\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/i,
        );
        if (match) return point(Number(match[1]), Number(match[2]));
      } else if (tag === "circle") {
        return point(number("cx") + number("r"), number("cy"));
      } else if (tag === "ellipse") {
        return point(number("cx") + number("rx"), number("cy"));
      } else if (tag === "rect") {
        return point(number("x"), number("y"));
      } else if (tag === "line") {
        return point(number("x1"), number("y1"));
      } else if (tag === "polygon" || tag === "polyline") {
        const values = (source.getAttribute("points") || "")
          .trim()
          .split(/[\s,]+/)
          .map(Number);
        if (values.length >= 2 && Number.isFinite(values[0]) && Number.isFinite(values[1])) {
          return point(values[0], values[1]);
        }
      }
      return null;
    }

    function registerGeometry(target, parent, { tag, closed, nodeEstimate, start, transformed = false }) {
      const index = geometryCount;
      target.setAttribute("data-geometry-index", String(index));
      target.setAttribute("data-geometry-closed", String(closed));
      target.setAttribute("vector-effect", "non-scaling-stroke");
      target.classList.add("target-geometry");
      parent.appendChild(target);

      geometryCount += 1;
      estimatedNodes += nodeEstimate;
      allClosed = allClosed && closed;
      hasOpenGeometry = hasOpenGeometry || !closed;
      if (!firstStart && start) firstStart = clone(start);
      geometries.push({
        index,
        tag,
        closed,
        estimatedNodes: clamp(Math.round(nodeEstimate), 1, 80),
        start,
        transformed,
      });
    }

    function copyPathPresentation(source, target) {
      copySafeAttribute(source, target, "transform", isSafeTransform);
      const fillRule = inheritedFillRule(source);
      if (fillRule) target.setAttribute("fill-rule", fillRule);
    }

    function cloneSupported(source, parent) {
      if (source.nodeType !== 1) return;
      const tag = source.localName.toLowerCase();

      if (containerTags.has(tag)) {
        const compoundFillSource = Array.from(source.children).find(
          (child) => child.getAttribute?.("data-target-fill-source") === "true",
        );
        if (compoundFillSource) {
          cloneSupported(compoundFillSource, parent);
          return;
        }

        const rawTransform = source.getAttribute("transform") || "";
        const preserveGroup = Boolean(rawTransform && isSafeTransform(rawTransform));
        if (!preserveGroup) {
          for (const child of source.children) cloneSupported(child, parent);
          return;
        }

        const group = document.createElementNS(SVG_NS, "g");
        group.setAttribute("transform", rawTransform);
        transformedCount += 1;
        for (const child of source.children) cloneSupported(child, group);
        if (group.childNodes.length) parent.appendChild(group);
        return;
      }

      if (!geometryTags.has(tag)) {
        if (
          !new Set(["defs", "title", "desc", "metadata", "style", "script", "foreignObject", "clippath", "mask"]).has(
            tag,
          )
        ) {
          unsupportedCount += 1;
        }
        return;
      }

      if (tag === "path") {
        const pathData = source.getAttribute("d") || "";
        if (!isSafePathData(pathData)) {
          unsupportedCount += 1;
          return;
        }

        let subpaths;
        try {
          subpaths = splitPathData(pathData);
        } catch (_error) {
          unsupportedCount += 1;
          return;
        }
        if (!subpaths.length) {
          unsupportedCount += 1;
          return;
        }

        const transformed = source.hasAttribute("transform") && isSafeTransform(source.getAttribute("transform") || "");
        if (transformed) transformedCount += 1;

        let geometryParent = parent;
        if (subpaths.length > 1) {
          compoundPathCount += 1;
          splitSubpathCount += subpaths.length;
          const compoundGroup = document.createElementNS(SVG_NS, "g");
          compoundGroup.setAttribute("data-compound-path", "true");
          geometryParent = compoundGroup;
          parent.appendChild(compoundGroup);

          const fillSource = document.createElementNS(SVG_NS, "path");
          fillSource.setAttribute("d", pathData);
          fillSource.setAttribute("data-target-fill-source", "true");
          fillSource.setAttribute("aria-hidden", "true");
          fillSource.setAttribute("fill", "black");
          fillSource.classList.add("target-fill-source");
          copyPathPresentation(source, fillSource);
          compoundGroup.appendChild(fillSource);
        }

        subpaths.forEach((subpath) => {
          const target = document.createElementNS(SVG_NS, "path");
          target.setAttribute("d", subpath.d);
          copyPathPresentation(source, target);
          registerGeometry(target, geometryParent, {
            tag: "path",
            closed: subpath.closed,
            nodeEstimate: subpath.estimatedNodes,
            start: transformed ? null : clone(subpath.start),
            transformed,
          });
        });
        return;
      }

      const target = document.createElementNS(SVG_NS, tag);
      let valid = true;
      let nodeEstimate = 0;
      let closed = true;

      if (tag === "circle") {
        valid = copyLength(source, target, "r", { positive: true });
        copyLength(source, target, "cx");
        copyLength(source, target, "cy");
        nodeEstimate = 4;
      } else if (tag === "ellipse") {
        valid =
          copyLength(source, target, "rx", { positive: true }) && copyLength(source, target, "ry", { positive: true });
        copyLength(source, target, "cx");
        copyLength(source, target, "cy");
        nodeEstimate = 4;
      } else if (tag === "rect") {
        valid =
          copyLength(source, target, "width", { positive: true }) &&
          copyLength(source, target, "height", { positive: true });
        ["x", "y", "rx", "ry"].forEach((name) => copyLength(source, target, name));
        nodeEstimate = 4;
      } else if (tag === "line") {
        valid = ["x1", "y1", "x2", "y2"].every((name) => copyLength(source, target, name, { fallback: 0 }));
        nodeEstimate = 2;
        closed = false;
      } else if (tag === "polyline" || tag === "polygon") {
        valid = copySafeAttribute(source, target, "points", isSafeNumberList);
        nodeEstimate = countPointPairs(source.getAttribute("points") || "");
        closed = tag === "polygon";
      }

      if (!valid) {
        unsupportedCount += 1;
        return;
      }

      const transformed = copySafeAttribute(source, target, "transform", isSafeTransform);
      if (transformed) transformedCount += 1;
      const fillRule = inheritedFillRule(source);
      if (fillRule) target.setAttribute("fill-rule", fillRule);
      registerGeometry(target, parent, {
        tag,
        closed,
        nodeEstimate,
        start: geometryStart(tag, source),
        transformed,
      });
    }

    for (const child of sourceRoot.children) cloneSupported(child, safeRoot);

    if (geometryCount === 0) {
      throw new Error("Aucun chemin ou primitive SVG compatible n’a été trouvé.");
    }

    if (!(sourceRoot.getAttribute("viewBox") || "").trim()) {
      const box = measureGeometryBounds(safeRoot);
      if (box && !declaredFrame) {
        const margin = Math.max(box.width, box.height) * 0.08;
        [minX, minY, width, height] = [box.x - margin, box.y - margin, box.width + margin * 2, box.height + margin * 2];
      } else if (box) {
        const right = Math.max(minX + width, box.x + box.width);
        const bottom = Math.max(minY + height, box.y + box.height);
        minX = Math.min(minX, box.x);
        minY = Math.min(minY, box.y);
        width = right - minX;
        height = bottom - minY;
      }
    }

    const serializer = new XMLSerializer();
    const markup = Array.from(safeRoot.childNodes)
      .map((node) => serializer.serializeToString(node))
      .join("");
    const diagnostics = [
      {
        type: "success",
        text: `${geometryCount} géométrie${geometryCount > 1 ? "s" : ""} compatible${geometryCount > 1 ? "s" : ""} détectée${geometryCount > 1 ? "s" : ""}.`,
      },
      { type: "success", text: `ViewBox normalisé : ${round(minX)} ${round(minY)} ${round(width)} ${round(height)}.` },
    ];

    if (transformedCount > 0) {
      diagnostics.push({
        type: "success",
        text: `${transformedCount} transformation${transformedCount > 1 ? "s" : ""} conservée${transformedCount > 1 ? "s" : ""}.`,
      });
    }
    if (unsupportedCount > 0) {
      diagnostics.push({
        type: "warning",
        text: `${unsupportedCount} élément${unsupportedCount > 1 ? "s" : ""} non géométrique${unsupportedCount > 1 ? "s" : ""} ignoré${unsupportedCount > 1 ? "s" : ""} (texte, image, filtre ou balise non prise en charge).`,
      });
    }
    if (hasOpenGeometry) {
      diagnostics.push({
        type: "warning",
        text: "Au moins un contour paraît ouvert. Vérifiez le mode de fermeture dans l’atelier.",
      });
    }
    if (hasOpenGeometry && !allClosed && geometries.some((item) => item.closed)) {
      diagnostics.push({
        type: "warning",
        text: "Le fichier mélange contours ouverts et fermés. Cette version applique une règle de fermeture commune au niveau.",
      });
    }
    if (compoundPathCount > 0) {
      diagnostics.push({
        type: "success",
        text: `${compoundPathCount} chemin${compoundPathCount > 1 ? "s composés ont" : " composé a"} été séparé${compoundPathCount > 1 ? "s" : ""} automatiquement en ${splitSubpathCount} contours éditables.`,
      });
    }

    return {
      markup,
      viewBox: [minX, minY, width, height],
      geometryCount,
      geometries,
      unsupportedCount,
      transformedCount,
      compoundPathCount,
      splitSubpathCount,
      estimatedNodes: clamp(Math.round(estimatedNodes), 2, 80),
      closed: allClosed,
      start: firstStart,
      diagnostics,
    };
  }

  function finitePoint(value) {
    if (!value || !Number.isFinite(Number(value.x)) || !Number.isFinite(Number(value.y))) return null;
    return point(Number(value.x), Number(value.y));
  }

  function sanitizePointList(value, maximum = 64) {
    if (!Array.isArray(value)) return [];
    return value.slice(0, maximum).map(finitePoint).filter(Boolean);
  }

  function sanitizeSolution(solution, { maximumPaths = 64, maximumPoints = 240 } = {}) {
    if (!Array.isArray(solution)) return null;
    const paths = [];
    for (const candidate of solution.slice(0, maximumPaths)) {
      if (!candidate || !Array.isArray(candidate.points)) continue;
      const points = [];
      const rawPoints = candidate.points.slice(0, maximumPoints);
      for (const rawPoint of rawPoints) {
        const anchor = finitePoint(rawPoint);
        if (!anchor) continue;
        const incoming = finitePoint(rawPoint.in) || clone(anchor);
        const outgoing = finitePoint(rawPoint.out) || clone(anchor);
        const mirror = new Set(["none", "angle", "angle-length"]).has(rawPoint.mirror)
          ? rawPoint.mirror
          : rawPoint.linked === false
            ? "none"
            : "angle";
        points.push({
          x: anchor.x,
          y: anchor.y,
          in: incoming,
          out: outgoing,
          linked: mirror !== "none",
          mirror,
        });
      }
      if (points.length < 2) continue;
      if (candidate.segmentKinds != null && points.length !== rawPoints.length) continue;
      const closeIndex = clamp(
        Number.isInteger(candidate.closeIndex) ? candidate.closeIndex : 0,
        0,
        Math.max(0, points.length - 2),
      );
      const sanitizedPath = {
        points,
        closed: Boolean(candidate.closed),
        finished: candidate.finished !== false,
        closeIndex,
      };
      if (candidate.segmentKinds != null) {
        if (!Array.isArray(candidate.segmentKinds)) continue;
        const segmentCount = sanitizedPath.closed ? points.length : points.length - 1;
        const segmentKinds = new Array(segmentCount).fill(null);
        let invalid = false;
        for (let index = 0; index < candidate.segmentKinds.length; index += 1) {
          const kind = candidate.segmentKinds[index];
          if (kind == null) continue;
          if (index >= segmentCount || !EDITABLE_SEGMENT_KINDS.has(kind)) {
            invalid = true;
            break;
          }
          segmentKinds[index] = kind;
        }
        if (invalid) continue;
        sanitizedPath.segmentKinds = segmentKinds;
        try {
          for (let index = 0; index < segmentCount; index += 1) {
            if (segmentKinds[index] === "quadratic") classifyEditableSegment(sanitizedPath, index);
          }
        } catch (_error) {
          continue;
        }
      }
      paths.push(sanitizedPath);
    }
    return paths.length ? paths : null;
  }

  function cleanText(value, maximum, fallback = "") {
    const text = typeof value === "string" ? value.trim() : "";
    return (text || fallback).slice(0, maximum);
  }

  function isSafeLevelId(value) {
    return typeof value === "string" && SAFE_LEVEL_ID.test(value.trim()) && !RESERVED_LEVEL_IDS.has(value.trim());
  }

  function sanitizeLevelDefinition(rawLevel, { regenerateId = false } = {}) {
    if (!rawLevel || typeof rawLevel !== "object") throw new Error("Définition de niveau absente.");
    const rawViewBox = Array.isArray(rawLevel.viewBox) ? rawLevel.viewBox.map(Number) : [0, 0, 1000, 700];
    const viewBox =
      rawViewBox.length === 4 && rawViewBox.every(Number.isFinite) && rawViewBox[2] > 0 && rawViewBox[3] > 0
        ? rawViewBox
        : [0, 0, 1000, 700];
    const targetMarkup = typeof rawLevel.targetMarkup === "string" ? rawLevel.targetMarkup : "";
    if (!targetMarkup) throw new Error("Le niveau ne contient aucune géométrie cible.");
    if (targetMarkup.length > MAX_LEVEL_MARKUP_CHARS) {
      throw new Error("La géométrie du niveau dépasse la taille acceptée.");
    }

    const wrapped = `<svg xmlns="${SVG_NS}" viewBox="${viewBox.map(formatNumber).join(" ")}">${targetMarkup}</svg>`;
    const analysis = sanitizeSvg(wrapped);
    const idealNodes = clamp(Math.round(Number(rawLevel.idealNodes) || analysis.estimatedNodes || 2), 2, 160);
    const maxNodes = clamp(
      Math.round(Number(rawLevel.maxNodes) || idealNodes + Math.max(2, Math.ceil(idealNodes * 0.25))),
      idealNodes,
      200,
    );
    const closed = rawLevel.closed == null ? analysis.closed : Boolean(rawLevel.closed);
    const starts = sanitizePointList(rawLevel.starts, Math.max(1, analysis.geometryCount));
    const ends = sanitizePointList(rawLevel.ends, Math.max(1, analysis.geometryCount));
    const solution = sanitizeSolution(rawLevel.solution);
    const allowedProfiles = new Set(["figma", "illustrator", "affinity", "bezier-game"]);
    const recommendedProfile = allowedProfiles.has(rawLevel.recommendedProfile)
      ? rawLevel.recommendedProfile
      : "bezier-game";

    return {
      id: regenerateId || !isSafeLevelId(rawLevel.id) ? makeId("svg") : rawLevel.id.trim(),
      schemaVersion: 1,
      title: cleanText(rawLevel.title, 80, "Niveau SVG"),
      skill: cleanText(rawLevel.skill, 60, "SVG personnalisé"),
      description: cleanText(rawLevel.description, 320, "Niveau SVG créé dans l’atelier de Bézier Lab."),
      instruction: cleanText(rawLevel.instruction, 320, "Reproduisez le contour avec le moins de nœuds possible."),
      viewBox: analysis.viewBox,
      targetMarkup: analysis.markup,
      idealNodes,
      maxNodes,
      closed,
      starts: starts.length ? starts : analysis.start ? [analysis.start] : [],
      ends: closed ? [] : ends,
      targetContours: clamp(Math.round(Number(rawLevel.targetContours) || analysis.geometryCount || 1), 1, 64),
      passScore: clamp(Math.round(Number(rawLevel.passScore) || 68), 40, 100),
      toleranceScale: clamp(Number(rawLevel.toleranceScale) || 1, 0.5, 2),
      recommendedProfile,
      solution,
      custom: true,
      sourceFile: cleanText(rawLevel.sourceFile, 180, "niveau.svg"),
      createdAt: typeof rawLevel.createdAt === "string" ? rawLevel.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      geometryMeta: analysis.geometries,
    };
  }

  function parseLevelPack(payload) {
    let parsed = payload;
    if (typeof payload === "string") {
      if (payload.length > MAX_PACK_CHARS) {
        throw new Error("Le pack de niveaux dépasse 5 Mo et a été refusé.");
      }
      try {
        parsed = JSON.parse(payload);
      } catch (_error) {
        throw new Error("Le pack de niveaux n’est pas un JSON valide.");
      }
    }

    let candidates = [];
    if (Array.isArray(parsed)) candidates = parsed;
    else if (parsed && typeof parsed === "object" && Array.isArray(parsed.levels)) candidates = parsed.levels;
    else if (parsed && typeof parsed === "object" && typeof parsed.targetMarkup === "string") candidates = [parsed];
    else throw new Error("Aucun niveau n’a été trouvé dans ce fichier.");

    const levels = [];
    const errors = [];
    candidates.slice(0, 100).forEach((candidate, index) => {
      try {
        levels.push(sanitizeLevelDefinition(candidate));
      } catch (error) {
        errors.push({ index, message: error instanceof Error ? error.message : String(error) });
      }
    });
    for (let index = 100; index < candidates.length; index += 1)
      errors.push({ index, message: "Un pack est limité à 100 niveaux." });
    if (!levels.length) throw new Error(errors[0]?.message || "Le pack ne contient aucun niveau exploitable.");
    return { levels, errors };
  }

  function createLevelPack(levels, metadata = {}) {
    const safeLevels = Array.isArray(levels)
      ? levels.filter((level) => level && typeof level === "object").map((level) => clone(level))
      : [];
    return {
      format: "bezier-lab-level-pack",
      version: 1,
      appVersion: cleanText(metadata.appVersion, 24, "2.3"),
      title: cleanText(metadata.title, 120, "Pack Bézier Lab"),
      exportedAt: new Date().toISOString(),
      levels: safeLevels,
    };
  }

  function makeId(prefix = "item") {
    const random = global.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return `${prefix}-${random}`;
  }

  global.BezierCore = Object.freeze({
    SVG_NS,
    average,
    bendSegment,
    buildCompoundPath,
    buildSubpath,
    classifyEditableSegment,
    compareSampleSets,
    createSpatialIndex,
    clamp,
    clone,
    constrainPoint,
    countNodes,
    deviationBand,
    insertNodeAtT,
    elevateQuadraticSegments,
    distance,
    distanceSquared,
    formatNumber,
    makeId,
    nearestDistances,
    nearestInSpatialIndex,
    normalizeStoredRecord,
    parseViewBox,
    percentile,
    point,
    reflectHandle,
    removeEditablePoint,
    reverseEditablePath,
    round,
    sanitizeLevelDefinition,
    sanitizeSolution,
    sanitizeSvg,
    parseLevelPack,
    createLevelPack,
    scoreDescriptor,
    scoreFromSamples,
    splitPathData,
    tokenizePathData,
    vectorLength,
  });
})(window);
