# How Wayfinder picks

The deck has 166 built-in cards: the original 148 and 18 winter and spring additions.

No AI, no server. Code: `js/recommend.js` (rules and the draw), `js/engine.js` (scoring).

## 1. Hard rules: a card that fails one is never dealt

| Rule | Detail |
|---|---|
| Supplies | Everything the card needs is ticked in Settings |
| Time, where, mood | The filters on Today. "Surprise me" ignores these three only |
| Season and months | The card's own limits |
| Weather | No outdoor cards on a wet or wild day, unless you chose "Get out" |
| Daylight | Outdoor cards must fit before sunset; evening and dark-sky cards have their own test |
| Passed today | "Not this one" holds for the rest of the day |
| Rest period | 10 days after doing it (2 for evening cards, 1 if rated "Again soon"); near-identical cards share up to 5 |
| "Not for me" | Card or topic. Absolute |
| Trails | Only the next stop (the machine embroidery trail is open) |
| Unfinished | Offered by "Pick up where you left off", never dealt at random |
| Chores | Never, if set so |

## 2. Weights: how likely each remaining card is

A card starts at 1 and is multiplied by every factor that applies.

| Factor | Multiplier |
|---|---|
| Season's featured category | up to 1.5 (or down to 0.85) |
| Variety: each time its category was logged in the last 4 days | ×0.7 |
| Chore | 0.12 (0.55 for evening tidy cards) |
| Seasonal card | 1.3 |
| First-time card | 0.35 / 1 / 2.2 by your preference |
| Topic you said yes to | 1.6 |
| Trail you've started | 1.3 |
| Your own card | 1.4 |
| "What sounds good" | 1.6 |
| From, or matching, your Curiosity Cabinet | 1.3 |
| Energy, only when you say | see `energyWeight` |
| Fair weather, outdoor card | 1.4 |
| Rated "Again soon" | 1.7 |
| **Learned preference** for the category | 0.5 to 2 (below) |
| Passed on this card in the last 14 days | ×0.85 each, never below 0.6 |
| Passed on this category lately | −4% each, never below 0.8 |
| Category never logged (after 5 log entries) | 1.1 |
| Category missing from the last 12 cards | 1.2 |
| Fits the time well / uses under a quarter of it | 1.15 / 0.75 |
| Shown in the last 3 days | 0.2 today, 0.55 after |

Then two adjustments to the whole deck: from 4 pm gentle cards get up to half the odds, and no category may exceed 45% when three or more are in play.

## 3. Learned preference

Each log entry counts for its category: 1 normally, 0.5 for a one-tap free-time entry, 2.5 for "Again soon", −1.5 for "Not for me", plus or minus for an expedition verdict. The count halves every 45 days, so tastes can change. A positive score *s* gives `1 + s/(s+4)`; a negative one `1/(1 − 0.25s)`, not below 0.5.

It is worked out from the log each time, so there is nothing hidden to get out of step. **Settings → Forget what it has learned** ignores everything before that moment (undoable). The log, "Not for me", "Again soon", expedition answers and "What sounds good" are things you said outright and are kept.

Mood and energy are only ever what you tap. Time of day never sets them.

## 4. The reason under the card

The first of these that is true: picking up where you left off; next trail stop; you asked to see it again; you wondered about it; you enjoyed something similar in the last 3 weeks; enough daylight; new for you; you said it sounds good; you've been enjoying the category; fits your time; you have what you need. Cards you chose yourself get none.

## 5. Other ways to spend the time

Create (make, cook, build), Learn, Explore (wander, dream), Make progress (next trail stop, else your own cards or a chore), Unwind (read, play, nest). Each shows its highest-weighted eligible card. No randomness, so it reads the same each time you open it.
