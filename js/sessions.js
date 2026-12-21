/* Reading saved sessions (docs/DATA_MODEL.md, "Session"). Pure functions only:
   History, Trends, exports and the game all build on these. */

const REP_TRACKINGS = ['weight_reps', 'bodyweight_reps'];

/** Weight × reps for one entry, in `unit`. */
function entryVolume(entry, unit) {
  if (!REP_TRACKINGS.includes(entry.tracking)) return 0;
  return entry.sets.reduce((sum, s) => sum + convertWeight(s.weight || 0, s.weightUnit || unit, unit) * (s.reps || 0), 0);
}

function sessionVolume(session, unit) {
  return Math.round(session.entries.reduce((sum, e) => sum + entryVolume(e, unit), 0));
}

function sessionSetCount(session) {
  return session.entries.reduce((n, e) => n + e.sets.length, 0);
}

/** The first distance-and-time set in a session, if any. */
function sessionCardioSet(session) {
  const entry = session.entries.find(e => e.tracking === 'distance_duration' && e.sets.length);
  return entry ? entry.sets[0] : null;
}

/** The most recent logged entry for an exercise. `sessions` must be newest first. */
function lastEntryFor(sessions, exerciseId) {
  for (const s of sessions) {
    const entry = s.entries.find(e => e.exerciseId === exerciseId && e.sets.length);
    if (entry) return entry;
  }
  return null;
}

function roundWeight(w) {
  return Math.round(w * 2) / 2;
}

/** Short text for one set, e.g. "135 lb × 8", "+25 lb × 6", "45 s", "5 km in 28:30". */
function formatSet(set, tracking, unit) {
  switch (tracking) {
    case 'duration':
      return `${set.durationSec ?? 0} s`;
    case 'distance_duration':
      return `${set.distance ?? '?'} ${set.distanceUnit || ''} in ${formatTime(set.durationSec || 0)}`;
    case 'bodyweight_reps': {
      const w = set.weight ? `+${roundWeight(convertWeight(set.weight, set.weightUnit || unit, unit))} ${unit} × ` : '';
      return `${w}${set.reps ?? 0}`;
    }
    default:
      return `${roundWeight(convertWeight(set.weight || 0, set.weightUnit || unit, unit))} ${unit} × ${set.reps ?? 0}`;
  }
}

/** Estimated one-rep max (Epley). */
function estimatedOneRepMax(weight, reps) {
  return reps > 0 ? weight * (1 + reps / 30) : 0;
}

/** The heaviest set of an entry (first one if tied). */
function topSet(entry, unit) {
  return entry.sets.reduce((best, s) =>
    !best || convertWeight(s.weight || 0, s.weightUnit || unit, unit) > convertWeight(best.weight || 0, best.weightUnit || unit, unit) ? s : best, null);
}

/** True if any set was swiped as missing its target in mission mode. */
function missedTarget(sets) {
  return sets.some(s => s.hitTarget === false);
}

/**
 * What to aim for next time, from what was done last time (docs/GAME.md has the rule).
 * Weight and reps: hit the top of the rep range on every planned set -> add 5 lb (2.5 kg)
 * and drop to the bottom of the range; otherwise same weight, one more rep.
 * Returns { last, next } as short text, or null with no history.
 */
function suggestNext(item, tracking, lastEntry, unit) {
  if (!lastEntry || !lastEntry.sets.length) return null;
  const sets = lastEntry.sets;
  switch (tracking) {
    case 'distance_duration': {
      const s = sets[0];
      return { last: `${s.distance} ${s.distanceUnit} in ${formatTime(s.durationSec || 0)}`, next: `Beat ${formatTime(s.durationSec || 0)}` };
    }
    case 'duration': {
      const best = Math.max(...sets.map(s => s.durationSec || 0));
      return { last: `${best} s`, next: `Hold ${best + 5} s` };
    }
    case 'bodyweight_reps': {
      const best = Math.max(...sets.map(s => s.reps || 0));
      return { last: `${best} reps`, next: missedTarget(sets) ? `Repeat ${best} reps, on target` : `Go for ${best + 1} reps` };
    }
    default: {
      const top = topSet(lastEntry, unit);
      const weight = roundWeight(convertWeight(top.weight || 0, top.weightUnit || unit, unit));
      const [low, high] = item.target.reps || [top.reps, top.reps + 1];
      const topReps = top.reps || 0;
      const hitTop = sets.length >= item.sets && sets.every(s => (s.reps || 0) >= high);
      const next = missedTarget(sets)
        ? `Repeat ${weight} × ${topReps}, on target`
        : hitTop
        ? `Go for ${weight + (unit === 'kg' ? 2.5 : 5)} × ${low}`
        : `Go for ${weight} × ${Math.min(high, topReps + 1)}`;
      return { last: `${weight} × ${topReps}`, next };
    }
  }
}
