# AGENTS.md

Guidance for AI coding agents (Claude Code, Codex, Cursor, etc.) working in this repo.
`CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Product vision

A **configurable, offline-first workout tracker that makes working out and tracking EASY and fun.**

Every change should serve these goals, roughly in this priority order:

1. **Easy mid-workout.** The user is sweaty, holding a phone in one hand, between sets. Logging a set should take one or two taps. Big tap targets (at least 44px), minimal typing, sensible prefills (last session's weight and reps), no modal mazes.
2. **Works offline, always.** No network calls at runtime, no accounts, no backend, no CDNs. Everything is cached by the service worker and data lives on the device.
3. **Configurable.** Users should be able to shape their own program: days, exercises, sets, rep ranges, RIR, gym/home variants, supersets, runs and other cardio, and rest timer presets. Don't hardcode one person's plan into the logic. Plans are data.
4. **Fun.** Reward consistency and progress: PRs, streaks, celebratory feedback, satisfying micro-interactions (haptics where supported, animations, sounds that respect the user's settings). Keep it light and motivating, never naggy or cluttered.
5. **Data you own.** Data never leaves the device unless the user exports it. Exports (JSON and CSV) must round-trip, and imports must be validated and never silently destroy data.

When a feature trades off between these, prefer *easy* over *feature-rich*.

## Current state

Neon Reps: configurable routines, an 80s-neon game layer (cash, rank, heat, streaks, turf map, hidden packages, chapters, rampages and a cosmetic shop), mission mode for one-card-per-set logging, and results (Stats, History replays, Trends).

**This is v1, and still a work in progress.** The v1 rebuild (steps 0–7 in `docs/PLAN.md`) is done and live, and the app is being refined from real use. Add new work to `docs/PLAN.md` under "After v1", and keep v1's saved-data format (`SCHEMA_VERSION` 1) stable unless a change really needs a migration. Three docs are the source of truth:

- `docs/DATA_MODEL.md`: everything stored or exported.
- `docs/GAME.md`: every game rule and number (payouts, ranks, heat, packages, rampages, shop prices). Change the doc with the code.
- `docs/PLAN.md`: the task list and decisions made.

- Live at https://anepaul.github.io/workout-tracker/ (GitHub Pages, served from `main`).
- Installable as an iPhone Home Screen app (PWA). iOS Safari is the primary target.

## Architecture

No build step for JavaScript: plain HTML, CSS and vanilla JS, loaded as ordinary `<script>` tags that share globals. Every file only defines things except `js/app.js`, which is loaded last and starts the app.

| Path | What it is |
| --- | --- |
| `index.html` | Markup and the ordered list of script tags |
| `js/util.js` | Small shared helpers (`escapeHtml`, dates, units, CSV) |
| `js/exercises.js` | Built-in exercise library and muscle groups |
| `js/routines.js` | Routine registry: `registerRoutine`, `normalizeRoutine`, day and item lookups |
| `routines/*.js` | One built-in routine per file, pure data |
| `js/sessions.js` | Pure functions over saved sessions (volume, last entry, set formatting) |
| `js/game.js`, `js/packages.js` | Game engine: cash, records, XP and rank, heat, streaks, turf; hidden packages and chapters (rules in `docs/GAME.md`) |
| `js/migrations.js` | `SCHEMA_VERSION`, upgrade steps, `upgradeBackup` |
| `js/store.js` | IndexedDB (`Store`), backups (`readBackup`, `planImport`, `applyImport`), legacy cleanup |
| `js/stats.js` | Pure results over sessions: heatmap days, weekly volume, favourite lift, comparisons, the week in review |
| `js/ui.js`, `js/drafts.js`, `js/train.js`, `js/mission.js`, `js/rampage.js`, `js/history.js`, `js/stats-screen.js`, `js/turf.js`, `js/trends.js`, `js/timer.js` | One file per screen or concern |
| `js/sound.js`, `js/hud.js`, `js/shop.js`, `js/banner.js` | Synthesised sounds and haptics, the HUD (bank, rank, heat, streak), the mission banner |
| `js/settings.js`, `js/data.js`, `js/editor.js` | Settings screen: routine list and units, backups, and the routine editor sheet |
| `js/app.js` | App state and startup |
| `app.css` | **Generated** Tailwind output. Don't hand-edit it |
| `src/input.css`, `tailwind.config.js` | Tailwind source and theme |
| `sw.js` | Service worker: cache-first with background refresh |
| `vendor/` | Third-party files (Chart.js, Audiowide and Monoton fonts with their OFL licences), vendored so the app works offline. Never swap them for a CDN |
| `icons/` | `icon.svg` is the source; `npm run build:icons` renders the PNGs |
| `tests/` | Playwright browser tests |
| `docs/` | Plan, data model and game rules |

### Adding a routine

Users build their own routines in the app (Settings → New routine, or Copy on any routine); those are stored, not files. Built-in routines are read-only in the app so their ids never change.

To ship a new built-in routine, create `routines/<name>.js` that calls `registerRoutine({...})` (copy `routines/push-pull-legs.js`), add a `<script>` tag for it after `js/routines.js` in `index.html`, and add it to `ASSETS` in `sw.js`. Use exercise ids from `js/exercises.js`; add new exercises there if needed.

## Rules for changes

### Data safety (most important)

- Follow `docs/DATA_MODEL.md`. Adding an optional field, a new list value or a new store with defaults is fine. Renaming, removing or changing the meaning of a field needs a `SCHEMA_VERSION` bump and an upgrade step in `js/migrations.js`, with a test.
- **Never rename or reuse an id** (exercise, routine, day, item). Retire those with `archived: true`.
- Game catalogue entries (`SHOP_ITEMS` in `js/shop.js`, `CHALLENGES`, packages and chapters in `js/packages.js`) are never removed, renamed or re-id'd: they have no `archived` flag, and purchases and rampage sessions point at their ids. Removing a challenge, for example, would zero its old scores and lower balances.
- Game progress (cash, rank, stars, achievements) is calculated from sessions, never stored. So a change to a payout rule changes everyone's past cash too: never lower earnings for history people already have unless you mean to, since it can leave a bank below what they've spent.
- Sessions have a `kind`. Rampages are `kind: 'challenge'` with no entries; anything that treats sessions as workouts (counts, heat, streaks, heatmap, the newspaper, packages) must skip them.
- Backups must round-trip, and import must never overwrite silently.
- Destructive actions (delete, clear, overwrite on import) need explicit confirmation.

### Offline and service worker

- Adding, renaming or removing any file the app loads means updating `ASSETS` in `sw.js` **and** bumping `CACHE`. `tests/offline.spec.js` fails if a loaded file is missing from `ASSETS`.
- Changing an existing cached file's contents also needs a `CACHE` bump, so installed copies pick it up promptly. One bump per release is enough: `tests/wrap-up.spec.js` compares cached files with `origin/main` and fails if any differ while `CACHE` doesn't.
- No external network requests: no fonts, analytics or CDN scripts.

### Styling

- Use Tailwind classes in `index.html` and `js/`. After adding classes that weren't used before, run `npm run build:css` and commit the regenerated `app.css`.
- The look is an original 80s neon night: `neon-*` colours, `font-display` (Audiowide) for headings and numbers, `font-marquee` (Monoton) for big banners, `chrome-text` and `neon-glow-*` helpers in `src/input.css`. Fill buttons with `bg-neon-hot` (white text stays readable); use `neon-pink` for text and borders. Never copy names, logos, fonts, characters or art from existing games.
- Every animation must stop under `html.reduce-motion`, and every sound goes through `Sound.play`, which respects the sound setting.
- Respect safe areas (`pb-safe`, `px-safe`) and test layouts at small iPhone widths (375px, and down to 320px).

### Code style

- Vanilla JS with no frameworks or bundlers. New runtime dependencies only if vendored and clearly worth their weight. Dev-only tools go in `package.json`.
- Escape any text that comes from data (routines, exercises, notes) with `escapeHtml()` before putting it in `innerHTML`. Pass ids to inline handlers through `data-` attributes, not string interpolation.
- Wrap `localStorage` access in try/catch (it throws in some private modes).

## Testing

Browser acceptance tests run with Playwright on an iPhone-size WebKit and a phone-size Chromium.

```
npm install
npx playwright install chromium webkit   # first time only
npm test
```

- Work test-first: write the acceptance test for a feature, watch it fail for the right reason, then implement.
- `tests/helpers.js` has shared steps (`openApp`, `pickDay`, `logSet`, `finishWorkout`, `readStore`, `importBackupFile`). `tests/factories.js` builds sessions (`session`) and writes them into the app (`seedSessions`).
- Pages set `data-ready="true"` on `<html>` when startup is finished; tests wait for it.
- Anything timed (rest timer, rampages) is tested with `page.clock.install()`, then `page.clock.pauseAt()` after startup, so only `runFor` moves time.
- Turn on reduced motion (`setReducedMotion(true)`) before screenshots, or numbers will be caught mid-roll and charts mid-animation.
- `tests/wrap-up.spec.js` holds the whole-app checks: a backup with one of every record type round-trips exactly, every screen works offline, and the `CACHE` check above.
- Also look at new screens at 320px wide before calling them done.

## Git

- `main` deploys straight to GitHub Pages, so keep it working.
- Write short, imperative commit messages that describe the user-facing effect (e.g. "Fit the rest timer bar on small iPhones").
