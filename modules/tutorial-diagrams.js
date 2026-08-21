(function exposeBezierTutorialDiagrams(global) {
  "use strict";

  const diagrams = Object.freeze({
    figma: `<svg viewBox="0 0 360 220" role="img" aria-label="Réseau Figma fermé sur un nœud intérieur"><path class="tutorial-path-muted" d="M38 164 C84 112 112 112 156 124"></path><path class="tutorial-path" d="M156 124 C207 50 292 72 306 134 C274 180 206 190 156 124 Z"></path><g class="tutorial-handles"><path d="M156 124 190 76M156 124 114 157"></path><circle cx="190" cy="76" r="5"></circle><circle cx="114" cy="157" r="5"></circle></g><g class="tutorial-nodes"><circle cx="38" cy="164" r="6"></circle><circle class="is-focus" cx="156" cy="124" r="8"></circle><circle cx="306" cy="134" r="6"></circle></g><text x="145" y="206">fermeture sur un nœud existant</text></svg>`,
    illustrator: `<svg viewBox="0 0 360 220" role="img" aria-label="Chemin Illustrator fermé sur son premier nœud"><path class="tutorial-path" d="M72 158 C52 82 126 36 184 88 C246 22 320 92 280 160 C218 194 128 194 72 158 Z"></path><g class="tutorial-handles"><path d="M72 158 42 112M72 158 118 184"></path><circle cx="42" cy="112" r="5"></circle><circle cx="118" cy="184" r="5"></circle></g><g class="tutorial-nodes"><circle class="is-focus" cx="72" cy="158" r="8"></circle><circle cx="184" cy="88" r="6"></circle><circle cx="280" cy="160" r="6"></circle></g><path class="tutorial-gesture" d="M28 84c24 6 39 24 43 53"></path><text x="19" y="67">clic ou glisser</text></svg>`,
    affinity: `<svg viewBox="0 0 360 220" role="img" aria-label="Courbe Affinity avec Sharp, Smooth et Smart"><path class="tutorial-path" d="M64 168 C48 96 118 40 176 92 C238 28 318 88 286 158 C228 196 122 204 64 168 Z"></path><g class="tutorial-handles"><path d="M176 92 214 48M176 92 138 136"></path><circle cx="214" cy="48" r="5"></circle><circle cx="138" cy="136" r="5"></circle></g><g class="tutorial-nodes"><circle cx="64" cy="168" r="6"></circle><circle class="is-focus" cx="176" cy="92" r="8"></circle><circle cx="286" cy="158" r="6"></circle></g><text x="28" y="208">Sharp</text><text x="156" y="208">Smooth / Smart</text></svg>`,
    "bezier-game": `<svg viewBox="0 0 360 220" role="img" aria-label="Parcours guidé du Bézier Game"><circle class="tutorial-target-ring" cx="70" cy="160" r="24"></circle><circle class="tutorial-target-ring is-end" cx="288" cy="74" r="24"></circle><path class="tutorial-path-muted" d="M70 160 C110 48 218 190 288 74"></path><path class="tutorial-path" d="M70 160 C112 52 220 186 288 74"></path><g class="tutorial-handles"><path d="M70 160 94 96M288 74 260 126"></path><circle cx="94" cy="96" r="5"></circle><circle cx="260" cy="126" r="5"></circle></g><g class="tutorial-nodes"><circle class="is-focus" cx="70" cy="160" r="8"></circle><circle class="is-success" cx="288" cy="74" r="8"></circle></g><text x="43" y="205">Départ</text><text x="272" y="35">Fin</text></svg>`,
  });

  global.BezierTutorialDiagrams = Object.freeze({
    markup(profileId) {
      return diagrams[profileId] || diagrams["bezier-game"];
    },
  });
})(window);
