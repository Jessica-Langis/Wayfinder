# R4: shared-origin storage and sign-in exposure

## What is shared

The app is served from `https://jessica-langis.github.io/Wayfinder/`. A browser separates storage by origin (scheme, host, port), **not by path**. Every GitHub Pages project under the same account is the same origin, so a script on any of them can read and change:

| Item | Where | What it exposes |
|---|---|---|
| `trailhead.v1` and its safety copies | localStorage | The journal, books, notes, birthday, everything |
| `wayfinder.visionlink` | localStorage | The Apps Script address and a **30-day sign-in session** |
| `wayfinder.vision` | localStorage | Vision board names, captions, notes and links |
| `wayfinder.weather` | localStorage | Approximate location (rounded to 0.1°) |
| `wayfinder-photos` | IndexedDB | Journal photos and cached vision pictures |
| `wayfinder-app-*` caches | Cache Storage | The app's own files; another page could replace them and so change the app |

A service worker on another path cannot intercept Wayfinder's pages (scope limits that), and the scope fix in R3 does nothing to stop another app deleting Wayfinder's caches.

## What the sign-in token allows

Whoever holds the session and the script address can call `vision_gas_script.gs` as the signed-in person: read, add, change and delete boards and pins, inside the one configured Drive folder and Sheet. It gives no access to the Google account itself or other Drive files. The script stores only hashes of sessions and expires them after 30 days.

## How likely

It needs hostile or compromised code on the same origin: another project of the same owner, a third-party script one of them loads, or an injection bug in one of them. Wayfinder itself loads no third-party scripts. Google Fonts supplies CSS only; Google sign-in loads a Google script when you connect the Vision Board.

**Not assessed:** the other apps on this origin. This work had access to the Wayfinder repository only, so whether any exist, and what they load, is for the owner to check.

## Options

| Option | Effect | Cost | Note |
|---|---|---|---|
| Keep as is | None | None | Reasonable if every Pages app on the account is yours and loads no third-party scripts |
| Custom subdomain for Wayfinder | Separate origin, fully isolated | A domain, if you don't own one | Data does **not** follow: back up first, restore after. Add the new origin to the Google sign-in client |
| Separate GitHub account or organization | Separate `github.io` origin | Free, some upkeep | Same data move |
| Shorter vision sessions, plus "sign out everywhere" | Smaller window for a stolen token | A script change and redeploy | Does not protect local data |

**Recommendation:** check what else is published under the account. If anything there is not yours or loads third-party scripts, move Wayfinder to its own subdomain. No origin move was made in this assignment.
