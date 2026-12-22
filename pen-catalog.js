(function exposeBezierPenCatalog(global) {
  "use strict";

  const PEN_PROFILES = Object.freeze({
    figma: Object.freeze({
      id: "figma",
      label: "Figma",
      shortLabel: "Figma",
      mark: "F",
      subtitle: "Réseau vectoriel",
      title: "Fermer sur un nœud, pas seulement au départ",
      summary:
        "Le tracé appartient à un réseau vectoriel sans direction imposée. Échap le laisse ouvert ; un clic sur un nœud déjà présent crée une région fermée, y compris au milieu du réseau.",
      openBehavior: "Échap désélectionne et laisse ouvert",
      closeBehavior: "Clic sur n’importe quel nœud existant",
      handleBehavior: "Aucun · angle · angle + longueur",
      create: "Cliquez pour un angle, ou cliquez-glissez pour créer les deux poignées selon le miroir sélectionné.",
      open: "Appuyez sur Échap. Le réseau reste ouvert et peut être repris depuis l’une de ses extrémités.",
      close: "Revenez sur n’importe quel nœud déjà posé. La branche rejoint ce nœud et forme une région fermée.",
      handles: "Choisissez Aucun, Angle ou Angle + longueur. Alt/Option libère temporairement la poignée déplacée.",
      fidelity:
        "Ce profil reproduit la logique documentée des réseaux vectoriels Figma et ses trois modes de mise en miroir. Il représente une branche à la fois : l’édition simultanée de réseaux multi-branches et le Shape Builder restent hors périmètre. Une région fermée peut être peinte ou vidée après aperçu, sans muter le tracé.",
      steps: Object.freeze([
        "Sélectionnez Figma puis choisissez un mode de miroir dans Propriétés.",
        "Cliquez-glissez pour poser un point courbe ; observez la poignée opposée.",
        "Appuyez sur Échap pour laisser la branche ouverte, puis cliquez une extrémité pour la reprendre.",
        "Sur un nouveau tracé, cliquez un nœud antérieur pour fermer une région à cet endroit.",
      ]),
    }),
    illustrator: Object.freeze({
      id: "illustrator",
      label: "Illustrator",
      shortLabel: "Ai",
      mark: "Ai",
      subtitle: "Chemin orienté",
      title: "Construire un chemin du premier au dernier nœud",
      summary:
        "Le chemin possède un début et une fin. Il se ferme sur le premier nœud par clic ou glissement ; Ctrl/Cmd-clic hors du chemin le laisse ouvert. Comme l’aperçu élastique est affiché dans Bézier Lab, Échap termine aussi le chemin.",
      openBehavior: "Ctrl/Cmd-clic · Échap avec aperçu",
      closeBehavior: "Clic ou glisser sur le premier nœud",
      handleBehavior: "Angle lié, longueurs indépendantes",
      create: "Cliquez pour un angle ou cliquez-glissez pour un point lisse. Maj contraint la direction à 45°.",
      open: "Ctrl/Cmd-cliquez hors du chemin. Échap termine également le chemin lorsque l’aperçu élastique est visible — c’est le cas dans Bézier Lab.",
      close:
        "Cliquez le premier nœud pour fermer sans modifier ses poignées, ou glissez dessus pour régler la tangente du segment de fermeture.",
      handles:
        "Les poignées restent colinéaires, mais peuvent avoir des longueurs différentes. Ctrl/Cmd-glisser crée cette asymétrie ; Alt/Option casse la liaison.",
      fidelity:
        "Le profil reprend les gestes documentés d’Illustrator : fermeture par clic ou glisser sur le premier point, sortie par Ctrl/Cmd-clic, fin par Échap lorsque l’aperçu élastique est actif, et longueurs de poignées inégales avec Ctrl/Cmd. Bézier Lab affiche toujours cet aperçu.",
      steps: Object.freeze([
        "Posez le premier point, puis cliquez-glissez le suivant pour créer une courbe.",
        "Maintenez Ctrl/Cmd pendant un glisser pour conserver l’angle mais changer la longueur opposée.",
        "Cliquez le dernier nœud actif pour supprimer sa poignée sortante avant un segment droit ; Échap termine le chemin tant que l’aperçu élastique est visible.",
        "Fermez sur le premier nœud : cliquez pour une fermeture simple, glissez pour ajuster sa poignée entrante.",
      ]),
    }),
    affinity: Object.freeze({
      id: "affinity",
      label: "Affinity",
      shortLabel: "Af",
      mark: "Af",
      subtitle: "Plume · conversion des nœuds",
      title: "Un geste familier, trois conversions de nœud",
      summary:
        "Comme Illustrator : clic pour un angle, clic-glissé pour une courbe. Sharp, Smooth et Smart convertissent le nœud sélectionné.",
      openBehavior: "Échap · Ctrl/Cmd-clic",
      closeBehavior: "Clic ou glisser sur le premier nœud",
      handleBehavior: "Clic : Sharp · glisser : Smooth",
      create: "Cliquez pour un Sharp, cliquez-glissez pour un Smooth. Sélectionnez ensuite un nœud pour le convertir.",
      open: "Échap ou Ctrl/Cmd-clic hors du chemin terminent la courbe sans la fermer. Close Curve reste une commande séparée dans Affinity ; ici, la fermeture se fait sur le premier nœud.",
      close: "Revenez sur le premier nœud : cliquez pour fermer, ou glissez pour régler la poignée entrante.",
      handles: "Sharp libère les poignées. Smooth les aligne, longueurs libres. Smart aligne aussi leur longueur.",
      fidelity:
        "Le mode Plume reste distinct des commandes Convertir. Smart Mode n’est pas reproduit ; Smart agit sur le nœud sélectionné.",
      steps: Object.freeze([
        "En mode Plume, cliquez sans glisser : Affinity crée un nœud Sharp sans poignées.",
        "Cliquez-glissez le point suivant : Affinity crée un Smooth aux poignées colinéaires.",
        "Avec le nœud courbe sélectionné, choisissez Smart : l’assistance égalise l’angle et la longueur.",
        "Fermez sur le premier nœud, ou terminez ouvert par Échap.",
      ]),
    }),
    "bezier-game": Object.freeze({
      id: "bezier-game",
      label: "Bézier Game",
      shortLabel: "Jeu",
      mark: "B",
      subtitle: "Départ et fin guidés",
      title: "Atteindre le repère pour terminer le niveau",
      summary:
        "Le niveau impose un départ, une arrivée et un budget de nœuds. Une fois posé, un nœud ne se retouche plus : on annule ou on recommence, comme dans le jeu d’origine.",
      openBehavior: "Arrivée imposée et magnétique",
      closeBehavior: "Retour magnétique au repère de départ",
      handleBehavior: "Poignées liées, Alt/Option pour séparer",
      create: "Commencez dans le repère Départ. Le premier point est aligné exactement sur la position attendue.",
      open: "Pour une forme ouverte, atteignez le repère Fin avec le nombre de nœuds attendu : le tracé s’y aimante. Appuyez sur Entrée pour confirmer, sauf si la complétion automatique est activée.",
      close:
        "Pour une forme fermée, revenez près du repère Départ. Un clic ferme ; un glisser règle explicitement la poignée entrante du premier point.",
      handles:
        "Le jeu utilise une convention proche d’Illustrator : poignées liées par défaut, Maj pour les angles et Alt/Option pour les dissocier.",
      fidelity:
        "Ce profil reprend les stages tutoriels, le départ guidé, le budget fixe, Maj à 45°, Alt/Option pour dissocier, la fermeture sur le repère et l’absence de sélection directe du jeu public. Une option locale laisse choisir entre confirmation manuelle et fin automatique. Aucune poignée n’est optimisée silencieusement.",
      steps: Object.freeze([
        "Posez le premier nœud dans le repère Départ ; un clic hors de la zone est refusé.",
        "Construisez le contour sans dépasser le budget. Une pose terminée se corrige avec Annuler, pas par sélection directe.",
        "Approchez le dernier nœud du repère Fin — ou du Départ pour une forme fermée.",
        "Relâchez : l’ancre s’aimante. Confirmez avec Entrée, ou activez la complétion automatique dans les propriétés.",
      ]),
    }),
  });

  const PEN_PROFILE_IDS = new Set(Object.keys(PEN_PROFILES));
  const MIRROR_MODE_IDS = new Set(["none", "angle", "angle-length"]);
  const AFFINITY_NODE_KINDS = Object.freeze({
    sharp: "none",
    smooth: "angle",
    smart: "angle-length",
  });
  const AFFINITY_KIND_IDS = new Set(Object.keys(AFFINITY_NODE_KINDS));
  const GUIDED = Object.freeze({ startRadiusPx: 8, endRadiusPx: 8, magnetRadiusPx: 10 });
  // Dimensions visuelles en pixels écran, indépendantes des tolérances GUIDED.
  const VISUAL_GUIDES = Object.freeze({
    markerRadius: 6,
    haloRadius: 10,
    startBubbleRadius: 13,
    startDotRadius: 4,
    waypointRadius: 5,
    nodeRadius: 8,
    handleRadius: 3,
    pressRadius: 6,
  });
  const HINT_LEVELS = Object.freeze([
    Object.freeze({ description: "Aucune aide géométrique" }),
    Object.freeze({ description: "Afficher uniquement les zones d’ancrage expertes" }),
    Object.freeze({ description: "Ajouter les directions de tangente sans révéler leur longueur" }),
    Object.freeze({ description: "Afficher les nœuds et les poignées exactes" }),
  ]);

  const PRACTICE_SEQUENCES = Object.freeze({
    figma: Object.freeze({
      levelId: "vague-s",
      title: "Réseau vectoriel Figma",
      steps: Object.freeze([
        Object.freeze({
          id: "curve",
          title: "Créer une branche courbe",
          instruction:
            "Posez au moins deux nœuds et cliquez-glissez sur l’un d’eux. La branche doit contenir une vraie poignée de Bézier.",
          key: "Glisser",
          gesture: "Deux nœuds, dont un point courbe",
        }),
        Object.freeze({
          id: "open",
          title: "Laisser le réseau ouvert",
          instruction: "Appuyez sur Échap. Figma désélectionne la branche sans relier ses extrémités.",
          key: "Échap",
          gesture: "Terminer sans fermer",
        }),
        Object.freeze({
          id: "resume",
          title: "Reprendre une extrémité",
          instruction:
            "Avec la Plume, cliquez l’une des deux extrémités du tracé ouvert pour continuer depuis ce point.",
          key: "Clic",
          gesture: "Cliquer une extrémité ouverte",
        }),
        Object.freeze({
          id: "network-close",
          title: "Fermer sur un nœud intérieur",
          instruction:
            "Ajoutez deux nœuds, puis cliquez un nœud antérieur qui n’est pas le premier. Figma crée une boucle tout en conservant la branche initiale.",
          key: "Clic",
          gesture: "Fermer sur un nœud intérieur",
        }),
      ]),
    }),
    illustrator: Object.freeze({
      levelId: "coeur-cuspide",
      title: "Chemin orienté Illustrator",
      steps: Object.freeze([
        Object.freeze({
          id: "curve",
          title: "Créer un segment courbe",
          instruction: "Posez deux nœuds et cliquez-glissez sur au moins l’un d’eux pour créer des poignées liées.",
          key: "Glisser",
          gesture: "Deux nœuds avec une courbe",
        }),
        Object.freeze({
          id: "unequal",
          title: "Conserver l’axe, changer la longueur",
          instruction:
            "Ajoutez un nœud en maintenant Ctrl/Cmd pendant le glisser. Les poignées restent colinéaires mais deviennent inégales.",
          key: "Ctrl/Cmd",
          gesture: "Ctrl/Cmd + glisser",
        }),
        Object.freeze({
          id: "break",
          title: "Casser la tangente",
          instruction: "Maintenez Alt/Option et déplacez une poignée. La poignée opposée ne doit plus suivre.",
          key: "Alt/⌥",
          gesture: "Alt/Option + glisser une poignée",
        }),
        Object.freeze({
          id: "close-drag",
          title: "Fermer en réglant la tangente",
          instruction:
            "Revenez sur le premier nœud et glissez avant de relâcher. Le dernier segment se ferme et la poignée entrante du premier point est ajustée.",
          key: "Glisser",
          gesture: "Glisser sur le premier nœud",
        }),
      ]),
    }),
    affinity: Object.freeze({
      levelId: "coeur-cuspide",
      title: "Nœuds Affinity",
      steps: Object.freeze([
        Object.freeze({
          id: "affinity-sharp",
          title: "Poser un Sharp",
          instruction:
            "Cliquez sans glisser. Le mode Plume crée un Sharp sans poignées ; les conversions apparaissent pour le nœud sélectionné.",
          key: "Clic",
          gesture: "Nœud Sharp sans poignées",
        }),
        Object.freeze({
          id: "affinity-smooth",
          title: "Créer un Smooth",
          instruction:
            "Cliquez-glissez le point suivant. Les poignées du Smooth restent colinéaires ; leurs longueurs peuvent différer.",
          key: "Glisser",
          gesture: "Smooth : angle lié",
        }),
        Object.freeze({
          id: "affinity-smart",
          title: "Proposer un Smart",
          instruction:
            "Sélectionnez un nœud courbe et choisissez Smart. L’assistance égalise l’angle et la longueur. Ce n’est pas une magie.",
          key: "Smart",
          gesture: "Assistance angle + longueur",
        }),
        Object.freeze({
          id: "affinity-close",
          title: "Fermer sur le premier nœud",
          instruction: "Revenez sur le premier nœud et cliquez ou glissez pour fermer, comme une courbe Affinity.",
          key: "Fermer",
          gesture: "Fermer sur le départ",
        }),
      ]),
    }),
    "bezier-game": Object.freeze({
      levelId: "cercle-equilibre",
      title: "Fin guidée du Bézier Game",
      steps: Object.freeze([
        Object.freeze({
          id: "guided-start",
          title: "Commencer au repère",
          instruction: "Posez le premier nœud dans le cercle Départ. Un clic en dehors de cette zone est refusé.",
          key: "Départ",
          gesture: "Cliquer dans le repère Départ",
        }),
        Object.freeze({
          id: "curve",
          title: "Créer la première tangente",
          instruction: "Sans relâcher trop vite, glissez pour donner une poignée au premier ou au prochain nœud.",
          key: "Glisser",
          gesture: "Créer une vraie poignée",
        }),
        Object.freeze({
          id: "budget-ready",
          title: "Utiliser le budget attendu",
          instruction:
            "Continuez jusqu’au nombre de nœuds indiqué. La fermeture magnétique reste verrouillée tant que le contour est incomplet.",
          key: "Nœuds",
          gesture: "Atteindre le nombre idéal",
        }),
        Object.freeze({
          id: "guided-finish",
          title: "Revenir au repère de départ",
          instruction:
            "Approchez le pointeur du cercle Départ et relâchez. Le dernier geste s’aimante et termine automatiquement le contour.",
          key: "Fin",
          gesture: "Fermer dans la zone magnétique",
        }),
      ]),
    }),
  });

  global.BezierPenCatalog = Object.freeze({
    PEN_PROFILES,
    PEN_PROFILE_IDS,
    MIRROR_MODE_IDS,
    AFFINITY_NODE_KINDS,
    AFFINITY_KIND_IDS,
    GUIDED,
    VISUAL_GUIDES,
    HINT_LEVELS,
    PRACTICE_SEQUENCES,
  });
})(window);
