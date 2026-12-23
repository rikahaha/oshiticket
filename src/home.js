import { esc, meta } from "./ui.js?v=organizer1";
import { button, heading, idAttr } from "./controls.js";
import { imageSource } from "./image-view.js";
import { lives, memories } from "./state.js";
import {
  instant,
  archived,
  reminders,
  jstDate,
  byShow,
} from "./domain.js?v=ink1";
import { dashboardReminders } from "./dashboard.js?v=ui2";
import { dueAnniversaries } from "./memories.js?v=organizer1";
export function home(
  {
    t,
    link,
    dots,
    dateShort,
    dateLabel,
    roundName,
    empty,
    listCards,
    expanded,
  },
  now,
) {
  const actionMap = {
    lotteryStart: [["markApplied", "applied"]],
    sale: [["markBought", "bought"]],
    saleEnd: [["markBought", "bought"]],
    deadline: [["markApplied", "applied"]],
    payment: [["markPaid", "paid"]],
    result: [
      ["markWon", "won"],
      ["markLost", "lost"],
    ],
  };
  function task(r, top = false) {
    const { live, round, key, label } = r;
    const url = !round
      ? live.pickupUrl || live.official
      : key === "payment"
        ? round.paymentUrl || round.saleUrl
        : round.saleUrl || live.announcement;
    const linkLabel = !round
      ? "goPickup"
      : key === "payment"
        ? "goPay"
        : "open";
    const attrs =
      idAttr(live) + (round ? ' data-round="' + esc(round.id) + '"' : "");
    const actions =
      r.group === 0
        ? ""
        : round
          ? (actionMap[key] || [])
              .filter(
                () =>
                  !(key === "lotteryStart" && label === "openingSoon") &&
                  !(
                    key === "deadline" &&
                    round.lotteryStart &&
                    label === "deadline" &&
                    instant(round.lotteryStart) > now
                  ),
              )
              .map(([name, status]) =>
                button(
                  t(name),
                  "status",
                  "soft",
                  attrs + ' data-status="' + status + '"',
                ),
              )
              .join("")
          : button(t("markPicked"), "pickup", "soft", attrs);
    return `<article class="task card ${top ? "priority-task" : ""} ${r.group === 0 ? "overdue-task" : ""}">${top ? `<div class="eyebrow">${t("priorityNow")}</div>` : ""}
    <h3>${r.group === 0 ? t("ended") + " · " : ""}${t(label)}</h3>
    ${r.group === 0 && key === "payment" ? meta(t("verifyPaid")) : ""}
    ${meta(key === "deadline" && label === "canApply" ? t(key) : "", dateShort(r.at.slice(0, 10)), r.at.slice(11), "JST")}
    ${dots(live.artists)}${button(live.name, "detail", "task-name", idAttr(live))}
    ${round ? meta(roundName(round), round.platform) : ""}
    <div class="actions">${link(url, t(linkLabel), "primary")}${actions}</div></article>`;
  }
  function anniversaryReminders(date) {
    const due = dueAnniversaries(memories.anniversaries, date);
    if (!due.length) return "";
    return `<section><h2>${t("anniversaries")}</h2><div class="actions">${due.map((a) => button(a.name, "anniversary-today", "soft", `data-id="${esc(a.id)}"`)).join("")}</div></section>`;
  }
  function today(now) {
    const date = jstDate(now),
      tasks = dashboardReminders(reminders(lives, now), expanded);
    const shows = lives
      .filter((l) => l.date === date && !archived(l, now))
      .sort(byShow);
    const fold = (key, items) =>
      items.length
        ? `<details class="task-fold"><summary>${t(key)} · ${items.length}</summary>${items.map((r) => task(r)).join("")}</details>`
        : "";
    return (
      heading(
        t("today"),
        dateLabel(date, { month: "long", day: "numeric", weekday: "long" }) +
          " · JST",
      ) +
      `<section aria-labelledby="due-heading"><h2 id="due-heading">${t("dueToday")}</h2>
    ${tasks.priority ? task(tasks.priority, true) : empty("noTask")}</section>
    <section><h2>${t("todayShows")}</h2>${listCards(shows, "today")}</section>
    ${tasks.due.map((r) => task(r)).join("")}
    ${fold("onSale", tasks.open)}
    ${nextLive(now)}
    <section aria-labelledby="upcoming-heading"><h2 id="upcoming-heading">${t("next")}</h2>
    <div id="upcoming-reminders">${tasks.upcoming.map((r) => task(r)).join("") || empty("noUpcoming")}</div>
    ${tasks.hiddenUpcoming ? button((expanded ? t("fewer") : t("more")) + " · " + tasks.hiddenUpcoming, "expand", "text", `aria-expanded="${expanded}" aria-controls="upcoming-reminders"`) : ""}</section>` +
      anniversaryReminders(date) +
      fold("ended", tasks.expired)
    );
  }
  function nextLive(now) {
    const next = lives
      .filter((l) => !archived(l, now) && l.date > jstDate(now))
      .sort(byShow)[0];
    if (!next) return "";
    const days = Math.round(
      (Date.parse(next.date) - Date.parse(jstDate(now))) / 86400000,
    );
    const cover = next.images.find((i) => i.kind === "photo");
    return `<section class="next-live"><h2>${t("nextLive")}</h2><div class="next-live-body">${cover ? `<img ${imageSource(cover.src)} alt="" loading="lazy">` : ""}<div><span class="countdown-label">${esc(t("daysLeft").replace("{n}", days))}</span>${button(next.name, "detail", "next-title", idAttr(next))}${meta(dateShort(next.date), next.time, next.venue)}</div></div></section>`;
  }
  return today(now);
}
