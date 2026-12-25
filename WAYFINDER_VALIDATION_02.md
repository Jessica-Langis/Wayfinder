# Assignment 02: UX, navigation and onboarding

Branch `claude/brave-goodall-axlsh4`, on top of the merged Assignment 01. **Not merged, not deployed.** 65 automated tests pass. Nothing has been run on a real phone.

Scope: roadmap 1.1 to 1.5, plus the four-tab navigation (S4/U7, decision D2) the owner chose.

## Automated, in this environment

Headless Chromium, mocked clock, no outside network.

| ID | What changed | Result |
|---|---|---|
| U7 | Today, Explore, Make & Read, Trail Log, and a gear for Settings | Pass: every old link opens its section |
| U1 | Start moved above the card's details; shorter scene | Pass: visible without scrolling at 390×664 |
| U8 | Empty saved-step panels hidden or reduced to a link | Pass |
| U10 | Time is one tap; where, mood, energy behind "More" | Pass |
| U2 | Three skippable questions on a first visit | Pass: never shown over data from any of four historical fixtures |
| U3, U4 | Edit and delete log entries, books, own cards; Undo on removals | Pass |
| U5 | "Show older" and search in the Trail Log | Pass: 190 entries reachable |
| U6 | "Did you finish?" for a card started on an earlier day | Pass: yes (logged on that day), not yet, set it aside |
| U9, U12 | No pointer to an unavailable feature; captions no longer claim a dock or meadow | Pass (U9); wording reviewed by hand (U12) |
| U11 | Landmarks, focus after actions, keyboard route to moon and pet, 44px controls, landscape | Pass |
| Accessibility scan (axe, all rules, seven sections and setup, phone, desktop, landscape) | | No violations. An automated scan does not prove accessibility |

U13 was done in Assignment 01.

## On a real device, by the owner

All **not verified**.

- [ ] Existing data appears and the setup questions do **not**
- [ ] The four tabs and gear are comfortable to reach
- [ ] Start is visible without scrolling on your phone
- [ ] Edit, delete and Undo a log entry
- [ ] The keyboard does not cover the field you are editing
- [ ] Turn the phone sideways (the installed app may need reinstalling to allow it)
- [ ] VoiceOver or TalkBack: the new card is announced, and focus stays put after "I'm doing this"

## What you'll notice

- Basecamp is now called Settings.
- The scene is a short strip everywhere except Today, and shorter on Today on phones.
- "Surprise me" on a phone is now behind "More".
- Removing a category, place, note or setting can be undone for 8 seconds.

## Still open

- Vision Board pins keep their own "tap again to delete" confirmation; they have no Undo.
- Lines saved from books cannot be edited or removed individually.
- Merging the saved-for-later lists and quick add (S3, F5) are Phase 2.
- From Assignment 01: R4 subdomain decision and R5.
