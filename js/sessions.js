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
