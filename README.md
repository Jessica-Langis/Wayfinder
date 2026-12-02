# Wayfinder

One small adventure for this afternoon.

Wayfinder hands you one ready-to-do thing each afternoon: something to make, learn, wander, tidy, read or plan. It only suggests ideas that use supplies you already have. A painted mountain-and-lake scene at the top follows the real clock, from afternoon gold to sunset to stars.

The scene changes with the seasons:

- **Winter (November to February):** inside a log cabin, looking out a big frosty window at falling snow, with the fire going.
- **Spring (March to May):** an orchard in bloom up close, balsamroot on the foothills and petals in the air.
- **Summer (June to August):** the lake.
- **Fall (September and October):** a hillside forest turning orange, red and gold, mixed with evergreens, with leaves drifting down.

It also remembers what you've been spending your afternoons on over the last 30 days, and adds it to the scene: a reader by the fire (or on a blanket in the orchard), garland and string lights, handmade bunting or an embroidery hoop, boots and snowshoes or a tent, a knitting basket or birds at the feeder, a paddleboard waiting for summer or a kite, a game controller and popcorn on the rug, or a pot of soup steaming on the hearth. Whatever you've done most is featured, and anything else that's a good share of your time shows up too.

It can also show today's weather: clouds, rain streaking down and beading on the cabin glass, fog drifting over the lake, snow, a windy day that hurries the petals and leaves along, and storms with the odd flash of lightning. The sun label then leads with the temperature, like "41° rain · Sunset 4:12 PM". Turn it on in **Supplies → Weather** with *Use my location*. Your location is rounded to about 7 miles, kept on that device, and sent only to [Open-Meteo](https://open-meteo.com), a free forecast service with no account. It refreshes every 30 minutes; with it off, the scene stays fair-weather.

The scene answers when you tap it: the cabin fire flares up and throws sparks, the sun glows, tapping the moon or the night sky sends a shooting star across, and the daytime sky (or the cabin window) sends a few birds flying. Tap the lake for ripples, the orchard for a puff of petals, or the fall trees for a flurry of leaves. When they're in the scene, the loon dives and pops back up, the kite loops the loop, and the owl bobs and hoots. On Android the phone gives a tiny buzz. With reduced motion turned on in your device settings, the scene stays still.

It dresses up for special days, and the greeting changes to match: fireworks for New Year's and the Fourth of July (with a flag on the shore and reflections on the lake), a heart garland in the cabin window for Valentine's Day, a rainbow with a pot of gold and clovers for St. Patrick's Day, eggs and a hopping bunny for Easter, fireflies on the longest days of June, jack-o'-lanterns and bats the week before Halloween, a leaf garland and a pie for Thanksgiving, and all December a wreath on the window, stockings and lights on the mantel, presents on Christmas Eve and Day, and Santa's sleigh crossing the window that night. Add your birthday in **Supplies → Special days** for balloons and a birthday greeting.

Showing up is noticed, quietly. Log something two days running and a lantern appears (hanging in the cabin window, on a shepherd's hook in the orchard and the fall meadow, or on a post on the dock), and it burns a little brighter each day you keep going, brightest at two weeks. At three days a pair of birds settles in beside it, and at a week a little one joins them. Today never counts against you until it's over, and there's no counter anywhere: if the days run out, the lantern just waits for next time. Tap it to hear how long it's been lit.

At night the moon shows its real phase for the date (lit on the right while it grows, on the left while it shrinks), outside and through the cabin window, and a bright moon lays a path of light across the lake. Tap the moon to hear the phase and how long until the next full or new moon.

Pick a pet in **Supplies → A pet in the scene**: a cat (orange tabby, black, gray or calico), a dog (golden, black, brown or white) or a fox, with an optional name. It sits by the hearth in the cabin, lounges in the meadow in spring and fall, keeps you company at the end of the dock in summer, and curls up asleep with drifting z's after dark. The fox stays wild: in winter it sits in the snow outside the window. Tap your pet for a few hearts and a hello. It shows up on your monthly postcards too.

To preview, add `?season=cabin` (or `spring`, `lake`, `fall`) and/or `?scene=read` (or `make`, `wander`, `learn`, `nest`, `dream`, `play`, `cook`, `all`) to the address, for example `?season=cabin&scene=all`. Add `?weather=clear` (or `partly`, `cloudy`, `fog`, `rain`, `snow`, `storm`, plus `&wind=1` for wind) and `?hour=17` to try any sky. Use `?holiday=halloween` (or `newyear`, `valentine`, `stpat`, `easter`, `solstice`, `july4`, `thanksgiving`, `christmas`, `xmaseve`, `xmas`, `birthday`) or `?date=2026-10-31` to see a special day. Add `?streak=7` to see the lantern and birds. Add `?pet=cat` (or `dog`, `fox`) and `&coat=0` to `3` to try a pet. Add `?moon=0.5` (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter) with `?hour=21` to try a phase.

## Tabs

- **Today**: one card, filtered by how much time you have and whether you want to stay in or get out. *Energy* (Low, Okay, Up for it) steers the deck for the day: low leans short, cozy and at home; up for it leans longer and outdoors. It resets each morning. *Surprise me* deals anything you have the things for, any length, in or out. With weather on, outdoor ideas sit out rain, storms, heavy snow and bitter cold (unless you chose *Get out*, when the card just warns you), and a fair, mild day nudges them up. When you log something, its decoration pops into the scene up top. Tap "I'm doing this," then "Done, log it." Mark how it went (*Again soon*, *Fine*, *Not for me*) and the deck shows that idea more or less often. Outdoor ideas only appear when there's enough daylight left from 2 PM on, and seasonal ones only in their months. "This week" shows afternoons logged against your weekly goal. Below the card, *My free time went to* logs whatever the afternoon actually went to (video games, chores, reading, cooking, crafting, or your own) with one tap. It counts toward the weekly goal and the scene; tap again to take it off.
- **Studio**: *Design sparks* (type a theme, get three embroidery or vinyl ideas) and a *Settings book* for cut and press settings that worked.
- **Reading**: nightstand with progress and saved lines, a shelf of finished books, and an up-next list. *This year's shelf* sets a yearly goal (6 to 52 books) and fills a slot for each book you finish, with a kind word about pace; the books you finish this year also stand on the cabin's window sill, and a saved line from your books stands in for the greeting every other day (turn that off under the shelf). *Find your next book* asks Claude for five picks based on the genres you choose, how you rated finished books, and what you've said yes and no to. *Interested* adds a book to Up next; *Not for me* steers future picks away from it. Without the "Ask Claude" permission it falls back to a small built-in list.
- **Journal**: a weekly rhythm ring (pick 2 to 5 afternoons a week; it resets Monday, no streaks), afternoons you logged, a 30-day strip, and totals. *Month in a postcard* makes a keepsake card for any month: that season's scene at golden hour with the month's own decorations, how many afternoons and hours, a chip for each kind of thing you did, books you finished and a favorite note (one you marked *Again soon*, or your longest). Step back through earlier months, *Save image* for a PNG, or *Share* on a phone. In the first week of a month, Today shows a link to last month's finished card until you've opened it.
- **Supplies**: tick what's in the house; "Almost ready" shows what one purchase would unlock. Below that: *Make it yours* (greeting tone: Cozy, Playful, Calm or Brief; and *Compact Today*, a shorter top with the filters tucked behind an *Adjust* bar, on automatically when you open Wayfinder from your home screen), *Your places* (favorite trails, lakes, parks and cafés; outdoor cards suggest one by name, matched to the idea), and *Your own categories* (a name, color and icon; use it for your own ideas and free-time chips, and it gets a little sign in the scene when it's a big part of your month).

## Running it

It's a single static file with no build step. Open `index.html` in a browser, or serve the folder with any static host. GitHub Pages works.

## Data

Everything saves to the browser's `localStorage` on that device. Clearing site data erases it, and your phone and computer keep separate copies.

To keep or move your data, use **Backup** at the bottom of the Supplies tab. *Export backup* downloads a `wayfinder-backup-YYYY-MM-DD.json` file; *Import backup* on another device replaces what's there with that file. Backup files are git-ignored so personal data doesn't end up in the repo.

## On your phone

Open the GitHub Pages address in Safari (iPhone) or Chrome (Android), then choose **Share → Add to Home Screen** (iPhone) or **⋮ → Add to Home screen / Install app** (Android). It opens full-screen with the mountain-and-sun icon. Note that on iPhone the home-screen app keeps its own storage, separate from Safari, so use Import backup once inside it.

## Notes

- Sunrise and sunset times are approximate for the Wenatchee, WA area, by month.
- Trail and place suggestions are for the local area. Check conditions before you go.
