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
  intro.innerHTML =
    '<canvas aria-hidden="true" id="intro-canvas"></canvas><div class="intro-copy"><button id="intro-enter" type="button" aria-describedby="intro-description"><span>Bézier Academy</span><small id="intro-action">Commencer le parcours</small></button><p id="intro-description">Apprenez la Plume, un geste après l’autre.</p><div class="intro-routes"><button id="intro-game" type="button">Jouer aux défis</button><button id="intro-suite" type="button">Jouer à la suite</button></div></div>' +
    '<div class="intro-motion-control"><button id="intro-motion" type="button" aria-pressed="false" aria-describedby="intro-motion-note">Courbes interactives</button><p id="intro-motion-note"></p></div>';
  const canvas = document.getElementById("intro-canvas");
  const enterButton = document.getElementById("intro-enter");
  const gameButton = document.getElementById("intro-game");
  const suiteButton = document.getElementById("intro-suite");
  const motionButton = document.getElementById("intro-motion");
  const motionNote = document.getElementById("intro-motion-note");
  if (!(canvas instanceof HTMLCanvasElement) || !(enterButton instanceof HTMLButtonElement)) {
    throw new Error("La couverture d’accueil n’a pas pu être construite.");
  }

  const ctx = canvas.getContext("2d", { alpha: false });
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, hasInput: false };
  const motionPreference = global.matchMedia("(prefers-reduced-motion: reduce)");
  let motionEnabled = !motionPreference.matches;
  let frame = 0;
  let running = false;
  let leaving = false;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let pressOrigin = null;
  let dragged = false;
  let resumeSession = false;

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
    if (leaving || intro.hidden) return;
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    width = Math.max(1, intro.clientWidth);
    height = Math.max(1, intro.clientHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    restPointer();
    paint();
    setRunning(true);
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

  let previousFrameTime = 0;

  function tick(time) {
    if (!running) return;
    // Même amortissement à 60 Hz et lorsque le navigateur espace ses images.
    const frames = (Math.max(0, time - previousFrameTime) * 60) / 1000;
    previousFrameTime = time;
    const follow = 1 - (1 - FOLLOW) ** frames;
    pointer.x += (pointer.tx - pointer.x) * follow;
    pointer.y += (pointer.ty - pointer.y) * follow;
    const settled = Math.hypot(pointer.tx - pointer.x, pointer.ty - pointer.y) < 0.1;
    if (settled) {
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
    }
    paint();
    if (settled) {
      setRunning(false);
      return;
    }
    frame = global.requestAnimationFrame(tick);
  }

  function setRunning(next) {
    next = next && motionEnabled && !leaving && !document.hidden && document.documentElement.dataset.intro === "on";
    if (next === running) return;
    running = next;
    if (running) {
      previousFrameTime = performance.now();
      frame = global.requestAnimationFrame(tick);
      return;
    }
    global.cancelAnimationFrame(frame);
  }

  function onPointerMove(event) {
    if (pressOrigin && Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y) > 8) dragged = true;
    if (!motionEnabled || leaving) return;
    const bounds = intro.getBoundingClientRect();
    pointer.hasInput = true;
    pointer.tx = event.clientX - bounds.left;
    pointer.ty = event.clientY - bounds.top;
    setRunning(true);
  }

  function updateMotion(enabled) {
    motionEnabled = enabled;
    motionButton.setAttribute("aria-pressed", String(enabled));
    motionNote.textContent = enabled
      ? "Bougez le pointeur pour déformer les courbes."
      : motionPreference.matches
        ? "Animations réduites · vous pouvez activer les courbes ici."
        : "Courbes en pause.";
    // Une activation volontaire ne conserve pas une ancienne cible de mouvement.
    pointer.tx = pointer.x;
    pointer.ty = pointer.y;
    setRunning(false);
  }

  function inertLab(inert) {
    for (const node of document.body.children) {
      if (node === intro) continue;
      node.inert = inert;
    }
  }

  async function enter(destination = resumeSession ? null : "academy") {
    if (leaving || document.documentElement.dataset.intro !== "on") return;
    leaving = true;
    setRunning(false);
    enterButton.disabled = gameButton.disabled = suiteButton.disabled = true;
    intro.setAttribute("aria-busy", "true");
    try {
      if (destination) {
        await global.BezierFeatures.load("curriculum");
        global.BezierLab.setLevelTrack(destination);
        if (destination === "suite") global.BezierLab.loadLevel("suite-feuille");
        if (destination === "bezier-game") {
          const challenge = global.BEZIER_GAME_LEVELS.find((level) => !level.tutorial);
          if (challenge) global.BezierLab.loadLevel(challenge.id);
        }
      }
    } catch {
      leaving = false;
      enterButton.disabled = gameButton.disabled = suiteButton.disabled = false;
      intro.removeAttribute("aria-busy");
      document.getElementById("intro-description").textContent = "Le parcours n’a pas pu être chargé. Réessayez.";
      return;
    }
    intro.removeAttribute("aria-busy");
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
      if (
        destination !== "suite" &&
        new URLSearchParams(new URL(document.baseURI).search).get("testState") !== "clean"
      ) {
        global.BezierFeatures?.load?.("level-demo")
          ?.then((demo) => demo.start?.())
          .catch(() => {});
      }
    };
    if (motionPreference.matches) {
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
    updateMotion(motionEnabled);
    const saved = global.BezierLab?.getState?.();
    resumeSession = Boolean(
      saved?.paths?.length ||
      Object.values(saved?.progress?.levels || {}).some((level) => level.attempts > 0 || level.completed),
    );
    document.getElementById("intro-action").textContent = resumeSession ? "Reprendre" : "Commencer le parcours";
    enterButton.focus({ preventScroll: true });
  }

  new MutationObserver(() => {
    if (leaving || intro.hidden) return;
    refreshTheme();
    paint();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  global.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || leaving || document.documentElement.dataset.intro !== "on") {
      setRunning(false);
      return;
    }
    setRunning(true);
  });
  motionPreference.addEventListener("change", () => updateMotion(!motionPreference.matches));
  motionButton.addEventListener("click", () => updateMotion(!motionEnabled));
  intro.addEventListener(
    "pointerdown",
    (event) => {
      pressOrigin = { x: event.clientX, y: event.clientY };
      dragged = false;
    },
    { passive: true },
  );
  intro.addEventListener(
    "pointerup",
    () => {
      pressOrigin = null;
    },
    { passive: true },
  );
  intro.addEventListener(
    "pointercancel",
    () => {
      pressOrigin = null;
      dragged = true;
    },
    { passive: true },
  );
  intro.addEventListener("pointermove", onPointerMove, { passive: true });
  intro.addEventListener(
    "pointerleave",
    () => {
      if (!motionEnabled || leaving) return;
      restPointer();
      setRunning(true);
    },
    { passive: true },
  );
  intro.addEventListener("click", (event) => {
    if (event.target.closest(".intro-motion-control")) return;
    if (event.target.closest("#intro-suite")) {
      enter("suite");
      return;
    }
    if (event.target.closest("#intro-game")) {
      enter("bezier-game");
      return;
    }
    if (!dragged || event.detail === 0 || event.target.closest("#intro-enter")) enter();
  });

  global.BezierSplash = Object.freeze({ start, enter });
  start();
})(window);
