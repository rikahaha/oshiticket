# Oshi Ticket · 推しチケ

Oshi Ticket is a mobile-friendly ticket wallet for live shows. Keep track of ticket lotteries, sales, payments, and pickup deadlines, and pull up your ticket at the door. No account required.

[Open Oshi Ticket](https://rikahaha.github.io/oshiticket/)

## Getting started

1. Tap **Add Live** and enter the show name and date.
2. Open the show to add ticket sales rounds, payment or pickup deadlines, notes, and ticket images.
3. Check **Today** for reminders or **Calendar** for upcoming shows and ticket dates.

## Latest update

- Today separates overdue and current reminders, today’s shows, and upcoming ticket milestones. All urgent tasks stay visible; future reminders expand on demand.
- The live list and calendar share the same record card; filtering distinguishes no matching results from an empty collection. New visitors use a supported device language while saved language preferences take precedence.

- Paste one or more show announcements into **Add Live** to review and fill dates, door and show times, admission bonuses, artist slots, and ticket sale windows. Numeric dates take precedence over printed weekdays.
- Artist slots take priority in the show list and calendar when available. Doors and show start are stored separately.
- Each show has a **Timetable** page for timetable images, separate from ticket and other images.

## Privacy and backups

Your shows, notes, and ticket images stay in your current browser. They are not uploaded or synced across devices. Before switching devices or browsers, export a backup from **Settings & backup**, then import it in the new browser.

## Oshi colors

Open **Oshi colors** from Memories, a Live detail page or Settings. Choose a default or set a separate color for each group or artist. Names match the artist field exactly. Select a preset or a custom color, then save. In a photo editor, tap a colored artist name to assign just that artist or enter several names separated by commas. The photo calendar, Live cards and monthly PNG use these choices. Clearing a color leaves shows and photos intact.

The map is stored in IndexedDB inside the memories backup under `oshiColors`. Values are six-digit RGB hex strings. The empty key holds the default. Older backups without this property remain readable. No account or automatic device sync is involved.

## Combined calendar and Japanese announcements

The calendar opens on All. A solid dot marks a show, a ring marks a ticket event, and both can share a date. Artist filters apply to both. Select a day for grouped details.

Paste a notice like `12.19 (Sat)`, `『HEROINES LIVE』`, `@ 新宿住友ホール` and `✦ticket 12.14 22:30~` on separate lines. Check suggested names and inferred years before saving. The offline dictionary contains names and spellings only. A single opening time leaves the deadline blank.

## Development checks

Run `node --test tests/*.test.mjs` using a current Node.js version. Tests use synthetic data and a minimal browser API stub for HTML generation; they do not replace real browser visual and accessibility checks.
