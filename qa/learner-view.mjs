// Ce que l’élève voit vraiment : mesures sur la page rendue, jamais sur les intentions du code.
import assert from "node:assert/strict";

const SURFACES =
  ".header-view-controls,.header-track-control,.stage-status,.stage-nav-button,.stage-level-step,.stage-node-counter,.keyboard-dock-menu,.stage-help-menu,.academy-lesson-controls,.stage-result-sheet";

async function openLab(context, origin, query) {
  const page = await context.newPage();
  page.runtimeErrors = [];
  page.on("pageerror", (error) => page.runtimeErrors.push(error.message));
  await page.goto(`${origin}/index.html?${query}`, { waitUntil: "load" });
  await page.waitForFunction(() => Boolean(window.BezierLab && window.BezierFeatures));
  await page.evaluate(async () => {
    await window.BezierFeatures.load("curriculum");
    await window.BezierFeatures.load("level-demo");
    await window.BezierLab.readyForStorage();
  });
  return page;
}

async function openLevel(page, track, id) {
  await page.evaluate(
    async ([trackId, levelId]) => {
      window.BezierLab.setLevelTrack(trackId);
      window.BezierLab.loadLevel(levelId);
      window.BezierLevelDemo.stop();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    },
    [track, id],
  );
  // Le cadrage bouge encore 120 ms après l’ouverture : un clic trop tôt tomberait à côté.
  await stableCamera(page);
}

const stagePoints = (page, points) =>
  page.evaluate((list) => {
    const matrix = document.getElementById("game-stage").getScreenCTM();
    return list.map(([x, y]) => {
      const point = new DOMPoint(x, y).matrixTransform(matrix);
      return [point.x, point.y];
    });
  }, points);

/** Démonstrations : poignées entières à l’écran, rien d’avance sur la plume, repères visibles. */
export async function runDemoViewChecks(context, origin) {
  const page = await openLab(context, origin, "skipIntro=1");
  let levels = 0;
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1594, height: 1085 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    for (const id of await page.evaluate(() =>
      window.BEZIER_LEVEL_TRACKS["bezier-game"].levels
        .filter((level) => level.tutorial && level.demo === "handles")
        .map((level) => level.id),
    )) {
      await openLevel(page, "bezier-game", id);
      const report = await page.evaluate((surfaces) => {
        window.BezierLevelDemo.start({ force: true });
        const layer = document.getElementById("level-demo-layer");
        const covers = [...document.querySelectorAll(surfaces)]
          .filter((element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
          .map((element) => [element.className, element.getBoundingClientRect()]);
        const hidden = [];
        for (const dot of layer.querySelectorAll(".level-demo-handle-dot")) {
          const box = dot.getBoundingClientRect();
          const x = box.x + box.width / 2;
          const y = box.y + box.height / 2;
          if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) hidden.push(`hors écran ${x | 0},${y | 0}`);
          const cover = covers.find(([, r]) => x > r.left && x < r.right && y > r.top && y < r.bottom);
          if (cover) hidden.push(`sous ${cover[0]}`);
        }
        // Horloge des animations figée juste avant chaque geste : seuls les gestes déjà faits sont visibles.
        const animations = layer.getAnimations({ subtree: true });
        const opacity = (element) => Number(getComputedStyle(element).opacity);
        const times = [...layer.querySelectorAll(".level-demo-press")].map((press) =>
          Number.parseFloat(press.style.getPropertyValue("--demo-delay")),
        );
        const ahead = [];
        times.forEach((time, gesture) => {
          for (const animation of animations) {
            animation.pause();
            animation.currentTime = time - 1;
          }
          const nodes = [...layer.querySelectorAll(".level-demo-blueprint-node")];
          const seen = nodes.filter((node) => opacity(node.parentNode) > 0).length;
          const handles = [...layer.querySelectorAll(".level-demo-handle")].filter((handle) => opacity(handle) > 0);
          if (seen > gesture || handles.length > gesture * 2) ahead.push(gesture + 1);
        });
        const waypoint = getComputedStyle(layer.querySelector(".level-demo-blueprint-node"));
        const result = {
          hidden,
          ahead,
          gestures: times.length,
          filled: waypoint.fill !== "none" && waypoint.fill !== waypoint.stroke,
        };
        window.BezierLevelDemo.stop();
        return result;
      }, SURFACES);
      assert.ok(report.gestures > 1, `${id} : démonstration vide`);
      assert.deepEqual(report.hidden, [], `${id} à ${viewport.width} px : une poignée de la démo est masquée`);
      assert.deepEqual(report.ahead, [], `${id} : le modèle apparaît avant la plume`);
      assert.ok(report.filled, `${id} : les points de passage ne ressortent pas`);
      levels += 1;
    }
  }

  // Le départ clignote tant que rien n’est posé, puis s’éteint.
  await page.setViewportSize({ width: 1280, height: 800 });
  await openLevel(page, "bezier-game", "bg-angle");
  const dot = page.locator(".guided-start-dot");
  await page.waitForFunction(
    () => document.querySelector(".guided-start-dot")?.getAnimations()[0]?.playState === "running",
    null,
    { timeout: 5000 },
  );
  assert.equal(await page.locator(".guided-start-bubble").count(), 1, "Le départ n’a pas sa bulle");
  const [start] = await stagePoints(page, [[0, 0]]);
  await page.mouse.click(...start);
  assert.equal(await dot.count(), 0, "Le départ clignote encore après le premier nœud");
  assert.deepEqual(page.runtimeErrors, []);
  return { demonstrations: levels };
}

/** Hors zone : seul ce qui dépasse la tolérance passe en rouge, pendant le geste ; points de passage en option. */
export async function runDrawingFeedbackChecks(context, origin) {
  const page = await openLab(context, origin, "skipIntro=1");
  await openLevel(page, "academy", "arche");
  await page.waitForTimeout(100);
  const overflow = () =>
    page.evaluate(() => {
      const path = document.querySelector("#overflow-layer path:last-child");
      const data = path.getAttribute("d") || "";
      return {
        length: data ? path.getTotalLength() : 0,
        total: document.getElementById("user-path").getTotalLength(),
        shown: path.checkVisibility(),
        dashed: getComputedStyle(path).strokeDasharray !== "none",
      };
    });
  const nodes = await page.evaluate(() =>
    window.BezierLab.getCurrentLevel().solution[0].points.map((node) => [
      [node.x, node.y],
      [node.out.x, node.out.y],
      [node.in.x, node.in.y],
    ]),
  );
  const place = async ([anchor, out, incoming], stray = 0) => {
    const curved = Math.hypot(out[0] - anchor[0], out[1] - anchor[1]) > 1;
    const mirrored = [2 * anchor[0] - incoming[0], 2 * anchor[1] - incoming[1]];
    const [from, to] = await stagePoints(page, [anchor, curved ? out : mirrored]);
    await page.mouse.move(...from);
    await page.mouse.down();
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 1 || stray)
      await page.mouse.move(to[0] + stray, to[1] + stray, { steps: 4 });
    const live = await overflow();
    await page.mouse.up();
    return live;
  };
  await place(nodes[0]);
  assert.equal((await place(nodes[1])).length, 0, "Un segment exact est signalé hors zone");
  await page.locator("#undo-button").click();
  const stray = await place(nodes[1], 160);
  assert.ok(stray.length > 0 && stray.shown && stray.dashed, `L’écart n’est pas signalé : ${JSON.stringify(stray)}`);
  assert.ok(stray.length < stray.total, "Tout le tracé rougit, même la partie valide");

  const toggle = page.locator("#stage-waypoints-button");
  const points = page.locator(".solution-node.hint-level-1");
  await page.evaluate(() => window.BezierLab.restartLevel());
  assert.equal(await points.count(), 0);
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-pressed"), "true");
  const expected = nodes.length - (await page.locator(".guided-start-dot").count());
  assert.equal(await points.count(), expected, "Il manque des points de passage");
  await openLevel(page, "academy", "capsule");
  assert.ok((await points.count()) >= 3, "Le choix est oublié au niveau complexe suivant");
  assert.ok(await page.evaluate(() => window.BezierLab.getState().hintUsed), "L’aide n’est pas comptée");
  await openLevel(page, "academy", "angle-droit");
  assert.ok(await toggle.isHidden(), "L’option encombre un niveau simple");
  await openLevel(page, "academy", "capsule");
  await page.evaluate(() => window.BezierLab.restartLevel({ unaided: true }));
  assert.equal(await points.count(), 0, "« Sans aide » garde les points de passage");
  await toggle.click();
  await toggle.click();
  await openLevel(page, "academy", "arche");
  assert.equal(await points.count(), 0, "L’option ne s’éteint pas");
  assert.deepEqual(page.runtimeErrors, []);
  return { overflow: Math.round(stray.length) };
}

/** Bilan : actions alignées, une icône chacune, rien ne déborde, sur ordinateur et téléphone. */
export async function runResultViewChecks(context, origin) {
  const page = await openLab(context, origin, "skipIntro=1");
  const sheets = [];
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    for (const [track, id, points] of [
      [
        "bezier-game",
        "bg-angle",
        [
          [0, 0],
          [200, 0],
          [200, 200],
          [100, 150],
        ],
      ],
      ["academy", "angle-droit"],
      ["academy", "vague-s"],
      ["academy", "mouette-vol"],
    ]) {
      await openLevel(page, track, id);
      const clicks =
        points ||
        (await page.evaluate(() => window.BezierLab.getCurrentLevel().solution[0].points.map(({ x, y }) => [x, y])));
      for (const position of await stagePoints(page, clicks)) await page.mouse.click(...position);
      await page.waitForTimeout(500);
      if (await page.locator("#stage-result-sheet").isHidden()) await page.keyboard.press("Enter");
      await page
        .locator("#stage-result-sheet")
        .waitFor({ state: "visible", timeout: 8000 })
        .catch(() => assert.fail(`Bilan ${id} à ${viewport.width} px : le résultat ne s’ouvre pas`));
      const layout = await page.evaluate(async () => {
        const sheet = document.getElementById("stage-result-sheet");
        await Promise.all(sheet.getAnimations().map((animation) => animation.finished));
        const frame = sheet.getBoundingClientRect();
        const box = (element) => element.getBoundingClientRect();
        const shown = (selector) => [...sheet.querySelectorAll(selector)].filter((item) => item.checkVisibility());
        const actions = shown(".stage-result-actions button");
        const icon = (button, side) => {
          const style = getComputedStyle(button, side);
          return style.content !== "none" && style.maskImage.startsWith("url(") && Number.parseFloat(style.width) > 0;
        };
        const middle = ({ top, bottom }) => (top + bottom) / 2;
        return {
          rows: new Set(actions.map((button) => `${Math.round(box(button).top)}/${Math.round(box(button).height)}`))
            .size,
          noIcon: shown("button")
            .filter((button) => !icon(button, "::before") && !icon(button, "::after"))
            .map((button) => button.textContent),
          outside: [
            ...actions,
            ...shown(
              ".stage-result-score, .stage-result-copy, .stage-result-quality-legend, .academy-block-progress, .academy-block-progress li",
            ),
          ]
            .filter((item) => box(item).left < frame.left || box(item).right > frame.right + 0.5)
            .map((item) => item.className),
          offset: Math.abs(
            middle(box(sheet.querySelector(".stage-result-score"))) -
              middle(box(sheet.querySelector(".stage-result-copy"))),
          ),
          empty: innerWidth > 760 ? frame.right - Math.max(...actions.map((button) => box(button).right)) : 0,
        };
      });
      const label = `Bilan ${id} à ${viewport.width} px`;
      assert.equal(layout.rows, 1, `${label} : actions sur plusieurs lignes ou de hauteurs différentes`);
      assert.deepEqual(layout.noIcon, [], `${label} : bouton sans icône`);
      assert.deepEqual(layout.outside, [], `${label} : contenu hors du panneau`);
      assert.ok(layout.offset < 1.5, `${label} : score et texte décalés de ${layout.offset} px`);
      assert.ok(layout.empty < 24, `${label} : ${layout.empty} px perdus à droite des actions`);
      sheets.push(id);
    }
  }
  assert.deepEqual(page.runtimeErrors, []);
  return { sheets: sheets.length };
}

/** Verre : chaque texte reste lisible quand le dessin dessous est tout blanc, tout noir ou très coloré. */
export async function runGlassContrastChecks(context, origin) {
  const page = await openLab(context, origin, "skipIntro=1");
  await page.setViewportSize({ width: 1280, height: 800 });
  // Une machine chargée passerait en économie, où le verre est opaque : le cas difficile doit être mesuré.
  await page.evaluate(() => document.querySelector('[data-performance-mode="precise"]').click());
  await openLevel(page, "bezier-game", "bg-angle");
  await page.mouse.move(640, 500);
  let weakest = { ratio: 99 };
  let texts = 0;
  const measure = async (theme, view) => {
    for (const color of ["#ffffff", "#000000", "#ffd95a", "#ff4fa0"]) {
      const colors = await page.evaluate(
        ([selector, paint]) => {
          let probe = document.getElementById("glass-probe");
          if (!probe) {
            probe = document.createElementNS("http://www.w3.org/2000/svg", "rect");
            probe.id = "glass-probe";
            document.getElementById("game-stage").append(probe);
            document.head.insertAdjacentHTML(
              "beforeend",
              "<style id='glass-probe-style'>.is-glass-probe, .is-glass-probe * { color: transparent !important; -webkit-text-fill-color: transparent !important; animation: none !important; } :root * { transition: none !important; } .is-glass-probe svg { visibility: hidden !important; } .is-glass-probe *::before, .is-glass-probe *::after { opacity: 0 !important; }</style>",
            );
          }
          const { x, y, width, height } = document.getElementById("game-stage").viewBox.baseVal;
          for (const [name, value] of Object.entries({ x, y, width, height, fill: paint }))
            probe.setAttribute(name, value);
          const items = [];
          for (const surface of document.querySelectorAll(selector)) {
            if (!surface.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
            surface.classList.remove("is-glass-probe");
            const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
              const text = walker.currentNode;
              const owner = text.parentElement;
              if (!text.data.trim() || owner.closest("option, :disabled, [aria-disabled='true'], .sr-only")) continue;
              if (!owner.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
              const range = document.createRange();
              range.selectNodeContents(text);
              const box = range.getBoundingClientRect();
              if (box.width < 3 || box.height < 3 || box.left < 0 || box.top < 0) continue;
              items.push({
                text: text.data.trim().slice(0, 40),
                color: getComputedStyle(owner).color,
                box: [box.x, box.y, box.width, box.height].map(Math.round),
              });
            }
          }
          for (const surface of document.querySelectorAll(selector)) surface.classList.add("is-glass-probe");
          return items;
        },
        [SURFACES, color],
      );
      const image = (await page.screenshot()).toString("base64");
      const ratios = await page.evaluate(
        async ([data, items]) => {
          const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context2d = canvas.getContext("2d", { willReadFrequently: true });
          const luminance = (r, g, b) => {
            const [lr, lg, lb] = [r, g, b].map((value) => {
              const c = value / 255;
              return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
          };
          const rgb = (value) => {
            context2d.clearRect(0, 0, 1, 1);
            context2d.fillStyle = value;
            context2d.fillRect(0, 0, 1, 1);
            return [...context2d.getImageData(0, 0, 1, 1).data].slice(0, 3);
          };
          const inks = items.map((item) => luminance(...rgb(item.color)));
          context2d.drawImage(bitmap, 0, 0);
          return items.map((item, index) => {
            const [x, y, width, height] = item.box;
            const { data: pixels } = context2d.getImageData(x, y, width, height);
            let worst = 99;
            for (let offset = 0; offset < pixels.length; offset += 4) {
              const back = luminance(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
              const ratio = (Math.max(back, inks[index]) + 0.05) / (Math.min(back, inks[index]) + 0.05);
              worst = Math.min(worst, ratio);
            }
            return { ...item, ratio: Math.round(worst * 100) / 100 };
          });
        },
        [image, colors],
      );
      texts += ratios.length;
      for (const item of ratios) if (item.ratio < weakest.ratio) weakest = { ...item, theme, view, behind: color };
      const weak = ratios.filter((item) => item.ratio < 4.5).map((item) => `${item.text} (${item.ratio})`);
      failures.push(...weak.map((item) => `${theme}, ${view}, fond ${color} : ${item}`));
    }
    await page.evaluate((selector) => {
      document.getElementById("glass-probe")?.remove();
      document.getElementById("glass-probe-style")?.remove();
      for (const surface of document.querySelectorAll(selector)) surface.classList.remove("is-glass-probe");
    }, SURFACES);
  };
  const failures = [];
  for (const theme of ["dark", "light", "bezier"]) {
    for (let turn = 0; turn < 3; turn += 1) {
      if ((await page.evaluate(() => document.documentElement.dataset.theme)) === theme) break;
      await page.evaluate(() => document.getElementById("theme-button").click());
    }
    await openLevel(page, "bezier-game", "bg-angle");
    await page.locator("#stage-help-button").click();
    await page.waitForTimeout(250);
    await measure(theme, "dessin et aide");
    await page.keyboard.press("Escape");
    const clicks = await stagePoints(page, [
      [0, 0],
      [200, 0],
      [200, 200],
      [100, 150],
    ]);
    for (const position of clicks) await page.mouse.click(...position);
    await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
    await page.waitForTimeout(400);
    await measure(theme, "bilan");
  }
  assert.deepEqual(failures, [], "Un texte devient illisible sur le verre");
  assert.ok(texts > 100, `Trop peu de textes mesurés (${texts})`);
  assert.deepEqual(page.runtimeErrors, []);
  return { texts, weakest };
}

/** Téléphone, debout et couché : ni le dessin, ni le départ, ni leurs étiquettes ne passent sous quoi que ce soit. */
export async function runPhoneLayoutChecks(context, origin) {
  const viewports = [
    { width: 390, height: 844 },
    { width: 360, height: 640 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
    { width: 667, height: 375 },
  ];
  const runs = await Promise.allSettled(
    viewports.map(async (viewport) => {
      const size = `${viewport.width}×${viewport.height}`;
      const page = await openLab(context, origin, "testState=clean");
      await page.setViewportSize(viewport);
      const found = [];
      let levels = 0;
      for (const track of ["academy", "bezier-game", "suite"]) {
        await page.evaluate((id) => window.BezierLab.setLevelTrack(id), track);
        const total = await page.locator("#level-list [data-level-index]").count();
        for (let index = 0; index < total; index += 1) {
          await page.evaluate((position) => window.BezierLab.loadLevel(position), index);
          await stableCamera(page);
          const { id, problems } = await page.evaluate(measurePhoneLayout);
          if (problems.length) found.push(`${id} : ${problems.join(", ")}`);
          levels += 1;
        }
      }
      assert.deepEqual(found, [], size);
      // La carte de démonstration est la plus haute : elle ne doit ni être rognée, ni couvrir le dessin.
      await page.evaluate(async () => {
        window.BezierLab.setLevelTrack("academy");
        window.BezierLab.loadLevel("coeur-debutant");
        (await window.BezierFeatures.load("level-demo")).start({ force: true });
      });
      await page.locator("#academy-demo-dismiss").waitFor();
      await stableCamera(page);
      const demo = await page.evaluate(measurePhoneLayout);
      assert.deepEqual(demo.problems, [], `${size}, démonstration`);
      const dismiss = await page.locator("#academy-demo-dismiss").boundingBox();
      assert.ok(dismiss.y + dismiss.height <= viewport.height, `${size} : le bouton Dessiner sort de l’écran`);
      await checkGestureScrub(page, size);

      // Fermer la démonstration recadre la vue : les étiquettes suivent leur repère.
      await page.evaluate(() => window.BezierLevelDemo.stop());
      await stableCamera(page);
      const closed = await page.evaluate(measurePhoneLayout);
      assert.deepEqual(closed.problems, [], `${size}, démonstration fermée`);
      await page.evaluate(() => {
        window.BezierLab.loadLevel("coeur-debutant");
        window.BezierLevelDemo.start({ force: true });
      });
      await stableCamera(page);
      await page.evaluate(() => window.BezierLevelDemo.stop());
      await stableCamera(page);
      const closedHeart = await page.evaluate(measurePhoneLayout);
      assert.deepEqual(closedHeart.problems, [], `${size}, démonstration du croissant fermée`);

      // Pendant le dessin, aucune commande ne vient couvrir le point suivant.
      for (const id of ["vague-s", "mouette-vol", "ruban-mouvement"]) {
        await openLevel(page, "academy", id);
        const nodes = await page.evaluate(() =>
          window.BezierLab.getCurrentLevel().solution[0].points.map(({ x, y }) => [x, y]),
        );
        for (const [index, node] of nodes.entries()) {
          const [[x, y]] = await stagePoints(page, [node]);
          const cover = await page.evaluate(
            ([left, top]) => {
              const hit = document.elementFromPoint(left, top);
              return hit?.closest("#game-stage") ? null : hit?.id || hit?.className || "hors écran";
            },
            [x, y],
          );
          assert.equal(cover, null, `${size}, ${id} : le point ${index + 1} est couvert par ${cover}`);
          await page.mouse.click(x, y);
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        }
      }

      // Le bilan : l’action principale se lit en entier et le tracé reste visible.
      const points = await page.evaluate(() => {
        window.BezierLab.loadLevel("angles-nets");
        const level = window.BEZIER_ACADEMY_LEVELS.find((item) => item.id === "angles-nets");
        const [contour] = level.solution;
        return [...contour.points, contour.points[0]].map((point) => [point.x, point.y]);
      });
      await stableCamera(page);
      for (const point of points) {
        const [[x, y]] = await stagePoints(page, [point]);
        await page.mouse.click(x, y);
      }
      await page.locator("#stage-result-sheet").waitFor({ state: "visible" });
      await stableCamera(page);
      const result = await page.evaluate(() => {
        const next = document.getElementById("stage-result-next");
        const sheet = document.getElementById("stage-result-sheet").getBoundingClientRect();
        const drawing = document.getElementById("target-layer").getBoundingClientRect();
        return {
          nextFits: next.scrollWidth <= next.clientWidth + 1,
          onScreen: sheet.left >= 0 && sheet.right <= innerWidth && sheet.bottom <= innerHeight,
          covers: sheet.right > drawing.left + 1 && sheet.bottom > drawing.top + 1,
        };
      });
      assert.deepEqual(result, { nextFits: true, onScreen: true, covers: false }, `${size}, bilan`);
      assert.deepEqual(page.runtimeErrors, []);
      await page.close();
      return levels;
    }),
  );
  const failures = runs.filter((run) => run.status === "rejected").map((run) => run.reason.message);
  assert.equal(failures.length, 0, failures.join("\n"));
  const counts = runs.map((run) => run.value);
  assert.ok(
    counts.every((count) => count >= 52),
    `Trop peu de niveaux mesurés : ${counts}`,
  );
}

/** Au doigt, la barre mène à chaque geste, y compris ceux du second contour, sans texte coupé. */
async function checkGestureScrub(page, size) {
  const scrub = page.locator(".academy-lesson-scrub");
  const touch = await page.evaluate(() => "ontouchstart" in window);
  const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const step = () => page.evaluate(() => Number(document.getElementById("academy-demo-controls").dataset.lessonStep));
  const reachAll = async (total) => {
    const bar = await scrub.boundingBox();
    assert.ok(bar.height >= 44, `${size} : barre des gestes trop fine pour un doigt`);
    const reached = [];
    for (let index = total - 1; index >= 0; index -= 1) {
      await press(bar.x + (bar.width * (index + 0.5)) / total, bar.y + 14);
      reached.unshift(await step());
    }
    assert.deepEqual(reached, [...Array(total).keys()], `${size} : gestes atteints par la barre`);
    await page.mouse.move(bar.x + bar.width * (0.5 / total), bar.y + 14);
    await page.mouse.down();
    await page.mouse.move(bar.x + bar.width * (1 - 0.5 / total), bar.y + 14, { steps: 6 });
    await page.mouse.up();
    assert.equal(await step(), total - 1, `${size} : glisser la barre`);
  };
  const cut = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#academy-demo-controls :is(button, select)")]
        .filter((item) => item.checkVisibility() && item.scrollWidth > item.clientWidth + 1)
        .map((item) => item.textContent),
    );
  await reachAll(5);
  assert.deepEqual(await cut(), [], `${size} : commande coupée`);

  await page.evaluate(() => {
    window.BezierLab.loadLevel("anneau-double");
    window.BezierLevelDemo.start({ force: true });
  });
  const contours = page.getByRole("combobox", { name: "Contour de démonstration" });
  if (await contours.isVisible()) await contours.selectOption("-1");
  await stableCamera(page);
  await reachAll(10);
  assert.deepEqual(await cut(), [], `${size} : commande coupée, deux contours`);
  assert.deepEqual((await page.evaluate(measurePhoneLayout)).problems, [], `${size}, démonstration à deux contours`);

  await page.evaluate(() => {
    window.BezierLab.loadLevel("segment-ouvert");
    window.BezierLevelDemo.start({ force: true });
  });
  await stableCamera(page);
  assert.ok(await scrub.isHidden(), `${size} : une leçon guidée ne se saute pas`);
  assert.deepEqual(await cut(), [], `${size} : commande coupée, leçon guidée`);
}

/** Le cadrage est retardé de 120 ms après un changement de panneau : attendre qu’il ne bouge plus. */
const stableCamera = (page) =>
  page.evaluate(
    () =>
      new Promise((done) => {
        const stage = document.getElementById("game-stage");
        let last = "";
        let since = performance.now();
        const look = () => {
          const current = stage.getAttribute("viewBox");
          if (current !== last) {
            last = current;
            since = performance.now();
          }
          if (performance.now() - since > 170) done();
          else requestAnimationFrame(look);
        };
        look();
      }),
  );

function measurePhoneLayout() {
  const box = (element) => element.getBoundingClientRect();
  const overlap = (a, b) =>
    b.width > 0 &&
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const panels = [
    ...document.querySelectorAll(
      ".topbar,.stage-instruction-lane,#stage-status,.stage-level-step,.stage-nav-button,#academy-demo-button,.stage-node-counter,.keyboard-dock-menu,.academy-lesson-controls",
    ),
  ]
    .filter((panel) => panel.checkVisibility({ visibilityProperty: true }))
    .map((panel) => [panel.id || panel.classList[0], box(panel)]);
  const problems = [];
  panels.forEach(([name, bounds], index) => {
    for (const [other, otherBounds] of panels.slice(index + 1))
      if (overlap(bounds, otherBounds)) problems.push(`${name} touche ${other}`);
  });
  const ink = [];
  for (const shape of document.querySelectorAll("#target-layer .target-geometry")) {
    if (!shape.getTotalLength) continue;
    const length = shape.getTotalLength();
    const matrix = shape.getScreenCTM();
    for (let index = 0; index <= 600; index += 1)
      ink.push(shape.getPointAtLength((length * index) / 600).matrixTransform(matrix));
  }
  const inside = ({ x, y }, bounds, margin = 0) =>
    x > bounds.left - margin && x < bounds.right + margin && y > bounds.top - margin && y < bounds.bottom + margin;
  for (const [name, bounds] of panels)
    if (ink.some((point) => inside(point, bounds))) problems.push(`dessin sous ${name}`);
  const start = document.querySelector("#target-start-layer .guided-start-bubble");
  if (start?.checkVisibility())
    for (const [name, bounds] of panels) if (overlap(box(start), bounds)) problems.push(`départ sous ${name}`);
  const labels = [...document.querySelectorAll("#target-start-layer .guided-screen-label text")]
    .filter((label) => label.checkVisibility({ visibilityProperty: true }))
    .map((label) => ({ text: label.textContent, group: label.parentNode, bounds: box(label) }));
  for (const { text, group, bounds } of labels) {
    // Le trait gris fait 12 px : à moins de 6 px de son axe, le texte est posé dessus.
    if (ink.some((point) => inside(point, bounds, 5))) problems.push(`« ${text} » sur le dessin`);
    for (const [name, panel] of panels) if (overlap(bounds, panel)) problems.push(`« ${text} » sous ${name}`);
    if (labels.some((other) => other.group !== group && overlap(bounds, other.bounds)))
      problems.push(`« ${text} » sur une autre étiquette`);
    if (bounds.left < 0 || bounds.right > innerWidth || bounds.top < 0 || bounds.bottom > innerHeight)
      problems.push(`« ${text} » hors de l’écran`);
  }
  return { id: window.BezierLab.getState().levelId, problems };
}
