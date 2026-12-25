# Assignment 03: recommendations, continuity and content

Branch `claude/assignment-03-recommendations`. **Not merged, not deployed.** 83 automated tests pass (65 from Assignments 01 and 02, 18 new). Nothing has been run on a real phone.

## What was built

| # | Asked for | Done |
|---|---|---|
| 1 | Recommendation intelligence | Hard rules and weights separated; time, daylight, season, weather, supplies, likes, energy, ratings, verdicts, recency, unfinished, trails, interests and your own cards all count ([details](docs/RECOMMENDATIONS.md)) |
| 2 | Resume and continuity (F1) | Any number of unfinished activities, each with its note, ticked steps and photo. Resume, put off, finish, let go (with undo). "Interrupted" (moved on) and "postponed" (chose to) are kept apart; three postponements stop the reminders |
| 3 | Personalization (F2) | Deterministic learned weights that fade over time, weak skip signals, variety cap, reset with undo |
| 4 | Explanations | One line, only from factors that apply |
| 5 | Free-time profiles | Weekdays, weekends, any single day; optional; a tap on Today overrides for that day |
| 6 | Alternatives | Create, Learn, Explore, Make progress, Unwind, behind one link |
| 7 | Weather and daylight | Dry, mild window before sunset, worded as a forecast with the time it was read; town can be typed; sunrise and sunset follow the chosen place; dropped after 6 hours or when off |
| 8 | Content | 39 entries in the [corrections register](docs/CONTENT_CORRECTIONS.md); ids unchanged; no cards added or removed |
| 9 | Journey foundation | Below |
| 10 | R5, stamping | Below |
| 11–12 | Validation and documentation | This report, [simulation results](docs/SIMULATION_RESULTS.md), [screenshots](docs/screenshots-03) |

## Before and after

From [the simulation](docs/SIMULATION_RESULTS.md), eight fixed runs per simulated person:

| | Before | After |
|---|---|---|
| First card is one they take up (likes making and learning) | 31% | 40% (44% in the last 30 days) |
| Same, likes reading and games | 32% | 40% |
| Same, takes anything (control) | 60% | 60% |
| Categories seen | all 8 | all 8 |
| Narrowest 14 days, categories | 5.0–5.5 | 4.4–5.0 |

Personalization helps, modestly, and costs about half a category of variety in the narrowest fortnight. These are invented people; only use will show whether it feels right.

## Automated, in this environment

Headless Chromium, mocked clock, weather and geocoding; no outside network. New tests cover hard rules across four seasons, times of day and rain; no inferred mood or energy; learning, fading, reset and variety; "Not for me" and repeated skips; several unfinished activities; postponing; progress photos through to the log and backup; trail progression; alternatives; free-time profiles and overrides; forecast, stale, offline and off; old data; and the start button on all 148 cards at 390×664. The axe scan reported no violations on Today, a started card, the open lists and Settings, phone and desktop. A scan does not prove accessibility.

## Changed along the way

- **An Assignment 02 gap:** the "Start is visible on a small phone" test failed on `main` in one run, because it only saw whichever card was dealt. Start now sits directly under the title and every card is checked.
- With something unfinished showing, Resume is on screen but the new card's Start button may need a scroll.
- The old "recently done" penalty ignored dates and swamped learning; it now covers 4 days.
- Leaving a started card now keeps it under "Unfinished". The confirmation now says so.

## R5 and service worker

Family members, routine, wake time and similar were removed from card text, the page, the AI prompt, the dateline and the script comments. Your own settings and log stay in your browser and are untouched.

**Still exposed, and only you can decide:**
- The repository is public, and earlier commits still contain the old card text and documents.
- Commit metadata carries your personal email address.
- Place names, coordinates (on one card and the sunset default) and the Field Guide still show the region. They are content.
- Removing history would need a rewrite; hiding it would need a private repository (Pages then needs a paid plan). Neither was done.

`sw.js` is now re-stamped by a commit hook (turned on by `npm install`) and checked by a GitHub Actions workflow on pull requests. Pages still deploys whatever lands on `main`: to block a bad merge, require the "Checks" status in the branch protection settings.

## Not verified

- [ ] Anything on a real phone, installed app or screen reader
- [ ] The live weather and town-lookup services (both mocked)
- [ ] The GitHub workflow, until a pull request runs it
- [ ] Whether the recommendations feel better to you

## Limitations

- Learning works on categories, not on finer tastes within one.
- Days are compared by date, so "recent" is coarse.
- A town in another time zone would show sunset in your device's time.
- The forecast is only today's, and only while the app is open.
- Some outings (snowshoeing) are longer than the longest time choice.
- Steps can be ticked on a started card only; books keep their own page tracking.

## Foundation for Assignment 04

Journeys can be built from what is already saved, without a task manager or copies of data:

| Already there | Role in a journey |
|---|---|
| `TRAILS` (card ids in order) and `trailMarks` | An ordered path and its progress |
| `TRAIL_OF`, `topic`, expedition verdicts | Where a first try leads |
| Curiosity Cabinet, `CURIO_MAP`, `fromCurio` cards | The "I wonder" that starts one |
| Own cards | Steps of a personal project |
| `unfinished` | The step in progress, with note, ticks and photo |
| Saved next steps | What to do next time |
| Log entries (card id) | History, photos and reflections |
| `SIMILAR` | Activities that stand in for one another |

**Proposed Assignment 04**
1. A journey is a named list of card ids plus a note; trails become built-in journeys. Progress is read from the log, never stored twice.
2. Personal projects: group your own cards, reorder them, see the photos in sequence.
3. After a first expedition you liked, offer the matching journey.
4. Merge saved next steps, "save for a night like this" and unfinished into one place (audit S3), with migration.
5. Before starting: use this version for two weeks, and let that decide what to change in the weights.
