(function attachBezierPerformance(global) {
  "use strict";

  const query = new URLSearchParams(new URL(document.baseURI).search);
  const allowedModes = new Set(["auto", "precise", "economy"]);
  const MAX_SAMPLES = 240;
  const MAX_EVENTS = 320;
  const listeners = new Set();
  const measures = new Map();
  const events = [];
  const frameIntervals = [];

  let mode = allowedModes.has(query.get("quality")) ? query.get("quality") : "auto";
  let automaticQuality = "precise";
  let hudVisible = query.get("perf") === "1";
  try {
    hudVisible ||= localStorage.getItem("bezier-lab-perf-hud") === "1";
  } catch (_error) {}
  let contextProvider = null;
  let longFrames = 0;
  let frameHandle = 0;
  let lastFrameTime = performance.now();
  let lastHudUpdate = 0;
  let lastNotify = 0;
  let lastQualityCheck = 0;
  let slowVotes = 0;
  let fastVotes = 0;
  // Le mode Auto n’a rien à mesurer sur une page immobile : la boucle s’endort après ce délai.
  const IDLE_AFTER_MS = 4000;
  let lastActivity = performance.now();

  function percentile(values, ratio) {
    if (!values.length) return 0;
    const sorted = Array.from(values).sort((a, b) => a - b);
    const position = Math.max(0, Math.min(1, ratio)) * (sorted.length - 1);
    const lower = Math.floor(position);
    const upper = Math.ceil(position);
    if (lower === upper) return sorted[lower];
    const weight = position - lower;
    return sorted[lower] * (1 - weight) + sorted[upper] * weight;
  }

  function summaryFor(name) {
    const values = measures.get(name) || [];
    if (!values.length) return { count: 0, last: 0, mean: 0, p95: 0, max: 0 };
    let total = 0;
    let maximum = 0;
    for (const value of values) {
      total += value;
      maximum = Math.max(maximum, value);
    }
    return {
      count: values.length,
      last: values[values.length - 1],
      mean: total / values.length,
      p95: percentile(values, 0.95),
      max: maximum,
    };
  }

  function frameSummary() {
    if (!frameIntervals.length) return { count: 0, last: 0, mean: 0, p95: 0, max: 0 };
    let total = 0;
    let maximum = 0;
    for (const value of frameIntervals) {
      total += value;
      maximum = Math.max(maximum, value);
    }
    return {
      count: frameIntervals.length,
      last: frameIntervals[frameIntervals.length - 1],
      mean: total / frameIntervals.length,
      p95: percentile(frameIntervals, 0.95),
      max: maximum,
    };
  }

  function quality() {
    if (mode === "economy") return "economy";
    if (mode === "precise") return "precise";
    return automaticQuality;
  }

  function samplingScale({ final = false } = {}) {
    if (final) return 1;
    return quality() === "economy" ? 0.62 : 1;
  }

  function recommendMode() {
    const drag = summaryFor("render.drag");
    const hover = summaryFor("render.hover");
    const academy = summaryFor("academy.interaction");
    const course = summaryFor("course.interaction");
    const samples = drag.count + hover.count + academy.count + course.count;
    if (samples < 8) return "precise";
    const interactionP95 = Math.max(drag.p95, hover.p95, academy.p95, course.p95);
    if (interactionP95 > 15) return "economy";
    if (interactionP95 < 10) return "precise";
    const frames = frameSummary();
    return frames.count >= 60 && frames.p95 > 36 && longFrames >= 3 ? "economy" : "precise";
  }

  function updateAutomaticQuality(now = performance.now()) {
    if (mode !== "auto" || now - lastQualityCheck < 850) return;
    lastQualityCheck = now;
    const frames = frameSummary();
    if (frames.count < 30) return;
    const dragP95 = summaryFor("render.drag").p95;
    const slow = frames.p95 > 22 || dragP95 > 14;
    const fast = frames.p95 < 18 && (dragP95 === 0 || dragP95 < 9);
    if (slow) {
      slowVotes += 1;
      fastVotes = 0;
    } else if (fast) {
      fastVotes += 1;
      slowVotes = 0;
    } else {
      slowVotes = Math.max(0, slowVotes - 1);
      fastVotes = Math.max(0, fastVotes - 1);
    }
    let next = automaticQuality;
    if (slowVotes >= 3) next = "economy";
    if (fastVotes >= 5) next = "precise";
    if (next !== automaticQuality) {
      automaticQuality = next;
      slowVotes = 0;
      fastVotes = 0;
      document.documentElement.dataset.performanceEffective = next;
      emitSnapshot();
    }
  }

  function record(name, duration, metadata = null) {
    const safeDuration = Number(duration);
    if (!Number.isFinite(safeDuration)) return safeDuration;
    const list = measures.get(name) || [];
    list.push(safeDuration);
    if (list.length > MAX_SAMPLES) list.splice(0, list.length - MAX_SAMPLES);
    measures.set(name, list);
    events.push({ name, duration: safeDuration, at: performance.now(), metadata });
    if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
    return safeDuration;
  }

  function measure(name, callback, metadata = null) {
    const started = performance.now();
    try {
      const result = callback();
      if (result && typeof result.then === "function") {
        return result.finally(() => record(name, performance.now() - started, metadata));
      }
      record(name, performance.now() - started, metadata);
      return result;
    } catch (error) {
      record(name, performance.now() - started, { ...(metadata || {}), error: true });
      throw error;
    }
  }

  function start(name) {
    return { name, started: performance.now() };
  }

  function end(token, metadata = null) {
    if (!token?.name || !Number.isFinite(token.started)) return 0;
    return record(token.name, performance.now() - token.started, metadata);
  }

  function getContext() {
    if (typeof contextProvider !== "function") return {};
    try {
      return contextProvider() || {};
    } catch (error) {
      return { contextError: error instanceof Error ? error.message : String(error) };
    }
  }

  function getSnapshot() {
    const metricObject = {};
    for (const name of measures.keys()) metricObject[name] = summaryFor(name);
    return {
      generatedAt: new Date().toISOString(),
      mode,
      effective: quality(),
      frames: frameSummary(),
      longFrames,
      measures: metricObject,
      context: getContext(),
      recentEvents: events.slice(-60),
    };
  }

  function report() {
    return {
      format: "bezier-lab-performance-report",
      version: 1,
      userAgent: navigator.userAgent,
      viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1 },
      ...getSnapshot(),
    };
  }

  function formatMs(value) {
    return Number.isFinite(value) && value > 0 ? `${value.toFixed(value >= 10 ? 1 : 2)} ms` : "—";
  }

  function updateHud(now = performance.now()) {
    const hud = document.getElementById("perf-hud");
    if (!hud) return;
    hud.hidden = !hudVisible;
    if (!hudVisible || now - lastHudUpdate < 350) return;
    lastHudUpdate = now;
    const snapshot = getSnapshot();
    const drag = snapshot.measures["render.drag"] || { last: 0 };
    const full = snapshot.measures["render.full"] || { last: 0 };
    const compare = snapshot.measures["geometry.score"] ||
      snapshot.measures["geometry.boolean"] ||
      snapshot.measures["geometry.offset"] ||
      snapshot.measures["geometry.compare"] ||
      snapshot.measures["score.final"] || { last: 0 };
    document.getElementById("perf-frame-p95").textContent = formatMs(snapshot.frames.p95);
    document.getElementById("perf-render-last").textContent = formatMs(drag.last || full.last);
    document.getElementById("perf-compare-last").textContent = formatMs(compare.last);
    document.getElementById("perf-svg-nodes").textContent = String(
      snapshot.context.svgNodes ?? document.querySelectorAll("svg *").length,
    );
    document.getElementById("perf-dom-nodes").textContent = String(
      snapshot.context.domNodes ?? document.getElementsByTagName("*").length,
    );
    document.getElementById("perf-long-frames").textContent = String(longFrames);
    document.getElementById("perf-mode-label").textContent =
      mode === "auto"
        ? `Auto · ${quality() === "economy" ? "économie" : "précis"}`
        : mode === "economy"
          ? "Économie"
          : "Précis";
  }

  function emitSnapshot(now = performance.now()) {
    if (!listeners.size || now - lastNotify < 450) return;
    lastNotify = now;
    const snapshot = getSnapshot();
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch (error) {
        console.error(error);
      }
    }
  }

  function loopNeeded() {
    return hudVisible || listeners.size > 0 || (mode === "auto" && performance.now() - lastActivity < IDLE_AFTER_MS);
  }

  function noteActivity() {
    lastActivity = performance.now();
    if (!frameHandle) ensureFrameLoop();
  }

  function stopFrameLoop() {
    if (!frameHandle) return;
    cancelAnimationFrame(frameHandle);
    frameHandle = 0;
  }

  function ensureFrameLoop() {
    if (frameHandle || !loopNeeded()) return;
    lastFrameTime = performance.now();
    frameHandle = requestAnimationFrame(frameLoop);
  }

  function syncFrameLoop() {
    if (loopNeeded()) ensureFrameLoop();
    else stopFrameLoop();
  }

  function frameLoop(now) {
    const interval = now - lastFrameTime;
    lastFrameTime = now;
    if (!document.hidden && interval > 0 && interval < 250) {
      frameIntervals.push(interval);
      if (frameIntervals.length > MAX_SAMPLES) frameIntervals.shift();
    }
    updateAutomaticQuality(now);
    updateHud(now);
    emitSnapshot(now);
    if (!loopNeeded()) {
      frameHandle = 0;
      return;
    }
    frameHandle = requestAnimationFrame(frameLoop);
  }

  function setMode(nextMode) {
    if (!allowedModes.has(nextMode)) return mode;
    mode = nextMode;
    slowVotes = 0;
    fastVotes = 0;
    lastQualityCheck = 0;
    if (mode === "auto") automaticQuality = recommendMode();
    document.documentElement.dataset.performanceMode = mode;
    document.documentElement.dataset.performanceEffective = quality();
    updateHud(0);
    emitSnapshot(0);
    noteActivity();
    syncFrameLoop();
    return mode;
  }

  function syncHudToggle() {
    const button = document.getElementById("perf-hud-toggle");
    if (!button) return;
    button.setAttribute("aria-pressed", String(hudVisible));
    button.textContent = hudVisible ? "Masquer les mesures" : "Afficher les mesures";
  }
  function showHud() {
    hudVisible = true;
    try {
      localStorage.setItem("bezier-lab-perf-hud", "1");
    } catch (_error) {}
    updateHud(0);
    syncHudToggle();
    syncFrameLoop();
  }

  function hideHud() {
    hudVisible = false;
    try {
      localStorage.removeItem("bezier-lab-perf-hud");
    } catch (_error) {}
    const hud = document.getElementById("perf-hud");
    if (hud) hud.hidden = true;
    syncHudToggle();
    syncFrameLoop();
  }

  function toggleOverlay() {
    if (hudVisible) hideHud();
    else showHud();
    return hudVisible;
  }

  function downloadReport() {
    const blob = new Blob([JSON.stringify(report(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bezier-lab-performance-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function bindHud() {
    document.getElementById("perf-hud-close")?.addEventListener("click", hideHud);
    document.getElementById("perf-export")?.addEventListener("click", downloadReport);
    document.getElementById("perf-hud-toggle")?.addEventListener("click", toggleOverlay);
    syncHudToggle();
    if (hudVisible) showHud();
  }

  function subscribe(listener) {
    if (typeof listener !== "function") return () => {};
    listeners.add(listener);
    syncFrameLoop();
    return () => {
      listeners.delete(listener);
      syncFrameLoop();
    };
  }

  function reset() {
    measures.clear();
    events.length = 0;
    frameIntervals.length = 0;
    longFrames = 0;
    slowVotes = 0;
    fastVotes = 0;
    lastQualityCheck = 0;
    lastFrameTime = performance.now();
    updateHud(0);
  }

  try {
    const supported = PerformanceObserver.supportedEntryTypes || [];
    const type = supported.includes("long-animation-frame")
      ? "long-animation-frame"
      : supported.includes("longtask")
        ? "longtask"
        : null;
    if (type) {
      const observer = new PerformanceObserver((list) => {
        longFrames += list.getEntries().length;
      });
      observer.observe({ type, buffered: true });
    }
  } catch (_error) {}

  for (const type of ["pointerdown", "pointermove", "wheel", "keydown"])
    document.addEventListener(type, noteActivity, { capture: true, passive: true });

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey && event.altKey && event.key.toLowerCase() === "p") {
      event.preventDefault();
      toggleOverlay();
    }
  });

  document.documentElement.dataset.performanceMode = mode;
  document.documentElement.dataset.performanceEffective = quality();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindHud, { once: true });
  else bindHud();
  syncFrameLoop();

  global.BezierPerf = Object.freeze({
    measure,
    start,
    end,
    record,
    report,
    getSnapshot,
    summary: summaryFor,
    quality,
    recommendMode,
    samplingScale,
    setMode,
    setContextProvider: (provider) => {
      contextProvider = typeof provider === "function" ? provider : null;
    },
    subscribe,
    showHud,
    hideHud,
    toggleOverlay,
    isHudVisible: () => hudVisible,
    isFrameLoopActive: () => frameHandle !== 0,
    reset,
    stop: stopFrameLoop,
  });
})(window);
