// Adaptateur du cadre isolé des artefacts Claude, ajouté par build-artifact.mjs.
// Ce cadre ignore confirm() et bloque les téléchargements : on les remplace sans toucher à l’application.
(function attachArtifactHost(global) {
  "use strict";

  let trigger = null;
  let approved = null;
  let dialog = null;
  document.addEventListener("click", (event) => (trigger = event.target.closest?.("button") || trigger), true);

  function ask(message, source) {
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "modal artifact-confirm";
      dialog.setAttribute("aria-labelledby", "artifact-confirm-text");
      dialog.innerHTML =
        '<form class="modal-card" method="dialog"><p id="artifact-confirm-text"></p><div class="modal-actions"><button autofocus class="button button-secondary" value="cancel">Annuler</button><button class="button button-primary" value="ok">Continuer</button></div></form>';
      document.body.append(dialog);
    }
    if (dialog.open) return;
    dialog.querySelector("p").textContent = message;
    dialog.returnValue = "";
    dialog.onclose = () => {
      if (!source?.isConnected) return;
      source.focus({ preventScroll: true });
      if (dialog.returnValue !== "ok") return;
      approved = message;
      source.click();
    };
    dialog.showModal();
  }

  // confirm() doit répondre aussitôt : on refuse, on demande dans la page, puis on rejoue le bouton une fois accepté.
  global.confirm = (message) => {
    if (approved === message) {
      approved = null;
      return true;
    }
    approved = null;
    const source = trigger;
    // Après le clic en cours, pour passer au-dessus d’un dialogue déjà ouvert.
    setTimeout(() => ask(message, source), 0);
    return false;
  };

  const blobs = new Map();
  const createObjectURL = URL.createObjectURL.bind(URL);
  const revokeObjectURL = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (blob) => {
    const url = createObjectURL(blob);
    blobs.set(url, blob);
    return url;
  };
  URL.revokeObjectURL = (url) => {
    blobs.delete(url);
    revokeObjectURL(url);
  };

  let downloads = null;
  global.claude?.use?.("downloads").then(
    (api) => (downloads = api),
    () => {},
  );
  const refused = {
    declined: "Enregistrement annulé.",
    rate_limited: "Une demande est déjà ouverte. Réessayez dans un instant.",
  };
  const tell = (message) => global.BezierLab?.notify?.("Export", message, "info");
  HTMLAnchorElement.prototype.click = function click() {
    const data = this.download && blobs.get(this.href);
    if (!data) return HTMLElement.prototype.click.call(this);
    if (!downloads) return tell("L’enregistrement de fichiers n’est pas disponible dans cette vue.");
    downloads
      .save({ filename: this.download, data })
      .catch((error) => tell(refused[error?.code] || "Le fichier n’a pas pu être enregistré ici."));
  };
})(window);
