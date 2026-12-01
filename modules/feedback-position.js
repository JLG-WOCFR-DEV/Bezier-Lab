(function attachBezierFeedbackPosition(global) {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

  function visibleRect(element, frame) {
    if (!element || element.hidden) return null;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      Number(style.opacity) === 0 ||
      rect.width <= 0 ||
      rect.height <= 0
    )
      return null;
    return {
      left: rect.left - frame.left,
      right: rect.right - frame.left,
      top: rect.top - frame.top,
      bottom: rect.bottom - frame.top,
    };
  }

  function position(report, { leftPanelOpen = false, rightPanelOpen = false } = {}) {
    const bubble = byId("stage-feedback");
    const stage = byId("game-stage");
    const frameElement = byId("stage-frame");
    const targetElement = byId("target-layer");
    // Une réussite globale appartient au dernier geste de l'utilisateur. Son
    // point explicite prime sur un pire échantillon potentiellement très loin.
    const pinned = report?.feedbackAnchor;
    const anchor = pinned || report?.worst?.targetPoint || report?.worst?.zonePoint || report?.worst?.userPoint;
    const matrix = stage?.getScreenCTM();
    if (!bubble || bubble.hidden || !frameElement || !targetElement || !anchor || !matrix) return false;

    const frame = frameElement.getBoundingClientRect();
    const targetScreen = targetElement.getBoundingClientRect();
    const target = {
      left: targetScreen.left - frame.left,
      right: targetScreen.right - frame.left,
      top: targetScreen.top - frame.top,
      bottom: targetScreen.bottom - frame.top,
    };
    const screen = new DOMPoint(anchor.x, anchor.y).matrixTransform(matrix);
    const anchorX = screen.x - frame.left;
    const anchorY = screen.y - frame.top;
    const width = Math.min(bubble.offsetWidth || 350, frame.width - 20);
    const height = bubble.offsetHeight || 58;
    const viewport = {
      left: Math.max(10, 10 - frame.left),
      right: Math.min(frame.width - 10, innerWidth - frame.left - 10),
      top: Math.max(10, 10 - frame.top),
      bottom: Math.min(frame.height - 10, innerHeight - frame.top - 10),
    };
    const desktop = innerWidth > 820;
    const leftPanel = visibleRect(document.querySelector(".level-panel"), frame);
    const rightPanel = visibleRect(document.querySelector(".inspector-panel"), frame);
    const left = desktop && leftPanelOpen && leftPanel ? Math.max(viewport.left, leftPanel.right + 12) : viewport.left;
    const right =
      desktop && rightPanelOpen && rightPanel ? Math.min(viewport.right, rightPanel.left - 12) : viewport.right;
    const horizontal = right - left >= width ? { left, right } : viewport;
    const controls = ["#command-island", ".brand-cluster", ".stage-toolbar", ".header-view-cluster"]
      .map((selector) => visibleRect(document.querySelector(selector), frame))
      .filter(Boolean);
    const dock = visibleRect(document.querySelector(".bottom-command-dock"), frame);
    const top = Math.max(viewport.top, ...controls.map((rect) => rect.bottom + 10));
    const bottom = Math.min(viewport.bottom, dock ? dock.top - (pinned ? 2 : 10) : viewport.bottom);
    const vertical = bottom - top >= height ? { top, bottom } : viewport;
    const maxLeft = Math.max(horizontal.left, horizontal.right - width);
    const maxTop = Math.max(vertical.top, vertical.bottom - height);
    const outward = { x: anchorX - (target.left + target.right) / 2, y: anchorY - (target.top + target.bottom) / 2 };
    const length = Math.max(0.001, Math.hypot(outward.x, outward.y));
    const gap = pinned ? 6 : 16;

    // Chaque position idéale est entièrement au-delà de la silhouette. Parmi
    // les quatre côtés, on conserve le plus proche du point et qui tient à l’écran.
    const candidates = [
      { side: "right", x: 1, y: 0, left: target.right + gap, top: anchorY - height / 2 },
      { side: "bottom", x: 0, y: 1, left: anchorX - width / 2, top: target.bottom + gap },
      { side: "left", x: -1, y: 0, left: target.left - width - gap, top: anchorY - height / 2 },
      { side: "top", x: 0, y: -1, left: anchorX - width / 2, top: target.top - height - gap },
    ]
      .map((candidate) => {
        const idealLeft = candidate.left;
        const idealTop = candidate.top;
        candidate.left = clamp(idealLeft, horizontal.left, maxLeft);
        candidate.top = clamp(idealTop, vertical.top, maxTop);
        const shift = Math.hypot(candidate.left - idealLeft, candidate.top - idealTop);
        candidate.score =
          (shift < 0.5 ? 2000 : 0) + ((outward.x * candidate.x + outward.y * candidate.y) / length) * 90 - shift * 3;
        return candidate;
      })
      .sort((first, second) => second.score - first.score);

    const best = candidates[0];
    bubble.dataset.feedbackAnchor = pinned ? "gesture" : "score";
    bubble.dataset.side = best.side;
    bubble.style.setProperty("--feedback-left", `${best.left.toFixed(1)}px`);
    bubble.style.setProperty("--feedback-top", `${best.top.toFixed(1)}px`);
    bubble.style.setProperty("--feedback-arrow-x", `${clamp(anchorX - best.left, 12, width - 12).toFixed(1)}px`);
    bubble.style.setProperty("--feedback-arrow-y", `${clamp(anchorY - best.top, 12, height - 12).toFixed(1)}px`);
    return true;
  }

  function positionCoach(elements) {
    if (!elements.practiceCoach || elements.practiceCoach.hidden) return;
    const frameRect = elements.stageFrame.getBoundingClientRect();
    if (frameRect.width <= 0 || frameRect.height <= 0) return;

    const leftPanel = visibleRect(elements.levelPanel, frameRect);
    const rightPanel = visibleRect(elements.inspectorPanel, frameRect);
    const command = visibleRect(elements.commandIsland, frameRect);
    const brand = visibleRect(elements.brandCluster, frameRect);
    const status = visibleRect(elements.stageStatus, frameRect);
    const dock = visibleRect(elements.bottomCommandDock, frameRect);
    const topControls = [command, brand, status].filter(Boolean);

    const leftSafe = leftPanel ? leftPanel.right + 12 : 12;
    const rightSafe = rightPanel ? rightPanel.left - 12 : frameRect.width - 12;
    const topSafe = Math.max(12, ...topControls.map((rect) => rect.bottom + 12));
    const bottomSafe = dock ? dock.top - 12 : frameRect.height - 12;
    let width = Math.min(360, Math.max(260, rightSafe - leftSafe));

    elements.practiceCoach.style.width = `${width.toFixed(1)}px`;
    const coachHeight = elements.practiceCoach.offsetHeight || 190;
    let left = leftSafe;
    let top = topSafe;

    if (rightSafe - leftSafe < 270 || window.innerWidth <= 820) {
      width = Math.min(340, Math.max(240, frameRect.width - 16));
      left = (frameRect.width - width) / 2;
      top = Math.max(topSafe, bottomSafe - coachHeight);
      elements.practiceCoach.style.width = `${width.toFixed(1)}px`;
    } else if (top + coachHeight > bottomSafe) {
      top = Math.max(12, bottomSafe - coachHeight);
    }

    left = clamp(left, 8, Math.max(8, frameRect.width - width - 8));
    top = clamp(top, 8, Math.max(8, frameRect.height - coachHeight - 8));
    elements.practiceCoach.style.left = `${left.toFixed(1)}px`;
    elements.practiceCoach.style.top = `${top.toFixed(1)}px`;
  }

  global.BezierFeedbackPosition = Object.freeze({ position, positionCoach });
})(window);
