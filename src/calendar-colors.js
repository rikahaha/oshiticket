import { palette, valid, colorsFor } from "./colors.js?v=organizer1";
import { selectedArtist } from "./domain.js?v=ink1";
import { button } from "./controls.js";
export const defaultTicket = "#4086D6";
export function ticketColor(prefs = {}) {
  // Older backups used one field per milestone. Prefer the old sale color.
  return (
    [
      prefs.ticket,
      prefs.sale,
      prefs.lottery,
      prefs.draw,
      prefs.payment,
      prefs.pickup,
    ].find(valid) || defaultTicket
  );
}

export function performerMarks(artists, oshi, focus) {
  const names = Array.isArray(focus)
    ? artists.filter((name) => selectedArtist(name, focus))
    : focus && artists.includes(focus)
      ? [focus]
      : artists;
  return [...new Set(names.length ? names : [""])].map((name) => ({
    name,
    kind: "showDays",
    color: colorsFor(oshi, [name])[0] || "var(--calendar-show)",
  }));
}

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
export function ticketMark(event, preferences) {
  const kind = kinds[event.k];
  const color = ticketColor(preferences);
  const done = event.round
    ? event.round.paused ||
      ["paid", "bought", "lost", "door"].includes(event.round.status) ||
      (["lottery", "sale"].includes(kind) &&
        event.round.status !== "waiting") ||
      (kind === "draw" && event.round.status === "won")
    : kind === "pickup" && event.l.pickedUp;
  return { kind, color, done };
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
export function dayIndicators(entries, prefs, oshi, focus) {
  const artists = new Map();
  let ticket;
  for (const event of entries) {
    if (event.k) {
      if (!ticket || ticket.done) ticket = ticketMark(event, prefs);
    } else {
      for (const mark of performerMarks(event.l.artists, oshi, focus))
        artists.set(mark.name, mark);
    }
  }
  // Keep selected colors in a consistent order across dates and venues.
  const marks =
    Array.isArray(focus) && focus.length
      ? focus
          .filter((name) => artists.has(name))
          .map((name) => artists.get(name))
      : [...artists.values()];
  // Reserve a slot for the ticket ring, and one for the overflow count when needed.
  const capacity = 3 - Number(!!ticket);
  const visible =
    marks.length > capacity ? marks.slice(0, capacity - 1) : marks;
  const extra = marks.length - visible.length;
  return (
    visible.map(dot).join("") +
    (ticket ? dot(ticket) : "") +
    (extra ? `<small>+${extra}</small>` : "")
  );
}

export function calendarLegend(t, prefs) {
  return `<details class="event-key"><summary>${t("calendarKey")}</summary><div>
    <span>${dot({ kind: "showDays", color: "var(--calendar-show)" })}${t("followArtist")}</span>
    <span>${dot({ kind: "ticketDays", color: ticketColor(prefs) })}${t("ticketRelated")}</span>
  </div></details>`;
}

export function colorSettings(t, prefs) {
  return `<details class="calendar-prefs"><summary>${t("calendarColors")}</summary>
    <form id="calendar-prefs">
      <div class="color-row"><strong>${t("showDays")}</strong>
        ${button(t("oshi"), "calendar-oshi", "soft color-source")}</div>
      <datalist id="calendar-swatches">${[defaultTicket, ...palette].map((c) => '<option value="' + c + '"></option>').join("")}</datalist>
      <div class="color-row"><label for="color-ticket">${t("ticketRelated")}</label>
        <input type="color" id="color-ticket" name="ticket" list="calendar-swatches" value="${ticketColor(prefs)}">
        ${button(t("colorDefault"), "reset-marker", "soft")}</div>
      <button class="primary" type="submit">${t("saveCalendarColors")}</button>
    </form></details>`;
}
