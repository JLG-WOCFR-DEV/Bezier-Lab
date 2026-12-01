(function attachPenDemoModel(global) {
  "use strict";

  // Pure teaching model: no editor mutation, DOM or timers. A segment becomes
  // committed on pointer-down, then bends as its incoming handle is dragged.
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const xy = ({ x, y }) => ({ x, y });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const same = (a, b) => distance(a, b) < 0.001;
  const reflect = (anchor, handle) => ({ x: 2 * anchor.x - handle.x, y: 2 * anchor.y - handle.y });
  const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

  function segment(a, b) {
    return same(a, a.out) && same(b, b.in)
      ? `L ${b.x} ${b.y}`
      : `C ${a.out.x} ${a.out.y} ${b.in.x} ${b.in.y} ${b.x} ${b.y}`;
  }

  function pathData(paths) {
    return paths
      .filter((path) => path.points.length)
      .map((path) => {
        const points = path.points;
        let d = `M ${points[0].x} ${points[0].y}`;
        for (let index = 1; index < points.length; index += 1) d += ` ${segment(points[index - 1], points[index])}`;
        if (path.closed) d += ` ${segment(points.at(-1), points[0])} Z`;
        return d;
      })
      .join(" ");
  }

  function build(level, { autoFinishOnArrival = level.pedagogy?.autoFinishOnArrival === true } = {}) {
    const phases = [],
      steps = [],
      paths = [];
    let time = 0,
      cursor = xy(level.solution[0].points[0]),
      stepIndex = 0;

    function phase(kind, duration, destination, change = () => {}, extra = {}) {
      const before = copy(paths),
        from = xy(cursor);
      change();
      phases.push({
        kind,
        start: time,
        end: time + duration,
        before,
        after: copy(paths),
        from,
        to: xy(destination),
        stepIndex,
        ...extra,
      });
      time += duration;
      cursor = xy(destination);
    }

    for (const [contourIndex, contour] of level.solution.entries()) {
      const points = contour.points;
      const automaticFinish = !contour.closed && autoFinishOnArrival;
      for (const [pointIndex, anchor] of points.entries()) {
        const start = time;
        const first = pointIndex === 0;
        const usesOut = contour.closed || pointIndex < points.length - 1;
        const incoming = !first && !same(anchor, anchor.in);
        const outgoing = usesOut && !same(anchor, anchor.out);
        const dragTo = first ? anchor.out : incoming ? reflect(anchor, anchor.in) : anchor;
        const independent = !first && usesOut && !same(dragTo, anchor.out);
        const meta = { contourIndex, pointIndex, pressed: false, modifier: "" };
        const constrained = level.pedagogy?.constrainAngles && !incoming && !outgoing;
        phase(first ? "approach" : "move", first ? 520 : 480, anchor, undefined, {
          ...meta,
          modifier: constrained && !first ? "Maj" : "",
          label:
            first && contourIndex
              ? `Nouveau contour ${contourIndex + 1} : aucun trait de liaison.`
              : "Placez la plume sur le prochain point.",
        });
        phase(
          "press",
          240,
          anchor,
          () => {
            if (first) paths.push({ closed: false, finished: false, points: [] });
            paths[contourIndex].points.push({ ...xy(anchor), in: xy(anchor), out: xy(anchor), linked: true });
          },
          {
            ...meta,
            pressed: true,
            modifier: constrained && !first ? "Maj" : "",
            label: incoming || outgoing ? "Appuyez et gardez le bouton enfoncé." : "Cliquez sans glisser.",
          },
        );
        if ((first && outgoing) || incoming) {
          phase(
            "drag",
            850,
            dragTo,
            () => {
              const point = paths[contourIndex].points[pointIndex];
              point.out = xy(dragTo);
              point.in = reflect(anchor, dragTo);
            },
            { ...meta, pressed: true, label: "Tirez : la poignée opposée suit, la courbe se déforme." },
          );
        }
        if (independent) {
          phase(
            "independent",
            850,
            anchor.out,
            () => {
              const point = paths[contourIndex].points[pointIndex];
              point.out = xy(anchor.out);
              point.linked = false;
            },
            {
              ...meta,
              pressed: true,
              modifier: "Alt",
              label: outgoing
                ? "Sans relâcher, maintenez Alt et orientez la sortie."
                : "Sans relâcher, maintenez Alt et ramenez la sortie sur le nœud.",
            },
          );
        }
        const autoFinish = automaticFinish && pointIndex === points.length - 1;
        phase(
          "release",
          380,
          cursor,
          autoFinish
            ? () => {
                paths[contourIndex].finished = true;
              }
            : undefined,
          {
            ...meta,
            label: autoFinish
              ? "Relâchez à l’arrivée : le tracé est terminé."
              : "Relâchez le bouton, puis la touche éventuelle.",
          },
        );
        steps.push({
          start,
          end: time,
          contourIndex,
          pointIndex,
          kind: "node",
          independent,
          dragTo: xy(dragTo),
          outgoing: usesOut,
          incoming: !first,
          autoFinish,
        });
        stepIndex += 1;
      }

      const start = time,
        first = points[0];
      const endPointIndex = contour.closed ? 0 : points.length - 1;
      const meta = { contourIndex, pointIndex: endPointIndex, pressed: false, modifier: "" };
      let independent = false;
      if (contour.closed) {
        independent = !same(paths[contourIndex].points[0].in, first.in);
        if (level.pedagogy?.constrainAngles) meta.modifier = "Maj";
        phase("move", 600, first, undefined, {
          ...meta,
          closing: true,
          label: "Revenez sur le point de départ pour fermer.",
        });
        phase(
          "close",
          240,
          first,
          () => {
            paths[contourIndex].closed = true;
          },
          {
            ...meta,
            pressed: true,
            label: independent
              ? "Fermez en gardant le bouton enfoncé."
              : "Cliquez sur le départ : le contour est fermé.",
          },
        );
        if (independent) {
          phase(
            "closure-drag",
            850,
            first.in,
            () => {
              paths[contourIndex].points[0].in = xy(first.in);
              paths[contourIndex].points[0].linked = false;
            },
            {
              ...meta,
              pressed: true,
              modifier: "Alt",
              label: "Maintenez Alt et réglez l’entrée sans déplacer la sortie.",
            },
          );
        }
        phase(
          "release",
          380,
          cursor,
          () => {
            paths[contourIndex].finished = true;
          },
          { ...meta, label: "Relâchez : le contour est fermé." },
        );
      } else if (!automaticFinish) {
        phase(
          "finish",
          850,
          cursor,
          () => {
            paths[contourIndex].finished = true;
          },
          { ...meta, modifier: "Échap", label: "Choisissez Terminer ou Échap : le chemin reste ouvert." },
        );
      }
      if (!automaticFinish) {
        steps.push({
          start,
          end: time,
          contourIndex,
          pointIndex: endPointIndex,
          kind: contour.closed ? "close" : "finish",
          independent,
        });
        stepIndex += 1;
      }
    }
    return { phases, steps, duration: time };
  }

  function sample(timeline, elapsed) {
    const phase = timeline.phases.find((item) => elapsed < item.end) || timeline.phases.at(-1);
    const fraction = Math.max(0, Math.min(1, (elapsed - phase.start) / (phase.end - phase.start)));
    const discrete = ["press", "close", "finish"].includes(phase.kind);
    const paths = copy(discrete ? phase.after : phase.before);
    if (!discrete)
      paths.forEach((path, pi) =>
        path.points.forEach((point, ni) => {
          const target = phase.after[pi].points[ni];
          point.in = mix(point.in, target.in, fraction);
          point.out = mix(point.out, target.out, fraction);
          point.linked = target.linked;
          if (fraction === 1) path.finished = phase.after[pi].finished;
        }),
      );
    const cursor = mix(phase.from, phase.to, fraction);
    const current = paths[phase.contourIndex],
      last = current?.points.at(-1);
    let previewData = "";
    if (phase.kind === "move" && last && !current.closed) {
      const incoming = phase.closing ? current.points[0].in : cursor;
      previewData = `M ${last.x} ${last.y} ${segment(last, { ...cursor, in: incoming })}`;
    }
    return { ...phase, paths, cursor, pathData: pathData(paths), previewData, complete: elapsed >= timeline.duration };
  }

  // These generous checks guide practice; they never award a score or mastery.
  // Compare vectors relative to the learner's anchor, not absolute endpoints.
  function handleMatches(actual, expected, side) {
    const a = { x: actual[side].x - actual.x, y: actual[side].y - actual.y };
    const b = { x: expected[side].x - expected.x, y: expected[side].y - expected.y };
    const al = Math.hypot(a.x, a.y),
      bl = Math.hypot(b.x, b.y);
    if (bl < 1) return al < 14;
    return al > 1 && Math.abs(al - bl) <= Math.max(20, bl * 0.34) && (a.x * b.x + a.y * b.y) / (al * bl) > 0.9;
  }

  function progress(level, timeline, paths) {
    for (const [index, step] of timeline.steps.entries()) {
      const path = paths[step.contourIndex],
        expectedPath = level.solution[step.contourIndex];
      const expected = expectedPath.points[step.pointIndex],
        actual = path?.points[step.pointIndex];
      if (!actual || distance(actual, expected) > 24) return { index, reason: "anchor" };
      if (step.kind === "node") {
        if (step.incoming && !handleMatches(actual, expected, "in")) return { index, reason: "incoming" };
        if (step.outgoing && !handleMatches(actual, expected, "out")) return { index, reason: "outgoing" };
        if (step.autoFinish && (path.closed || !path.finished)) return { index, reason: "finish" };
      } else {
        if (path.points.length !== expectedPath.points.length) return { index, reason: "count" };
        if (step.kind === "close" && (!path.closed || !handleMatches(actual, expected, "in")))
          return { index, reason: "close" };
        if (step.kind === "finish" && (path.closed || !path.finished)) return { index, reason: "finish" };
      }
    }
    if (paths.some((path, index) => path.points.length !== level.solution[index]?.points.length))
      return { index: timeline.steps.length - 1, reason: "count" };
    if (paths.length > level.solution.length) return { index: timeline.steps.length - 1, reason: "count" };
    return { index: timeline.steps.length, reason: "complete" };
  }

  global.BezierPenDemoModel = Object.freeze({ build, sample, progress, pathData });
})(window);
