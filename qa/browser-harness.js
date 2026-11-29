(function attachBrowserHarness(global) {
  "use strict";
  // srcdoc hérite de l’origine de la page de test. Le HTML est généré depuis
  // index.html sans modification ; base fournit les vrais scripts et options.
  // Cette fenêtre n’est utilisée que pour les assertions DOM internes. La QA
  // externe vérifie aussi index.html directement, pas seulement cette copie.
  global.BezierBrowserHarness = Object.freeze({
    mount(frame, relativeUrl) {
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
