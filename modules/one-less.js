(function attachBezierOneLess(global) {
  "use strict";

  // « Un point de moins » : après une réussite sans aide, la même forme avec un nœud de moins.
  // Chaque niveau liste ses solutions plus courtes, du par − 1 vers le minimum, un tracé par contour ;
  // une chaîne vide garde le contour du niveau. Un niveau absent est déjà au minimum.
  // Table produite par scripts/build-one-less.mjs : à régénérer quand une silhouette change.
  // <solutions>
  // oxfmt-ignore
  const SOLUTIONS = {
    "cercle-equilibre": [["M500 160C642 160 734 311 669 437C600 571 409 575 335 444C263 317 355 160 500 160Z"],["M500 160C750 160 750 540 500 540C250 540 250 160 500 160Z"]],
    "coeur-debutant": [["M652 148C356 188 356 512 652 552C558 606 446 607 355 544C89 359 365 -17 652 148Z"]],
    "bulle-initiation": [["M500 150C608 150 787 187 787 326C787 473 606 504 493 504L355 596L385 490C124 439 153 150 500 150Z"],["M500 150C862 150 884 465 565 500C467 511 516 489 433 544C331 612 346 628 385 490C124 439 153 150 500 150Z"]],
    "goutte-asymetrique": [["M646 89C558 296 767 383 646 533C526 681 255 589 315 398C350 287 556 223 646 89Z"]],
    "ruban-mouvement": [["M110 535C332 535 341 325 471 197C611 59 804 132 826 325C800 298 768 276 731 266C550 221 483 535 890 535"],["M110 535C332 535 341 325 471 197C611 59 804 132 826 325C607 98 402 535 890 535"]],
    "nuage-trois-lobes": [["M465 120C600 106 763 207 796 338C816 416 602 409 561 410C565 468 581 519 621 562C584 608 428 616 382 579C404 530 423 478 422 423C15 502 266 141 465 120Z"]],
    "anneau-double": [["","M500 235C586 235 642 326 602 403C560 484 445 486 400 407C356 330 412 235 500 235Z"],["M500 120C672 120 784 303 704 456C620 617 390 622 300 464C213 310 324 120 500 120Z","M500 235C586 235 642 326 602 403C560 484 445 486 400 407C356 330 412 235 500 235Z"],["M500 120C672 120 784 303 704 456C620 617 390 622 300 464C213 310 324 120 500 120Z","M500 235C651 235 651 465 500 465C349 465 349 235 500 235Z"],["M500 120C803 120 803 580 500 580C197 580 197 120 500 120Z","M500 235C651 235 651 465 500 465C349 465 349 235 500 235Z"]],
    "coupe-retro": [["M312 138L547 115C535 170 524 232 544 287C610 464 845 387 860 494C869 558 794 560 750 560C650 560 573 519 475 526L462 610L278 610L284 455C288 333 341 271 312 138Z"],["M312 138L547 115C463 501 842 364 860 494C864 520 850 543 826 552C726 587 584 518 475 526L462 610L280 610C276 610 283 481 283 468C288 341 341 267 312 138Z"],["M312 138L547 115C459 515 878 357 860 507C845 639 482 484 474 533L462 610L280 610C276 610 283 481 283 468C288 341 341 267 312 138Z"],["M312 138L547 115C459 515 878 357 860 507C845 639 482 484 474 533C459 630 483 610 390 610C245 610 277 642 283 485C288 356 339 262 312 138Z"]],
    "coeur-cuspide": [["M425 67C952 351 635 725 383 589C338 564 304 525 290 475C253 345 366 291 363 201C415 238 417 299 433 354C527 266 507 156 425 67Z"],["M425 67C1002 378 565 776 338 556C196 417 366 292 363 201C415 238 417 299 433 354C527 266 507 156 425 67Z"]],
    "trombone-academy": [["M392 220C291 220 291 92 374 76C423 67 464 103 464 153L464 434C470 532 530 612 635 604C777 592 781 402 768 298L676 410"],["M392 220C283 220 294 75 389 75C485 75 464 196 464 260C464 379 435 588 606 603C773 618 783 415 768 298L676 410"],["M392 220C254 220 323 19 430 87C532 153 365 537 576 598C762 651 784 424 768 298L676 410"]],
    "fusee": [["","M500 234C542 234 570 280 549 317C529 354 476 356 453 321C429 284 456 234 500 234Z"],["","M500 234C574 234 574 346 500 346C426 346 426 234 500 234Z"],["M500 64C578 154 596 260 596 376L735 515C715 511 599 477 594 490C558 585 585 575 507 575C413 575 444 591 405 488C402 480 281 511 265 515L403 377C403 377 396 184 500 64Z","M500 234C574 234 574 346 500 346C426 346 426 234 500 234Z"]],
    "cygne-col-de-cygne": [["M791 237L765 298C716 279 651 242 604 282C578 317 681 346 657 442C600 672 274 706 245 520C224 376 427 343 426 475C399 438 342 460 344 501C347 590 521 561 497 431C474 303 342 299 389 158L345 64L455 76C556 22 653 68 672 180C688 203 763 227 791 237Z"],["M791 237L765 298C716 279 651 242 604 282C578 317 681 346 657 442C600 672 274 706 245 520C224 376 427 343 426 475C399 438 342 460 344 501C347 614 630 537 424 306C339 211 399 180 386 152C333 37 314 61 455 76C556 22 653 68 672 180C688 203 763 227 791 237Z"],["M791 237C758 314 781 303 713 277C660 258 556 254 624 333C776 507 397 766 267 575C157 414 427 312 426 475C404 445 359 452 346 485C316 565 480 588 498 470C520 329 338 312 389 158C333 37 317 61 438 74C485 79 552 12 629 92C720 185 593 164 791 237Z"]],
    "trefle-contour": [["M500 100C581 100 572 212 562 265C744 164 791 311 689 359C576 413 583 337 651 442C714 540 620 606 550 532C464 441 538 425 459 522C384 614 285 541 349 442C417 337 424 413 311 359C209 311 256 164 438 265C428 212 419 100 500 100Z"],["M500 100C581 100 572 212 562 265C744 164 791 311 689 359C576 413 583 337 651 442C722 553 589 645 500 455C411 645 278 553 349 442C417 337 424 413 311 359C209 311 256 164 438 265C428 212 419 100 500 100Z"]],
    "cadenas-double-ajour": [["M294 595L294 317C372 317 355 334 355 256C355 163 412 97 507 101C604 105 645 174 645 264C645 333 630 317 706 317L706 594C706 596 334 595 294 595Z","",""],["M294 595L294 317C372 317 355 334 355 256C355 47 645 51 645 253C645 334 628 317 706 317L706 594C706 596 334 595 294 595Z","",""],["M294 595L294 317C372 317 355 334 355 256C355 47 645 51 645 253C645 334 628 317 706 317L706 594C706 596 334 595 294 595Z","M412 306C412 242 401 167 489 158C617 145 587 306 586 306L412 306Z",""],["M294 595L294 317C372 317 355 334 355 256C355 47 645 51 645 253C645 334 628 317 706 317L706 594C706 596 334 595 294 595Z","M412 306C412 242 401 167 489 158C617 145 587 306 586 306L412 306Z","M470 440C340 310 660 310 530 440C560 543 576 525 497 525C424 525 441 540 470 440Z"]],
    "poire-verger": [["M545 105C642 105 593 239 651 311C704 376 749 460 692 538C624 631 288 637 270 485C256 368 371 333 427 255C466 200 453 105 545 105Z"],["M545 105C642 105 593 239 651 311C922 643 315 678 272 498C246 390 349 341 410 276C470 211 448 105 545 105Z"]],
    "fantome": [["M278 328C278 18 722 18 722 328L722 595C672 481 617 469 574 595C530 475 470 475 426 595C377 472 331 478 278 595L278 328Z"]],
    "cygne-lac": [["M873 216L751 196C618 158 651 318 716 387C839 516 657 577 549 581C365 587 208 538 122 365C261 471 353 293 529 399C608 447 663 448 606 348C481 127 726 5 786 136C800 167 846 195 873 216Z"],["M873 216C830 209 699 171 670 212C612 294 745 400 754 453C782 603 279 681 122 365C237 453 321 346 444 366C500 375 700 514 606 348C483 131 715 15 779 121C814 181 815 171 873 216Z"]],
    "chat-assis": [["M313 84L402 152C438 141 486 139 522 152C620 58 598 52 594 175C592 252 603 293 529 341C601 376 694 466 650 552C643 564 722 558 752 518C816 432 719 371 741 338C792 259 940 537 727 612C664 634 396 624 318 624C275 624 293 569 354 558L365 342C283 292 307 167 313 84Z"],["M313 84C340 105 383 156 417 148C559 117 464 208 597 80C594 180 617 283 529 341C601 376 694 466 650 552C643 565 711 553 731 538C831 468 721 368 741 338C787 266 918 488 770 590C691 644 427 624 329 624C261 624 304 567 354 558L365 342C283 292 307 167 313 84Z"]],
    "bg-circle": [["M0 110C0 26.2 92.7 -28.3 165.8 15.5C238.7 59.2 237.6 163.3 164 205.5C90.9 247.5 0 192.9 0 110Z"]],
    "bg-airplane": [["M152 0C106 14 110 1 148 48C200 111 205 93 139 114C84 132 106 132 50 103C15 86 22 80 0 98C35 139 61 193 124 175L459 62C492 51 538 9 478 8C445 7 345 46 308 58C300 61 172 8 152 0Z"]],
    "bg-tool": [["M53 2C128.1 -7.2 184.3 38.8 157 115C147.4 142 304.3 207.8 270.8 261.7C223.8 337.4 143.3 159.4 117 162C25.2 179.2 0.9 145 0 55L54.4 108.4C66.6 120.4 105.2 85.9 110 60C104.9 54.9 52 2 53 2Z"]],
    "bg-duck": [["M400 59C303 59 337 0 285 0C200 0 234 116 256 162C178 86 81 121 0 173L57 256L335 256C335 211 327 178 307 139C270 67 286 121 329 82C342 70 383 92 400 59Z"]],
    "suite-tasse": [["M255 220L635 220L635 285C805 275 800 465 618 455C585 630 330 613 269 465C247 410 255 282 255 220Z",""]],
    "suite-lettre-s": [["M665 175C612 102 491 95 414 123C356 145 303 225 355 271C437 343 770 373 651 530C590 611 387 617 325 520"],["M665 175C591 74 335 80 335 235C335 322 655 353 674 446C704 596 406 647 325 520"]],
    "suite-plume": [["","M500 315C533 315 552 352 532 379C516 400 484 400 468 379C448 352 467 315 500 315Z"],["","M500 315C553 315 553 395 500 395C447 395 447 315 500 315Z"],["M500 95C552 187 649 246 685 355C652 393 602 481 602 534C602 613 620 595 535 595C309 595 443 620 382 471C366 431 343 387 315 355C351 246 448 187 500 95Z","M500 315C553 315 553 395 500 395C447 395 447 315 500 315Z"]],
    "suite-guitare": [["","M500 256C540 256 567 299 548 335C530 370 480 374 456 342C430 306 456 256 500 256Z"],["","M500 256C571 256 571 364 500 364C429 364 429 256 500 256Z"],["M500 125C586 125 645 158 645 250C645 302 600 311 593 338C579 388 748 413 696 525C645 633 360 633 306 528C269 457 323 420 375 384C460 323 355 325 355 250C355 158 414 125 500 125Z","M500 256C571 256 571 364 500 364C429 364 429 256 500 256Z"],["M500 125C586 125 645 158 645 250C645 302 600 311 593 338C579 388 748 413 696 525C644 634 346 635 302 518C255 394 462 387 393 318C303 228 377 125 500 125Z","M500 256C571 256 571 364 500 364C429 364 429 256 500 256Z"]],
    "suite-appareil": [["","M500 285C581 285 632 373 591 443C550 512 450 512 409 443C368 373 419 285 500 285Z"],["","M500 285C638 285 638 495 500 495C362 495 362 285 500 285Z"],["M375 215C427 136 397 155 497 155C602 155 572 135 625 215L756 215C820 215 815 533 768 563C758 569 300 565 243 565C181 565 187 267 226 222C239 207 350 215 375 215Z","M500 285C638 285 638 495 500 495C362 495 362 285 500 285Z"]],
    "suite-colibri": [["M855 235C637 294 735 248 634 425C582 514 425 543 330 560C370 513 401 471 435 420C322 389 232 267 170 175C266 180 391 194 472 249C527 285 502 301 536 251C573 198 654 146 706 216C718 232 829 233 855 235Z"]],
    "suite-croissant-lune": [["M640 122C149 13 149 687 640 578C528 551 446 517 441 393C433 220 459 165 640 122Z"]],
  };
  // </solutions>

  function parse(data, closed) {
    const points = [];
    for (const [, command, values] of data.matchAll(/([MLC])([^MLCZ]*)/g)) {
      const n = values.trim().split(/\s+/).map(Number);
      const [x, y] = n.slice(-2);
      const last = points.at(-1);
      if (command === "C") last.out = { x: n[0], y: n[1] };
      points.push({ x, y, in: command === "C" ? { x: n[2], y: n[3] } : { x, y }, out: { x, y }, linked: false });
    }
    // Le dernier tronçon d’un contour fermé revient sur le départ : sa poignée d’arrivée est celle du départ.
    if (closed) points[0].in = points.pop().in;
    return { closed, points };
  }

  /** Le niveau rejoué avec `nodes` nœuds, ou null quand la géométrie ne le permet pas. */
  function variant(level, nodes) {
    const par = level.par || level.idealNodes;
    const base = {
      ...level,
      par,
      maxNodes: nodes,
      tutorial: false,
      instruction: `Un point de moins : ${nodes} nœuds au lieu de ${nodes + 1}. Allongez les poignées des nœuds voisins.`,
    };
    // Une leçon guidée montrerait les gestes de l’ancienne solution : le défi se cherche seul.
    if (level.pedagogy) base.pedagogy = { ...level.pedagogy, demoMode: "on-demand", guidedSteps: undefined };
    if (nodes >= par) return base;
    const contours = SOLUTIONS[level.id]?.[par - 1 - nodes];
    if (!contours) return null;
    const closed = level.closed !== false;
    const solution = contours.map((data, index) => (data ? parse(data, closed) : level.solution[index]));
    return { ...base, idealNodes: nodes, solution, demoPoints: undefined };
  }

  const builtIn = (id) =>
    Object.values(global.BEZIER_LEVEL_TRACKS || {})
      .flatMap((track) => track.levels)
      .find((level) => level.id === id);

  /** Le défi à proposer après ce score : une réussite sans aide, et un nœud dont la forme peut se passer. */
  function offer(score) {
    const current = global.BezierLab.getCurrentLevel();
    if (!score?.passed || score.hintUsed || score.nodes < 3) return null;
    return variant(
      builtIn(current.id) || { ...current, idealNodes: current.par || current.idealNodes },
      score.nodes - 1,
    );
  }

  function button(id, before) {
    let element = document.getElementById(id);
    if (!element) {
      element = document.createElement("button");
      element.type = "button";
      element.id = id;
      element.className = "stage-result-link is-invited";
      before.prepend(element);
    }
    return element;
  }

  function syncResult(score) {
    const support = document.querySelector(".stage-result-support");
    if (!support) return;
    const level = global.BezierLab.getCurrentLevel();
    const playing = Boolean(level.par);
    const next = offer(score);
    const leave = button("stage-result-one-less-exit", support);
    leave.hidden = !playing || score.passed;
    leave.textContent = "Revenir au niveau normal";
    leave.onclick = () => global.BezierLab.loadLevel(level.id);
    const start = button("stage-result-one-less", support);
    start.hidden = !next;
    if (next) {
      start.textContent = `Un point de moins : ${next.maxNodes} nœuds`;
      start.title = `Refaire cette forme avec ${next.maxNodes} nœuds au lieu de ${score.nodes}`;
      start.onclick = () => global.BezierLab.loadLevel(level.id, { variant: next });
    }
    if (playing && score.passed) {
      const intro = document.getElementById("stage-result-sheet").classList.contains("is-academy-intro");
      const heading = document.getElementById(intro ? "stage-result-title" : "stage-result-kicker");
      heading.textContent = intro ? "Un point de moins !" : "Un point de moins : réussi";
    }
    // Les premiers exercices gardent leur cadrage au bilan : la proposition agrandit le panneau, le dessin se décale.
    if (next || !leave.hidden) global.requestAnimationFrame(() => global.requestAnimationFrame(clearDrawing));
  }

  function clearDrawing() {
    const sheet = document.getElementById("stage-result-sheet");
    if (sheet.hidden) return;
    const panel = sheet.getBoundingClientRect();
    const drawing = document.getElementById("target-layer").getBoundingClientRect();
    if (panel.bottom > drawing.top && panel.right > drawing.left) global.BezierLab.fit();
  }

  global.BezierOneLess = Object.freeze({ offer, variant, syncResult, solutions: SOLUTIONS });
})(window);
