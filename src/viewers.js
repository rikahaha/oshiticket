import { esc } from "./ui.js?v=organizer1";
import { button, heading } from "./controls.js";
import { imageSource } from "./image-view.js";
import { ticketAccess } from "./organizer.js?v=organizer1";
import { accessActions } from "./organizer-ui.js?v=organizer1";
export function viewer(l, onlyTickets, { t, imageIndex, liveSummary }) {
  if (!l) return "";
  const imgs = onlyTickets
    ? l.images.filter((i) => i.kind === "ticket")
    : l.images;
  const img = imgs[imageIndex];
  return (
    liveSummary(l) +
    (img
      ? `<figure ${onlyTickets ? 'class="ticket-preview"' : ""}><img ${imageSource(img.src)} alt="${esc(img.name)}"></figure>`
      : "") +
    (onlyTickets
      ? `<div class="chips">${imgs.length > 1 ? imgs.map((_, i) => button(t("ticket") + " " + (i + 1), "ticket-index", i === imageIndex ? "chosen" : "soft", `data-index="${i}" aria-pressed="${i === imageIndex}"`)).join("") : ""}</div>
  <p class="notes">${esc(l.notes)}</p><div class="actions">${accessActions(l, t, "")}</div>${ticketAccess(l).instructions ? '<p class="notes">' + esc(ticketAccess(l).instructions) + "</p>" : ""}<p class="muted">${t("ticketPhotoOnly")} ${t("dynamic")}</p>`
      : `<div class="actions">${img ? button(t("remove"), "remove-image", "danger") : ""}</div>`)
  );
}
export function timetableView(l, { t, imageIndex, empty }) {
  if (!l) return "";
  const images = l.images.flatMap((img, index) =>
    img.kind === "timetable" ? [{ img, index }] : [],
  );
  const selected = images.find((e) => e.index === imageIndex) || images[0];
  return (
    heading(t("timetable"), l.name) +
    (selected
      ? `<div class="chips">${images
          .map(({ index }, i) =>
            button(
              t("timetable") + " " + (i + 1),
              "timetable-index",
              selected.index === index ? "chosen" : "soft",
              `data-index="${index}" aria-pressed="${selected.index === index}"`,
            ),
          )
          .join("")}</div>
      <figure class="timetable-image"><img ${imageSource(selected.img.src)} alt="${esc(selected.img.name)}"></figure>
      ${button(t("remove"), "remove-image", "danger", `data-index="${selected.index}"`)}`
      : empty("noTimetable")) +
    `<section class="upload"><label>${t("uploadTimetable")}<input id="timetable-images" type="file" accept="image/*" multiple></label></section>`
  );
}
