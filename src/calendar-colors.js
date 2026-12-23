import { palette, valid, colorsFor } from "./colors.js?v=organizer1";
import { button } from "./controls.js";
export const defaults = {
  showDays: "#9065CC",
  sale: "#4086D6",
  lottery: "#299F81",
  draw: "#D45999",
  payment: "#E78936",
  pickup: "#D4AF36",
};
const labels = {
  showDays: "showDays",
  sale: "sale",
  lottery: "drawPeriod",
  draw: "drawResult",
  payment: "payment",
  pickup: "ticketCollection",
};
const kinds = {
  sale: "sale",
  saleEnd: "sale",
  lotteryStart: "lottery",
  deadline: "lottery",
  result: "draw",
  payment: "payment",
  pickupStart: "pickup",
  pickupEnd: "pickup",
};
export function eventMark(event, preferences, oshi, focus) {
  const kind = event.k ? kinds[event.k] : "showDays";
  const artist =
    kind === "showDays" && preferences?.follow
      ? colorsFor(oshi, event.l.artists, focus)[0]
      : null;
  const color =
    artist || (valid(preferences?.[kind]) ? preferences[kind] : defaults[kind]);
  const done = event.round
    ? event.round.paused ||
      ["paid", "bought", "lost", "door"].includes(event.round.status) ||
      (["lottery", "sale"].includes(kind) &&
        event.round.status !== "waiting") ||
      (kind === "draw" && event.round.status === "won")
    : kind === "pickup" && event.l.pickedUp;
  return { kind, color, done, label: labels[kind] };
}
export function dot({ kind, color, done }) {
  return (
    '<i aria-hidden="true" class="event-dot ' +
    (kind === "showDays" ? "showDays" : "ticketDays") +
    (done ? " finished" : "") +
    '" data-kind="' +
    kind +
    '" style="--event:' +
    color +
    '"></i>'
  );
}
export function calendarLegend(t, prefs) {
  return (
    '<details class="event-key"><summary>' +
    t("calendarKey") +
    "</summary><div>" +
    Object.keys(defaults)
      .map(
        (kind) =>
          "<span>" +
          dot({
            kind,
            color: valid(prefs?.[kind]) ? prefs[kind] : defaults[kind],
          }) +
          t(
            kind === "showDays" && prefs?.follow
              ? "followArtist"
              : labels[kind],
          ) +
          "</span>",
      )
      .join("") +
    "</div></details>"
  );
}
export function colorSettings(t, prefs = {}) {
  return `<details class="calendar-prefs"><summary>${t("calendarColors")}</summary>
 <form id="calendar-prefs">
 <datalist id="calendar-swatches">${[...Object.values(defaults), ...palette].map((c) => '<option value="' + c + '"></option>').join("")}</datalist>
 ${Object.entries(defaults)
   .map(
     ([key, value]) =>
       `<div class="color-row"><label for="color-${key}">${t(labels[key])}</label><input type="color" id="color-${key}" name="${key}" list="calendar-swatches" value="${valid(prefs[key]) ? prefs[key] : value}">${button(t("colorDefault"), "reset-marker", "soft", `data-key="${key}" aria-label="${t("colorDefault")} · ${t(labels[key])}"`)}</div>`,
   )
   .join("")}
 <label class="only-missing"><input type="checkbox" name="follow" ${prefs.follow ? "checked" : ""}>${t("followArtist")}</label>
 <div class="actions">${button(t("resetMarkers"), "reset-markers", "soft")}<button class="primary" type="submit">${t("saveCalendarColors")}</button></div>
 </form></details>`;
}
