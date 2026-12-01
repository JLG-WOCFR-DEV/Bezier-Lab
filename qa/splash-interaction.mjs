function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const image = (page) => page.locator("#intro-canvas").evaluate((canvas) => canvas.toDataURL());

async function waitForRest(page) {
  await page.waitForFunction(
    () => {
      const strokes = window.__introStrokes || 0;
      const last = window.__introRest;
      if (!last || last.strokes !== strokes) {
        window.__introRest = { strokes, since: performance.now() };
        return false;
      }
      return performance.now() - last.since > 180;
    },
    null,
    { timeout: 5000, polling: "raf" },
  );
}

export async function runSplashInteractionChecks(context, origin) {
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const stroke = CanvasRenderingContext2D.prototype.stroke;
    CanvasRenderingContext2D.prototype.stroke = function (...args) {
      if (this.canvas.id === "intro-canvas") window.__introStrokes = (window.__introStrokes || 0) + 1;
      return stroke.apply(this, args);
    };
  });
  await page.goto(`${origin}/index.html`, { waitUntil: "networkidle" });
  await page.locator("#intro-canvas").waitFor();
  assert(
    ["Commencer le parcours", "Reprendre"].includes(await page.locator("#intro-action").textContent()),
    "L’accueil ne propose pas de démarrage explicite",
  );
  assert(
    (await page.locator("#intro-enter").getAttribute("aria-describedby")) === "intro-description",
    "Le démarrage n’est pas relié à sa description",
  );
  const toggle = page.locator("#intro-motion");
  assert(
    (await toggle.count()) === 1,
    "L’accueil ne permet pas d’activer volontairement les courbes en animations réduites",
  );
  assert(
    (await toggle.getAttribute("aria-pressed")) === "false",
    "Les animations réduites ne sont pas respectées au chargement",
  );
  const staticImage = await image(page);
  await page.mouse.move(1100, 180);
  await page.waitForTimeout(200);
  assert((await image(page)) === staticImage, "Le pointeur anime l’accueil malgré les animations réduites");

  // Activation clavier : le contrôle ne doit pas déclencher l’entrée globale.
  await toggle.focus();
  await page.keyboard.press("Space");
  assert(await page.locator("#intro").isVisible(), "Activer les courbes a fermé l’accueil");
  assert((await toggle.getAttribute("aria-pressed")) === "true", "Le bouton clavier n’active pas les courbes");
  await page.mouse.move(220, 650);
  await page.waitForFunction((before) => document.getElementById("intro-canvas").toDataURL() !== before, staticImage);
  await waitForRest(page);
  const activeImage = await image(page);
  await page.mouse.move(1080, 650);
  await page.mouse.down();
  await page.mouse.move(240, 180, { steps: 12 });
  await page.mouse.up();
  assert(await page.locator("#intro").isVisible(), "Glisser pour jouer avec les courbes ferme l’accueil");
  await toggle.click();
  assert((await toggle.getAttribute("aria-pressed")) === "false", "Le clic ne désactive pas les courbes");
  const pausedImage = await image(page);
  await page.mouse.move(1120, 100);
  await page.waitForTimeout(200);
  assert((await image(page)) === pausedImage, "Les courbes continuent après leur désactivation");
  assert(activeImage !== staticImage, "La toile ne réagit pas réellement au pointeur");

  // Nouvelle visite : la préférence système reste la valeur par défaut.
  await page.reload({ waitUntil: "networkidle" });
  assert(
    (await toggle.getAttribute("aria-pressed")) === "false",
    "Le choix ponctuel écrase la préférence système au rechargement",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForFunction(() => document.getElementById("intro-motion")?.getAttribute("aria-pressed") === "true");
  const beforeMove = await image(page);
  await page.mouse.move(250, 140);
  await page.waitForFunction((before) => document.getElementById("intro-canvas").toDataURL() !== before, beforeMove);
  await waitForRest(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => document.getElementById("intro-motion")?.getAttribute("aria-pressed") === "false");
  const reducedImage = await image(page);
  await page.mouse.move(1100, 650);
  await page.waitForTimeout(200);
  assert((await image(page)) === reducedImage, "La préférence d’animation modifiée en direct n’est pas respectée");

  await toggle.click();
  await page.mouse.move(280, 500);
  await page.locator("#intro-enter").click();
  await page.locator("#intro").waitFor({ state: "hidden" });
  const strokesAfterExit = await page.evaluate(() => window.__introStrokes);
  await page.mouse.move(1100, 400);
  await page.waitForTimeout(200);
  assert(
    (await page.evaluate(() => window.__introStrokes)) === strokesAfterExit,
    "La toile continue de dessiner après l’entrée dans l’atelier",
  );
  assert(await page.locator("#game-stage").isVisible(), "L’activation des courbes empêche d’entrer dans l’atelier");
  assert(
    (await page.locator("#level-track-select").inputValue()) === "academy",
    "Le démarrage Academy ouvre le mauvais parcours",
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Jouer aux défis" }).click();
  await page.locator("#intro").waitFor({ state: "hidden" });
  assert(
    (await page.locator("#level-track-select").inputValue()) === "bezier-game",
    "Les défis ouvrent le mauvais parcours",
  );
  assert(
    (await page.evaluate(() => window.BezierLab.getState().levelId)) === "bg-car",
    "Les défis n’ouvrent pas la première silhouette",
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Jouer à la suite" }).press("Enter");
  await page.locator("#intro").waitFor({ state: "hidden" });
  assert(
    (await page.evaluate(() => window.BezierLab.getState().levelId)) === "suite-feuille",
    "La suite doit ouvrir directement la Feuille",
  );
  await page.close();
  return {
    reducedDefault: true,
    explicitOptIn: true,
    pointerDeformation: true,
    livePreference: true,
    idleAndExitStopped: true,
  };
}
