# Paste this into your new Claude Code session

Put `index.html`, `README.md` and this file in your local project folder first, then paste everything below the line.

---

I'm moving an app called Wayfinder into this folder so I can put it on GitHub and host it with GitHub Pages. `index.html` is the whole app: one static HTML file with inline CSS and JS, no build step. `README.md` explains what it does. Please read both before changing anything.

Background on the app:
- It's a personal "afternoon companion" for me. I live in Chelan County, WA, I'm free roughly 2 to 6pm on weekdays, and I enjoy embroidery (I own a machine), vinyl cutting, reading, hiking, paddleboarding, recreational coding, and learning to knit and hand-embroider.
- It gives me one ready-to-do card at a time. It only suggests things whose supplies I've ticked as on hand, that fit my time, mood, season and daylight. I want one thing, not a to-do list. No streaks, badges or pressure.
- Sections: Today, Explore (Curiosity Cabinet, First Expeditions, Skill Trails, Field Guide), Studio, Reading, Trail Log (with a Memory Box), and Basecamp (supplies, preferences, backup).
- The hero is a canvas scene whose sky follows the real clock and whose details change by season.
- It was first built as a claude.ai artifact. That version synced through claude.ai and used Claude for sparks. Outside claude.ai, those calls return nothing, so the app falls back to localStorage and built-in ideas. Both fallbacks already work.
- Backup export and import are already built in (Basecamp → Backup).

What I'd like, in order:
1. Initialize git, add a sensible `.gitignore`, and make a first commit.
2. Help me create a GitHub repo and push it, and turn on GitHub Pages from the main branch root. Walk me through any steps I have to do in the browser.
3. Add a web app manifest and icons so I can "Add to Home Screen" on my phone and it opens like an app. Make the icon a simple mountain-and-sun mark in the app's gold accent (#B8760C).
4. Optional, ask me first: a service worker so it works offline.

Keep the existing look, wording and data shape. The localStorage key is `trailhead.v1` and photos live in an IndexedDB database called `wayfinder-photos`; keep both so nothing is lost. Ask before any big restructure, like splitting the file into separate JS and CSS files.
