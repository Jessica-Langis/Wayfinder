# Wayfinder audit

Audited at commit `94fa7ef` (`main`). The live site served the same `index.html` and `sw.js`, byte for byte.

Companion documents: [UX audit](WAYFINDER_UX_AUDIT.md) · [Feature inventory](WAYFINDER_FEATURE_INVENTORY.md) · [Opportunities](WAYFINDER_OPPORTUNITIES.md) · [Upgrade roadmap](WAYFINDER_UPGRADE_ROADMAP.md)

## Executive summary

### 1. What does Wayfinder do well today?

- **It has a clear idea.** One ready-to-do card, fitted to supplies, season, daylight and weather, with no streaks or pressure. The writing is warm and consistent.
- **The content is real.** 148 built-in cards, 16 of them first expeditions, plus skill trails, a local field guide and a reading corner.
- **Old data is treated carefully.** Saved data is versioned and migrated, a copy is kept before upgrades, unreadable data is set aside rather than overwritten, and restore asks first.
- **The architecture is cheap to run.** One static page, no build, no server, no subscription. It opens quickly and works offline after the first visit (tested).
- **No injection holes found.** User text is inserted as text nodes; `innerHTML` is used only for built-in icons. The Vision Board script checks sign-ins properly (read, not exercised).

### 2. What prevents it from being genuinely useful?

- **From 4 pm the deck shrinks to about 8 cards.** That is half of the afternoon window `HANDOFF.md` describes. Your own cards, skill trails and first expeditions stop appearing. This is the most likely reason the app would feel stale within a week.
- **It can lose what you were doing.** A started card, or a note you are typing, can vanish after an unrelated tap.
- **Its only copy of your history is in one browser.** Backups are manual, leave out photos, and nothing reminds you.
- **It is much bigger than its promise.** Seven tabs and dozens of features surround a "one thing" app. On a phone the button that starts today's card is below the screen.

### 3. What should be fixed first?

1. The evening deck (C1).
2. Losing started cards and typed text (C2, C3).
3. Protecting data: honest save errors, two-tab safety, photos in backups, a backup reminder (C4, C5, R1, R2).

### 4. What should be removed or simplified?

- The outdoor-scene painting code that can no longer run, and the text that still describes those scenes (S1).
- The leftover claude.ai artifact code, unless you still use that version (S2).
- The five different "keep this for later" mechanisms (S3).
- Seven tabs down to four (S4).
- The Vision Board, if you would not miss it. It needs the most setup of anything here (S5).

### 5. What could make Wayfinder exceptional?

Make it the thing you open at 2 pm that already knows: what you left half done, what the light and weather allow, what you liked last time. One good offer, one tap to start, one tap to finish, and a memory that builds up and feeds the next offer. Most of that data is already collected and barely reused. See [Opportunities](WAYFINDER_OPPORTUNITIES.md).

### 6. What decisions require owner input?

| # | Decision | Recommendation |
|---|---|---|
| D1 | After 4 pm: strictly gentle cards, or gentle cards favored among everything that fits? | Favored, with a "keep it gentle" choice |
| D2 | Is Today plus a few supporting areas enough, or do all seven sections stay? | Four tabs: Today, Explore, Make & Read, Log |
| D3 | Do you want your data on more than one device? | Start with good backup files. Add sync only if you actually switch devices |
| D4 | Keep, simplify or remove the Vision Board? | Keep only if already connected and used |
| D5 | Is the claude.ai artifact version still in use? | If not, delete that code |
| D6 | Keep splitting nothing, or split `index.html` into a few plain files? `HANDOFF.md` says to ask first | Split, still with no build step |
| D7 | The repository is public and holds household details. Keep it public? | Remove the details, or make it private and host elsewhere |
| D8 | Indoor cabin only, or bring seasonal outdoor views back? | Indoor only; delete the dead code |

## How this was checked

| Method | What it covered |
|---|---|
| Read the source and docs | `index.html`, `sw.js`, `vision_gas_script.gs`, `scene/build-art.py`, README, HANDOFF, FEATURE-INVENTORY, git history |
| Scripted browser runs (Playwright, Chromium, mocked clock) | First run, all tabs on phone and desktop sizes, start and log, export and restore on a clean profile, two tabs, full storage, offline reload, corrupt data, no supplies |
| Simulation | 600 redraws per time of day; 2,000 "Surprise me" picks |
| Automated accessibility | axe-core on all seven tabs, phone and desktop; touch-target sizes; tab order |
| Build | `build-art.py` reproduces the committed `cabin-art.js` exactly; all scripts parse. There are **no tests** in the repo to run |

**Not verified.** No real phone, iOS Safari, installed home-screen app or screen reader was used. The Apps Script, Google sign-in and Drive were not exercised live (the script was mocked for one failure test). Live weather and the claude.ai artifact version were not tested. Your real saved data was not seen. Sunset accuracy was compared against a standard solar formula, not an almanac. CPU figures come from headless Chromium without a GPU. GitHub's issues and Pages settings APIs were blocked; the repo reported no open issues.

**Evidence labels:** **V** reproduced by running it. **C** read in code. **S** suspected, not reproduced.

## Status and architecture

- **Deployment:** GitHub Pages from `main`. Recent Pages builds succeeded. Every push to `main` is live with no checks in between.
- **Shape:** `index.html` is 483 KB and about 5,200 lines, around 4,400 of them script inside one closure. Art is 594 KB of data URIs in `scene/cabin-art.js` (about 440 KB compressed).
- **Data:** `localStorage` `trailhead.v1` (schema 5), IndexedDB `wayfinder-photos`, `wayfinder.weather`, `wayfinder.vision`, `wayfinder.visionlink`.
- **Dependencies:** no packages. External services: Google Fonts, Open-Meteo (opt in), Google sign-in and Apps Script (opt in). Nothing to patch in a package sense.
- **State:** one mutable object; most actions call `save()` then redraw whole sections. That redraw is the root of C3.

## Findings register

Severity: Critical, High, Medium, Low. Effort: **S** a contained change, **M** several areas, **L** a redesign. Risk is the chance the fix breaks something.

### Critical defects

| ID | Finding | Sev | User impact | Effort | Risk | Depends on |
|---|---|---|---|---|---|---|
| C1 | Evening deck collapses to about 8 cards | Critical | App feels repetitive during the main free window | S | Low | D1 |
| C2 | A started card is replaced or discarded without asking | High | Lose your place; lose trust | S | Low | — |
| C3 | Typed text and chosen photos are thrown away | High | Retype or give up | M | Medium | — |
| C4 | Two open copies overwrite each other | High | Log entries silently disappear | S | Low | — |
| C5 | A failed save is reported as success | High | Believe data is saved when it is not | S | Low | — |

**C1. Evening deck (V).** After 4 pm, `draw()` keeps only cards marked `evening` or rated "again" (`index.html:1386-1401`). At 2:10 pm in October, 92 cards were eligible and 90 appeared across 600 redraws. At 4:01 pm, 92 were eligible and **8** appeared. The same happened at 4:30 pm in July with hours of daylight left. A custom card added for the test never appeared. Only 10 cards are marked `evening`; two need supplies that are off by default. The README says Today "favors" short invitations; the code restricts to them. *Fix:* weight evening cards higher instead of filtering, keep custom cards and next trail steps in the pool, and let the person set when "evening" begins. *Alternative:* keep the gentle-only deck behind a visible toggle and write many more evening cards (ongoing content work).

**C2. Started card lost (V).** Changing a Basecamp preference redrew a new card over a started one (`renderPrefs`, `index.html:2549-2558`). "Try it today" elsewhere replaced a started card with no prompt (`setCurrent`, `index.html:1403`). *Fix:* one guarded function for changing the current card; if started, offer "Finish it, set it aside, or keep going".

**C3. Input discarded (V).** A typed finish note was erased by tapping a free-time chip, because `renderCard` rebuilds the whole card (`index.html:1868-1972`). A failed Vision pin save cleared the caption and note, because the form is reset before the save finishes (`index.html:1734-1745`; tested with a mocked script). *Fix:* keep drafts in state or update only what changed; reset forms after success.

**C4. Two tabs (V).** A journal entry made in one tab was lost when a second tab saved. Each tab holds its own copy and writes all of it (`save`, `index.html:1242`). An installed app and a browser tab can do the same where they share storage. *Fix:* listen for the `storage` event and reload state; merge by entry id if both changed.

**C5. Silent save failure (V).** With storage forced to fail, the app still showed "Logged. It's in the scene too." `save()` swallows the error (`index.html:1244`). *Fix:* show a persistent warning with a one-tap export; do not show success.

### Reliability and security

| ID | Finding | Sev | User impact | Effort | Risk | Depends on |
|---|---|---|---|---|---|---|
| R1 | Backups leave out photos, weather and the vision link | High | Memory Box photos lost on a new device | M | Medium | — |
| R2 | No eviction protection or backup reminder | High | Whole history can disappear | S | Low | — |
| R3 | Service worker deletes every cache on the origin | Medium | Breaks other apps on the same domain | S | Low | — |
| R4 | Origin shared with other GitHub Pages apps | Medium | Another page there can read data and the sign-in token | M | Medium | D7 |
| R5 | Household details in a public repository | Medium | Privacy exposure | S | Low | D7 |
| R6 | Sunset times are off by up to about an hour | Medium | Wrong outdoor offers and daylight text | S | Low | — |
| R7 | No tests, no checks before deploy | Medium | Regressions ship unnoticed | M | Low | — |
| R8 | Restore safety copy is single-slot and may fail silently | Low | Second restore erases the first safety copy | S | Low | — |
| R9 | No visible notice when saved data was unreadable | Low | App looks wiped | S | Low | — |
| R10 | The hero redraws continuously | Medium | Battery drain, warm phone | M | Medium | S1 |
| R11 | Journal capped at 600 without notice; deleted entries' photos never cleaned | Low | Old history dropped | S | Low | — |
| R12 | New page can run with old cached art for one visit | Low | Brief mismatch after an update | S | Low | — |

- **R1 (V).** The export is `state` only (`index.html:2626-2632`). The exported file held the photo's id and no image data. The README says so; the on-screen footer just says "Use Basecamp → Backup to keep a copy". *Fix:* include photos in the file, with a size note. Vision pictures already live in Drive.
- **R2 (C).** No call to `navigator.storage.persist()` and no reminder. Safari is reported to delete script-written storage after 7 days of browser use without visiting the site, with home-screen web apps counted separately. This comes from search summaries of WebKit's 2020 policy; webkit.org could not be opened from this environment. *Fix:* request persistence, prompt to install on iPhone, remind when the last backup is old.
- **R3 (V).** A test cache belonging to "another app" was deleted when the worker activated (`sw.js`, `activate`). *Fix:* delete only keys starting `wayfinder-`.
- **R4 (C).** All project sites under one `github.io` account share `localStorage`, IndexedDB and caches. `wayfinder.visionlink` holds a 30-day session. *Fix:* a custom subdomain, or accept it if every app there is yours and trusted. Moving origins needs a backup and restore first.
- **R5 (C).** Docs and card text (for example cards `m2`, `m4`, `b8`, `p3`, `p9` and `HANDOFF.md`) describe the household, location and routine. *Fix:* generalize the text, or go private (history keeps old text unless rewritten). These audit files also describe weaknesses and are public once pushed.
- **R6 (V).** Times are interpolated from a monthly table (`index.html:2665-2666`), which smears daylight-saving jumps. Compared with a solar formula for Wenatchee in 2026, 153 days differed by more than 20 minutes, the worst by 68 (Oct 31: app 4:39 pm, formula 5:47 pm). *Fix:* compute sunrise and sunset from latitude and date; about 30 lines, no dependency.
- **R7 (C).** *Fix:* a small Playwright smoke suite and a GitHub Action. It adds a development-only dependency, so it needs your approval.
- **R8 (C).** `index.html:2633-2647`: the safety copy overwrites the previous one, its write error is ignored, and restore continues anyway.
- **R9 (V).** Bad JSON was set aside correctly, but Today showed nothing about it; the download sits in Basecamp → Backup.
- **R10 (V).** Idle main-thread use was 27–29% of one core unthrottled, about 100% with a 4× CPU slowdown, and 0% with reduced motion. It continued with the hero scrolled away. Real phones with a GPU will likely do better; measure on your device. *Fix:* stop when the hero is off screen or the tab hidden, redraw only moving layers, lower the frame rate.
- **R11, R12 (C/S).** Cache version is bumped by hand and art is served cache-first.

### Usability, features, simplification, strategy

| Group | IDs | Where detailed |
|---|---|---|
| Usability improvements | U1–U13 | [UX audit](WAYFINDER_UX_AUDIT.md) |
| Feature enhancements | F1–F10 | [Opportunities](WAYFINDER_OPPORTUNITIES.md) |
| Simplification and removal | S1–S6 | [Feature inventory](WAYFINDER_FEATURE_INVENTORY.md) |
| Long-term strategic | L1–L4 | [Opportunities](WAYFINDER_OPPORTUNITIES.md) |

### Status after Assignment 03

| Findings | Status |
|---|---|
| C1–C5 | Fixed (Assignment 01) |
| R1–R3, R6, R8–R12 | Fixed (01) |
| R4 | Assessed; owner decision open |
| R5 | Current files cleaned (03); Git history and author email still public |
| R7 | Tests (01); stamp hook and pull-request checks (03) |
| U1–U13 | Addressed (01, 02); not verified on a device |
| F1, F2 | Done (03) |
| F3 | Forecast window and typed town (03) |
| F4 | Done (03) |
| F5–F10 | Open, except F7 (01) |
| S1 | Done (01); S4 done (02) |
| S2, S3, S5, S6 | Open |

## Previous decisions worth revisiting

| Decision | Evidence | Suggestion |
|---|---|---|
| Hard evening restriction (commit `94fa7ef`) | C1 | Favor, don't restrict |
| Restoring nearly every older feature during the redesign (`FEATURE-INVENTORY.md`) | Seven tabs, 6,000+ px Basecamp on a phone | "Existed before" is not a reason to keep |
| One file for everything | 5,200 lines; large unreachable blocks went unnoticed | Split into a few plain files, no build |
| Rich animated hero on every tab | R10, U1 | Keep on Today, shrink elsewhere |
| Approximate sun table | R6 | Compute it |
| No cross-device sync (deferred) | Reasonable | Keep deferred until backup is solid |
