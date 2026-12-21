# Neon Reps

An offline workout tracker with configurable routines and an 80s neon game layer: earn cash, climb the ranks, keep the heat on. Live at https://anepaul.github.io/workout-tracker/

- Works offline and can be added to the iPhone Home Screen (Safari > Share > Add to Home Screen).
- Workouts are stored on each device. Use the Data tab to export or import a JSON backup.

## Development

See `AGENTS.md` for how the code is organised and the rules for changes, `docs/PLAN.md` for the current plan, and `docs/DATA_MODEL.md` for the saved-data format.

```
npm install
npx playwright install chromium webkit   # first time only
npm test            # browser tests
npm run build:css   # after adding Tailwind classes
npm run serve       # http://localhost:8000
```

Bump `CACHE` in `sw.js` whenever app files change, so installed copies pick them up.
