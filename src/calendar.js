import { eventMark, dot, calendarLegend } from "./calendar-colors.js";
import { lives, memories } from "./state.js";
import { esc, weekRow } from "./ui.js?v=organizer1";
import { button, heading } from "./controls.js";
import { imageSource } from "./image-view.js";
import { monthGrid } from "./recap.js?v=organizer1";
import { matches, byShow, ticketDates } from "./domain.js?v=ink1";
export function calendar({
  month,
  filter,
  mode,
  selected,
  dateLabel,
  dateShort,
  t,
  roundName,
  card,
  recordCard,
  liveSwitch,
  artistFilter,
  empty,
}) {
  const { days: monthDays } = monthGrid(month),
    offset = monthDays[0].cell;
  const items = lives
    .filter((l) => matches(l, filter.calendar))
    .sort((a, b) => byShow(a, b, filter.calendar));
  const shows =
    mode === "ticketDays" ? [] : items.map((l) => ({ l, date: l.date }));
  const tickets =
    mode === "showDays"
      ? []
      : items
          .flatMap((l) =>
            ticketDates(l).map(({ key: k, at, round }) => ({
              l,
              k,
              round,
              date: at.slice(0, 10),
              time: at.slice(11),
            })),
          )
          .sort((a, b) => a.time.localeCompare(b.time));
  const showsByDay = new Map(),
    marks = new Map();
  const marker = (entry) =>
    eventMark(
      entry,
      memories.calendarColors,
      memories.oshiColors,
      filter.calendar,
    );
  for (const event of [...shows, ...tickets]) {
    const { l, date, k } = event;
    if (!date) continue;
    if (!k && !showsByDay.has(date))
      showsByDay.set(
        date,
        l.images.find((i) => i.kind === "photo"),
      );
    if (!marks.has(date)) marks.set(date, new Map());
    const group = marks.get(date),
      m = marker(event);
    if (!group.has(m.kind) || (group.get(m.kind).done && !m.done))
      group.set(m.kind, m);
  }
  const days = monthDays
    .map(({ date, number }) => {
      const types = [...(marks.get(date)?.values() || [])].sort(
        (a, b) => Number(!!a.done) - Number(!!b.done),
      );
      const label = [
        dateLabel(date, { dateStyle: "full" }),
        ...types.map((m) => t(m.label)),
      ].join(" · ");
      const dots =
        types.slice(0, 3).map(dot).join("") +
        (types.length > 3 ? "<small>+" + (types.length - 3) + "</small>" : "");
      const cover = showsByDay.get(date);
      return `<button type="button" data-act="day" class="${date === selected ? "selected " : ""}${types.length ? "marked" : ""}" data-date="${date}" aria-label="${esc(label)}" aria-pressed="${date === selected}">${cover ? `<img class="calendar-thumbnail" ${imageSource(cover.src)} alt="" loading="lazy">` : ""}<span class="calendar-day-number">${number}</span><span class="day-types" aria-hidden="true">${dots}</span></button>`;
    })
    .join("");
  function group(type, entries) {
    const rows = entries.filter((e) => e.date === selected);
    if (!rows.length) return "";
    return (
      `<h3 class="day-label ${type}">${t(type)} · ${rows.length}</h3>` +
      rows
        .map(({ l, k, time, round }) =>
          k
            ? recordCard(l, {
                marker: dot(marker({ l, k, round })),
                metadata: [time, t(k), round ? roundName(round) : ""],
              })
            : card(l, "calendar", dot(marker({ l }))),
        )
        .join("")
    );
  }
  const detail = group("showDays", shows) + group("ticketDays", tickets);
  return (
    liveSwitch() +
    `<div class="month-head">${heading(dateLabel(month + "-01", { year: "numeric", month: "long" }))}
  <div class="arrows">${button("‹", "prev", "soft", `aria-label="${t("prev")}"`)}${button("›", "following", "soft", `aria-label="${t("following")}"`)}</div></div>
  <div class="seg">${["allDays", "showDays", "ticketDays"].map((k) => button(t(k), "mode", mode === k ? "chosen" : "", `data-key="${k}" aria-pressed="${mode === k}"`)).join("")}</div>
  ${artistFilter()}${weekRow(dateLabel)}
  <div class="grid">${"<span></span>".repeat(offset)}${days}</div>
  ${calendarLegend(t, memories.calendarColors)}
  <section><h2 class="accent">${dateShort(selected)} · ${t("selected")}</h2>
  ${detail || empty("none")}</section>`
  );
}
