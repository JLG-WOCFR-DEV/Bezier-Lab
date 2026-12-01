(function attachBezierStack(global) {
  "use strict";

  // Ce petit module est volontairement autonome : son HTML et son CSS restent
  // hors du chemin critique, puis sont matérialisés au premier accès à Stack.
  let dialog = null;
  let returnFocus = null;
  let activeTerm = null;
  let termInstance = 0;

  // Les définitions évitent de remplacer un jargon par un autre. Elles restent
  // courtes pour être lues comme une aide ponctuelle, pas comme un second cours.
  const GLOSSARY = Object.freeze({
    "application-web-locale": "Un logiciel qui s’ouvre comme un site, mais fonctionne directement sur cet appareil.",
    navigateur: "Le logiciel qui affiche la page, par exemple Chrome, Firefox ou Safari.",
    "serveur-applicatif":
      "Un ordinateur distant qui exécuterait une partie de l’application. Bézier Lab n’en a pas besoin pour fonctionner.",
    modele:
      "La représentation interne du dessin : ses points, ses courbes et leurs réglages, avant leur affichage à l’écran.",
    svg: "Un format d’image vectorielle. Il décrit des formes avec des points et des courbes, donc elles restent nettes quand on zoome.",
    "web-worker":
      "Une zone de calcul séparée dans le navigateur. Elle effectue les opérations lourdes sans figer l’interface.",
    stockage: "Les données conservées sur cet appareil pour les retrouver après avoir fermé ou rechargé la page.",
    html: "Le langage qui décrit les éléments de la page et leur sens : titres, boutons, listes ou dialogues.",
    css: "Les règles qui définissent l’apparence et la disposition de la page : couleurs, tailles, espacements et adaptation à l’écran.",
    javascript:
      "Le langage qui rend la page interactive : il réagit aux gestes, modifie le dessin et lance les calculs.",
    framework:
      "Une grande boîte à outils qui impose une structure au code. Ici, le projet utilise directement les fonctions du navigateur.",
    noeud: "Un point placé sur un tracé. La courbe passe par ce point.",
    poignee: "Un repère que l’on déplace pour régler la direction et la courbure autour d’un nœud.",
    aplatissement:
      "Une conversion temporaire des courbes en très petits segments droits afin de faciliter certains calculs.",
    cavalier:
      "Cavalier est une bibliothèque, c’est-à-dire du code réutilisable écrit par d’autres développeurs. Bézier Lab lui confie les calculs qui réunissent, croisent, soustraient ou décalent des formes, sans remplacer silencieusement le dessin original.",
    github:
      "Un site où les développeurs publient leur programme, sa documentation et l’historique de ses modifications.",
    indexeddb: "Une petite base de données intégrée au navigateur. Elle conserve localement les niveaux personnalisés.",
    journal:
      "Une copie de secours temporaire. Elle permet de reprendre une sauvegarde si la base de données était momentanément indisponible.",
    "module-differe":
      "Une partie de l’application chargée seulement quand elle devient utile, afin d’alléger le démarrage.",
    standalone: "Une version autonome regroupée dans un seul fichier HTML, utilisable hors ligne sans installation.",
    "geometrie-derivee":
      "Une nouvelle forme calculée à partir du dessin d’origine, par exemple après une fusion ou un décalage.",
    mutation:
      "Une modification des données du dessin. Elle devient définitive dans l’état courant seulement après confirmation.",
    historique: "La liste des modifications confirmées, utilisée par les commandes Annuler et Rétablir.",
  });

  function term(key, label) {
    const definition = GLOSSARY[key];
    if (!definition) throw new Error(`Définition Stack absente : ${key}`);
    const definitionId = `stack-definition-${key}-${termInstance++}`;
    return `<span class="stack-term-wrap"><button aria-describedby="${definitionId}" class="stack-term" data-stack-term="${key}" type="button">${label}</button><span class="sr-only" id="${definitionId}">${definition}</span></span>`;
  }

  function ensureDialog() {
    if (dialog?.isConnected) return dialog;
    const template = document.createElement("template");
    template.innerHTML = `
      <dialog aria-describedby="stack-intro" aria-labelledby="stack-title" class="modal" id="stack-dialog">
        <form class="modal-card stack-card" method="dialog">
          <button aria-label="Fermer" class="modal-close icon-button" value="close">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
          </button>
          <span class="eyebrow">Sous le capot</span>
          <h2 id="stack-title" tabindex="-1">Stack et fonctionnement</h2>
          <p class="modal-intro" id="stack-intro">Bézier Lab est une ${term("application-web-locale", "application web locale")}, sans compte ni ${term("serveur-applicatif", "serveur applicatif")}. Le ${term("navigateur", "navigateur")} porte l’interface, les calculs et les données.</p>
          <p class="stack-help">Touchez ou survolez les mots soulignés pour les expliquer.</p>
          <div aria-label="Un geste met à jour le modèle, puis le SVG ; les calculs lourds passent par un Web Worker avant la sauvegarde locale." class="stack-flow">
            <span>Geste</span><span>${term("modele", "Modèle")}</span><span>${term("svg", "SVG")}</span><span>${term("web-worker", "Web Worker")}</span><span>${term("stockage", "Stockage")}</span>
          </div>
          <dl class="stack-list">
            <div><dt>Interface</dt><dd>${term("html", "HTML")} qui donne du sens au contenu, ${term("css", "CSS")} pour son apparence et ${term("javascript", "JavaScript")} pour les interactions, sans ${term("framework", "framework")}.</dd></div>
            <div><dt>Tracé</dt><dd>Le ${term("modele", "modèle")} conserve les ${term("noeud", "nœuds")} et les ${term("poignee", "poignées")} ; le ${term("svg", "SVG")} affiche ce dessin et permet de le manipuler.</dd></div>
            <div><dt>Géométrie</dt><dd>${term("aplatissement", "Aplatissement")} limité, puis calcul par ${term("cavalier", "Cavalier")} dans un ${term("web-worker", "Web Worker")}.<span class="stack-source-note">${term("github", "GitHub")} héberge le programme original et sa documentation.</span><a class="stack-source-link" href="https://github.com/msurguy/cavalier-contours-js" rel="noopener noreferrer" target="_blank">Voir la page officielle de Cavalier<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 5h5v5M19 5l-9 9"></path><path d="M18 13v6H5V6h6"></path></svg><span class="sr-only"> (nouvel onglet)</span></a></dd></div>
            <div><dt>Données</dt><dd>${term("indexeddb", "IndexedDB")} avec ${term("journal", "journal de reprise")} ; ${term("module-differe", "modules différés")} et version ${term("standalone", "standalone")} hors ligne.</dd></div>
          </dl>
          <aside class="stack-principle"><strong>Principe de sûreté</strong><p>Une ${term("geometrie-derivee", "géométrie dérivée")} reste un aperçu tant que l’utilisateur ne l’applique pas. Toute ${term("mutation", "mutation")} confirmée entre dans l’${term("historique", "historique")}.</p></aside>
          <div aria-hidden="true" class="stack-tooltip" hidden></div>
          <button class="button button-primary button-full" value="close">Fermer</button>
        </form>
      </dialog>`;
    dialog = template.content.firstElementChild;
    if (!(dialog instanceof HTMLDialogElement)) throw new Error("Le dialogue Stack n’a pas pu être créé.");
    const tooltip = dialog.querySelector(".stack-tooltip");
    let tooltipTimer = 0;
    let tooltipHideTimer = 0;
    let lastTooltipShownAt = 0;

    const hideTooltip = () => {
      clearTimeout(tooltipTimer);
      clearTimeout(tooltipHideTimer);
      activeTerm = null;
      if (!tooltip) return;
      tooltip.classList.remove("is-visible");
      tooltipHideTimer = window.setTimeout(() => {
        tooltip.hidden = true;
      }, 110);
    };
    const showTooltip = (trigger, { immediate = false } = {}) => {
      const definition = GLOSSARY[trigger.dataset.stackTerm];
      if (!tooltip || !definition) return;
      clearTimeout(tooltipTimer);
      clearTimeout(tooltipHideTimer);
      const reveal = () => {
        activeTerm = trigger;
        tooltip.textContent = definition;
        tooltip.hidden = false;

        // Le tooltip flotte dans la fenêtre : on le garde lisible même près des bords.
        const triggerRect = trigger.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        const margin = 8;
        const left = Math.min(
          window.innerWidth - tooltipRect.width - margin,
          Math.max(margin, triggerRect.left + (triggerRect.width - tooltipRect.width) / 2),
        );
        const above = triggerRect.top - tooltipRect.height - margin;
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${above >= margin ? above : triggerRect.bottom + margin}px`;
        requestAnimationFrame(() => tooltip.classList.add("is-visible"));
        lastTooltipShownAt = performance.now();
      };
      // Le premier survol attend que l'intention soit claire ; passer ensuite
      // d'un terme voisin à l'autre reste immédiat. Le clavier n'attend jamais.
      const recentlyUsed = performance.now() - lastTooltipShownAt < 700;
      if (immediate || recentlyUsed) reveal();
      else tooltipTimer = window.setTimeout(reveal, 340);
    };

    dialog.addEventListener("pointerover", (event) => {
      const trigger = event.target.closest?.(".stack-term");
      if (trigger) showTooltip(trigger);
    });
    dialog.addEventListener("pointerout", (event) => {
      const trigger = event.target.closest?.(".stack-term");
      if (trigger && document.activeElement !== trigger) hideTooltip();
    });
    dialog.addEventListener("focusin", (event) => {
      const trigger = event.target.closest?.(".stack-term");
      if (trigger) showTooltip(trigger, { immediate: true });
    });
    dialog.addEventListener("focusout", (event) => {
      if (event.target === activeTerm) hideTooltip();
    });
    dialog.addEventListener("click", (event) => {
      const trigger = event.target.closest?.(".stack-term");
      if (trigger) showTooltip(trigger, { immediate: true });
      else hideTooltip();
    });
    dialog.addEventListener("close", () => {
      hideTooltip();
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    });
    document.body.appendChild(dialog);
    return dialog;
  }

  function open() {
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const current = ensureDialog();
    if (!current.open) current.showModal();
    current.querySelector("#stack-title")?.focus({ preventScroll: true });
  }

  function close() {
    if (dialog?.open) dialog.close();
  }

  global.BezierStack = Object.freeze({ open, close });
})(window);
