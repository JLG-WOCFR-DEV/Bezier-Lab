(function attachLevelArtwork(global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const tags = new Set(["path", "circle", "ellipse", "rect", "g", "line", "polyline", "polygon"]);
  const geometry = new Set([
    "d",
    "cx",
    "cy",
    "r",
    "rx",
    "ry",
    "x",
    "y",
    "x1",
    "y1",
    "x2",
    "y2",
    "width",
    "height",
    "points",
    "transform",
    "stroke-width",
    "stroke-dasharray",
    "stroke-dashoffset",
    "stroke-miterlimit",
  ]);
  const enums = {
    "fill-rule": ["evenodd", "nonzero"],
    "clip-rule": ["evenodd", "nonzero"],
    "stroke-linecap": ["butt", "round", "square"],
    "stroke-linejoin": ["miter", "round", "bevel"],
  };

  // Rebuild an inert SVG tree. No HTML, links, styles, IDs, event handlers,
  // external paint servers or animation survive, including for local levels.
  function layer(markup, kind = "context") {
    const group = document.createElementNS(SVG_NS, "g");
    group.setAttribute("class", `level-${kind}-layer`);
    group.setAttribute("aria-hidden", "true");
    group.setAttribute("pointer-events", "none");
    if (typeof markup !== "string" || markup.length > 100000) return group;
    const parsed = new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}">${markup}</svg>`, "image/svg+xml");
    if (parsed.querySelector("parsererror")) return group;
    let count = 0;
    function copy(source, parent, depth = 0) {
      if (depth > 24 || ++count > 1000 || source.namespaceURI !== SVG_NS || !tags.has(source.localName)) return;
      const element = document.createElementNS(SVG_NS, source.localName);
      for (const { name, value } of source.attributes) {
        if (geometry.has(name) && /^[\d\s.,+eEa-zA-Z()-]*$/.test(value) && !/url|javascript/i.test(value))
          element.setAttribute(name, value);
        else if (enums[name]?.includes(value)) element.setAttribute(name, value);
        else if (
          ["opacity", "fill-opacity", "stroke-opacity"].includes(name) &&
          value.trim() &&
          Number.isFinite(Number(value))
        )
          element.setAttribute(name, String(Math.max(0, Math.min(1, Number(value)))));
        else if (name === "fill" || name === "stroke") {
          element.setAttribute(
            name,
            value === "none" ? "none" : /^#(?:fff|ffffff)$/i.test(value) ? "var(--artwork-paper)" : "currentColor",
          );
        }
      }
      if (
        !source.hasAttribute("stroke") &&
        (source.getAttribute("fill") === "none" || ["line", "polyline"].includes(source.localName))
      )
        element.setAttribute("stroke", "currentColor");
      parent.append(element);
      for (const child of source.children) copy(child, element, depth + 1);
    }
    for (const child of parsed.documentElement.children) copy(child, group);
    return group;
  }

  function markup(level, kind) {
    return layer(level?.[`${kind}Markup`], kind).outerHTML;
  }

  function render(level, context, overlay) {
    context.replaceChildren(...layer(level?.contextMarkup).childNodes);
    overlay.replaceChildren(...layer(level?.overlayMarkup, "overlay").childNodes);
  }

  global.BezierLevelArtwork = Object.freeze({ layer, markup, render });
})(window);
