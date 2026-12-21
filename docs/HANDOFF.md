# Handoff: where the rebuild stands

Notes for picking the work up on another computer. Delete this file once step 7 is done.

## Done

Steps 0–3 of `docs/PLAN.md` are merged to `main` and live:

- **0 Foundation:** v1 data model (`docs/DATA_MODEL.md`), migration mechanism, legacy database cleanup, files split under `js/`, Playwright tests.
- **1 Routines:** routines are data; three built-ins (Hybrid Athlete is the default); editor in Settings; lb/kg.
- **2 Game engine:** cash, records, XP and ranks, heat, weekly streak, 33 packages, 7 chapters, turf. All calculated, never stored (`docs/GAME.md`).
- **3 Neon look:** "Neon Reps" name and icons, scene, HUD, mission banner, sound and reduced-motion settings.

## In progress: step 4 (easier tracking)

On branch `easy-tracking`, pushed. Everything is built and all 128 tests pass; `CACHE` is bumped to `neonreps-v9`.

- Briefing card (`renderBriefing` in `js/train.js`, target rule `suggestNext` in `js/sessions.js`).
- One-tap "same as last time" in the Prev column (`repeatCell`, `repeatLastTime`, `rowIsRepeat`; drafts restore it in `js/drafts.js`). Saved as `prefilled: true` only if the numbers are unchanged.
- Supersets and circuits labelled "Objective N".
- Rest timer restyled as the "Getaway" countdown with a new `getaway` sound.
- Tests: `tests/tracking.spec.js`.

Left to do for step 4:

1. Simplify pass over the step 4 diff (`git diff main...easy-tracking`).
2. Run `npm test`. If it passes, merge to `main` with `--no-ff` and push. The user approved merging each finished feature without asking.

## Next

Steps 5, 6 and 7 in `docs/PLAN.md`: stats, history replay cards, neon graphs, heatmap, weekly newspaper, chapters screen; turf map, rampages, shop; final offline and backup checks, docs, simplify pass.

## Setting up the new computer

```
git clone <repo> && cd workout-tracker
git checkout easy-tracking
npm install
npx playwright install chromium webkit
npm test
```

## Working agreements

- One branch per plan step. Write the failing acceptance tests first, then implement, then simplify, then merge to `main` and push once the tests pass.
- Gate merges on `npm test`'s exit code, not on grepping its output.
- If many tests time out at once, check the machine load (`uptime`) before suspecting the code.
- Check new screens at 320px and 375px widths with screenshots.
- `ls` is aliased on the old machine and can fail; use `find` or `command ls`.
- The user's choices: sound on by default; pounds by default; gym and home exercises are separate, but either variant counts as the day's workout; no need to keep the old look; v1 is the data model to keep stable.
