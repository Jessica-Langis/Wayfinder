# Assignment 01: Stabilize, protect and restructure

**Status: implemented on the branch, awaiting owner review. Not merged or deployed. Results are in the [validation report](WAYFINDER_VALIDATION_01.md).**

No earlier Assignment 01 text exists in this repository. This brief is built from the [upgrade roadmap](WAYFINDER_UPGRADE_ROADMAP.md) and the owner's added requirements. Finding IDs refer to the [audit](WAYFINDER_AUDIT.md) and its companion documents.

## Scope

**In:** roadmap 0.1–0.6, 1.6 (protect data), 4.1 (dead code), 4.2 (split files), 4.3 (lighter scene), plus R3, R4, R8, R9, R11, R12, R2 and U13.

**Out:** the rest of Phase 1 (1.1–1.5), Phases 2 and 3, 4.4, and every new product feature. Roadmap criteria apply to the in-scope items only. R5 (household details in a public repository) was not listed and stays open.

## Rules

- Work on a branch. No merge and no deploy without owner approval.
- The app works at the end of every step.
- Preserve all activity cards, skill trails, expeditions, reading history, creative tools, custom categories and Vision Board features. Removing any needs explicit permission.
- Keep the storage keys and `wayfinder-photos`. Every old save and backup file still loads.
- No build step and no runtime dependency. Playwright and a sunset reference library are development-only.

## Defaults, unless the owner says otherwise

| Question | Default | Why |
|---|---|---|
| D1: evening deck | Gentle cards favored, not exclusive | Fixes C1 |
| D5: claude.ai code | **Keep** | It powers creative tools; removal is not authorized |
| D6: split files | Yes, ordinary scripts, no ES modules | Opening `index.html` from disk keeps working |
| Vector fallback cabin | **Keep** | It runs when the art fails to load, so it is not unreachable. This corrects the audit's "Remove" |
| Backup reminder | 14 days; 7, 30 or off selectable | R2 |

## Sequence

A step starts only when the one before passes its tests.

### 1. Baseline tests (0.1)

- Tests for draw, Surprise, start, log, restore, migration and offline, run by one command against the unchanged app.
- Fixtures for each historical data shape, built from git history: first release, `bc5135a` (deployed), the redesign and current schema 5. They are synthetic; an export from the owner's device would be a better fixture and stays out of the repository.
- Known defects are recorded as expected failures, so each fix flips one.

### 2. Recommendation and data-loss defects

| ID | Done when |
|---|---|
| C1 | At 4:30 pm, 100 redraws show 30+ distinct cards; own cards appear; evening cards still lead |
| C2 | No action replaces or discards a started card without asking |
| C3 | Typed text and chosen photos survive any tap and any failed save |
| C4 | Two open tabs both keep their entries |
| C5 | A failed save shows a warning with export, and no success message |
| U13 | A card rated "Not for me" is never offered by the daily draw, Surprise Me, evening pool, trail next step, saved next step, restored card or resurfacing. Opening it yourself still works |
| R11 (journal) | The 600-entry cap is gone; 2,000 entries save, reload, export and restore intact |

Ratings on books and topics marked "no" are checked on the same pathways.

### 3. Backup, storage and service worker

| ID | Done when |
|---|---|
| R1 | A backup restored on a clean profile brings back photos; older backup files still load |
| R2 | Persistence is requested where supported, a refusal is handled, and the reminder follows its setting |
| R8 | A new restore never overwrites an earlier safety copy; if the copy cannot be written, restore stops and nothing changes; copies are removed only by the owner |
| R9 | Unreadable data produces a visible notice with a download, on Today |
| R11 (photos) | Cleanup removes only photos that no journal entry, draft **or safety copy** refers to, after showing the count and getting confirmation |
| R3 | Only `wayfinder-` caches are deleted; a planted foreign cache survives install, update and activation |
| R12 | Page, scripts, styles and art are cached and replaced as one version; an interrupted update leaves the old set working |
| R4 | A written assessment of what another page on the same origin can read, including the Vision sign-in token, with options. No origin move in this assignment |
| 0.6 (R6) | Within 5 minutes of an independent reference on the 1st and 15th of each month and both sides of each daylight-saving change |

R12 comes before the split, because more files mean more ways to mismatch.

For sunset, the reference is a separate astronomy library used only in tests, not the formula the app uses. A few dates should also be checked against a published almanac.

### 4. Split the application (4.2)

One area per commit, tests after each: styles, content (cards, trails, places, books), storage, recommendation, tabs, scene. No behavior changes in these commits.

**Extension points** come from the split itself and add no features:

- All suggestions pass through one selection module, where context can later be considered.
- All saved data passes through one storage module with versioned migrations, where projects and journeys can later be added.
- Cards, journal entries and photos keep stable IDs, so later records can link to them.

### 5. Remove obsolete code (4.1, S1)

The outdoor scenes are drawn by code, so the code is the artwork. Before removing anything:

1. Render each season, time of day and weather state to images.
2. Copy the painting code, its sprites and the `scene/01`–`05` references into `archive/outdoor-scenes/`, with notes on the source commit and how to restore it.
3. Keep the archive non-runnable against live data: a page on the same site would otherwise read and write the real saved data.

Then remove only code shown to be unreachable. Cabin screenshots must match before and after.

### 6. Rendering and idle use (4.3, R10)

Stop drawing when the hero is off screen or the tab hidden, redraw only what moves, and lower the frame rate. Done when headless idle main-thread use falls from about 28% to under 5% with the hero hidden, and is at least halved with it visible. The roadmap's "under 5% on your phone" can only be confirmed on the phone.

### 7. Regression

Full test run, accessibility scan, offline and update tests, and a before-and-after inventory showing every preserved feature still present.

## Validation report

Results are listed in two separate tables, and nothing in the first counts as the second.

| Automated, in this environment | On a real device, by the owner |
|---|---|
| Chromium with phone and desktop sizes and a mocked clock | Installed app and browser on the actual phone |
| Migration, restore, two-tab, storage-full, offline and update tests | iOS Safari storage and persistence behavior |
| Cache isolation, sunset comparison, idle CPU | Battery, heat and smoothness |
| Vision Board against a mocked script | Vision Board against the live Google Drive |

The report ends with a short device checklist for the owner. Unrun items are marked "not verified".
