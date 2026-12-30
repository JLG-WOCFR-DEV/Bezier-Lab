(function attachBezierCampaign(global) {
  "use strict";

  // CAMP-01..03 — Boucle de campagne façon Bézier Game : record de nœuds par
  // niveau, badges Par et bilan de fin de parcours avec planche SVG exportable.
  // Le module ne modifie jamais la progression : il la lit seulement.
  const SVG_NS = "http://www.w3.org/2000/svg";
  let dialog = null;
  let returnFocus = null;
  let currentTrackId = "bezier-game";

  function parStatus(level, entry = {}) {
    if (!entry.completed) return { status: "todo", badge: "", label: "À faire" };
    if (!Number.isFinite(entry.bestNodes)) return { status: "done", badge: "✓", label: "Validé" };
    if (entry.bestNodes < level.idealNodes)
      return { status: "under", badge: "★", label: `Sous le par (−${level.idealNodes - entry.bestNodes})` };
    if (entry.bestNodes === level.idealNodes) return { status: "par", badge: "★", label: "Par parfait" };
    return { status: "over", badge: "✓", label: `Par +${entry.bestNodes - level.idealNodes}` };
  }

  function summarize(levels, progress) {
    const rows = levels.map((level) => {
      const entry = progress?.levels?.[level.id] || {};
      return { level, entry, ...parStatus(level, entry) };
    });
    const validated = rows.filter((row) => row.status !== "todo");
    const measured = validated.filter((row) => Number.isFinite(row.entry.bestNodes));
    const nodes = measured.reduce((sum, row) => sum + row.entry.bestNodes, 0);
    const par = measured.reduce((sum, row) => sum + row.level.idealNodes, 0);
    const scores = validated.map((row) => row.entry.bestScore).filter(Number.isFinite);
    return {
      rows,
      total: rows.length,
      validated: validated.length,
      measured: measured.length,
      nodes,
      par,
      delta: nodes - par,
      parTotal: levels.reduce((sum, level) => sum + level.idealNodes, 0),
      perfect: rows.filter((row) => row.status === "par").length,
      under: rows.filter((row) => row.status === "under").length,
      averageScore: scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length) : null,
      complete: validated.length === rows.length && rows.length > 0,
    };
  }

  function tracks() {
    return global.BEZIER_LEVEL_TRACKS || {};
  }

  function plateSvg(row, { forExport = false } = {}) {
    const { level, entry } = row;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", (level.viewBox || [0, 0, 1000, 700]).join(" "));
    svg.setAttribute("aria-hidden", "true");
    const target = document.createElementNS(SVG_NS, "g");
    target.setAttribute("class", "campaign-target");
    // targetMarkup provient des niveaux intégrés : jamais d’une saisie.
    target.innerHTML = level.targetMarkup || "";
    svg.append(target);
    // Un tracé réalisé sur l’ancien dessin d’un niveau ne se compare plus au nouveau.
    if (entry.bestPath && entry.bestRevision === level.revision) {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("class", "campaign-user");
      path.setAttribute("d", entry.bestPath);
      if (level.closed !== false) path.setAttribute("fill-rule", "evenodd");
      svg.append(path);
    }
    if (forExport) {
      target.setAttribute("fill", "none");
      target.setAttribute("stroke", "#c9c6bd");
      target.setAttribute("stroke-width", "6");
      target.setAttribute("stroke-linejoin", "round");
      target.querySelectorAll("*").forEach((node) => node.removeAttribute("class"));
      const user = svg.querySelector(".campaign-user");
      if (user) {
        user.removeAttribute("class");
        user.setAttribute("fill", "none");
        user.setAttribute("stroke", "#15171a");
        user.setAttribute("stroke-width", "4");
        user.setAttribute("stroke-linejoin", "round");
        user.setAttribute("stroke-linecap", "round");
      }
    }
    return svg;
  }

  function nodesLine(row) {
    if (row.status === "todo") return `Par ${row.level.idealNodes}`;
    if (!Number.isFinite(row.entry.bestNodes)) return `Validé · par ${row.level.idealNodes}`;
    return `${row.entry.bestNodes} / par ${row.level.idealNodes}`;
  }

  function signed(value) {
    return value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0";
  }

  function ensureDialog() {
    if (dialog?.isConnected) return dialog;
    dialog = document.createElement("dialog");
    dialog.className = "modal campaign-modal";
    dialog.id = "campaign-dialog";
    dialog.setAttribute("aria-labelledby", "campaign-title");
    dialog.innerHTML = `
      <form class="modal-card campaign-card" method="dialog">
        <button aria-label="Fermer" class="modal-close icon-button" value="close">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
        </button>
        <span class="eyebrow">Bilan du parcours</span>
        <h2 id="campaign-title" tabindex="-1">Parcours</h2>
        <div class="campaign-tabs" role="tablist" aria-label="Parcours"></div>
        <p class="campaign-verdict" id="campaign-verdict" aria-live="polite"></p>
        <dl class="campaign-stats" id="campaign-stats"></dl>
        <ol class="campaign-grid" id="campaign-grid"></ol>
        <p class="campaign-note">Le record garde le tracé validé avec le moins de nœuds. Les réussites enregistrées avant cette version comptent comme validées, sans record : rejouez-les pour obtenir leur badge.</p>
        <div class="modal-actions">
          <button class="button button-quiet" id="campaign-export" type="button">Exporter la planche SVG</button>
          <button class="button button-primary" value="close">Fermer</button>
        </div>
      </form>`;
    dialog.querySelector("#campaign-export").addEventListener("click", () => exportPoster(currentTrackId));
    dialog.addEventListener("close", () => {
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    });
    document.body.append(dialog);
    return dialog;
  }

  function renderTabs() {
    const list = dialog.querySelector(".campaign-tabs");
    list.replaceChildren(
      ...Object.values(tracks()).map((track) => {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.className = "campaign-tab";
        tab.setAttribute("role", "tab");
        tab.dataset.trackId = track.id;
        tab.textContent = track.label;
        const selected = track.id === currentTrackId;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
        tab.addEventListener("click", () => {
          currentTrackId = track.id;
          render();
        });
        tab.addEventListener("keydown", (event) => {
          if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          const ids = Object.keys(tracks());
          const next =
            ids[(ids.indexOf(currentTrackId) + (event.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length];
          currentTrackId = next;
          render();
          dialog.querySelector(`.campaign-tab[data-track-id="${next}"]`)?.focus();
        });
        return tab;
      }),
    );
  }

  function verdict(summary) {
    if (!summary.validated)
      return "Aucun niveau validé pour l’instant. Chaque réussite ajoute sa silhouette à la planche.";
    if (summary.complete && summary.measured === summary.total && summary.delta <= 0) {
      return summary.delta < 0
        ? `Parcours terminé sous le par : ${Math.abs(summary.delta)} nœud${Math.abs(summary.delta) > 1 ? "s" : ""} de moins que l’objectif.`
        : "Parcours terminé au par exact. Chaque forme avec le nombre de nœuds de l’expert.";
    }
    if (summary.complete) return "Parcours terminé. Rejouez les formes au-dessus du par pour gagner des étoiles.";
    return `${summary.total - summary.validated} forme${summary.total - summary.validated > 1 ? "s" : ""} encore à valider.`;
  }

  function render() {
    const track = tracks()[currentTrackId] || Object.values(tracks())[0];
    if (!track) return;
    currentTrackId = track.id;
    const summary = summarize(track.levels, global.BezierLab?.getState?.().progress);
    dialog.querySelector("#campaign-title").textContent = track.label;
    renderTabs();
    dialog.querySelector("#campaign-verdict").textContent = verdict(summary);
    const stats = [
      ["Validés", `${summary.validated} / ${summary.total}`],
      ["Nœuds", summary.measured ? `${summary.nodes} · par ${summary.par} (${signed(summary.delta)})` : "—"],
      ["Étoiles", `${summary.perfect + summary.under} ★`],
      ["Précision", summary.averageScore == null ? "—" : `${summary.averageScore} / 100`],
    ];
    dialog.querySelector("#campaign-stats").replaceChildren(
      ...stats.map(([term, value]) => {
        const item = document.createElement("div");
        const dt = document.createElement("dt");
        dt.textContent = term;
        const dd = document.createElement("dd");
        dd.textContent = value;
        item.append(dt, dd);
        return item;
      }),
    );
    dialog.querySelector("#campaign-grid").replaceChildren(
      ...summary.rows.map((row) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = `campaign-plate is-${row.status}`;
        button.dataset.levelId = row.level.id;
        button.setAttribute(
          "aria-label",
          `${row.level.title}, ${row.label}${Number.isFinite(row.entry.bestNodes) ? `, record ${row.entry.bestNodes} nœuds` : ""}, par ${row.level.idealNodes}. Ouvrir le niveau.`,
        );
        const title = document.createElement("span");
        title.className = "campaign-plate-title";
        title.textContent = row.level.title;
        const meta = document.createElement("small");
        meta.textContent = nodesLine(row);
        const badge = document.createElement("b");
        badge.className = "campaign-badge";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = row.badge;
        button.append(plateSvg(row), badge, title, meta);
        button.addEventListener("click", () => openLevel(track.id, row.level.id));
        item.append(button);
        return item;
      }),
    );
    dialog.querySelector("#campaign-export").disabled = !summary.validated;
  }

  function openLevel(trackId, levelId) {
    const state = global.BezierLab?.getState?.();
    if (state?.practice?.active || state?.authoring?.active) {
      global.BezierLab?.notify?.("Niveau indisponible", "Terminez d’abord l’exercice en cours.", "info");
      return;
    }
    returnFocus = null;
    dialog.close();
    global.BezierLab.setLevelTrack(trackId);
    global.BezierLab.loadLevel(levelId);
  }

  function activeTrackId() {
    const picker = document.getElementById("stage-level-picker");
    if (picker?.matches?.(":popover-open")) return document.getElementById("stage-track-select")?.value;
    return document.getElementById("level-track-select")?.value;
  }

  function open(trackId) {
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    currentTrackId = typeof trackId === "string" && tracks()[trackId] ? trackId : activeTrackId() || currentTrackId;
    const picker = document.getElementById("stage-level-picker");
    if (picker?.matches?.(":popover-open")) {
      returnFocus = document.getElementById("stage-levels-button") || returnFocus;
      picker.hidePopover();
    }
    ensureDialog();
    render();
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("#campaign-title").focus({ preventScroll: true });
  }

  function close() {
    if (dialog?.open) dialog.close();
  }

  function posterMarkup(trackId) {
    const track = tracks()[trackId];
    if (!track) return "";
    const summary = summarize(track.levels, global.BezierLab?.getState?.().progress);
    const columns = 4;
    const cellWidth = 260;
    const cellHeight = 230;
    const header = 130;
    const rows = Math.ceil(summary.rows.length / columns);
    const width = columns * cellWidth + 40;
    const height = header + rows * cellHeight + 30;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("xmlns", SVG_NS);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("font-family", "Helvetica, Arial, sans-serif");
    const text = (x, y, value, attributes = {}) => {
      const node = document.createElementNS(SVG_NS, "text");
      node.setAttribute("x", String(x));
      node.setAttribute("y", String(y));
      for (const [name, attribute] of Object.entries(attributes)) node.setAttribute(name, attribute);
      node.textContent = value;
      svg.append(node);
    };
    const background = document.createElementNS(SVG_NS, "rect");
    background.setAttribute("width", "100%");
    background.setAttribute("height", "100%");
    background.setAttribute("fill", "#f6f4ee");
    svg.append(background);
    text(20, 52, `${track.label} · bilan`, { "font-size": "30", "font-weight": "700", fill: "#15171a" });
    text(
      20,
      86,
      `${summary.validated}/${summary.total} formes validées · ${summary.measured ? `${summary.nodes} nœuds pour un par de ${summary.par} (${signed(summary.delta)})` : "aucun record"} · ${summary.perfect + summary.under} ★`,
      { "font-size": "16", fill: "#4a4d52" },
    );
    text(20, 110, "Gris : contour cible · noir : votre tracé validé avec le moins de nœuds", {
      "font-size": "12",
      fill: "#7a7c80",
    });
    summary.rows.forEach((row, index) => {
      const x = 20 + (index % columns) * cellWidth;
      const y = header + Math.floor(index / columns) * cellHeight;
      const frame = document.createElementNS(SVG_NS, "rect");
      for (const [name, value] of Object.entries({
        x: x + 6,
        y,
        width: cellWidth - 12,
        height: cellHeight - 14,
        rx: 12,
        fill: "#ffffff",
        stroke: "#e2dfd6",
      }))
        frame.setAttribute(name, String(value));
      svg.append(frame);
      const plate = plateSvg(row, { forExport: true });
      for (const [name, value] of Object.entries({
        x: x + 16,
        y: y + 10,
        width: cellWidth - 32,
        height: cellHeight - 76,
      }))
        plate.setAttribute(name, String(value));
      plate.removeAttribute("aria-hidden");
      svg.append(plate);
      text(x + 18, y + cellHeight - 44, `${row.badge ? `${row.badge} ` : ""}${row.level.title}`, {
        "font-size": "15",
        "font-weight": "700",
        fill: row.status === "todo" ? "#9a9ca0" : "#15171a",
      });
      text(x + 18, y + cellHeight - 24, `${nodesLine(row)} · ${row.label}`, { "font-size": "12", fill: "#5d6066" });
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(svg)}\n`;
  }

  function exportPoster(trackId = currentTrackId) {
    const markup = posterMarkup(trackId);
    if (!markup) return false;
    const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `bezier-${trackId}-bilan.svg`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    global.BezierLab?.notify?.(
      "Planche exportée",
      `${tracks()[trackId]?.label || "Parcours"} enregistré en SVG.`,
      "success",
    );
    return true;
  }

  global.BezierCampaign = Object.freeze({ open, close, parStatus, summarize, posterMarkup, exportPoster });
})(window);
