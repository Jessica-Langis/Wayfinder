# Wayfinder feature inventory

Baseline: the deployed version (`origin/main`, commit `bc5135a`).
Compared against: the redesign from the other session (uncommitted `index.html`).

Status key:
- **Preserved**: works the same in both.
- **Enhanced**: kept, and the redesign improves it.
- **Retired**: removed on purpose. The data is still kept.
- **Missing**: in the deployed version, dropped by the redesign without a decision. Restored in this pass.
- **Migration**: the saved data shape changed, so old data needs converting.

## Today

| Feature | Status | Notes |
|---|---|---|
| One card at a time; "I'm doing this", "Not this one", "Done, log it" | Preserved | |
| Time filter | Preserved | |
| Where filter | Preserved | |
| Mood filter (cozy, curious, restless) | Enhanced | New in the redesign |
| Energy (Low, Okay, Up for it); resets each morning | Missing | Restored. It weights the cards and never hides them. Mood is what sounds fun; energy is how much effort you have. |
| Surprise me | Missing | Restored |
| Weather-aware picks: outdoor cards wait out rain, storms, heavy snow and bitter cold; fair days favor going out | Missing | Restored |
| "How was it?" ratings (Again soon, Fine, Not for me) that change how often a card comes back | Missing | Restored. Not shown on First Expeditions, which already ask their own question. |
| "One of your places" on outdoor cards | Missing | Restored. Picks from the places you added, now in the Field Guide. |
| "My free time went to" chips, plus your own chips | Missing | Restored, without the "counts toward this week" wording |
| Morning and evening notes | Preserved | Now follow your greeting tone |
| Nudge in the first week of the month to see last month's postcard | Missing | Restored |
| Memory Box resurfacing | Enhanced | New |
| Curiosity "beginner's first look" | Enhanced | New |
| Compact Today ("Adjust" bar; automatic when opened from the home screen) | Missing | Restored |
| Weekly goal pill ("This week 2 of 3") | Retired | `weekGoal` is kept in your data |

## Scene (hero)

| Feature | Status | Notes |
|---|---|---|
| Sky follows the real clock; sunset chip | Preserved | |
| Winter cabin interior with a frosty window | Missing | Restored |
| Spring orchard with balsamroot | Missing | Restored. The redesign's wildflowers were a simpler version. |
| Summer lake and dock | Missing | Restored, plus the redesign's paddleboarder |
| Fall hillside forest | Missing | Restored. The redesign's gold larches were a simpler version. |
| Scene decorations from the last 30 days, the "Lately:" chip, and a pop when you log something | Missing | Restored |
| Weather in the scene (clouds, rain, fog, snow, wind, storms) and in the sun chip | Missing | Restored. Your setting is kept under `wayfinder.weather`. |
| Holidays and special days, plus holiday greetings | Missing | Restored |
| Birthday balloons and greeting | Missing | Restored |
| Real moon phase; tap it to hear the phase | Missing | Restored |
| Pet (cat, dog or fox, with coat and name) | Missing | Restored |
| Tapping the scene (sparks, birds, ripples, petals, leaves, shooting stars) | Missing | Restored |
| Books finished this year on the cabin windowsill | Missing | Restored |
| Signs in the scene for your own categories | Missing | Restored |
| Seasonal page colors (cabin, orchard, lake, fall) that turn to evening colors | Missing | Restored |
| Edition chip (The Quiet Season and so on) | Enhanced | New |
| Lantern and birds for days in a row | Retired | Nothing is stored for it; it was calculated |
| Preview links (`?season=`, `?hour=`, `?weather=`, `?holiday=`, `?date=`, `?pet=`, `?moon=`, `?scene=`) | Missing | Restored, except `?streak=` |

## Studio

| Feature | Status | Notes |
|---|---|---|
| Design sparks (embroidery machine, hand embroidery, adhesive vinyl, HTV) | Enhanced | Adds drawing and web, seasonal palettes and prompt chips |
| Ideas from Claude on claude.ai | Preserved | |
| "Save for later" sparks that stay in the deck | Preserved as data | Old saved sparks keep working as cards. New saves go to the Inspiration Vault. |
| Blank slate, Remix, Inspiration Vault | Enhanced | New |
| Settings book | Preserved | Now in a collapsed panel |

## Reading

| Feature | Status | Notes |
|---|---|---|
| Nightstand, progress, saved lines | Preserved | |
| The shelf | Preserved | |
| Up next | Preserved | |
| Rating a finished book (Loved it, Liked it, Not for me) | Missing | Restored on the shelf note |
| Find your next book: genres, series starters, Interested or Not for me, built-in list without Claude | Missing | Restored. Keeps `bookPrefs`, `bookNo` and `bookSuggest`. |
| This year's shelf (optional yearly goal, off by default) | Missing | Restored without the "ahead of pace" lines |
| A saved line in the greeting every other day (with a switch) | Missing | Restored |

## Journal → Trail Log

| Feature | Status | Notes |
|---|---|---|
| List of logged afternoons with notes | Enhanced | Adds photos, Keep, and a first-try marker |
| "Season so far" sentence | Enhanced | New |
| Memory Box | Enhanced | New |
| Month in a postcard (scene, what you did, books, a favorite note, save or share) | Missing | Restored as a Trail Log tab. The count of adventures and hours is replaced with a gentle line. |
| Weekly rhythm ring, goal picker, last-7-weeks dots | Retired | `weekGoal` is kept |
| 30-day strip | Retired | |
| Stats (this month, things made, times outside, books this year) | Retired | |

## Supplies → Basecamp

| Feature | Status | Notes |
|---|---|---|
| Supply shelf | Enhanced | Grouped, with new supplies |
| Almost ready | Preserved | |
| Your own cards | Preserved | |
| Greeting tone (Cozy, Playful, Calm, Brief) | Missing | Restored |
| Compact Today setting (Auto, Always, Never) | Missing | Restored |
| Your places | Migration | Moved into the Field Guide as places you added. Nothing is lost. |
| Your own categories (name, color, icon) | Missing | Restored. They work with every mood. |
| A pet in the scene | Missing | Restored |
| Special days (birthday) | Missing | Restored |
| Weather (use my location, refresh, turn off) | Missing | Restored |
| Backup export and import | Enhanced | Asks before replacing. Keeps every field. Adds a copy from before the upgrade. |
| Preferences (free-time start, how often first tries come up, family, chores, season) | Enhanced | New |

## Deck

| Feature | Status | Notes |
|---|---|---|
| Cook category (old free-time "Cooking" and any Cook cards) | Missing | Restored as a category |
| Old cards the redesign dropped: Wind five bobbins, Monogram a towel, Dagger-and-rose patch, Pantry bin labels, "One more chapter" decal, Balsamroot on Saddle Rock, Paddle a calm cove, Read by the water, Curl up with your book, Start a new book, Finish the one you're in, Find a series, Fresh book suggestions, Next in the series | Missing | Restored |
| Old tidying cards (entryway, one drawer, linen shelf, donate bag, kitchen counter, sort vinyl scraps, nightstand) | Missing | Restored as chores, so they're rare by default and can be turned off |
| Build, First Expeditions, Skill Trails, Curiosity Cabinet, Field Guide, seasonal cards | Enhanced | New |

## Not changed

- No cross-device sync. It's still deferred.
- Wayfinder stays independent of the Family Hub.
