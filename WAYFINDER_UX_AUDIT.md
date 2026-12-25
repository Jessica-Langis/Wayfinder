# Wayfinder UX audit

Screens were captured from the real app in Chromium: phone at 390×664, desktop at 1280×800, with a mocked date and time. No real device or screen reader was used. Finding IDs `C`/`R` are in the [main audit](WAYFINDER_AUDIT.md).

## First-time user

![First run on a phone](docs/audit-screenshots/01-phone-first-run.jpg)

- The first screen is mostly artwork. It does not say what the app does, and today's card is barely in view.
- There is no welcome or setup. The supply shelf starts pre-ticked with one person's supplies, so suggestions can assume things you don't own, and cards needing unticked items (oven, yarn, games) never show.
- The default time filter is 3 hours, so nearly everything qualifies and the filter appears to do nothing.
- The phone compacts the filters to "3 hrs · Either", which hides mood and energy entirely.
- The book finder ends with 'Fresher picks need "Ask Claude" turned on', which cannot be done on this site.
- Vision opens to a setup requirement involving Apps Script and Google Cloud.

![Today, full page](docs/audit-screenshots/02-phone-today-full.jpg)

The card itself is good: clear title, reason, supplies, steps. In this capture a reading card lists "Phone camera" as its supply, which reads as a mistake and is worth a pass over card metadata.

## Returning user

- **After 4 pm** the same handful of cards cycle (C1).
- **A card started days ago** still says "Started at 3:00 PM. Take your time." with no date (verified 13 days later).
- **Mistakes are permanent.** Logged entries cannot be edited or deleted. A finished or current book cannot be removed. Custom cards cannot be edited.
- **History fades.** Trail Log shows the latest 40 entries; 45 were seeded.
- **Nothing pulls you back** except the habit itself. No reminder, and the app does not use yesterday to shape today much.

![The card after 4 pm](docs/audit-screenshots/07-phone-evening-card.jpg)

## Common tasks

Counts are taps after opening the app, on a phone.

| Task | Today | Target |
|---|---|---|
| Start today's card | 1 scroll + 1 | 1, no scroll |
| Finish and log it | 1 (+1 rating) | Same; already good |
| Log something else | 1 chip | Same; already good |
| Say "I only have 20 minutes" | Adjust + 1 | 1 |
| Add your own card | Basecamp tab, long scroll, form | "Add" from Today or Explore |
| Back up | Basecamp tab, scroll about 6,000 px, 1 | Prompted, 1 |
| Delete a wrong log entry | Not possible (free-time chips can be toggled off) | 2 |

## Navigation and layout

- **Seven tabs** share a 390 px bar. "Studio", "Vision", "Basecamp" and "Trail Log" don't say what's inside.
- **Page lengths on the phone:** Today 1,900 px, Explore 3,200, Basecamp 6,300. Basecamp mixes supplies, card authoring, preferences, pet, weather, Drive setup and backup.
- **The hero takes about 400 of 664 px on every tab**, so each section starts below the fold.
- **"Saved next step" leads Studio and Reading** even when empty, ahead of the section's own content.
- **Overlapping ideas:** Curiosity Cabinet, Inspiration Vault, Saved next step, Up next, "Save for a night like this".
- Desktop is a single 728 px column with dark side margins. It works, though it is a phone layout.
- Visual style is consistent: one type system, category colors, rounded cards.

![Basecamp](docs/audit-screenshots/05-phone-basecamp.jpg)

Other captures: [Explore](docs/audit-screenshots/03-phone-explore.jpg), [Reading](docs/audit-screenshots/04-phone-reading.jpg), [desktop Today](docs/audit-screenshots/06-desktop-today.jpg).

## Accessibility

axe-core found **no contrast, label or name failures it could detect**, only missing landmarks. It cannot judge text over artwork, canvas content or screen-reader flow.

| Issue | Evidence |
|---|---|
| No `<main>` landmark; content outside landmarks | axe, all tabs |
| Focus drops to the page body after "I'm doing this" | Verified |
| Tapping the scene (moon phase, pet) is pointer only and off with reduced motion | Code |
| The whole card is a live region, so it may be read out in full on each change | Code; screen reader untested |
| Targets under 44 px: Basecamp 107 of 132, Explore 29 of 38, Reading 18 of 32 | Measured. Few are under the 24 px WCAG AA floor (2 on Today, 1 on Reading), and spacing exceptions were not checked |
| Manifest locks the installed app to portrait | `manifest.webmanifest` |

Working well: visible focus rings on the first 22 tab stops, sensible tab order, reduced motion honored, no horizontal scrolling on the phone.

## States

| State | Result |
|---|---|
| Empty (vault, nightstand, up next) | Good, friendly, says what to do |
| No supplies ticked | Good: a no-supply card still appears |
| Offline reload | Works |
| Corrupt saved data | Data kept, but no notice (R9) |
| Storage full | False success (C5) |
| Vision save fails | Message shown, typed text lost (C3) |
| Loading | Short; no problem seen locally |
| Undo after removal | None, and most removals have no confirmation |

## Season text versus picture

![Summer: chip says dock, picture is indoors](docs/audit-screenshots/08-summer-cabin-dock-chip.jpg)

In July the chip reads "Lately: reading on the dock" over an indoor winter-style room. Basecamp also says the pet sits on the dock in summer and lounges in the meadow. Neither scene is drawn now.

## Why someone would stop using it

1. The same cards every evening (C1).
2. Losing a note or a started card (C2, C3).
3. Scrolling past art to reach the button.
4. Too many places to look; unclear where something was saved.
5. A wiped browser or new phone and the history is gone (R1, R2).
6. Suggestions that assume supplies or habits that aren't theirs.

## Usability findings

| ID | Finding and fix | Sev | Effort | Risk | Depends on | Evidence |
|---|---|---|---|---|---|---|
| U1 | Start button below the fold. Shorten the hero on phones, much more off Today | High | S | Low | — | Button top at 891 px, screen 664 |
| U2 | No first-run setup. Three quick questions: supplies, free hours, what sounds good | High | M | Low | — | `defaults()`, `DEFAULT_SHELF` `index.html:900` |
| U3 | No edit or delete for log entries, books, own cards | High | M | Medium | C4 | `renderLog` 2503, `renderReading` 2335 |
| U4 | No undo on removals. One shared "Removed · Undo" toast | Medium | S | Low | — | `index.html:2062, 2315, 2330, 2364, 2547` |
| U5 | Only 40 entries shown. Add "Show more" and search | Medium | S | Low | — | `index.html:2503-2525` |
| U6 | Stale started card. Next day ask "Did you finish?" | Medium | S | Low | C2 | `restoreTodayCard` 5178 |
| U7 | Seven tabs and a very long Basecamp. Regroup to four plus Settings | Medium | L | Medium | D2 | Page heights above |
| U8 | Collapse or hide empty "Saved next step" panels | Low | S | Low | — | Studio and Reading captures |
| U9 | Replace the "Ask Claude" dead end with a plain sentence | Low | S | Low | — | `index.html:2427-2458` |
| U10 | Filters: show one "How much time?" row; default from your window; tuck the rest away | Medium | M | Low | U2 | `renderFilters` 1748 |
| U11 | Accessibility: `main`, focus after actions, keyboard route for scene facts, 44 px targets, allow landscape | Medium | M | Low | — | Table above |
| U12 | Match chip and pet text to the drawn cabin | Low | S | Low | S1 | `index.html:809, 3605-3624` |
| U13 | "Surprise me" can pick a card rated "Not for me", and ignores time and place. Exclude the former; say what it ignores | Low | S | Low | — | 24 of 2,000 picks; `index.html:1378` |

User impact for each is described in the sections above.
