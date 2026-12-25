# Wayfinder

*Curiosity looks good on you.*

Wayfinder hands you one small adventure at a time. It might be something familiar and cozy, something creative, or something you've never tried. It only suggests things you can do with the supplies you've ticked as on hand, in the time you have, in daylight if it's outdoors, and in the current season. A pixel-art cabin at the top follows the real clock and the seasons. Its window looks out on the same ridgeline and lake all year: spring blooms and patchy snow, summer's blue water and sage slopes, autumn's golden larches, winter's snow and pines. Dawn, daylight, dusk and night light the sky, the land and the room separately, so any season can be any time of day. The woven rug changes colors with the season and selected holidays. The cabin also shows the weather, the moon phase, your birthday and your pet. Tap it and things happen.

> You don't have to be good at something to enjoy it. You don't have to finish something for it to be worthwhile. And you don't have to know where you're going to start exploring.

## Things to come back for

- **+** beside the gear saves an idea in a few seconds; it becomes a card. Long-pressing the installed icon offers the same.
- **Trail Log → Made** is a wall of what you've made, by season; photos can be added later.
- Today mentions what you did this week in an earlier year, once there is one.
- Winter and spring have extra at-home cards.

## How picks work

Hard rules (supplies, time, daylight, season, weather, "Not for me") decide what can be offered; what you've done and liked tilts the odds. See [docs/RECOMMENDATIONS.md](docs/RECOMMENDATIONS.md). Unfinished activities wait under "Pick up where you left off".

For development: `npm install` turns on a commit hook that re-stamps `sw.js`; `npm test` runs the checks.

## Sections

Four tabs (Today, Explore, Make & Read, Trail Log) and a gear for Settings. A first visit asks three skippable questions: what you have at home, when you're free, and what sounds good.

- **Today**: one card, filtered by time, stay in or get out, mood (what sounds fun: cozy, curious, restless) and energy (how much effort you have: low, okay, up for it). After 4 pm, Today leans toward short evening invitations and familiar favorites without dropping everything else. A card you marked "Not for me" is never offered again until you bring it back in Settings. Evening outdoor cards use today’s remaining daylight, and bread prep only appears if the kitchen supplies are checked in Settings. Passing on a card sets it aside for the day without changing your preferences. Outdoor cards wait out bad weather. "Surprise me" picks something unexpected. Below the card you can tap what your free time went to. Tap "I'm doing this," then "Done, log it." If you come back another day, it asks whether you finished. You can add a note, a photo, and keep it in the Memory Box. Afterward it asks how it went, and that changes how often the card comes back. After a First Expedition it asks: *Would you explore this again?*
- **Explore**
  - *Discover*: the Curiosity Cabinet ("I wonder if I could…"), First Expeditions, and what you've discovered from actually trying things.
  - *Skill Trails*: optional, unlocked paths for hand embroidery, knitting, machine embroidery, drawing, photography, sewing by hand and creative coding. Wayfinder remembers where you left off and sometimes offers the next stop.
  - *Field Guide*: places in Chelan County and bigger trips, filtered by season, with Someday and Been-there marks. Places you add yourself show up here too.
- **Make & Read** holds the next three.
- **Studio**: *Design sparks* (embroidery, vinyl, drawing or a small website), *Blank slate* challenges, *Remix* something you've made, the *Inspiration Vault*, and the vinyl *Settings book*.
- **Reading**: the nightstand with progress and saved lines, a shelf of finished books with ratings, an up-next list, *Find your next book* (genres, series starters, "Not for me"), and an optional yearly shelf.
- **Vision**: a vision board saved to your own Google Drive. Make a board for each room or goal, pin pictures and notes, mark each one Idea, Planned or Done, and reorder or move pins between boards. Connect it once in Settings.
- **Trail Log**: a short "season so far" summary, every logged afternoon (searchable, and each can be edited or deleted), the Memory Box, and *Postcards*, a picture of each month that you can save or share.
- **Settings** (the gear): supplies, "Almost ready," your own cards, your own categories, greeting tone, compact Today, your pet, special days, weather, preferences, and backup and restore.

The categories are Make, Build, Learn, Wander, Nest, Read, Cook, Dream and Play, plus any you add. Household chores are rare by default and can be turned off. Family ideas are off by default.

## Saved next steps

Use **Save for a night like this** on a Today card, or **Add a next step** in Today, Reading, Studio or Explore. Each area holds one saved step. Add the exact place you want to pick up, like opening a sample at chapter two or measuring one edge of the pool. Set an earliest date if the step needs to wait, such as baking an overnight dough.

Today can show one saved step that fits the time, place and energy you selected. Outdoor steps also need daylight and suitable weather when weather data is available. A step stays saved until you edit, replace or remove it. It is included in your Wayfinder backup.

## Seasons

| Season | Edition | Leans toward |
|---|---|---|
| Dec–Feb | The Quiet Season | making, learning, reading, cozy exploring |
| Mar–May | The Awakening | discovery, wildflowers, new beginnings |
| Jun–Aug | The Long Days | water, forests, spontaneous adventures |
| Sep–Nov | The Golden Hour | larches, photography, textures, reflection |

## Running it

It's a static site with no build step: `index.html`, `css/` and `js/` (ordinary scripts, loaded in order). Open `index.html` in a browser, or serve the folder with any static host. GitHub Pages works. On a phone you can add it to the home screen. A service worker keeps it working offline; when a new version has downloaded, a notice offers to reload.

**After changing any file the page loads, run `npm run stamp` and commit `sw.js` too.** The stamp records each file's fingerprint. Without it, phones that already have the app keep the old version.

## Tests

```bash
npm install
```

```bash
npm test
```

The tests run in headless Chromium and never contact anything outside the machine.

Preview links: `?season=cabin|spring|lake|fall` (the window's season: winter, spring, summer, autumn), `?hour=`, `?weather=`, `?holiday=`, `?date=`, `?pet=`, `?moon=`, `?scene=`, `?pan=0..1` (horizontal framing when the artwork is cropped).

## Data

- Everything saves to the browser's `localStorage` under the key `trailhead.v1`. Older saved data is upgraded in place, and nothing is lost: fields the app no longer uses are kept, and anything it can't read is set aside instead of deleted, and Today tells you so. Before the first upgrade it keeps a copy of your data, and Settings → Backup can download that copy.
- Weather settings are saved separately under `wayfinder.weather`. Weather comes from Open-Meteo and is only fetched if you turn it on, by sharing a location or typing a town. The forecast window is a forecast, not a promise.
- Photos are compressed and stored in the browser's IndexedDB on that device. Backup files include the photos attached to journal entries. Settings can find photos nothing refers to and delete them after asking.
- Vision board pictures go to a Google Drive folder (one subfolder per board) and captions and notes to a Google Sheet, through `vision_gas_script.gs`, an Apps Script you deploy under your own Google account. Setup steps are at the top of that file. Only Google accounts on the script's `ALLOWED_EMAILS` list can sign in, and the sign-in must be made for the script's `CLIENT_ID`. The folder ID, sheet ID, client ID and email list live in the script's Script Properties, not in this repo. Sign-in needs the hosted site (or localhost), not a file opened from disk. The script link and a 30-day sign-in are saved on each device under `wayfinder.visionlink` and aren't in backups. Pictures are copied to the device the first time they're shown so the board loads quickly. Deleting a pin or board moves its pictures to the Drive trash.
- Use **Settings → Backup** to save a JSON file, and **Restore from a backup** to load one on another device. Each restore first keeps a copy of what it replaces. A reminder appears every 14 days (7, 30 or off are selectable).
- On claude.ai, the artifact version also syncs through your account and can use Claude for sparks, remixes and curiosity cards. Outside claude.ai, built-in ideas are used instead.

## Notes

- The cabin art is in `scene/src/` (wide and portrait recliner cabin images with the glass cut out, one continuous view per season, and pixel sprites for pets and holiday decorations). Seasonal decorations follow the holiday calendar, and recent activities add their own props on the same pixel grid. The `01`–`05` images in `scene/` are the design references. `python scene/build-art.py` packs it into `scene/cabin-art.js`, which the page loads. If that file is missing, the older drawn cabin is used.
- Sunrise and sunset are calculated for the place you chose for weather, or the Wenatchee, WA area (within 2 minutes of an independent astronomy library on the dates tested).
- The retired outdoor scenes are kept in `archive/outdoor-scenes/`.
- Places are for Chelan County. Check conditions, closures, seasonal access and permits before you go.
