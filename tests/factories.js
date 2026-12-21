// Build v1 sessions for tests, and put them straight into the app's database.
const { expect } = require('@playwright/test');

let counter = 0;

function at(dateStr, hour = 18, minute = 0) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute).getTime();
}

/**
 * A finished workout. `entries` items look like
 *   { exerciseId: 'back_squat', sets: [[135, 8], [135, 8]] }            weight_reps
 *   { exerciseId: 'pull_up', tracking: 'bodyweight_reps', sets: [[0, 10]] }
 *   { exerciseId: 'plank', tracking: 'duration', sets: [45, 60] }        seconds
 *   { exerciseId: 'run', tracking: 'distance_duration', sets: [[5, 1710, 142]] } km, seconds, bpm
 */
function session({ date = '2026-12-14', hour = 18, minute = 0, routineId = 'hybrid_athlete', dayId = 'lower_a', dayName = 'Lower Body A', variant = 'gym', notes = '', unit = 'lb', entries = [] } = {}) {
  const startedAt = at(date, hour, minute);
  return {
    id: `test-${++counter}`,
    kind: 'workout',
    startedAt,
    endedAt: startedAt + 60 * 60 * 1000,
    localDate: date,
    routineId, routineName: routineId, dayId, dayName, variant, notes,
    entries: entries.map((e, i) => {
      const tracking = e.tracking || 'weight_reps';
      const sets = e.sets.map(s => {
        if (tracking === 'duration') return { type: 'normal', durationSec: s, done: true };
        if (tracking === 'distance_duration') return { type: 'normal', distance: s[0], distanceUnit: e.distanceUnit || 'km', durationSec: s[1], ...(s[2] ? { avgHr: s[2] } : {}), done: true };
        const set = { type: 'normal', reps: s[1], done: true };
        if (tracking === 'weight_reps' || s[0]) Object.assign(set, { weight: s[0], weightUnit: unit });
        if (e.prefilled) set.prefilled = true;
        return set;
      });
      return { exerciseId: e.exerciseId, exerciseName: e.exerciseId, tracking, itemId: `i${i}`, blockId: e.blockId || `b${i}`, target: {}, sets };
    })
  };
}

/** Write sessions into the database, then reload the app so it reads them. */
async function seedSessions(page, sessions) {
  await page.evaluate(async (list) => { await Store.putMany('sessions', list); }, sessions);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
}

module.exports = { session, seedSessions, at };
