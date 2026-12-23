import { esc, meta, button as control } from "./ui.js?v=organizer1";
export const button = (label, action, cls = "", attrs = "") =>
  control(label, cls, `data-act="${esc(action)}" ${attrs}`);
export const idAttr = (l) => `data-id="${esc(l.id)}"`;
export const heading = (name, sub = "") =>
  `<h1>${esc(name)}</h1>${sub ? meta(sub) : ""}`;
