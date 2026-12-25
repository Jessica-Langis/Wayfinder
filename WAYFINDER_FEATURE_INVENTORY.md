# Wayfinder feature inventory

What the app does now (`94fa7ef`), as opposed to what documents say. The older [`FEATURE-INVENTORY.md`](FEATURE-INVENTORY.md) compares two past versions and is out of date; this one replaces it for planning.

**Status:** ✅ ran and worked · ◐ works with a problem · 📖 present in code, not exercised · ⛔ cannot work on this site · 💀 unreachable code
**Verdict:** Keep · Fix · Simplify · Merge · Remove · Ask (owner decides)

## Since this inventory

The tables below describe `94fa7ef`. Added or changed since:

| Feature | Assignment |
|---|---|
| Four tabs and a Settings gear; three first-visit questions | 02 |
| Edit, delete and undo; searchable full log; "Did you finish?" | 02 |
| Unfinished activities with notes, ticks and photos | 03 |
| Learned preferences with reset; a reason under the card | 03 |
| Other ways to spend the time (five intentions) | 03 |
| Usual free time by weekday, weekend or day | 03 |
| Forecast window; typed town | 03 |

## Purpose and audience

A personal afternoon companion for one person: one small, doable thing at a time, fitted to what they own and the time and light they have, with no streaks or pressure (`HANDOFF.md`). It is built for its owner, not a general public: place names, supplies and card text are specific to them.

## Today

| Feature | Status | Verdict | Note |
|---|---|---|---|
| One card, start, "Not this one", log with note and photo | ◐ | Fix | C2, C3 |
| Time, Where, Mood, Energy filters | ◐ | Simplify | Mood and energy overlap; energy only weights |
| Evening mode after 4 pm | ◐ | Fix | C1 |
| Surprise me | ◐ | Keep | U13 |
| "How was it?" ratings | 📖 | Keep | Underused: only changes weighting and cooldown |
| First Expedition verdict | ✅ screen appears | Keep | |
| Saved next step | 📖 | Merge | Promising; see S3 |
| Save for a night like this | 📖 | Merge | S3 |
| "My free time went to" chips | ✅ | Keep | Cheapest way to log |
| Memory Box resurfacing, recap nudge | 📖 | Keep | |
| Compact Today | ✅ | Keep | Hides mood and energy |

## Explore

| Feature | Status | Verdict | Note |
|---|---|---|---|
| Curiosity Cabinet | ◐ add and remove ran | Merge | Remove has no confirmation |
| First Expeditions (16 cards) | 📖 | Keep | Never drawn after 4 pm |
| What you've discovered | 📖 | Merge into Log | |
| Skill Trails (7) | 📖 | Keep | Strong and underused; same evening problem |
| Field Guide, own places | 📖 | Keep | Static list; no links or maps |

## Studio

| Feature | Status | Verdict |
|---|---|---|
| Design sparks, Blank slate, Remix | 📖 | Simplify to one "Give me an idea" |
| Inspiration Vault | 📖 | Merge |
| Settings book (vinyl cutter settings) | 📖 | Keep; practical |
| Claude-generated sparks and curiosity cards | ⛔ | Remove unless the artifact is used |

## Reading

| Feature | Status | Verdict | Note |
|---|---|---|---|
| Nightstand, progress, saved lines | 📖 | Keep | No way to remove a book once started |
| Shelf and ratings | 📖 | Keep | |
| Yearly shelf (off by default) | 📖 | Keep | |
| Book finder | ◐ | Simplify | 27 built-in titles run out quickly |
| Up next | 📖 | Keep | |
| Saved line in the greeting | 📖 | Keep | |

## Vision, Trail Log, Basecamp

| Feature | Status | Verdict | Note |
|---|---|---|---|
| Vision Board (Drive and Sheets) | ◐ mocked failure only | Ask | S5; live backend untested |
| Log list and Keep | ◐ | Fix | U3, U5 |
| Memory Box | 📖 | Keep | |
| Monthly postcards | 📖 | Keep | |
| Supplies, Almost ready | ✅ filtering | Keep | Make this part of setup |
| Own cards | ◐ | Fix | No edit; hidden at night (C1) |
| Own categories | 📖 | Simplify | "Remove" only hides |
| Preferences | ◐ | Fix | C2 |
| Pet, special days, greeting tone | 📖 | Keep | Charming; low cost to keep |
| Weather (location only) | 📖 | Fix | No manual town option; live service untested |
| Backup and restore | ✅ text data | Fix | No photos (R1) |

## Platform and scene

| Feature | Status | Verdict |
|---|---|---|
| Offline via service worker | ✅ | Keep; fix cache cleanup (R3) |
| Add to home screen | 📖 | Keep; one image serves both icon purposes |
| Cabin hero with time, season rug, weather, moon, pet, holidays | ◐ | Keep; lighten (R10) |
| Spring orchard, summer dock, fall forest outdoor scenes | 💀 | Remove (S1) |
| Vector fallback cabin | 📖 only if art fails to load | Keep; it is reachable |
| Streak lantern and birds | 💀 | Remove |
| claude.ai sync, sampling, downloads | ⛔ | Ask (S2) |

## Placeholder, abandoned, underused

- **Abandoned:** `weekGoal` (retired, data kept), streak drawing, outdoor scenes.
- **Placeholders:** none found as visible "coming soon" items. The finder's "Ask Claude" message points at something absent.
- **Underused data:** ratings, expedition verdicts, journal history, notes, photos, books, places marked Someday. All could shape suggestions (see Opportunities).

## Where documents and code disagree

| Claim | Reality |
|---|---|
| `FEATURE-INVENTORY.md`: orchard, lake and fall scenes "Restored" | The scene is always the cabin (`buildScene` passes `"cabin"`) |
| Basecamp: pet sits on the dock, lounges in the meadow | Not drawn |
| README: Today "favors" evening cards | It restricts to them |
| `HANDOFF.md`: lists sections, optional service worker | Vision tab and worker since added |

## Simplification and removal findings

| ID | Change | Sev | Impact | Effort | Risk | Depends on | Evidence |
|---|---|---|---|---|---|---|---|
| S1 | Delete unreachable scene and streak code (archive the artwork first); fix the text | Medium | Faster, maintainable, honest | M | Medium: shared helpers, verify with screenshots | R7, D8 | `index.html:2707, 4432`; large parts of 2850–4260 |
| S2 | Remove claude.ai artifact paths, including remote-replaces-local sync | Low | Less to break | S | Low | D5 | `index.html:5203-5222` |
| S3 | One "Saved for later" list in place of next step, night save, vault and up next (books may stay separate) | Medium | One place to look | L | Medium: data migration | R7, C4 | Today, Studio, Explore, Reading |
| S4 | Four tabs: Today, Explore, Make & Read, Log; Settings behind a gear | Medium | Easier to find things | L | Medium | D2 | U7 |
| S5 | Remove or tuck away Vision Board | Low | Less surface and setup | S | Low; Drive files stay | D4 | `vision_gas_script.gs` |
| S6 | Retire `FEATURE-INVENTORY.md` and `HANDOFF.md` or mark them historical | Low | Fewer false claims | S | None | — | Table above |
