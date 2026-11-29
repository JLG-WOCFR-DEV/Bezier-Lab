(function attachSceneReset(global) {
  "use strict";

  let dialog = null;
  let returnFocus = null;

  function ensureDialog() {
    if (dialog?.isConnected) return dialog;
    const template = document.createElement("template");
    template.innerHTML = `
      <dialog aria-describedby="scene-reset-description" aria-labelledby="scene-reset-title" class="modal scene-reset-dialog" id="scene-reset-dialog">
        <form class="modal-card scene-reset-card" method="dialog">
          <button aria-label="Fermer sans recommencer" class="modal-close icon-button" value="cancel">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
          </button>
          <span aria-hidden="true" class="scene-reset-mark"><svg viewBox="0 0 24 24"><path d="M20 7v5h-5M19 12a7 7 0 1 0-2 5"></path></svg></span>
          <span class="eyebrow">Réinitialisation de la scène</span>
          <h2 id="scene-reset-title">Recommencer ce niveau&nbsp;?</h2>
          <p class="modal-intro" id="scene-reset-description">Le tracé actuel, ses poignées et l’historique de cette scène seront effacés. Le tutoriel du niveau repartira du début.</p>
          <p class="scene-reset-safety">Vos scores enregistrés et vos niveaux importés restent intacts.</p>
          <div class="modal-actions">
            <button autofocus class="button button-secondary" value="cancel">Annuler</button>
            <button class="button button-danger scene-reset-confirm" value="reset">Recommencer</button>
          </div>
        </form>
      </dialog>`;
    dialog = document.body.appendChild(template.content.firstElementChild);

    // Un clic autour de la carte équivaut à Annuler : la scène ne change pas.
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close("cancel");
    });
    dialog.addEventListener("close", () => {
      const shouldReset = dialog.returnValue === "reset";
      if (shouldReset) global.BezierLab?.restartLevel?.();
      requestAnimationFrame(() => returnFocus?.isConnected && returnFocus.focus({ preventScroll: true }));
    });
    return dialog;
  }

  function open() {
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const current = ensureDialog();
    const state = global.BezierLab?.getState?.();
    const academy = global.BEZIER_ACADEMY_LEVELS?.some((level) => level.id === state?.levelId);
    current.querySelector("#scene-reset-description").textContent = academy
      ? "Le tracé actuel, ses poignées et l’historique de cette scène seront effacés. Vous recommencerez sans aide ; « Voir le geste » reste disponible."
      : "Le tracé actuel, ses poignées et l’historique de cette scène seront effacés. Le tutoriel du niveau repartira du début.";
    current.returnValue = "";
    current.showModal();
    current.querySelector("[autofocus]")?.focus({ preventScroll: true });
  }

  global.BezierSceneReset = Object.freeze({ open });
})(window);
