# Assignment 01: validation report

Branch `claude/brave-goodall-axlsh4`. **Not merged, not deployed.** 50 automated tests pass. Nothing here has been run on a real phone.

## Automated, in this environment

Headless Chromium, phone and desktop sizes, mocked clock, no outside network.

| ID | Result |
|---|---|
| C1 evening variety | Pass: 30+ distinct cards in 100 redraws at 4:30 pm, own cards appear, evening cards lead |
| C2 started card | Pass: preference change, opening another card (accept and decline), removing it |
| C3 typed text and photos | Pass: finish form, nightstand line, failed vision save |
| C4 two tabs | Pass |
| C5 failed save | Pass: warning with export, no success message |
| U13 "Not for me" | Pass: daily draw, Surprise Me, restored card, saved step, Memory Box, unlock list; hidden cards can be brought back |
| R1 photos in backup | Pass: restored on a clean profile |
| R2 persistence and reminder | Pass: browser saying yes and no, reminder interval |
| R3 cache isolation | Pass: another app's caches survive install and update |
| R4 shared origin | Written up in [docs/R4-shared-origin-assessment.md](docs/R4-shared-origin-assessment.md). Assessment only |
| R6 sunset | Pass: 55 dates against PyEphem, worst difference 1.7 minutes |
| R8 safety copies | Pass: one per restore; restore stops if it cannot be written |
| R9 unreadable data | Pass: notice and download |
| R10 idle drawing | Main thread about 22% to 10% with the scene visible, under 1% scrolled away |
| R11 journal and photos | Pass: 2,000 entries intact; cleanup deletes only unreferenced photos, after confirming |
| R12 one version | Pass: interrupted update keeps the old one; upgrade from the current live service worker keeps data |
| Old saved data | Pass: four synthetic fixtures, first release to current |
| Content preserved | Pass: 148 cards, 7 trails, 13 places, 27 built-in books; all 227 page controls |
| Offline, restore, open from disk | Pass |
| Accessibility (axe, WCAG 2 A and AA, seven tabs) | No violations reported, before or after. An automated scan does not prove accessibility |
| Cabin after removing outdoor code | 174 cabin and postcard renders pixel-identical |

## On a real device, by the owner

All **not verified**. Before the first run on your phone, save a backup from the current live app and keep the file.

- [ ] Existing data, photos and vision board appear after the update
- [ ] The installed app switches to the new version (it may take two opens)
- [ ] Back up, then restore, including a photo
- [ ] Airplane mode: the app opens and a card can be logged
- [ ] Finish a card with a long note, switching apps midway
- [ ] Vision Board: sign in, add, edit and delete a pin against your real Drive
- [ ] The scene looks right at the slower frame rate, and dragging it feels acceptable
- [ ] Battery and heat over a few days
- [ ] Sunset against a local almanac on a couple of dates
- [ ] On iPhone: data still there after a week or more without opening

The claude.ai artifact features were kept but not run; that environment is not available here.

## What changes for you

- Sunset times are now calculated. The old monthly table was off by most of an hour in mid-October.
- Backup files are larger because they include photos.
- The scene animates at about 8 frames a second when idle.
- After 6 pm, daytime outdoor cards are no longer offered.

## Still open

- R5: household details in a public repository (not in scope).
- R4: the decision on moving Wayfinder to its own subdomain.
- Trail Log still shows only the latest 40 entries on screen (U5). All are saved and exported.
- Some scene captions still describe a dock or meadow that is no longer drawn, and custom categories add nothing to the cabin. Both predate this work.
- The idle frame rate was lowered instead of redrawing only the moving parts. It met the target with a much smaller change.
- `package.json` is new, for development tools only. The app has no runtime dependency.
