(function attachBrowserHarness(global) {
  "use strict";
  // srcdoc hérite de l’origine de la page de test. Le HTML est généré depuis
  // index.html sans modification ; base fournit les vrais scripts et options.
  // Cette fenêtre n’est utilisée que pour les assertions DOM internes. La QA
  // externe vérifie aussi index.html directement, pas seulement cette copie.
  const settledScripts = new WeakMap();

  // L’événement load de l’iframe attend les scripts déjà demandés ; seuls les suivants restent à suivre.
  function watchScripts(frame) {
    frame.addEventListener("load", () => {
      const page = frame.contentDocument;
      const settled = new WeakSet(page.scripts);
      settledScripts.set(frame, settled);
      for (const type of ["load", "error"])
        page.addEventListener(type, (event) => settled.add(event.target), { capture: true });
    });
  }

  global.BezierBrowserHarness = Object.freeze({
    // Une iframe peut finir ses assertions pendant qu’un script différé (niveaux, stockage, géométrie)
    // arrive encore : la retirer alors interrompt la requête (ERR_ABORTED).
    async unmount(frame) {
      const deadline = Date.now() + 5000;
      const pending = () => {
        const page = frame.contentDocument;
        const settled = settledScripts.get(frame);
        if (!page) return false;
        return !settled || [...page.scripts].some((script) => script.src && !settled.has(script));
      };
      while (pending() && Date.now() < deadline) await new Promise((resolve) => global.setTimeout(resolve, 10));
      frame.remove();
    },
    mount(frame, relativeUrl) {
      watchScripts(frame);
      const source = new URL(relativeUrl, document.baseURI);
      if (source.protocol !== "file:") {
        frame.src = source.href;
        return;
      }
      const base = document.createElement("base");
      base.href = source.href;
      frame.srcdoc = global.BezierBrowserResources.app.replace("<head>", `<head>${base.outerHTML}`);
    },
  });
})(window);
