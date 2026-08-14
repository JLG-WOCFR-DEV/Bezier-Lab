(function attachBezierGeometryWorker(global) {
  "use strict";

  const ENGINE_VERSION = "0.1.1";
  const MAX_CONTOURS = 4096;
  const MAX_VERTICES = 250000;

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

  function unpackPolyline(engine, packed, label = "contour") {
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

  function packPolyline(polyline) {
    const flat = polyline.toFlatArrays();
    const packed = {
      x: flat.x,
      y: flat.y,
      bulge: flat.bulge,
      closed: Boolean(polyline.isClosed),
    };
    for (const name of ["x", "y", "bulge"]) {
      const values = packed[name];
      if (!(values instanceof Float64Array)) throw new Error(`contour.${name} invalide.`);
      for (let index = 0; index < values.length; index += 1) {
        if (!Number.isFinite(values[index])) {
          throw new Error(`contour.${name}[${index}] n’est pas fini.`);
        }
      }
    }
    return packed;
  }

  function packShape(shape) {
    const positive = shape.ccwPlines.map((item) => item.polyline);
    const negative = shape.cwPlines.map((item) => item.polyline);
    const regions = positive.map((polyline) => ({ positive: packPolyline(polyline), negative: [] }));
    for (const hole of negative) {
      const sample = hole.at(0).pos();
      const owner = positive.findIndex((exterior) => exterior.windingNumber(sample) !== 0);
      if (owner < 0) throw new Error("Trou d’offset sans région extérieure.");
      regions[owner].negative.push(packPolyline(hole));
    }
    return {
      positive: positive.map(packPolyline),
      negative: negative.map(packPolyline),
      regions,
    };
  }

  function packBooleanRegions(result) {
    const regions = result.posPlines.map((item) => ({ positive: packPolyline(item.pline), negative: [] }));
    for (const item of result.negPlines) {
      const negative = item.pline;
      const sample = negative.at(0).pos();
      const owner = result.posPlines.findIndex((positive) => positive.pline.windingNumber(sample) !== 0);
      if (owner < 0) throw new Error("Trou booléen sans région extérieure.");
      regions[owner].negative.push(packPolyline(negative));
    }
    return regions;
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
      const first = unpackPolyline(engine, message.payload?.a, "a");
      const second = unpackPolyline(engine, message.payload?.b, "b");
      if (!first.isClosed || !second.isClosed) throw new Error("Un booléen exige deux contours fermés.");
      const result = first.boolean(second, operation, message.payload?.options || {});
      return {
        positive: result.posPlines.map((item) => packPolyline(item.pline)),
        negative: result.negPlines.map((item) => packPolyline(item.pline)),
        regions: packBooleanRegions(result),
        resultInfo: result.resultInfo,
      };
    }

    if (message.operation === "offset") {
      const packedContours = message.payload?.contours;
      if (!Array.isArray(packedContours) || !packedContours.length || packedContours.length > MAX_CONTOURS) {
        throw new Error(`Un offset exige entre 1 et ${MAX_CONTOURS} contours.`);
      }
      const contours = packedContours.map((item, index) => unpackPolyline(engine, item, `contours[${index}]`));
      if (contours.some((contour) => !contour.isClosed)) throw new Error("Un offset de Shape exige des contours fermés.");
      const distance = finiteNumber(message.payload?.distance, "distance");
      return packShape(engine.Shape.fromPlines(contours).parallelOffset(distance, message.payload?.options || {}));
    }

    if (message.operation === "open-offset") {
      const contour = unpackPolyline(engine, message.payload?.contour, "contour");
      if (contour.isClosed) throw new Error("L’aperçu ouvert exige un chemin ouvert.");
      const distance = finiteNumber(message.payload?.distance, "distance");
      return {
        contours: contour.parallelOffset(distance, message.payload?.options || {}).map(packPolyline),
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
