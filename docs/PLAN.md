# Plan: neon gamified tracker with configurable routines

**Status: v1, work in progress.** Steps 0–7 built v1 and are all merged and live. Work since then is listed under "After v1" at the end.

Task checklist for the rebuild. Tick a box when the task is merged to `main`. The data format is specified in [DATA_MODEL.md](DATA_MODEL.md).

## How each feature gets built
- Write a browser acceptance test first (Playwright, iPhone-size screen, Chromium and WebKit). Run it and confirm it fails for the right reason.
- Implement the feature until the test passes, with all earlier tests still green.
- Do a simplify pass: remove duplication, move shared logic into helpers, re-run tests.
- Each feature lives on its own branch and merges to `main` once it is complete and all tests pass. `main` is the live site, so half-finished work never lands there.

## Ground rules
- All names, art and sounds are original. 80s neon vibe only, nothing copied from the game.
- The saved data format is redesigned once, as "v1", to be extendable. From v1 on, breaking changes are avoided: new things are added as optional fields.
- Workout history saved by the current version is not carried into v1, and old backups will not import. Export anything you want to keep before v1 lands.
- Cash, rank, heat stars, packages and turf are calculated from saved sessions, not stored. Only purchases and settings are stored.
- Still fully offline: every new file is vendored and added to the service worker cache.
- Sounds and animations get an off switch, and respect the phone's reduced-motion setting.

## New dependencies
- Playwright (dev only, for tests). Never shipped to users.
- Audiowide and Monoton fonts (open licence), bundled in `vendor/`.
- Chart.js stays (already vendored). Nothing else unless a task proves it's needed.

## Step 0: foundation
- [x] `docs/PLAN.md` with this plan and a task checklist that gets ticked as work lands.
- [x] `package.json`, Playwright config, and a static test server.
- [x] A helper that seeds fake workout history for tests (comes with the first feature that needs lots of history).
- [x] A baseline test of today's flow: pick day, log sets, finish, see it in History.
- [x] Research and design data model v1 before any feature work. Written up in `docs/DATA_MODEL.md` and approved by the owner.
- [x] One-time cleanup on first v1 launch that deletes the old database and old drafts, with a test.
- [x] No migration from today's format: v1 starts fresh. Instead, build the mechanism for future migrations now: a version number on stored data and exports, and a place where upgrade steps run in order on launch and on import, with a test that proves a step runs.
- [x] Split the 1,100-line inline script into plain files under `js/` (storage, routines, UI per screen). No bundler.
- [x] Offline test: the app starts and saves with no network, and every loaded file is in the service worker's cache list.

## Step 1: configurable routines
- [x] A routine is one data file in `routines/` (days, exercises, sets, reps, rest presets, mission codenames). The current plan becomes the first one.
- [x] Keep the existing Hybrid Athlete routine as the default, and ship two more starters alongside it (3-day full body, push/pull/legs) to prove it works.
- [x] Routine picker in settings. Switching routines keeps all history.
- [x] Weight unit switch (lb/kg) in settings.
- [x] In-app editor: add, remove, reorder and edit days and exercises of a copy of any routine.
- [x] Routines included in JSON export and import.

## Step 2: game engine (logic only, no visuals)
- [x] Cash payout per workout from volume, with a run formula for cardio.
- [x] XP and rank ladder.
- [x] Heat stars from workouts in the last 7 days.
- [x] Hidden packages: 33 secret achievements to start, as a data list that's easy to extend.
- [x] Weekly streak against a weekly goal setting (default 3). Rules written up in `docs/GAME.md`.
- [x] Story chapters from milestones.
- [x] Turf: volume per muscle group (needs a muscle tag on each exercise in the exercise library).

## Step 3: look and feel
- [x] Neon sunset theme: gradient sky, grid horizon, palm silhouettes, chrome headings.
- [x] "Mission passed" and "new record" banners with synth sting and haptic buzz.
- [x] Rolling cash counter and bank balance on the home screen, with heat stars and rank.
- [x] Settings for sound, reduced motion and the weekly goal. The app is now called Neon Reps, with new neon icons (`icons/icon.svg`, `npm run build:icons`).
- Note: the banner says "Mission complete", not the game's exact wording, to keep it original.

## Step 4: easier tracking
- [x] Briefing card at workout start: today's job, last time's numbers, what to beat.
- [x] One-tap "same as last time" per set, with a small cash bonus.
- [x] Rest timer restyled as a getaway countdown with a new end chime.
- [x] Days shown as missions with codenames, supersets as objectives.
- [x] Ticking a set copies its weight and reps into the next set (shown dimmer, and only saved once ticked or edited).
- [x] Experiment: mission mode. "Start mission" under the briefing opens an overview, then one card per set: swipe right if you hit the target RIR, left if you missed (logged either way, as `hitTarget`). Supersets alternate or run one after another.
- [x] Mission follow-ups: the rest timer starts after each swipe (not between the two halves of a superset round, and it can be turned off); on-target and missed sets show in History and Stats; the briefing holds the target after a missed set.

## Step 5: results and history
- [x] Stats screen: totals, streaks, favourite lift, fun comparisons, packages found.
- [x] History as mission replay cards with cash, stars and highlighted PRs.
- [x] Graphs in neon style: estimated one-rep max per lift, weekly volume, run pace and heart rate.
- [x] Year calendar heatmap.
- [x] Weekly "newspaper" front page built from last week's highlights, with a share button.
- [x] Chapters screen showing unlocked and locked milestones.

- Note: Stats is a new tab (Career and Story views); the heatmap sits at the top of History; Trends keeps the graphs.

## Step 6: bigger game features
- [x] Turf map: an original neon city drawn in SVG, districts light up or fade by muscle-group volume.
- [x] Rampages: timed challenges with countdown and score, saved to history.
- [x] Shop: spend cash on cosmetic themes, timer sounds and banner styles.

## Step 7: wrap-up
- [x] Bump the service worker cache and asset list, test offline install end to end.
- [x] Export and re-import test: a v1 backup restores everything exactly.
- [x] Update `AGENTS.md` and `README.md` (new structure, new data rules, how to add a routine, how to run tests).
- [x] Final whole-codebase simplify pass.

## After v1 (work in progress)
- [x] Mission cards look like a bright, fanned deck and sit in the middle of the screen.
- [x] Swiping deals the next card: the deck moves up, the top card turns over, and a fresh card slides in underneath.
- [x] A haptic tick when the next card is dealt (where the phone supports vibration).
- [x] Sets missed last session are marked: on the list's previous-set button, as a "missed last time" chip on the exercise, and on the mission card.

## Decisions made
- Sound is on by default, with a mute toggle.
- Each feature merges to `main` (and is pushed) as soon as it is complete and all tests pass, without asking first.
- The old look is not kept. The neon theme replaces it.
- No migration into v1; the migration mechanism is built for future breaking changes.
