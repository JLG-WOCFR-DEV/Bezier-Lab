import assert from "node:assert/strict";

export async function runLot2Checks(context, origin) {
  const page = await context.newPage();
  await page.goto(`${origin}/index.html?testState=clean`, { waitUntil: "networkidle" });
  await page.evaluate(() => window.BezierFeatures.load("curriculum"));
  const controls = async () =>
    page
      .locator(".topbar button, .topbar select")
      .evaluateAll((items) => items.filter((item) => item.checkVisibility()).map((item) => item.id));
  assert.equal(await page.evaluate(() => window.BezierLab.isAdvancedMode()), false);
  let previous;
  for (const track of ["academy", "bezier-game"]) {
    await page.locator("#level-track-select").selectOption(track);
    const current = await controls();
    if (previous) assert.deepEqual(current, previous, "Les deux parcours ont des barres différentes");
    previous = current;
    assert.ok(await page.locator(".layout-switcher").isHidden());
    assert.ok(await page.locator("#workshop-button").isHidden());
  }
  await page.locator("#game-stage").focus();
  for (const key of ["a", "l", "t", "g", "f", "]", "Control+Alt+p", "Control+Alt+d", "Control+Shift+e"])
    await page.keyboard.press(key);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.ok(await page.locator("#perf-hud").isHidden());
  await page.locator("#level-track-select").focus();
  await page.keyboard.press("Control+Alt+p");
  assert.equal(
    await page.locator("#perf-hud-toggle").getAttribute("aria-pressed"),
    "false",
    "Le HUD masqué s’active depuis un contrôle natif",
  );
  await page.locator("#game-stage").focus();
  await page.keyboard.press("?");
  assert.ok(await page.locator("#shortcuts-dialog").isVisible());
  assert.equal(
    await page
      .locator("#shortcuts-dialog [data-advanced-only]")
      .evaluateAll((items) => items.filter((item) => item.checkVisibility()).length),
    0,
  );
  await page.getByRole("button", { name: "Compris", exact: true }).click();
  await page.locator("#stage-learning-button").click();
  await page.locator("button.learning-level-card").first().waitFor();
  const count = await page.evaluate(() => window.BEZIER_ACADEMY_LEVELS.length);
  assert.equal(await page.locator("button.learning-level-card").count(), count);
  assert.equal(await page.locator(".learning-level-metrics").count(), 0);
  // Le filigrane des vignettes suit les niveaux qui en déclarent un ; le moteur
  // reste couvert par un niveau d’essai dans tests.html.
  const illustrated = await page.evaluate(
    () => window.BEZIER_ACADEMY_LEVELS.filter((level) => level.contextMarkup).length,
  );
  const artwork = await page
    .locator(".learning-level-card .level-context-layer :is(circle, ellipse, path, rect, polygon)")
    .count();
  assert.ok(
    illustrated === 0 ? artwork === 0 : artwork > 0,
    `Filigranes des vignettes incohérents (${illustrated} niveau(x), ${artwork} élément(s))`,
  );
  assert.ok(await page.getByRole("button", { name: "Rapport", exact: true }).isHidden());
  const card = page.locator("button.learning-level-card").first();
  const id = await card.getAttribute("data-id");
  await card.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction((levelId) => window.BezierLab.getState().levelId === levelId, id);
  await page.locator("#stage-help-button").click();
  await page.locator("#advanced-mode-toggle").check();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem("bezier-lab-settings-v1")).advancedMode),
    true,
  );
  await page.goto(`${origin}/index.html?skipIntro=1`, { waitUntil: "networkidle" });
  assert.equal(await page.evaluate(() => window.BezierLab.isAdvancedMode()), true);
  assert.ok(await page.locator(".layout-switcher").isVisible());
  await page.evaluate(() => window.BezierLab.setProfile("affinity"));
  await page.locator("#stage-help-button").click();
  await page.locator("#advanced-mode-toggle").uncheck();
  assert.equal(await page.evaluate(() => window.BezierLab.getState().settings.penProfile), "bezier-game");
  await page.goto(`${origin}/index.html?skipIntro=1&advanced=1`, { waitUntil: "networkidle" });
  assert.equal(await page.evaluate(() => window.BezierLab.isAdvancedMode()), true);
  assert.equal(await page.evaluate(() => window.BezierLab.getState().settings.penProfile), "affinity");
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem("bezier-lab-settings-v1")).advancedMode),
    false,
    "L’URL rend le mode permanent",
  );
  await page.goto(`${origin}/index.html?skipIntro=1`, { waitUntil: "networkidle" });
  assert.equal(await page.evaluate(() => window.BezierLab.isAdvancedMode()), false);
  await page.close();
  return {
    unifiedToolbar: true,
    shortcutsGated: true,
    wholeCards: count,
    persistedToggle: true,
    sessionOverride: true,
  };
}
