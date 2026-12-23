// Presentation-only grouping; the existing domain module determines eligibility.
export function dashboardReminders(reminders, expanded = false) {
  const due = reminders.filter(r => r.group < 2);
  const upcoming = reminders.filter(r => r.group === 2);
  return {
    priority: due[0],
    due: due.slice(1),
    upcoming: expanded ? upcoming : upcoming.slice(0, 3),
    hiddenUpcoming: Math.max(0, upcoming.length - 3)
  };
}

export function statusTone(status) {
  if (['paid', 'bought'].includes(status)) return 'mint';
  if (['won', 'door'].includes(status)) return 'attention';
  if (['lost', 'notGoing'].includes(status)) return 'neutral';
  return 'pending';
}
