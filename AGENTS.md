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

The app started as a single hardcoded "Hybrid Athlete" plan. Moving it toward the vision above (especially configurability) is the main ongoing work.

- Live at https://anepaul.github.io/workout-tracker/ (GitHub Pages, served from `main`).
- Installable as an iPhone Home Screen app (PWA). iOS Safari is the primary target.

## Architecture

There is no build step for JavaScript. It's plain HTML, CSS and vanilla JS.

| Path | What it is |
| --- | --- |
| `index.html` | The whole app: markup, plus one inline `<script>` with all the logic |
| `app.css` | **Generated** Tailwind output. Don't hand-edit it |
| `src/input.css` | Tailwind source: custom components and utilities |
| `tailwind.config.js` | Tailwind theme (iOS-style colors, safe-area helpers) |
| `sw.js` | Service worker: cache-first with background refresh |
| `manifest.webmanifest` | PWA manifest |
| `vendor/chart.umd.min.js` | Chart.js, vendored so it works offline. Don't swap it for a CDN |
| `icons/` | App and touch icons |

### Inside `index.html`'s script (numbered section comments)

- `WORKOUT_PLAN`: array of days. Each day has `{ id, shortLabel, dayName, title, focus, type: 'lifting' | 'run', exercises?, runId? }`. Each exercise has `{ id, gym, home, superset?, sets, reps, rir, note }`.
- `LocalDB`: an IndexedDB wrapper (`HybridAthleteDB`, store `sessions`, keyPath `id`, index `timestamp`).
- Drafts: an in-progress workout autosaves to `localStorage` under `hat_draft_<plan>` so a reload or app kill doesn't lose sets.
- Tabs: Workout, History, Trends (Chart.js), Data (export/import/clear). Plus a rest timer drawer that uses Wake Lock and a beep.

### Saved session shape

```js
{
  id: 'sess_<ms>', timestamp, dayId, dayName, title,
  type: 'lifting' | 'run', mode: 'gym' | 'home' | 'outdoor', notes,
  exercises?: [{ exerciseId, name, sets: [{ set, weight, reps, rir, done }] }],
  runData?: { duration, avgHr }
}
```

Exercise `id`s link history, PRs and trends across sessions. **Never rename or reuse an existing exercise id.** Add new ids instead.

## Rules for changes

### Data safety (most important)

- Users have real training history in IndexedDB on their phones. **Any change to the session or plan shape must be backward compatible**, or must ship with a migration: bump `DB_VERSION` and handle it in `onupgradeneeded`, or normalize old records on read.
- Old JSON exports must keep importing.
- Destructive actions (delete, clear, overwrite on import) need explicit confirmation.

### Offline and service worker

- Adding, renaming or removing any file the app loads means updating `ASSETS` in `sw.js` **and** bumping `CACHE` (e.g. `hybridlog-v3` → `hybridlog-v4`).
- Changing an existing cached file's contents also needs a `CACHE` bump, so installed copies pick it up promptly.
- No external network requests: no fonts, analytics or CDN scripts.

### Styling

- Use Tailwind classes in `index.html`. After adding classes that weren't used before, rebuild:
  ```
  npx tailwindcss@3 -c tailwind.config.js -i src/input.css -o app.css --minify
  ```
  Commit the regenerated `app.css` with the change.
- Follow the existing dark, iOS-native look (`ios-*` colors in `tailwind.config.js`).
- Respect safe areas (`pb-safe`, `px-safe`) and test layouts at small iPhone widths (375px, and down to 320px).

### Code style

- Vanilla JS with no frameworks or bundlers, and no new dependencies unless they're vendored and clearly worth their weight.
- Keep the numbered section structure in the script. If `index.html` grows unwieldy, splitting into plain `<script src>` files is fine (add them to `sw.js`).
- Escape user-provided text with `escapeHtml()` before putting it in `innerHTML`.
- Wrap `localStorage` access in try/catch (it throws in some private modes).

## Testing

There's no automated test suite yet. Before you call a change done:

1. Serve locally: `python3 -m http.server 8000`, then open http://localhost:8000.
2. Check the golden path: pick a day → log sets → finish → the session shows up in History and Trends.
3. Reload mid-workout and confirm the draft restores.
4. Check offline: in DevTools, go to Application → Service Workers, tick "Offline", and reload.
5. Check a mobile viewport (iPhone SE size) for overflow and tap-target size.
6. If the data shape changed, import an export made by the previous version.

## Git

- `main` deploys straight to GitHub Pages, so keep it working.
- Write short, imperative commit messages that describe the user-facing effect (e.g. "Fit the rest timer bar on small iPhones").
