# Wayfinder upgrade roadmap

Order matters: stop losing data and repeating cards, then make it easy, then make it smart. Finding IDs refer to the [audit](WAYFINDER_AUDIT.md), [UX audit](WAYFINDER_UX_AUDIT.md), [inventory](WAYFINDER_FEATURE_INVENTORY.md) and [opportunities](WAYFINDER_OPPORTUNITIES.md). Complexity: **S** contained, **M** several areas, **L** redesign.

**Before starting:** export a backup from the device you use, and keep it somewhere other than that browser.

## Status after Assignment 03

Phase 0 and 1 are released (Assignments 01, 02). Assignment 03 covers 2.1, 2.2, 3.1 and the profile part of 1.2, and is awaiting review. Open: 2.4, 2.5, 3.2–3.4, 4.4. Proposed Assignment 04 is in [the Assignment 03 report](WAYFINDER_VALIDATION_03.md#foundation-for-assignment-04).

## Quick wins

All small, low risk, large payoff: **C1** evening deck, **C5** save warning, **R3** cache cleanup, **R6** sunset calculation, **U1** shorter hero, **U9** dead-end message, **C2** started-card guard.

## Phase 0: Stabilize

| Assignment | Scope and benefit | Depends on | Size | Acceptance criteria | Validation |
|---|---|---|---|---|---|
| 0.1 Test harness | Smoke tests: draw, start, log, restore, migrate. Makes later changes safe | Your OK for a dev-only dependency | M | Runs with one command; old-schema fixtures load unchanged | Break a feature on purpose and see it fail |
| 0.2 Evening deck (C1) | Favor evening cards, don't restrict. Variety returns | D1 | S | At 4:30 pm, 100 redraws show 30+ distinct cards; custom cards appear; evening cards still lead | Simulation test at several times and seasons |
| 0.3 Never lose work (C2, C3) | Guard the started card; keep drafts; reset forms only after success | 0.1 | M | No action replaces a started card without asking; typed text survives any tap and any failed save | Scripted versions of the audit's reproductions |
| 0.4 Honest saving (C4, C5) | Cross-tab refresh, save-failure warning with export | 0.1 | S | Two-tab test keeps both entries; forced failure shows a warning, no success message | Automated |
| 0.5 Small safety fixes (R3, R8, R9) | Scoped cache cleanup; keep restore copies; notice for unreadable data | — | S | Foreign cache survives; restore stops if the safety copy fails | Automated |
| 0.6 Sunset (R6) | Calculate from date and latitude | — | S | Within 5 minutes of an almanac on the 1st and 15th of each month | Table test across DST changes |

## Phase 1: Core usability and onboarding

| Assignment | Scope and benefit | Depends on | Size | Acceptance criteria | Validation |
|---|---|---|---|---|---|
| 1.1 Card first (U1, U8) | Shorter hero, much shorter off Today, hide empty panels | — | S | Start button visible without scrolling at 390×664 | Screenshots, then your phone |
| 1.2 Three-question setup (U2, U10, F4) | Supplies, free hours, what sounds good; skippable; existing data skips it | 0.1 | M | New user reaches a fitting card in under a minute; existing users unaffected | Fresh and migrated profiles |
| 1.3 Fix mistakes (U3, U4, U5) | Edit and delete entries, books, cards; undo; show all history | 0.4 | M | Every user-made item can be changed or removed, with undo | Automated |
| 1.4 Stale card (U6) | Next day: "Did you finish?" | 0.3 | S | Yes, not yet, and set aside all work | Mocked clock |
| 1.5 Accessibility and honest text (U9, U11, U12, U13) | Landmarks, focus, targets, landscape, wording | — | M | axe clean; keyboard reaches every action; primary targets 44 px | axe plus a VoiceOver or TalkBack pass by you |
| 1.6 Protect data (R1, R2, F7) | Photos in backup, persistence request, reminder, install hint | 0.1 | M | Restore on a clean profile brings back photos; old backup files still load; reminder after 14 days without one | Round-trip test; try on your phone |

## Phase 2: High-value improvements

| Assignment | Scope and benefit | Depends on | Size | Acceptance criteria | Validation |
|---|---|---|---|---|---|
| 2.1 Pick up where you left off (F1) | Unfinished cards and next steps lead | 0.3 | M | An unfinished card is offered first next time, and can be dismissed | Mocked multi-day run |
| 2.2 Learn from you (F2) | Ratings and history shape picks, with a short reason | 0.2 | M | "Not for me" cards never appear; liked categories measurably more often; variety test still passes | Simulation |
| 2.3 Simpler navigation (S4) | Four tabs plus Settings | D2 | L | Every Keep-verdict feature reachable in two taps; old links still resolve | Inventory checklist; you use it for a week |
| 2.4 One saved list, quick add (S3, F5) | Merge four mechanisms | 0.1, 0.4 | L | All existing items migrate; pre-upgrade copy kept | Migration fixtures |
| 2.5 Your own cards (F10) | Bulk add and edit | 1.3 | M | Paste ten ideas, get ten cards | Automated |

## Phase 3: Automation and advanced

| Assignment | Scope and benefit | Depends on | Size | Acceptance criteria | Validation |
|---|---|---|---|---|---|
| 3.1 Weather window (F3) | "Good until 6:10", manual town option | 0.6 | M | Correct with weather on; silent and safe when off or offline | Mocked forecasts |
| 3.2 Daily calendar nudge (L2) | Downloadable `.ics` at your free time | 1.2 | S | Opens in your calendar with a link to the app | Your phone |
| 3.3 Books (F9) | Open Library search, CSV import | 1.3 | M | Import maps title, author, status, rating; built-in list still works offline | Sample files |
| 3.4 Sync (L1), only if wanted | Via your Drive | 1.6, D3 | L | No entry lost when both devices edit offline | Conflict tests before real data |

## Phase 4: Refinement

| Assignment | Scope and benefit | Depends on | Size | Acceptance criteria | Validation |
|---|---|---|---|---|---|
| 4.1 Remove dead code (S1, S2, S6) | Smaller, clearer app. **Can move to Phase 0** if it gets in the way | 0.1, D5, D8 | M | Cabin screenshots unchanged across seasons and hours; noticeably smaller file | Image comparison |
| 4.2 Split files | Plain `.js` and `.css`, no build | D6, 0.1 | M | Same behavior, offline still works | Full test run |
| 4.3 Lighter scene (R10, R12) | Pause off screen, redraw less, version cached files together | 4.1 | M | Idle CPU under 5% on your phone | Before and after profile |
| 4.4 Look back (F8, U7 polish), Vision decision (S5) | Return rewards; trim | D4 | S | Your judgment | Use it |

## Alternatives for the big decisions

| Decision | Option A | Option B | Lean |
|---|---|---|---|
| Overall direction | **Focus**: Today first, everything else supports it | **Broaden**: keep all seven areas and polish each; more work, keeps the "home base" feel | A |
| Code structure | Split into plain files, no build | Move to a framework and build step; large rewrite, little gain for one user | Split |
| Data | Local plus good backups | Drive sync as the source of truth; more moving parts, sign-in expiry | Local |
| Evening | Weighted mix | Strict gentle deck with many more cards written | Weighted |

## A suggested first assignment

Superseded by [Assignment 01](WAYFINDER_ASSIGNMENT_01.md), which sets a wider scope. The suggestion below is kept for reference.

0.1, 0.2 and 0.4 together, then 0.3. Then use it for two weeks before approving Phase 2: what you actually open should decide what gets merged or removed.
