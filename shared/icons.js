/*
 * WebSlides — inline SVG icon set (Feather-style, currentColor).
 *
 * Exposes `WebSlidesIcons`:
 *   .get(name)            → svg markup string
 *   .hydrate(root?)       → replace every [data-ico] element's content with its icon
 */
(function (global) {
  "use strict";

  const S = (body, opts) =>
    '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="' +
    (opts && opts.fill ? opts.fill : "none") +
    '" stroke="' +
    (opts && opts.fill ? "none" : "currentColor") +
    '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    body +
    "</svg>";

  const ICONS = {
    plus: S('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
    play: S('<polygon points="6 4 20 12 6 20 6 4"/>', { fill: "currentColor" }),
    edit: S(
      '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>' +
        '<path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>'
    ),
    trash: S(
      '<polyline points="3 6 5 6 21 6"/>' +
        '<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>' +
        '<line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>'
    ),
    clock: S('<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>'),
    stack: S(
      '<polygon points="12 2 22 8.5 12 15 2 8.5 12 2"/>' +
        '<polyline points="2 15.5 12 22 22 15.5"/>'
    ),
    upload: S(
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>' +
        '<polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>'
    ),
    save: S(
      '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>' +
        '<polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'
    ),
    close: S('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
    arrowLeft: S('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'),
    arrowRight: S('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'),
    link: S(
      '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>' +
        '<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'
    )
  };

  const api = {
    get: (name) => ICONS[name] || "",
    hydrate: (root) => {
      (root || document).querySelectorAll("[data-ico]").forEach((el) => {
        el.innerHTML = ICONS[el.getAttribute("data-ico")] || "";
      });
    }
  };

  global.WebSlidesIcons = api;
})(typeof window !== "undefined" ? window : globalThis);
