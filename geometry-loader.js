(function attachBezierGeometryLoader(global) {
  "use strict";

  const VERSION = "0.1.1";
  const SOURCE = "vendor/cavalier-contours/cavalier-contours.iife.js";
  const INLINE_SOURCE_ID = "cavalier-contours-script-source";
  const WORKER_SOURCE = "geometry-worker.js";
  const INLINE_WORKER_SOURCE_ID = "geometry-worker-script-source";
  const MAX_TRANSFER_VERTICES = 250000;
  let loadPromise = null;
  let workerSourcePromise = null;

  // Un script classique local est autorisé en file:, contrairement à fetch et
  // Worker(file:). Ce paquet ne fait qu’enregistrer du texte, jamais le moteur.
  function loadLocalWorkerSource() {
    if (global.BezierGeometryWorkerSource) return Promise.resolve();
    if (workerSourcePromise) return workerSourcePromise;
    workerSourcePromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "vendor/geometry-worker-source.js";
      script.async = true;
      script.onload = () => {
        script.remove();
        if (global.BezierGeometryWorkerSource) resolve();
        else reject(new Error("Le paquet Worker local ne contient pas sa source."));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error("Worker local inaccessible : conservez le dossier vendor à côté du fichier HTML."));
      };
      document.head.append(script);
    }).catch((error) => {
      workerSourcePromise = null;
      throw error;
    });
    return workerSourcePromise;
  }

  function recordDuration(name, started, detail = {}) {
    const duration = Math.max(0, performance.now() - started);
    global.BezierPerf?.record?.(name, duration, detail);
    return duration;
  }

  function validateApi() {
    const api = global.CavalierContours;
    if (!api || api.VERSION !== VERSION) {
      throw new Error(`Moteur Cavalier ${VERSION} indisponible ou incompatible.`);
    }
    for (const name of ["Polyline", "Shape", "plineClosed", "plineOpen"]) {
      if (typeof api[name] !== "function") throw new Error(`API Cavalier incomplète : ${name}.`);
    }
    return api;
  }

  function materializeInlineSource() {
    const source = document.getElementById(INLINE_SOURCE_ID);
    if (!source) return null;
    const script = document.createElement("script");
    script.dataset.geometryEngine = "cavalier";
    script.textContent = source.textContent || "";
    document.body.appendChild(script);
    return script;
  }

  function loadExternalSource() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SOURCE;
      script.async = true;
      script.dataset.geometryEngine = "cavalier";
      script.addEventListener("load", () => resolve(script), { once: true });
      script.addEventListener(
        "error",
        () => {
          script.remove();
          reject(new Error(`Moteur géométrique inaccessible : ${SOURCE}`));
        },
        { once: true },
      );
      document.body.appendChild(script);
    });
  }

  function load() {
    if (global.CavalierContours) return Promise.resolve(validateApi());
    if (loadPromise) return loadPromise;

    const token = global.BezierPerf?.start?.("geometry.engine.load");
    loadPromise = Promise.resolve()
      .then(() => materializeInlineSource() || loadExternalSource())
      .then(() => validateApi())
      .then((api) => {
        global.BezierPerf?.end?.(token, { engine: "cavalier", version: VERSION });
        document.dispatchEvent(
          new CustomEvent("bezier:geometry-loaded", {
            detail: { engine: "cavalier", version: VERSION },
          }),
        );
        return api;
      })
      .catch((error) => {
        loadPromise = null;
        global.BezierPerf?.end?.(token, { engine: "cavalier", version: VERSION, error: true });
        throw error;
      });
    return loadPromise;
  }

  function preload() {
    if (global.CavalierContours || document.getElementById(INLINE_SOURCE_ID)) return;
    if (document.querySelector('link[data-geometry-preload="cavalier"]')) return;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "script";
    link.href = SOURCE;
    link.dataset.geometryPreload = "cavalier";
    document.head.appendChild(link);
  }

  function normalizePathData(pathData, options = {}) {
    const flattened = global.BezierGeometryCore.flattenPathData(pathData, options);
    return global.BezierGeometryCore.normalizeContours(flattened, options);
  }

  async function shapeFromPathData(pathData, options = {}) {
    const normalized = normalizePathData(pathData, options);
    if (normalized.openContours.length || normalized.rejected.length) {
      const details = [
        normalized.openContours.length ? `${normalized.openContours.length} contour(s) ouvert(s)` : "",
        normalized.rejected.length
          ? normalized.rejected.map((item) => `chemin ${item.path}: ${item.reason}`).join(", ")
          : "",
      ]
        .filter(Boolean)
        .join(" ; ");
      throw new Error(`Impossible de construire une Shape Cavalier sans résultat partiel : ${details}.`);
    }
    const api = await load();
    const plines = normalized.contours.map((contour) =>
      api.plineClosed(contour.points.map((vertex) => [vertex.x, vertex.y, 0])),
    );
    const shape = api.Shape.fromPlines(plines);
    const expectedExteriorCount = normalized.contours.filter((contour) => contour.role === "exterior").length;
    const expectedHoleCount = normalized.contours.filter((contour) => contour.role === "hole").length;
    if (shape.ccwPlines.length !== expectedExteriorCount || shape.cwPlines.length !== expectedHoleCount) {
      throw new Error("La Shape Cavalier ne respecte pas la normalisation extérieur/trous.");
    }
    return { shape, normalized };
  }

  function booleanResultArea(result) {
    const positive = (result?.posPlines || []).reduce((sum, item) => sum + Math.abs(item.pline.area()), 0);
    const negative = (result?.negPlines || []).reduce((sum, item) => sum + Math.abs(item.pline.area()), 0);
    return Math.max(0, positive - negative);
  }

  function simpleScoreContour(normalized) {
    if (normalized.openContours.length) return { supported: false, reason: "open-contour" };
    if (normalized.rejected.length) return { supported: false, reason: "rejected-contour" };
    if (normalized.contours.length !== 1) return { supported: false, reason: "compound-shape" };
    const contour = normalized.contours[0];
    if (contour.role !== "exterior" || contour.depth !== 0) return { supported: false, reason: "unsupported-topology" };
    return { supported: true, contour };
  }

  async function vectorIou(firstPathData, secondPathData, options = {}) {
    const scoreStarted = performance.now();
    const tolerance = Number.isFinite(options.tolerance) && options.tolerance > 0 ? options.tolerance : 0.35;
    const flattenOptions = { ...options, tolerance };
    delete flattenOptions.throwOnError;
    try {
      let normalizedFirst;
      let normalizedSecond;
      let started = performance.now();
      normalizedFirst = normalizePathData(firstPathData, flattenOptions);
      normalizedSecond = normalizePathData(secondPathData, flattenOptions);
      recordDuration("geometry.flatten", started, { operation: "vector-score", paths: 2, tolerance });

      const first = simpleScoreContour(normalizedFirst);
      const second = simpleScoreContour(normalizedSecond);
      if (!first.supported || !second.supported) {
        return {
          supported: false,
          reason: first.supported ? second.reason : first.reason,
          value: null,
          tolerance,
        };
      }

      const engine = await load();
      const a = engine.plineClosed(first.contour.points.map((vertex) => [vertex.x, vertex.y, 0]));
      const b = engine.plineClosed(second.contour.points.map((vertex) => [vertex.x, vertex.y, 0]));
      started = performance.now();
      const intersectionResult = a.boolean(b, "and", options.booleanOptions || {});
      const unionResult = a.boolean(b, "or", options.booleanOptions || {});
      const booleanDuration = recordDuration("geometry.boolean", started, { operation: "iou", booleans: 2 });
      const intersectionArea = booleanResultArea(intersectionResult);
      const unionArea = booleanResultArea(unionResult);
      if (![intersectionArea, unionArea].every(Number.isFinite) || unionArea <= Number.EPSILON) {
        return { supported: false, reason: "empty-union", value: null, tolerance };
      }
      const value = Math.max(0, Math.min(1, intersectionArea / unionArea));
      return {
        supported: true,
        reason: null,
        value,
        intersectionArea,
        unionArea,
        firstArea: Math.abs(a.area()),
        secondArea: Math.abs(b.area()),
        tolerance,
        booleanDuration,
        engine: VERSION,
      };
    } catch (error) {
      if (options.throwOnError) throw error;
      return {
        supported: false,
        reason: "geometry-error",
        message: error instanceof Error ? error.message : String(error),
        value: null,
        tolerance,
      };
    } finally {
      recordDuration("geometry.score", scoreStarted, { operation: "iou", tolerance });
    }
  }

  function finiteCoordinate(value, label) {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`${label} doit être un nombre fini.`);
    return number;
  }

  function packContour(contour, options = {}) {
    const points = Array.isArray(contour) ? contour : contour?.points;
    if (!Array.isArray(points) || points.length < 2 || points.length > MAX_TRANSFER_VERTICES) {
      throw new Error(`Un contour transférable doit contenir entre 2 et ${MAX_TRANSFER_VERTICES} sommets.`);
    }
    const x = new Float64Array(points.length);
    const y = new Float64Array(points.length);
    const bulge = new Float64Array(points.length);
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index];
      x[index] = finiteCoordinate(Array.isArray(point) ? point[0] : point?.x, `x[${index}]`);
      y[index] = finiteCoordinate(Array.isArray(point) ? point[1] : point?.y, `y[${index}]`);
      bulge[index] = finiteCoordinate(Array.isArray(point) ? (point[2] ?? 0) : (point?.bulge ?? 0), `bulge[${index}]`);
    }
    return {
      x,
      y,
      bulge,
      closed: options.closed ?? contour?.closed ?? true,
    };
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

  function packedContourToPathData(packed, options = {}) {
    const x = packed?.x;
    const y = packed?.y;
    const bulge = packed?.bulge;
    if (
      !(x instanceof Float64Array) ||
      !(y instanceof Float64Array) ||
      !(bulge instanceof Float64Array) ||
      x.length !== y.length ||
      x.length !== bulge.length ||
      x.length < 2
    ) {
      throw new Error("Contour Worker invalide pour la conversion SVG.");
    }
    const adapter = {
      vertexCount: x.length,
      isClosed: packed.closed !== false,
      at(index) {
        return { x: x[index], y: y[index], bulge: bulge[index] };
      },
    };
    return global.BezierGeometryCore.cavalierPolylineToPathData(adapter, options);
  }

  function workerBooleanResultToRegions(result, options = {}) {
    if (!Array.isArray(result?.regions)) throw new Error("Résultat booléen Worker incomplet.");
    return result.regions.map((region, index) => {
      if (!region?.positive) throw new Error(`Région booléenne ${index + 1} sans extérieur.`);
      const contours = [region.positive, ...(region.negative || [])];
      return {
        index,
        pathData: contours.map((contour) => packedContourToPathData(contour, options)).join(" "),
        holes: Math.max(0, contours.length - 1),
      };
    });
  }

  function createAbortError(message = "Calcul géométrique annulé.") {
    const error = new Error(message);
    error.name = "AbortError";
    return error;
  }

  function assertFiniteWorkerValue(value, label = "résultat", seen = new Set()) {
    if (value == null || typeof value === "boolean" || typeof value === "string") return;
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new Error(`${label} n’est pas fini.`);
      return;
    }
    if (typeof value !== "object") return;
    if (seen.has(value)) return;
    seen.add(value);
    if (ArrayBuffer.isView(value)) {
      for (let index = 0; index < value.length; index += 1) {
        if (typeof value[index] === "number" && !Number.isFinite(value[index])) {
          throw new Error(`${label}[${index}] n’est pas fini.`);
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => assertFiniteWorkerValue(item, `${label}[${index}]`, seen));
      return;
    }
    Object.entries(value).forEach(([key, item]) => assertFiniteWorkerValue(item, `${label}.${key}`, seen));
  }

  function createWorkerClient(options = {}) {
    if (typeof global.Worker !== "function" && typeof options.workerFactory !== "function") {
      throw new Error("Les Web Workers ne sont pas disponibles dans ce navigateur.");
    }
    let worker = null;
    let preparingSource = false;
    let blobUrl = null;
    let generation = 0;
    let nextId = 0;
    let closed = false;
    const pending = new Map();
    const latest = new Map();
    const stats = { requests: 0, completed: 0, cancelled: 0, staleResponses: 0, restarts: 0 };

    // Le contrat est « latest wins » par canal. Remplacer une requête termine
    // le Worker, puis rejoue les autres canaux depuis leurs snapshots : aucun
    // buffer transféré (donc détaché) ne doit être réutilisé directement.

    function workerUrl() {
      const inlineWorker = document.getElementById(INLINE_WORKER_SOURCE_ID);
      const localSource = global.BezierGeometryWorkerSource;
      if (!inlineWorker && !localSource) return new URL(WORKER_SOURCE, document.baseURI).href;
      if (!blobUrl) {
        const inlineEngine = document.getElementById(INLINE_SOURCE_ID);
        if (inlineWorker && !inlineEngine) throw new Error("Source Cavalier autonome absente pour le Worker.");
        const source = inlineWorker
          ? `${inlineEngine.textContent || ""}\n${inlineWorker.textContent || ""}`
          : localSource;
        blobUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      }
      return blobUrl;
    }

    function cloneWorkerValue(value, seen = new Map()) {
      if (!value || typeof value !== "object") return value;
      if (seen.has(value)) return seen.get(value);
      if (value instanceof ArrayBuffer) {
        const copy = value.slice(0);
        seen.set(value, copy);
        return copy;
      }
      if (ArrayBuffer.isView(value)) {
        const copy =
          value instanceof DataView
            ? new DataView(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength))
            : new value.constructor(value);
        seen.set(value, copy);
        return copy;
      }
      const copy = Array.isArray(value) ? [] : {};
      seen.set(value, copy);
      Object.entries(value).forEach(([key, item]) => {
        copy[key] = cloneWorkerValue(item, seen);
      });
      return copy;
    }

    function settle(record, method, value) {
      record.signal?.removeEventListener("abort", record.onAbort);
      record[method](value);
    }

    function rejectPending(error) {
      for (const record of pending.values()) settle(record, "reject", error);
      pending.clear();
    }

    function retireWorker() {
      const retired = worker;
      if (!retired) return false;
      worker = null;
      generation += 1;
      stats.restarts += 1;
      try {
        retired.terminate();
      } catch (_error) {
        /* le Worker est déjà considéré comme retiré */
      }
      return true;
    }

    function stopWorker(error = null) {
      retireWorker();
      if (error) rejectPending(error);
    }

    function ensureWorker() {
      if (closed) throw new Error("Le client Worker géométrique est fermé.");
      if (worker) return worker;
      if (
        !options.workerFactory &&
        new URL(document.baseURI).protocol === "file:" &&
        !document.getElementById(INLINE_WORKER_SOURCE_ID) &&
        !global.BezierGeometryWorkerSource
      ) {
        if (!preparingSource) {
          preparingSource = true;
          loadLocalWorkerSource().then(
            () => {
              preparingSource = false;
              replayPending();
            },
            (error) => {
              preparingSource = false;
              rejectPending(error);
            },
          );
        }
        return null;
      }
      const epoch = generation;
      const factory = options.workerFactory || ((url) => new global.Worker(url, { name: "bezier-geometry" }));
      const activeWorker = factory(workerUrl());
      worker = activeWorker;
      activeWorker.addEventListener("message", (event) => {
        const message = event.data || {};
        if (worker !== activeWorker || generation !== epoch || message.generation !== epoch) {
          stats.staleResponses += 1;
          return;
        }
        const record = pending.get(message.id);
        if (!record || record.generation !== epoch) {
          stats.staleResponses += 1;
          return;
        }
        pending.delete(message.id);
        if (message.error) {
          const error = new Error(message.error.message || "Erreur du Worker géométrique.");
          error.name = message.error.name || "Error";
          settle(record, "reject", error);
          return;
        }
        try {
          assertFiniteWorkerValue(message.result);
        } catch (error) {
          settle(record, "reject", error);
          return;
        }
        stats.completed += 1;
        settle(record, "resolve", message.result);
      });
      const fail = (event) => {
        if (worker !== activeWorker || generation !== epoch) {
          stats.staleResponses += 1;
          return;
        }
        const message = event?.message || "Le Worker géométrique s’est interrompu.";
        stopWorker(new Error(message));
      };
      activeWorker.addEventListener("error", fail);
      activeWorker.addEventListener("messageerror", fail);
      return activeWorker;
    }

    function postRecord(activeWorker, record, payload) {
      const epoch = generation;
      record.generation = epoch;
      activeWorker.postMessage(
        {
          id: record.id,
          generation: epoch,
          operation: record.operation,
          payload,
          engineUrl: new URL(SOURCE, document.baseURI).href,
        },
        collectTransferables(payload),
      );
    }

    function replayPending() {
      if (closed || pending.size === 0) return;
      let activeWorker;
      try {
        activeWorker = ensureWorker();
      } catch (error) {
        rejectPending(error);
        return;
      }
      if (!activeWorker) return;
      for (const record of Array.from(pending.values())) {
        if (!pending.has(record.id)) continue;
        try {
          postRecord(activeWorker, record, record.initialPayload || cloneWorkerValue(record.payloadSnapshot));
          record.initialPayload = null;
        } catch (error) {
          pending.delete(record.id);
          settle(record, "reject", error);
        }
      }
    }

    function abortRecord(id, record) {
      if (!pending.has(id)) return;
      stats.cancelled += 1;
      pending.delete(id);
      settle(record, "reject", createAbortError());
      if (retireWorker()) replayPending();
    }

    function request(operation, payload = {}, requestOptions = {}) {
      if (requestOptions.signal?.aborted) return Promise.reject(createAbortError());
      let payloadSnapshot;
      let activeWorker;
      try {
        payloadSnapshot = cloneWorkerValue(payload);
        activeWorker = ensureWorker();
      } catch (error) {
        return Promise.reject(error);
      }
      const id = ++nextId;
      const epoch = generation;
      stats.requests += 1;
      return new Promise((resolve, reject) => {
        const record = {
          id,
          operation,
          payloadSnapshot,
          generation: epoch,
          resolve,
          reject,
          signal: requestOptions.signal,
          onAbort: null,
        };
        record.onAbort = () => abortRecord(id, record);
        pending.set(id, record);
        requestOptions.signal?.addEventListener("abort", record.onAbort, { once: true });
        try {
          if (activeWorker) postRecord(activeWorker, record, payload);
          else {
            // Détacher tout de suite protège le premier envoi des mutations du
            // demandeur pendant le chargement asynchrone du paquet local.
            record.initialPayload = global.structuredClone(payload, { transfer: collectTransferables(payload) });
          }
        } catch (error) {
          pending.delete(id);
          settle(record, "reject", error);
        }
      });
    }

    function runLatest(channel, operation, payload = {}, requestOptions = {}) {
      if (!channel) return Promise.reject(new Error("Un canal latest-wins est requis."));
      if (requestOptions.signal?.aborted) return Promise.reject(createAbortError());
      latest.get(channel)?.abort();
      const controller = new AbortController();
      latest.set(channel, controller);
      const abortFromCaller = () => controller.abort();
      requestOptions.signal?.addEventListener("abort", abortFromCaller, { once: true });
      return request(operation, payload, { signal: controller.signal }).finally(() => {
        requestOptions.signal?.removeEventListener("abort", abortFromCaller);
        if (latest.get(channel) === controller) latest.delete(channel);
      });
    }

    function cancel(channel) {
      const controller = latest.get(channel);
      if (!controller) return false;
      controller.abort();
      latest.delete(channel);
      return true;
    }

    function close() {
      if (closed) return;
      closed = true;
      latest.forEach((controller) => controller.abort());
      latest.clear();
      stopWorker(createAbortError("Client Worker géométrique fermé."));
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = null;
    }

    return Object.freeze({
      request,
      runLatest,
      cancel,
      close,
      boolean: (a, b, booleanOperation, requestOptions = {}) =>
        request("boolean", { a, b, booleanOperation, options: requestOptions.geometryOptions || {} }, requestOptions),
      offset: (contours, distance, requestOptions = {}) =>
        request("offset", { contours, distance, options: requestOptions.geometryOptions || {} }, requestOptions),
      openOffset: (contour, distance, requestOptions = {}) =>
        request("open-offset", { contour, distance, options: requestOptions.geometryOptions || {} }, requestOptions),
      status: () => Object.freeze({ ...stats, generation, pending: pending.size, closed }),
    });
  }

  global.BezierGeometry = Object.freeze({
    engine: "cavalier",
    version: VERSION,
    load,
    preload,
    isLoaded: () => Boolean(global.CavalierContours),
    status: () => (global.CavalierContours ? "loaded" : loadPromise ? "loading" : "idle"),
    flattenPathData: (...args) => global.BezierGeometryCore.flattenPathData(...args),
    closestPointOnFlattenedPath: (...args) => global.BezierGeometryCore.closestPointOnFlattenedPath(...args),
    closestPointOnPathData: (...args) => global.BezierGeometryCore.closestPointOnPathData(...args),
    findSelfIntersections: (...args) => global.BezierGeometryCore.findSelfIntersections(...args),
    diagnoseContours: (...args) => global.BezierGeometryCore.diagnoseContours(...args),
    normalizeContours: (...args) => global.BezierGeometryCore.normalizeContours(...args),
    normalizePathData,
    shapeFromPathData,
    vectorIou,
    packContour,
    packedContourToPathData,
    workerBooleanResultToRegions,
    createWorkerClient,
    polylineToPathData: (...args) => global.BezierGeometryCore.cavalierPolylineToPathData(...args),
    shapeToPathData: (...args) => global.BezierGeometryCore.cavalierShapeToPathData(...args),
  });
})(window);
