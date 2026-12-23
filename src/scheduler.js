import { instant, jstDate, dayAfter, ticketDates, archived } from "./domain.js";

// Reminder eligibility changes at a milestone. Its overdue label changes
// one millisecond later. The next JST midnight also changes date headings.
export function nextBoundary(lives, now) {
  let next = instant(dayAfter(jstDate(now)) + "T00:00");
  for (const live of lives) {
    if (archived(live, now)) continue;
    const end = instant(live.end);
    if (end > now) next = Math.min(next, end);
    for (const { at, round, key } of ticketDates(live)) {
      if (round?.paused) continue;
      const time = instant(at);
      if (
        ["saleEnd", "deadline", "payment", "pickupEnd"].includes(key) &&
        time - 86400000 > now
      )
        next = Math.min(next, time - 86400000);
      if (time >= now) next = Math.min(next, time === now ? time + 1 : time);
    }
  }
  return next;
}

export function createScheduler(refresh) {
  let timer,
    due = Infinity,
    last = Date.now();
  function check(fromTimer = false) {
    const now = Date.now();
    if (now >= due || now < last) refresh();
    else if (fromTimer === true)
      timer = setTimeout(() => check(true), due - now);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) check();
  });
  window.addEventListener("pageshow", () => check());
  return (lives, now) => {
    clearTimeout(timer);
    last = now;
    due = nextBoundary(lives, now);
    timer = setTimeout(() => check(true), Math.max(1, due - Date.now()));
  };
}
