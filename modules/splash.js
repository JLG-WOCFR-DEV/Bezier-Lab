(function attachBezierSplash(global) {
  "use strict";

  // Le fond suit `--stage` du thème actif, pour que l’entrée dans l’atelier ne saute pas de couleur.
  // Les lignes reprennent le rose des aides (`--help`), pas le cyan d’origine.
  const LINE_FALLBACK = "#ef78b5";
  const LINE_WIDTH = 5;
  const LINE_COUNT = 10;
  const FADE_INTENSITY = 0.5;
  const FOLLOW = 0.12;
  const STAGE_FALLBACK = [9, 9, 11];
  let stageRgb = STAGE_FALLBACK;
  let lineColor = LINE_FALLBACK;

  const intro = document.getElementById("intro");
  if (!(intro instanceof HTMLElement)) throw new Error("La couverture d’accueil est absente du document.");
  intro.setAttribute("aria-label", "Accueil Bézier Academy");
  intro.innerHTML = '<canvas aria-hidden="true" id="intro-canvas"></canvas><button id="intro-enter" type="button"><span>Bezier Academy</span></button>';
  const canvas = document.getElementById("intro-canvas");
  const enterButton = document.getElementById("intro-enter");
  if (!(canvas instanceof HTMLCanvasElement) || !(enterButton instanceof HTMLButtonElement)) {
    throw new Error("La couverture d’accueil n’a pas pu être construite.");
  }

  const ctx = canvas.getContext("2d", { alpha: false });
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, hasInput: false };
  const reduceMotion = global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  let frame = 0;
  let running = false;
  let leaving = false;
  let width = 0;
  let height = 0;
  let dpr = 1;

  function parseRgb(value) {
    const color = String(value || "").trim();
    const hex = color.match(/^#([0-9a-f]{6})$/i);
    if (hex) {
      return [parseInt(hex[1].slice(0, 2), 16), parseInt(hex[1].slice(2, 4), 16), parseInt(hex[1].slice(4, 6), 16)];
    }
    const rgb = color.match(/^rgba?\(\s*(\d+)(?:\s*,\s*|\s+)(\d+)(?:\s*,\s*|\s+)(\d+)/);
    return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : STAGE_FALLBACK;
  }

  function refreshTheme() {
    const styles = getComputedStyle(document.documentElement);
    stageRgb = parseRgb(styles.getPropertyValue("--stage")) || STAGE_FALLBACK;
    lineColor = styles.getPropertyValue("--help").trim() || LINE_FALLBACK;
  }

  function restPointer() {
    pointer.tx = width * 0.5;
    pointer.ty = height * 0.58;
    if (!pointer.hasInput) {
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
    }
  }

  function resize() {
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    width = Math.max(1, intro.clientWidth);
    height = Math.max(1, intro.clientHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    restPointer();
    paint();
  }

  function paint() {
    ctx.fillStyle = `rgb(${stageRgb[0]}, ${stageRgb[1]}, ${stageRgb[2]})`;
    ctx.fillRect(0, 0, width, height);
    ctx.lineWidth = LINE_WIDTH;
    ctx.lineCap = "round";
    ctx.strokeStyle = lineColor;
    ctx.beginPath();
    for (let index = 0; index < LINE_COUNT; index += 1) {
      const y = (index / (LINE_COUNT - 1)) * height;
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(pointer.x, pointer.y, width, y);
    }
    ctx.stroke();

    const radius = Math.hypot(width, height) * 0.55;
    const fade = ctx.createRadialGradient(width / 2, height / 2, radius * 0.22, width / 2, height / 2, radius);
    fade.addColorStop(0, `rgba(${stageRgb[0]}, ${stageRgb[1]}, ${stageRgb[2]}, 0)`);
    fade.addColorStop(1, `rgba(${stageRgb[0]}, ${stageRgb[1]}, ${stageRgb[2]}, ${FADE_INTENSITY})`);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, width, height);
  }

  function tick() {
    if (!running) return;
    pointer.x += (pointer.tx - pointer.x) * FOLLOW;
    pointer.y += (pointer.ty - pointer.y) * FOLLOW;
    paint();
    frame = global.requestAnimationFrame(tick);
  }

  function setRunning(next) {
    if (next === running) return;
    running = next;
    if (running) {
      frame = global.requestAnimationFrame(tick);
      return;
    }
    global.cancelAnimationFrame(frame);
  }

  function onPointerMove(event) {
    if (reduceMotion || leaving) return;
    const bounds = intro.getBoundingClientRect();
    pointer.hasInput = true;
    pointer.tx = event.clientX - bounds.left;
    pointer.ty = event.clientY - bounds.top;
  }

  function inertLab(inert) {
    for (const node of document.body.children) {
      if (node === intro) continue;
      node.inert = inert;
    }
  }

  function enter() {
    if (leaving || document.documentElement.dataset.intro !== "on") return;
    leaving = true;
    setRunning(false);
    intro.classList.add("is-leaving");
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      document.documentElement.dataset.intro = "off";
      intro.hidden = true;
      inertLab(false);
      intro.removeEventListener("transitionend", finish);
      const stage = document.getElementById("game-stage");
      stage?.focus?.({ preventScroll: true });
      if (new URLSearchParams(location.search).get("testState") !== "clean") {
        global.BezierFeatures?.load?.("level-demo")?.then((demo) => demo.start?.()).catch(() => {});
      }
    };
    if (reduceMotion) {
      finish();
      return;
    }
    intro.addEventListener("transitionend", finish);
    global.setTimeout(finish, 280);
  }

  function start() {
    if (document.documentElement.dataset.intro !== "on") return;
    intro.hidden = false;
    inertLab(true);
    refreshTheme();
    resize();
    enterButton.focus({ preventScroll: true });
    if (!reduceMotion && !document.hidden) setRunning(true);
    else paint();
  }

  new MutationObserver(() => {
    refreshTheme();
    paint();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  global.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || leaving || document.documentElement.dataset.intro !== "on") {
      setRunning(false);
      return;
    }
    if (!reduceMotion) setRunning(true);
  });
  intro.addEventListener("pointermove", onPointerMove, { passive: true });
  intro.addEventListener("click", enter);
  enterButton.addEventListener("click", enter);

  global.BezierSplash = Object.freeze({ start, enter });
  start();
})(window);
