import {
  ticketMark,
  dayIndicators,
  performerMarks,
  dot,
  calendarLegend,
} from "./calendar-colors.js";
import { lives, memories } from "./state.js";
import { esc, weekRow } from "./ui.js?v=organizer1";
import { button, heading } from "./controls.js";
import { imageSource } from "./image-view.js";
import { monthGrid } from "./recap.js?v=organizer1";
import { selectedArtist, byShow, ticketDates } from "./domain.js?v=ink1";
function artistChips(names, filter, mode, t) {
  if (!names.length) return "";
  const selected = filter.calendar;
  const chips = ["", ...names].map((name) => {
    const active = name ? selected.includes(name) : !selected.length;
    const mark = name
      ? dot(performerMarks([name], memories.oshiColors)[0])
      : "";
    return `<button type="button" data-act="calendar-artist" data-key="${esc(name)}" aria-pressed="${active}" class="${active ? "chosen" : "soft"}">${mark}<span>${esc(name || t("allDays"))}</span>${active && name ? '<b aria-hidden="true">✓</b>' : ""}</button>`;
  });
  const toggle =
    selected.length > 1 && mode !== "ticketDays"
      ? `<label class="same-day"><input id="same-day" type="checkbox" ${filter.sameDay ? "checked" : ""}>${t("sameDayOnly")}</label>`
      : "";
  return `<div class="calendar-artists" role="group" aria-label="${t("artists")}">${chips.join("")}</div>${toggle}`;
}

// A shared date can span several venues. Ticket deadlines never count as appearances.
function sharedDates(items, selected) {
  const byDate = new Map();
  for (const { date, artists } of items) {
    if (!date) continue;
    if (!byDate.has(date)) byDate.set(date, new Set());
    for (const name of artists) byDate.get(date).add(name);
  }
  return new Set(
    [...byDate]
      .filter(([, names]) => selected.every((n) => names.has(n)))
      .map(([date]) => date),
  );
}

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
  artistNames,
  empty,
}) {
  const { days: monthDays } = monthGrid(month),
    offset = monthDays[0].cell;
  const items = lives
    .filter(
      (l) =>
        !filter.calendar.length ||
        l.artists.some((name) => selectedArtist(name, filter.calendar)),
    )
    .sort((a, b) => byShow(a, b, filter.calendar));
  const shared =
    filter.sameDay && filter.calendar.length > 1 && mode !== "ticketDays"
      ? sharedDates(items, filter.calendar)
      : null;
  const included = ({ date }) => !shared || shared.has(date);
  const shows =
    mode === "ticketDays"
      ? []
      : items.filter(included).map((l) => ({ l, date: l.date }));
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
          .filter(included)
          .sort((a, b) => a.time.localeCompare(b.time));
  const showsByDay = new Map(),
    marks = new Map();
  for (const event of [...shows, ...tickets]) {
    const { l, date, k } = event;
    if (!date) continue;
    if (!k && !showsByDay.has(date))
      showsByDay.set(
        date,
        l.images.find((i) => i.kind === "photo"),
      );
    if (!marks.has(date)) marks.set(date, []);
    marks.get(date).push(event);
  }
  const days = monthDays
    .map(({ date, number }) => {
      const entries = marks.get(date) || [];
      const label = [
        dateLabel(date, { dateStyle: "full" }),
        ...new Set(
          entries.flatMap(({ l, k }) =>
            k
              ? [t(k)]
              : [
                  t("showDays"),
                  ...l.artists.filter((name) =>
                    selectedArtist(name, filter.calendar),
                  ),
                ],
          ),
        ),
      ].join(" · ");
      const dots = dayIndicators(
        entries,
        memories.calendarColors,
        memories.oshiColors,
        filter.calendar,
      );
      const cover = showsByDay.get(date);
      return `<button type="button" data-act="day" class="${date === selected ? "selected " : ""}${entries.length ? "marked" : ""}" data-date="${date}" aria-label="${esc(label)}" aria-pressed="${date === selected}">${cover ? `<img class="calendar-thumbnail" ${imageSource(cover.src)} alt="" loading="lazy">` : ""}<span class="calendar-day-number">${number}</span><span class="day-types" aria-hidden="true">${dots}</span></button>`;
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
                marker: dot(
                  ticketMark({ l, k, round }, memories.calendarColors),
                ),
                metadata: [time, t(k), round ? roundName(round) : ""],
              })
            : card(l, "calendar"),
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
  ${artistChips(artistNames(), filter, mode, t)}<div class="calendar-surface">${weekRow(dateLabel)}
  <div class="grid">${"<span></span>".repeat(offset)}${days}</div></div>
  ${calendarLegend(t, memories.calendarColors)}
  <section><h2 class="accent">${dateShort(selected)} · ${t("selected")}</h2>
  ${detail || empty("none")}</section>`
  );
}
