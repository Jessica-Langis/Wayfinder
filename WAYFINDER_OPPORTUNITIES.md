# Wayfinder opportunities

The test for each idea: does it make opening the app tomorrow more worthwhile, without adding pressure, cost or chores?

## Comparable tools

Based on search summaries and store listings, not hands-on trials.

| Tool | What it does | Worth borrowing | Not borrowing |
|---|---|---|---|
| [Offline Activities](https://apps.apple.com/us/app/offline-activities/id6757677211) | Suggestions, random picker, custom lists, on-device data | Confirms the basic shape; too few ratings to judge | — |
| [MoodTwist](https://apps.apple.com/tm/app/id6756835307) | Ideas from mood, weather, time of day, time available; paid tier | Ask very little, then offer | Subscription |
| [Finch](https://apps.apple.com/app/1528595748) | Companion pet that grows as you do things | A gentle reason to return; Wayfinder already has a pet and a room | Tasks-and-streaks framing |
| [Jelu](https://github.com/jshwrner/jelu), [BookLogr](https://github.com/Mozzo1000/booklogr) | Self-hosted reading trackers with import and export | Import a reading history by CSV (Jelu lists Goodreads and StoryGraph) | Running a server |
| [Open Library API](https://openlibrary.org/dev/docs/api/search) | Free book search by title and subject | Replace the 27-title list | Depending on it offline |

The market has many activity pickers and trackers. Wayfinder's edge is not the picker. It is **personal fit** (your supplies, your light, your places, your half-finished projects) plus **calm** (no streaks, no account). Invest there.

## Feature enhancements

All are free and need no AI. Effort and risk as in the main audit.

| ID | Idea | Why it matters | Sev of gap | Effort | Risk | Depends on |
|---|---|---|---|---|---|---|
| F1 | **Pick up where you left off**: started and "not finished" cards come back first | Finishing is the payoff; data exists | High | M | Low | C2 |
| F2 | **Learn from you**: ratings, verdicts, passes and log history shape the draw; show "because you liked…" | Makes picks feel personal | High | M | Low | C1, R7 |
| F3 | **Daylight and weather window**: "Good paddle weather until 6:10" with accurate sun and an hourly forecast from the weather service already used | The most local, hardest-to-copy feature | Medium | M | Low | R6 |
| F4 | **Free-time profile**: days and hours, so weekends and short days get sensible defaults with no tapping | Removes daily data entry | Medium | S | Low | U2 |
| F5 | **Quick add anywhere**: one button to capture an idea, place or book | Your own items are what keep it fresh | Medium | M | Low | S3 |
| F6 | **Supply nudges**: "Three cards open up if you have yarn"; mark supplies used up | Grows the pool; "Almost ready" already half does this | Low | S | Low | — |
| F7 | **Complete backup**: one file with photos, one-tap share to Drive or Files, gentle reminder | Protects the memory that makes it valuable | High | M | Medium | R1, R2 |
| F8 | **Look back**: "This week last year", photo-led month postcards | Reward for returning, no streaks | Low | S | Low | F7 |
| F9 | **Book search and import** through Open Library and CSV | Less typing; far better finder | Low | M | Low | — |
| F10 | **Card packs**: add and edit many cards as a simple text list | Fresh content without code changes | Medium | M | Low | U3 |

For all F items: user impact is in "Why it matters", evidence is the current behavior listed in the [feature inventory](WAYFINDER_FEATURE_INVENTORY.md), and the affected file is `index.html`. Acceptance criteria are in the [roadmap](WAYFINDER_UPGRADE_ROADMAP.md).

## Long-term strategic opportunities

| ID | Opportunity | Value | Cost and infrastructure | Effort | Risk | Depends on | Recommendation |
|---|---|---|---|---|---|---|---|
| L1 | Sync between phone and computer | Same history everywhere | Free if it reuses your Apps Script and Drive; needs conflict handling and upkeep | L | High | C4, F7, D3 | Only if you use two devices |
| L2 | One gentle daily reminder | Gets it opened at the right moment | A calendar file (`.ics`) you add once is free and serverless. Web push needs a server | S (calendar) | Low | F4 | Do the calendar version |
| L3 | Connect to your calendar to know when you're free | No input at all | Google permissions, ongoing maintenance | L | Medium | F4 | Defer |
| L4 | AI-written cards and sparks | Endless variety | Paid API, key handling, a proxy server | M | Medium | — | Don't. 148 cards used properly, plus your own, is plenty |

`HANDOFF.md` and the older inventory record that Wayfinder stays independent of the Family Hub. Nothing here changes that.

## What exceptional looks like

At 2 pm you open it. One card: the embroidery you started Tuesday, or, since it's clear until 6, the short hike you marked "Someday". One tap to start. Afterward, a photo if you like. In December it shows you what June looked like. You never filled in a form to get any of that.
