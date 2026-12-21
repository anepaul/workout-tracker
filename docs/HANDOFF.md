# Handoff: where the rebuild stands

Notes for picking the work up on another computer. Delete this file once step 7 is done.

## Done

Steps 0–5 of `docs/PLAN.md` are merged to `main` and live:

- **0 Foundation:** v1 data model (`docs/DATA_MODEL.md`), migration mechanism, legacy database cleanup, files split under `js/`, Playwright tests.
- **1 Routines:** routines are data; three built-ins (Hybrid Athlete is the default); editor in Settings; lb/kg.
- **2 Game engine:** cash, records, XP and ranks, heat, weekly streak, 33 packages, 7 chapters, turf. All calculated, never stored (`docs/GAME.md`).
- **3 Neon look:** "Neon Reps" name and icons, scene, HUD, mission banner, sound and reduced-motion settings.
- **4 Easier tracking:** briefing card (`renderBriefing` in `js/train.js`, target rule `suggestNext` in `js/sessions.js`); one-tap "same as last time" in the Prev column, saved as `prefilled: true` only if the numbers are unchanged; supersets and circuits labelled "Objective N"; "Getaway" rest timer with a `getaway` sound. Ticking a set copies its numbers into the next set (`fillNextSet` in `js/train.js`); untouched copies are never saved. Tests: `tests/tracking.spec.js`, `tests/autofill.spec.js`.
- **Mission mode (experiment):** "Start mission" under the briefing (`js/mission.js`): overview, then one swipe card per set that writes into the list's set rows. Right = `hitTarget: true`, left = `false`; supersets per `supersetMode`; the rest timer starts after each swipe (`autoRest`); History and Stats show on-target rates; `suggestNext` holds the target after a miss. Tests: `tests/mission.spec.js`, `tests/on-target.spec.js`.
- **5 Results:** new Stats tab (`js/stats-screen.js`: career totals, favourite lift, comparisons, packages, chapters, the weekly newspaper with share); replay cards and the year heatmap on History; Trends restyled with weekly volume and run pace/heart rate. Pure helpers in `js/stats.js`. Tests: `tests/results.spec.js`.

## Step 6: done

- **Turf map** done: Stats → Turf (`js/turf.js`), over `career.turf`. Tests: `tests/turf.spec.js`.
- **Shop** done: tap the bank or Settings → Shop (`js/shop.js`); themes are `theme-*` classes on `<html>` styling `#scene`. Tests: `tests/shop.spec.js`.
- **Rampages** done: `js/rampage.js`, scored in `scoreChallenge` (js/game.js); `kind: 'challenge'` sessions are skipped by workout stats. Tests: `tests/rampage.spec.js` (fake clock, paused after startup). `CACHE` is `neonreps-v15`.
- Known gap: the rampage and the rest timer share one wake lock (`requestWakeLock`/`releaseWakeLock` in js/timer.js), so a rest timer ending mid-plank releases it. Low priority.
- Step 6 is finished.

## Next

Next: step 7 in `docs/PLAN.md`: final offline and backup checks, docs, simplify pass.

## Setting up the new computer

```
git clone <repo> && cd workout-tracker
npm install
npx playwright install chromium webkit
npm test
```

## Working agreements

- One branch per plan step. Write the failing acceptance tests first, then implement, then simplify, then merge to `main` and push once the tests pass.
- Gate merges on `npm test`'s exit code, not on grepping its output.
- If many tests time out at once, check the machine load (`uptime`) before suspecting the code.
- Check new screens at 320px and 375px widths with screenshots. Tests that freeze the clock (`page.clock.setFixedTime`) also stall Chart.js and CSS transitions, so turn on reduced motion before taking screenshots.
- `ls` is aliased on the old machine and can fail; use `find` or `command ls`.
- The user's choices: sound on by default; pounds by default; gym and home exercises are separate, but either variant counts as the day's workout; no need to keep the old look; v1 is the data model to keep stable.
