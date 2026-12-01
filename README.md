# Wayfinder

One small adventure for this afternoon.

Wayfinder hands you one ready-to-do thing each afternoon: something to make, learn, wander, tidy, read or plan. It only suggests ideas that use supplies you already have. A painted mountain-and-lake scene at the top follows the real clock, from afternoon gold to sunset to stars.

The scene changes with the seasons:

- **Winter (November to February):** inside a log cabin, looking out a big frosty window at falling snow, with the fire going.
- **Spring (March to May):** an orchard in bloom up close, balsamroot on the foothills and petals in the air.
- **Summer (June to August):** the lake.
- **Fall (September and October):** a hillside forest turning orange, red and gold, mixed with evergreens, with leaves drifting down.

It also remembers what you've been spending your afternoons on over the last 30 days, and adds it to the scene: a reader by the fire (or on a blanket in the orchard), garland and string lights, handmade bunting or an embroidery hoop, boots and snowshoes or a tent, a knitting basket or birds at the feeder, a paddleboard waiting for summer or a kite, a game controller and popcorn on the rug, or a pot of soup steaming on the hearth. Whatever you've done most is featured, and anything else that's a good share of your time shows up too.

To preview, add `?season=cabin` (or `spring`, `lake`, `fall`) and/or `?scene=read` (or `make`, `wander`, `learn`, `nest`, `dream`, `play`, `cook`, `all`) to the address, for example `?season=cabin&scene=all`.

## Tabs

- **Today**: one card, filtered by how much time you have and whether you want to stay in or get out. Tap "I'm doing this," then "Done, log it." Mark how it went (*Again soon*, *Fine*, *Not for me*) and the deck shows that idea more or less often. Outdoor ideas only appear when there's enough daylight left from 2 PM on, and seasonal ones only in their months. "This week" shows afternoons logged against your weekly goal. Below the card, *My free time went to* logs whatever the afternoon actually went to (video games, chores, reading, cooking, crafting, or your own) with one tap. It counts toward the weekly goal and the scene; tap again to take it off.
- **Studio**: *Design sparks* (type a theme, get three embroidery or vinyl ideas) and a *Settings book* for cut and press settings that worked.
- **Reading**: nightstand with progress and saved lines, a shelf of finished books, and an up-next list. *Find your next book* asks Claude for five picks based on the genres you choose, how you rated finished books, and what you've said yes and no to. *Interested* adds a book to Up next; *Not for me* steers future picks away from it. Without the "Ask Claude" permission it falls back to a small built-in list.
- **Journal**: a weekly rhythm ring (pick 2 to 5 afternoons a week; it resets Monday, no streaks), afternoons you logged, a 30-day strip, and totals.
- **Supplies**: tick what's in the house; "Almost ready" shows what one purchase would unlock.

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
