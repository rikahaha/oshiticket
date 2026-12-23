// Presentation-only grouping; the existing domain module determines eligibility.
export function dashboardReminders(reminders, expanded = false) {
  const expired = reminders.filter((r) => r.group === 0).reverse();
  const open = reminders.filter((r) => r.label === "onSale");
  const urgent = (r) =>
    ["payment", "saleEnd", "deadline", "pickupEnd"].includes(r.key);
  const closing = new Set(
    reminders
      .filter((r) => r.group === 1 && urgent(r))
      .map((r) => r.round || r.live),
  );
  const applying = new Set(
    reminders.filter((r) => r.label === "canApply").map((r) => r.round),
  );
  const due = reminders
    .filter(
      (r) =>
        r.group === 1 &&
        r.label !== "onSale" &&
        !(
          ["canApply", "pickupStart"].includes(r.label) &&
          closing.has(r.round || r.live)
        ),
    )
    .map((r) =>
      r.key === "deadline" && applying.has(r.round)
        ? { ...r, label: "canApply" }
        : r,
    )
    .sort(
      (a, b) =>
        Number(urgent(b)) - Number(urgent(a)) || a.at.localeCompare(b.at),
    );
  const upcoming = reminders.filter((r) => r.group === 2);
  return {
    expired,
    open: open.filter((r) => !closing.has(r.round)),
    priority: due[0],
    due: due.slice(1),
    upcoming: expanded ? upcoming : upcoming.slice(0, 3),
    hiddenUpcoming: Math.max(0, upcoming.length - 3),
  };
}

export function statusTone(status) {
  if (["paid", "bought", "onSale", "canApply"].includes(status)) return "mint";
  if (["won", "door"].includes(status)) return "attention";
  if (["lost", "notGoing"].includes(status)) return "neutral";
  return "pending";
}
