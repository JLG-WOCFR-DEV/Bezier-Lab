(function attachBezierGeometryWorker(global) {
  "use strict";

  const ENGINE_VERSION = "0.1.1";
  const MAX_CONTOURS = 4096;
  const MAX_VERTICES = 250000;
  const MAX_TOTAL_INPUT_VERTICES = 250000;
  const MAX_TOTAL_OUTPUT_VERTICES = 250000;
  const MAX_OWNERSHIP_TESTS = 2000000;

  function ensureEngine(engineUrl) {
    if (!global.CavalierContours && engineUrl) global.importScripts(engineUrl);
    const engine = global.CavalierContours;
    if (!engine || engine.VERSION !== ENGINE_VERSION) {
      throw new Error(`Moteur Cavalier ${ENGINE_VERSION} indisponible dans le Worker.`);
    }
    return engine;
  }

  function finiteNumber(value, label) {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`${label} doit être un nombre fini.`);
    return number;
  }

  function typedCoordinates(value, label) {
    if (!(value instanceof Float64Array)) throw new Error(`${label} doit être un Float64Array.`);
    return value;
  }

  function createBudget(kind, maxVertices) {
    return { kind, contours: 0, vertices: 0, maxVertices };
  }

  function reserveContour(budget, vertexCount) {
    budget.contours += 1;
    budget.vertices += vertexCount;
    if (budget.contours > MAX_CONTOURS) {
      throw new Error(`${budget.kind} dépasse la limite agrégée de ${MAX_CONTOURS} contours.`);
    }
    if (budget.vertices > budget.maxVertices) {
      throw new Error(`${budget.kind} dépasse la limite agrégée de ${budget.maxVertices} sommets.`);
    }
  }

  function unpackPolyline(engine, packed, label, budget) {
    if (!packed || typeof packed !== "object") throw new Error(`${label} invalide.`);
    const x = typedCoordinates(packed.x, `${label}.x`);
    const y = typedCoordinates(packed.y, `${label}.y`);
    const bulge = typedCoordinates(packed.bulge, `${label}.bulge`);
    if (x.length !== y.length || x.length !== bulge.length) {
      throw new Error(`${label} possède des tableaux de tailles différentes.`);
    }
    if (x.length < 2 || x.length > MAX_VERTICES) {
      throw new Error(`${label} doit contenir entre 2 et ${MAX_VERTICES} sommets.`);
    }
    reserveContour(budget, x.length);
    const vertices = new Array(x.length);
    for (let index = 0; index < x.length; index += 1) {
      vertices[index] = [
        finiteNumber(x[index], `${label}.x[${index}]`),
        finiteNumber(y[index], `${label}.y[${index}]`),
        finiteNumber(bulge[index], `${label}.bulge[${index}]`),
      ];
    }
    return packed.closed === false ? engine.plineOpen(vertices) : engine.plineClosed(vertices);
  }

  function packPolyline(polyline, label, budget) {
    const flat = polyline.toFlatArrays();
    const packed = {
      x: flat.x,
      y: flat.y,
      bulge: flat.bulge,
      closed: Boolean(polyline.isClosed),
    };
    for (const name of ["x", "y", "bulge"]) {
      const values = packed[name];
      if (!(values instanceof Float64Array)) throw new Error(`${label}.${name} invalide.`);
      if (values.length !== packed.x.length) throw new Error(`${label} possède des tableaux de tailles différentes.`);
      if (values.length < 2 || values.length > MAX_VERTICES) {
        throw new Error(`${label} doit contenir entre 2 et ${MAX_VERTICES} sommets.`);
      }
      for (let index = 0; index < values.length; index += 1) {
        if (!Number.isFinite(values[index])) {
          throw new Error(`${label}.${name}[${index}] n’est pas fini.`);
        }
      }
    }
    reserveContour(budget, packed.x.length);
    return packed;
  }

  function nearestExteriorOwner(exteriors, hole, label, ownershipBudget) {
    const sample = hole.at(0).pos();
    finiteNumber(sample?.x, `${label}.sample.x`);
    finiteNumber(sample?.y, `${label}.sample.y`);
    const owners = [];
    exteriors.forEach((exterior, index) => {
      ownershipBudget.tests += 1;
      if (ownershipBudget.tests > MAX_OWNERSHIP_TESTS) {
        throw new Error(`La sortie Worker dépasse le budget de ${MAX_OWNERSHIP_TESTS} tests de rattachement.`);
      }
      const winding = finiteNumber(exterior.windingNumber(sample), `${label}.winding[${index}]`);
      if (winding === 0) return;
      owners.push({
        index,
        area: Math.abs(finiteNumber(exterior.area(), `${label}.area[${index}]`)),
      });
    });
    if (!owners.length) throw new Error(`${label} sans région extérieure.`);
    owners.sort((a, b) => a.area - b.area || a.index - b.index);
    if (owners.length > 1) {
      const scale = Math.max(1, owners[0].area, owners[1].area);
      if (Math.abs(owners[0].area - owners[1].area) <= Number.EPSILON * 16 * scale) {
        throw new Error(`${label} avec région extérieure ambiguë.`);
      }
    }
    return owners[0].index;
  }

  function packShape(shape) {
    const positive = shape.ccwPlines.map((item) => item.polyline);
    const negative = shape.cwPlines.map((item) => item.polyline);
    if (positive.length + negative.length > MAX_CONTOURS) {
      throw new Error(`La sortie Worker dépasse la limite agrégée de ${MAX_CONTOURS} contours.`);
    }
    const ownershipBudget = { tests: 0 };
    const owners = negative.map((hole) => nearestExteriorOwner(
      positive,
      hole,
      "Trou d’offset",
      ownershipBudget,
    ));
    const budget = createBudget("La sortie Worker", MAX_TOTAL_OUTPUT_VERTICES);
    const packedPositive = positive.map((polyline, index) => packPolyline(polyline, `positive[${index}]`, budget));
    const packedNegative = negative.map((polyline, index) => packPolyline(polyline, `negative[${index}]`, budget));
    const regions = packedPositive.map((polyline) => ({ positive: polyline, negative: [] }));
    packedNegative.forEach((hole, index) => regions[owners[index]].negative.push(hole));
    return {
      positive: packedPositive,
      negative: packedNegative,
      regions,
    };
  }

  function packBooleanResult(result) {
    const positive = result.posPlines.map((item) => item.pline);
    const negative = result.negPlines.map((item) => item.pline);
    if (positive.length + negative.length > MAX_CONTOURS) {
      throw new Error(`La sortie Worker dépasse la limite agrégée de ${MAX_CONTOURS} contours.`);
    }
    const ownershipBudget = { tests: 0 };
    const owners = negative.map((hole) => nearestExteriorOwner(
      positive,
      hole,
      "Trou booléen",
      ownershipBudget,
    ));
    const budget = createBudget("La sortie Worker", MAX_TOTAL_OUTPUT_VERTICES);
    const packedPositive = positive.map((polyline, index) => packPolyline(polyline, `positive[${index}]`, budget));
    const packedNegative = negative.map((polyline, index) => packPolyline(polyline, `negative[${index}]`, budget));
    const regions = packedPositive.map((polyline) => ({ positive: polyline, negative: [] }));
    packedNegative.forEach((hole, index) => regions[owners[index]].negative.push(hole));
    return { positive: packedPositive, negative: packedNegative, regions };
  }

  function collectTransferables(value, output = [], seen = new Set()) {
    if (!value || typeof value !== "object" || seen.has(value)) return output;
    seen.add(value);
    if (value instanceof Float64Array) {
      if (!seen.has(value.buffer)) {
        seen.add(value.buffer);
        output.push(value.buffer);
      }
      return output;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => collectTransferables(item, output, seen));
      return output;
    }
    Object.values(value).forEach((item) => collectTransferables(item, output, seen));
    return output;
  }

  function runOperation(message) {
    if (message.operation === "ping") {
      return { engine: "cavalier", version: ENGINE_VERSION, value: message.payload?.value ?? null };
    }

    const engine = ensureEngine(message.engineUrl);
    if (message.operation === "boolean") {
      const operation = message.payload?.booleanOperation;
      if (!new Set(["and", "or", "not", "xor"]).has(operation)) {
        throw new Error("Opération booléenne invalide.");
      }
      const inputBudget = createBudget("L’entrée Worker", MAX_TOTAL_INPUT_VERTICES);
      const first = unpackPolyline(engine, message.payload?.a, "a", inputBudget);
      const second = unpackPolyline(engine, message.payload?.b, "b", inputBudget);
      if (!first.isClosed || !second.isClosed) throw new Error("Un booléen exige deux contours fermés.");
      const result = first.boolean(second, operation, message.payload?.options || {});
      const packed = packBooleanResult(result);
      return {
        ...packed,
        resultInfo: result.resultInfo,
      };
    }

    if (message.operation === "offset") {
      const packedContours = message.payload?.contours;
      if (!Array.isArray(packedContours) || !packedContours.length || packedContours.length > MAX_CONTOURS) {
        throw new Error(`Un offset exige entre 1 et ${MAX_CONTOURS} contours.`);
      }
      const inputBudget = createBudget("L’entrée Worker", MAX_TOTAL_INPUT_VERTICES);
      const contours = packedContours.map((item, index) => unpackPolyline(engine, item, `contours[${index}]`, inputBudget));
      if (contours.some((contour) => !contour.isClosed)) throw new Error("Un offset de Shape exige des contours fermés.");
      const distance = finiteNumber(message.payload?.distance, "distance");
      return packShape(engine.Shape.fromPlines(contours).parallelOffset(distance, message.payload?.options || {}));
    }

    if (message.operation === "open-offset") {
      const inputBudget = createBudget("L’entrée Worker", MAX_TOTAL_INPUT_VERTICES);
      const contour = unpackPolyline(engine, message.payload?.contour, "contour", inputBudget);
      if (contour.isClosed) throw new Error("L’aperçu ouvert exige un chemin ouvert.");
      const distance = finiteNumber(message.payload?.distance, "distance");
      const outputBudget = createBudget("La sortie Worker", MAX_TOTAL_OUTPUT_VERTICES);
      return {
        contours: contour.parallelOffset(distance, message.payload?.options || {})
          .map((polyline, index) => packPolyline(polyline, `contours[${index}]`, outputBudget)),
        open: true,
      };
    }

    throw new Error(`Opération Worker inconnue : ${message.operation}.`);
  }

  global.addEventListener("message", (event) => {
    const message = event.data || {};
    const response = { id: message.id, generation: message.generation };
    try {
      response.result = runOperation(message);
      global.postMessage(response, collectTransferables(response.result));
    } catch (error) {
      response.error = {
        name: error?.name || "Error",
        message: error?.message || String(error),
      };
      global.postMessage(response);
    }
  });
})(self);
