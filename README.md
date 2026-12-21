# Neon Reps

**v1, work in progress.** Everything below works and is live; the app is still being refined from real use, so expect changes to how things look and feel. Your saved data (format v1) carries forward.

An offline workout tracker with configurable routines and an 80s neon game layer: earn cash, climb the ranks, keep the heat on. Live at https://anepaul.github.io/workout-tracker/

- **Train:** pick a routine day, log sets in one or two taps (last time's numbers are prefilled, and ticking a set fills the next one), or start a mission and swipe one card per set. Rest timer, supersets, gym/home variants, runs.
- **Routines are yours:** copy a built-in routine or build one in Settings.
- **The game:** earn cash for work and records, climb the ranks, keep the heat and the weekly streak going, light up the turf map, find hidden packages, unlock chapters, play rampages (timed challenges), and spend cash in the shop on themes, timer sounds and banner styles. All of it is worked out from your workouts.
- **Results:** Stats (career totals, the weekly newspaper, chapters), History (replay cards and a year heatmap) and Trends (charts).
- Works offline and can be added to the iPhone Home Screen (Safari > Share > Add to Home Screen).
- Data stays on your device. Settings has JSON backup export/import (it never overwrites without asking) and a CSV export.

## Development

See `AGENTS.md` for how the code is organised, the rules for changes and how to add a built-in routine. `docs/DATA_MODEL.md` is the saved-data format, `docs/GAME.md` the game rules, and `docs/PLAN.md` the plan.

```
npm install
npx playwright install chromium webkit   # first time only
npm test            # browser tests
npm run build:css   # after adding Tailwind classes
npm run serve       # http://localhost:8000
```

Bump `CACHE` in `sw.js` whenever app files change, so installed copies pick them up. `npm test` fails if you forget.
