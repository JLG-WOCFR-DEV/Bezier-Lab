(function attachBezierBrief(global) {
  "use strict";

  let dialog = null;
  let returnFocus = null;

  function figureCubic() {
    return `
      <figure class="brief-figure">
        <svg aria-hidden="true" viewBox="0 0 320 140">
          <path d="M28 112 C 28 28, 292 28, 292 112" fill="none" stroke="var(--path)" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M28 112 L 28 28 M292 112 L 292 28" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 4"/>
          <circle cx="28" cy="112" r="5" fill="var(--stage)" stroke="var(--path)" stroke-width="1.8"/>
          <circle cx="292" cy="112" r="5" fill="var(--stage)" stroke="var(--path)" stroke-width="1.8"/>
          <circle cx="28" cy="28" r="4" fill="var(--help)" stroke="var(--stage)" stroke-width="1.2"/>
          <circle cx="292" cy="28" r="4" fill="var(--help)" stroke="var(--stage)" stroke-width="1.2"/>
          <text x="28" y="132" fill="var(--ink-soft)" font-size="11" text-anchor="middle">ancre</text>
          <text x="292" y="132" fill="var(--ink-soft)" font-size="11" text-anchor="middle">ancre</text>
          <text x="40" y="22" fill="var(--help)" font-size="11">poignée</text>
          <text x="248" y="22" fill="var(--help)" font-size="11">poignée</text>
        </svg>
        <figcaption>La courbe passe par les ancres. Les poignées attirent sans être traversées.</figcaption>
      </figure>`;
  }

  function figurePen() {
    return `
      <figure class="brief-figure">
        <svg aria-hidden="true" viewBox="0 0 320 120">
          <path d="M24 88 L 96 88 L 168 32" fill="none" stroke="var(--path)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="24" cy="88" r="4.5" fill="var(--stage)" stroke="var(--path)" stroke-width="1.6"/>
          <circle cx="96" cy="88" r="4.5" fill="var(--stage)" stroke="var(--path)" stroke-width="1.6"/>
          <circle cx="168" cy="32" r="4.5" fill="var(--path)" stroke="var(--stage)" stroke-width="1.4"/>
          <path d="M168 32 C 210 32, 248 70, 296 88" fill="none" stroke="var(--path)" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M168 32 L 210 32 M296 88 L 248 70" fill="none" stroke="var(--muted)" stroke-width="1.1"/>
          <circle cx="210" cy="32" r="3.5" fill="var(--help)"/>
          <circle cx="248" cy="70" r="3.5" fill="var(--help)"/>
          <circle cx="296" cy="88" r="4.5" fill="var(--stage)" stroke="var(--path)" stroke-width="1.6"/>
          <text x="60" y="112" fill="var(--ink-soft)" font-size="11" text-anchor="middle">clic : angle</text>
          <text x="232" y="112" fill="var(--ink-soft)" font-size="11" text-anchor="middle">clic-glisser : courbe</text>
        </svg>
        <figcaption>Un clic pose un coin. Un clic maintenu puis glissé crée les deux poignées.</figcaption>
      </figure>`;
  }

  function ensureDialog() {
    if (dialog?.isConnected) return dialog;
    const template = document.createElement("template");
    template.innerHTML = `
      <dialog aria-describedby="brief-intro" aria-labelledby="brief-title" class="modal" id="brief-dialog">
        <form class="modal-card brief-card" method="dialog">
          <button aria-label="Fermer le résumé" class="modal-close icon-button" value="close">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
          </button>
          <span class="brief-kicker">Lecture 15 à 20 minutes</span>
          <h2 id="brief-title" tabindex="-1">Courbes de Bézier et outil Plume</h2>
          <p class="modal-intro" id="brief-intro">Ce texte est le mode court du labo. Il explique ce qu’est une courbe de Bézier, comment la Plume la construit, et ce qui change d’un logiciel à l’autre. Ensuite, on trace.</p>
          <div class="brief-body">
            <section>
              <h3>1. Pourquoi on n’enregistre pas des pixels</h3>
              <p>Une photo ou un tampon de pinceau mémorise une grille de pixels. Agrandir l’image agrandit aussi les carrés : le contour devient flou. Une forme vectorielle mémorise autre chose : <strong>quelques points</strong> et une <strong>règle de calcul</strong>. Quand on zoome, on recalcule la même règle à une autre échelle. Le trait reste net, que l’affiche fasse dix centimètres ou trois mètres.</p>
              <p>La règle la plus courante dans Illustrator, Photoshop, Figma, Affinity et The Bézier Game s’appelle une <strong>courbe de Bézier cubique</strong>. « Cubique » veut dire qu’il faut quatre points pour un segment : deux <strong>ancres</strong> (le dessin passe par elles) et deux <strong>points de contrôle</strong> (le dessin ne passe en général pas par eux). À l’écran, ces contrôles deviennent des <strong>poignées</strong> reliées à l’ancre par un trait fin.</p>
              <p>On parcourt la courbe avec un paramètre appelé <em>t</em>, qui va de 0 au départ à 1 à l’arrivée. Ce n’est pas une distance en millimètres : avancer <em>t</em> d’un dixième n’avance pas forcément d’un dixième de la longueur visible. Une poignée longue accélère le parcours près de son ancre ; une poignée courte le ralentit. C’est pour cela qu’allonger une poignée « tire » visuellement la courbe plus loin, et qu’un couple de poignées mal équilibré donne un ventre d’un côté et une platitude de l’autre.</p>
              <p>Il existe une manière de voir le calcul sans ouvrir une formule. On relie les quatre points par des segments, on prend le point à <em>t</em> sur chaque segment, on relie ces nouveaux points, on recommence. Au bout de trois vagues, il ne reste qu’un point : il est sur la courbe. C’est l’idée de De Casteljau. Vous n’avez pas à le refaire à la main, mais cela explique pourquoi bouger un contrôle au milieu déforme tout le ventre, alors que bouger une ancre déplace surtout le voisinage de cette ancre.</p>
              <p>Entre deux ancres, Illustrator, Photoshop et SVG parlent d’un <strong>segment</strong>. Une lettre « S », un canard ou une voiture sont des chaînes de segments. Fermer la chaîne (revenir au premier point) crée une silhouette que l’on pourra remplir plus tard. Un chemin ouvert reste un trait : un trombone, un ruban, une virgule.</p>
            </section>
            <section>
              <h3>2. Ancres, poignées, tension</h3>
              ${figureCubic()}
              <p>Retenez trois faits, ils suffisent pour dessiner :</p>
              <ul>
                <li>L’ancre est un point de la silhouette. Si vous déplacez l’ancre, tout le morceau de courbe qui y tient se déplace avec elle.</li>
                <li>La poignée donne la <strong>direction</strong> de départ ou d’arrivée. Une poignée horizontale produit une arrivée horizontale. Une poignée vers le haut fait « décoller » la courbe.</li>
                <li>La <strong>longueur</strong> de la poignée règle la tension. Trop courte : la courbe cale trop tôt. Trop longue : elle déborde de la cible, comme une corde trop lâche.</li>
              </ul>
              <p>Quand les deux poignées d’un nœud restent alignées, le raccord est <strong>lisse</strong> : aucune cassure de direction. Quand elles ne le sont plus, vous avez un <strong>coin</strong>. Le cœur, le bec d’un canard ou le pli d’un ruban demandent souvent un coin après une courbe : on casse alors le miroir avec Alt / Option.</p>
              <p>Une droite n’est pas une autre famille magique : c’est une cubique dont les poignées sont rentrées dans l’ancre, ou un segment sans poignées. Un clic sans glisser pose exactement cela.</p>
            </section>
            <section>
              <h3>3. Où poser un nœud — et où ne pas en poser</h3>
              <p>Le réflexe débutant est de cliquer partout le long du contour, comme on suivrait une ligne au crayon. En vectoriel, c’est l’inverse d’un bon tracé. Un nœud n’est utile que lorsque la silhouette <strong>change de rôle</strong> : un angle, un sommet, une inflexion, le début d’une bosse, la fin d’un arrondi régulier.</p>
              <p>Exemples concrets, ceux du jeu :</p>
              <ul>
                <li>Un angle droit ou un toit à 45° : nœud sur le coin, clic sans glisser, Maj pour verrouiller la pente.</li>
                <li>Un cercle : en théorie quatre nœuds, aux extrêmes haut, bas, gauche, droite, avec des poignées horizontales ou verticales de même famille de longueur. Cinq nœuds « pour plus de précision » cassent souvent le rythme.</li>
                <li>Un cœur : deux nœuds peuvent suffire si les poignées portent tout l’arrondi. Ajouter un nœud au creux n’est utile que s’il change vraiment la tangente.</li>
              </ul>
              <p>The Bézier Game compte les nœuds. Un tracé juste mais trop découpé perd des points d’économie. Le même principe vaut dans un logiciel pro : moins de nœuds, plus le dessin reste éditable six mois plus tard. Si vous hésitez entre deux emplacements, choisissez le changement de direction le plus franc, pas le milieu « par sécurité ».</p>
              <p>Les poignées d’un cercle, vues de loin, ont à peu près la même longueur et restent horizontales ou verticales. Si une poignée part en diagonale, le cercle devient un haricot. Sur une maison, les murs sont des clics d’angle ; seules les pentes du toit demandent Maj. Mélanger les deux — glisser sur un mur — invente un bombé que la cible n’a pas.</p>
            </section>
            <section>
              <h3>4. La Plume, geste par geste</h3>
              <p>La Plume ne peint pas. Elle <strong>pose des nœuds</strong> et, si vous glissez, elle crée les poignées en même temps. Le curseur ressemble à un bec, pas à une flèche : c’est volontaire, pour ne pas le confondre avec l’outil de sélection.</p>
              ${figurePen()}
              <p><strong>Clic.</strong> Un nœud d’angle. Relâchez sans bouger. Le prochain segment partira en ligne droite jusqu’au clic suivant.</p>
              <p><strong>Clic-glisser.</strong> Enfoncez, déplacez, relâchez. La direction du glisser devient l’axe des poignées. Plus vous tirez, plus la courbe sera tendue. Dans la plupart des logiciels, la poignée opposée se crée en miroir : c’est le raccord lisse par défaut.</p>
              <p><strong>Maj pendant le glisser.</strong> La poignée saute de 45 en 45 degrés. Toit, axe, verticale d’une jambe, horizontale d’un chapeau : Maj évite le « presque droit » qui se voit tout de suite.</p>
              <p><strong>Alt / Option.</strong> Maintenu en déplaçant une poignée, il casse le miroir. Une poignée continue la courbe qui arrive, l’autre part ailleurs. C’est le geste du cœur, d’une virgule, d’une feuille dont le bord rentre puis ressort.</p>
              <p><strong>Annuler.</strong> Cmd + Z sur Mac, Ctrl + Z ailleurs. Le nœud disparaît. Cmd + Maj + Z le rétablit. Si vous avez posé un nœud au mauvais endroit, n’essayez pas de « rattraper » avec trois nœuds de plus : annulez.</p>
              <p>Le trait en pointillés entre le dernier nœud et le pointeur n’est pas encore le dessin. C’est un <strong>aperçu</strong>. Tant que vous n’avez pas cliqué, rien n’est enregistré. Survoler le premier nœud aimante souvent l’aperçu pour signaler une fermeture possible.</p>
              <p>Après la pose, la <strong>sélection directe</strong> (raccourci A dans Illustrator, Photoshop et Affinity ; Entrée ou double-clic pour modifier un tracé dans Figma ; V ici) sert à corriger un nœud déjà là. Dans The Bézier Game et dans le mode correspondant ici, cette correction se fait surtout par Annuler : le jeu d’origine n’offre pas de déplacement libre une fois le point posé. Si un nœud est faux, Cmd + Z, puis recliquez. C’est plus rapide que d’empiler des rustines.</p>
              <p>Ctrl ou Cmd enfoncé pendant un glisser, dans Illustrator, permet des poignées colinéaires mais de longueurs différentes : l’axe reste, une seule poignée s’allonge. Affinity propose Sharp, Smooth et Smart sur le nœud choisi, après coup. Pour la séance courte, Alt suffit : c’est le geste commun aux quatre outils.</p>
            </section>
            <section>
              <h3>5. Fermer, laisser ouvert, changer d’outil</h3>
              <p>Créer un nœud est presque identique partout. <strong>Terminer</strong> le chemin, non. C’est la source n°1 de confusion en salle : on appuie sur Entrée alors que le logiciel attend Échap, ou l’inverse.</p>
              <div class="brief-table-wrap">
                <table class="brief-table">
                  <thead>
                    <tr><th>Logiciel</th><th>Fermer une boucle</th><th>Laisser le chemin ouvert</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Illustrator</td><td>clic ou glisser sur le <em>premier</em> nœud</td><td>Ctrl/Cmd-clic hors du chemin ; Échap quand l’aperçu est visible</td></tr>
                    <tr><td>Photoshop</td><td>même logique qu’Illustrator : retour au premier point</td><td>même famille de sorties ; la Plume y dessine un chemin, pas un calque pixel</td></tr>
                    <tr><td>Figma</td><td>clic sur n’importe quel nœud déjà posé, pas seulement le premier</td><td>Échap : la branche reste, on peut la reprendre par une extrémité</td></tr>
                    <tr><td>Affinity</td><td>clic ou glisser sur le premier nœud</td><td>Échap ou Ctrl/Cmd-clic</td></tr>
                    <tr><td>The Bézier Game</td><td>revenir dans le repère Départ</td><td>atteindre le repère Fin, puis Entrée</td></tr>
                  </tbody>
                </table>
              </div>
              <p>Photoshop n’a pas sa propre icône dans ce labo : sa Plume est celle d’Illustrator (chemin du premier au dernier nœud). Choisissez <strong>Mode Illustrator</strong> en haut à gauche pour ce comportement. Figma, lui, pense en réseau : on peut fermer au milieu d’une branche. Affinity ajoute Sharp / Smooth / Smart une fois le nœud posé ; le geste de création reste clic ou clic-glisser.</p>
              <p>The Bézier Game impose un départ et parfois une fin. Ce n’est pas une limitation pédagogique gratuite : beaucoup d’exercices de logo commencent aussi par un point obligatoire (un coin, un alignement, une borne).</p>
            </section>
            <section>
              <h3>6. Pièges des quinze premières minutes</h3>
              <p>Ces erreurs reviennent dans presque chaque groupe. Les nommer maintenant évite de les découvrir sur le Cœur, trop tard.</p>
              <ul>
                <li><strong>Cliquer sur le trait, pas sur le changement.</strong> Le milieu d’un mur droit n’a pas besoin de nœud. Le nœud sert au coin, au sommet, à l’inflexion. Si le segment reste une droite, un clic au milieu ajoute du bruit, pas du contrôle.</li>
                <li><strong>Glisser « un peu ».</strong> Un micro-glisser crée des poignées trop courtes : la courbe cale, on ajoute un nœud, puis un autre. Mieux vaut un glisser franc, puis Cmd + Z si c’est trop. La longueur se juge à l’œil contre la cible, pas à la peur de trop tirer.</li>
                <li><strong>Confondre mode et parcours.</strong> Les quatre icônes en haut changent la Plume (Illustrator / Photoshop, Figma, Affinity, jeu). Le menu Parcours change la liste d’exercices. Pour cette séance, Plume = plume orange, parcours = Bézier Game.</li>
                <li><strong>Fermer l’Angle.</strong> Revenir au départ sur le premier exercice fabrique un triangle. L’Angle est un chemin ouvert : deux segments, puis Entrée.</li>
                <li><strong>Corriger au lieu d’annuler.</strong> Dans The Bézier Game, un nœud posé ne se déplace pas comme dans Illustrator. Cmd + Z, puis recliquer, est plus rapide qu’empiler des rustines.</li>
              </ul>
              <p>Photoshop : pas d’icône séparée ici. Sa Plume pose et ferme comme Illustrator (chemin du premier au dernier nœud, pas un calque de pixels). Si vos étudiants ouvrent Photoshop demain, le mode Illustrator de ce labo est le bon simulateur. Figma restera différent sur la fermeture : n’importe quel nœud déjà posé peut boucler.</p>
              <p>Un dernier mot sur le vocabulaire, pour que la salle parle la même langue. <strong>Ancre</strong> et <strong>nœud</strong> désignent le point sur le dessin. <strong>Poignée</strong> et <strong>point de contrôle</strong> désignent ce que l’on tire. <strong>Segment</strong> est le morceau entre deux ancres. <strong>Chemin</strong> est la chaîne complète. <strong>Silhouette</strong> est un chemin fermé que l’on pourra remplir. Personne n’a besoin d’une formule pour tracer ; ces cinq mots suffisent à se corriger à voix haute.</p>
            </section>
            <section>
              <h3>7. Ce que vous allez faire dans les vingt minutes suivantes</h3>
              <p>Fermez ce texte. Le parcours par défaut est The Bézier Game, avec une icône de <strong>plume</strong> en haut. Cliquez dans le cercle Départ — pas à côté. Les quatre premiers niveaux durent peu :</p>
              <ul>
                <li><strong>Angle</strong> : deux segments, trois clics, chemin ouvert, Entrée pour valider.</li>
                <li><strong>Maison</strong> : coins et Maj pour les pentes à 45°.</li>
                <li><strong>Cercle</strong> : clic-glisser, poignées liées, quatre nœuds.</li>
                <li><strong>Cœur</strong> : peu de nœuds, Alt pour casser une poignée.</li>
              </ul>
              <p>La bande grise est la cible, épaisse comme sur le site original. Votre trait est plus fin. Restez dedans. Le compteur indique les nœuds encore disponibles, pas l’idéal : l’idéal s’affiche après la validation.</p>
              <p>Les quatre pictogrammes à gauche (Illustrator, Figma, Affinity, plume) changent le <strong>comportement de l’outil</strong>, pas la liste des exercices. Le menu Parcours, lui, bascule entre Bézier Game et Bézier Academy. Si vous n’avez qu’une séance courte, restez sur Bézier Game et ce résumé. Le bouton livre et le cours complet existent pour plus tard.</p>
              <p>Si un zoom cache un coin : maintenez <strong>Espace</strong> et glissez. La vue se déplace, les nœuds non. Relâchez Espace pour retrouver la Plume. Annuler reste Cmd + Z, pas la gomme.</p>
              <p>Erreur fréquente à éviter tout de suite : recliquer le départ sur l’Angle. Ici le chemin doit rester ouvert ; le fermer en triangle n’est pas l’exercice. Autre erreur : poser un nœud au milieu d’un côté droit « pour plus de contrôle ». Annulez et continuez jusqu’au vrai coin.</p>
              <p>Si du temps reste après le cœur : un défi (voiture, trombone, canard) montre que le nombre de nœuds « disponibles » est un plafond, pas une obligation de tout dépenser. L’idéal est plus serré. Lisez le tiroir de score, puis réessayez le même dessin en enlevant un nœud. C’est le vrai apprentissage, plus qu’enchaîner dix silhouettes.</p>
              <p>Vous pouvez relire ce résumé plus tard : bouton R à côté du point d’interrogation, ou touche R hors d’un champ de texte. Le point d’interrogation ouvre la comparaison détaillée des quatre Plumes ; ce n’est pas le même document. Pour une heure de cours, le résumé puis les quatre tutoriels suffisent. Le reste de l’app attend la séance suivante.</p>
              <p>Dernier cadrage, pour ne pas se noyer dans l’interface. La scène est le sujet ; les panneaux Niveaux et Propriétés soutiennent le geste, ils ne le remplacent pas. Si trop d’outils apparaissent, le bouton Outils (F) les range. Le thème clair aide au vidéo-projecteur. Aucun compte n’est créé : la progression reste dans ce navigateur, sur cette machine.</p>
              <p>Vous savez maintenant ce qu’est une cubique, à quoi servent ancres et poignées, comment clic et clic-glisser diffèrent, et comment chaque logiciel termine un chemin. Le reste s’apprend la main sur la souris. Fermez, visez le cercle Départ, et posez le premier nœud.</p>
            </section>
          </div>
          <div class="brief-actions">
            <button class="button button-primary" value="close">Fermer et tracer</button>
          </div>
        </form>
      </dialog>`;
    dialog = template.content.firstElementChild;
    if (!(dialog instanceof HTMLDialogElement)) throw new Error("Le dialogue résumé n’a pas pu être créé.");
    dialog.addEventListener("close", () => {
      // Le navigateur restitue généralement le focus avant cet événement.
      // Ne pas le reprendre si l’utilisateur a déjà choisi un autre contrôle.
      const focused = document.activeElement;
      if (returnFocus?.isConnected && (focused === document.body || dialog.contains(focused)))
        returnFocus.focus({ preventScroll: true });
    });
    document.body.appendChild(dialog);
    return dialog;
  }

  function open() {
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const current = ensureDialog();
    if (!current.open) current.showModal();
    current.querySelector("#brief-title")?.focus({ preventScroll: true });
  }

  function close() {
    if (dialog?.open) dialog.close();
  }

  global.BezierBrief = Object.freeze({ open, close });
})(window);
