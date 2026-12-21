/* Results calculated from saved sessions: the year heatmap, weekly volume, favourite lift,
   fun comparisons and the weekly newspaper (docs/GAME.md, "Results"). Pure functions only. */

/** Weighted lifts only: the exercise done in the most workouts (most recent wins a tie). */
function favouriteLift(sessions) {
  const tally = new Map(); // exerciseId -> { workouts, lastAt }
  sessions.forEach(s => {
    new Set(s.entries.filter(e => e.tracking === 'weight_reps' && e.sets.length).map(e => e.exerciseId)).forEach(id => {
      const t = tally.get(id) || { workouts: 0, lastAt: 0 };
      tally.set(id, { workouts: t.workouts + 1, lastAt: Math.max(t.lastAt, s.startedAt) });
    });
  });
  let best = null;
  tally.forEach((t, exerciseId) => {
    if (!best || t.workouts > best.workouts || (t.workouts === best.workouts && t.lastAt > best.lastAt)) best = { exerciseId, ...t };
  });
  return best && { exerciseId: best.exerciseId, workouts: best.workouts, name: getExercise(best.exerciseId).name };
}

/** Weight × reps per Monday-to-Sunday week, for the `weeks` weeks ending with today's, oldest first. */
function weeklyVolume(sessions, unit, today, weeks = 12) {
  const thisWeek = weekStart(today);
  const rows = Array.from({ length: weeks }, (_, i) => ({ week: addDays(thisWeek, -7 * (weeks - 1 - i)), volume: 0 }));
  const byWeek = new Map(rows.map(r => [r.week, r]));
  sessions.forEach(s => {
    const row = byWeek.get(weekStart(s.localDate));
    if (row) row.volume += sessionVolume(s, unit);
  });
  return rows;
}

/** Every day of the last 52 weeks plus this week up to today, with the workouts done on it. */
function heatmapDays(sessions, today) {
  const counts = new Map();
  sessions.filter(s => s.kind !== 'challenge').forEach(s => counts.set(s.localDate, (counts.get(s.localDate) || 0) + 1));
  const days = [];
  for (let d = addDays(weekStart(today), -52 * 7); d <= today; d = addDays(d, 1)) days.push({ date: d, count: counts.get(d) || 0 });
  return days;
}

/** Sets judged in mission mode (`hitTarget`), and how many hit the target. */
function targetRate(sessions) {
  let judged = 0, hit = 0;
  sessions.forEach(s => s.entries.forEach(e => e.sets.forEach(set => {
    if (set.hitTarget == null) return;
    judged++;
    if (set.hitTarget) hit++;
  })));
  return { judged, hit };
}

/** Minutes spent in workouts, from start to finish. Rampages don't count. */
function minutesTrained(sessions) {
  return Math.round(sessions.filter(s => s.kind !== 'challenge').reduce((sum, s) => sum + Math.max(0, (s.endedAt || s.startedAt) - s.startedAt), 0) / 60000);
}

/** Everyday things to measure the career against. Only the ones reached at least once. */
const COMPARISONS = [
  { per: 1000, of: 'volumeLb', one: 'grand piano', many: 'grand pianos', verb: 'Lifted the weight of' },
  { per: 4000, of: 'volumeLb', one: 'car', many: 'cars', verb: 'Lifted the weight of' },
  { per: 0.4, of: 'km', one: 'lap of a running track', many: 'laps of a running track', verb: 'Ran' },
  { per: 120, of: 'minutes', one: 'movie', many: 'movies', verb: 'Trained for as long as' }
];

function funFacts(totals) {
  return COMPARISONS.filter(c => totals[c.of] / c.per >= 1).map(c => {
    const n = totals[c.of] / c.per;
    const shown = n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
    return `${c.verb} ${shown.toLocaleString('en-US')} ${shown === 1 ? c.one : c.many}`;
  });
}

/** Last week's highlights (Monday to Sunday before the current week) for the newspaper. */
function weekInReview(sessions, career, today) {
  const from = addDays(weekStart(today), -7);
  const to = addDays(from, 6);
  const week = sessions.filter(s => s.kind !== 'challenge' && s.localDate >= from && s.localDate <= to);
  const results = week.map(s => career.sessions.get(s.id)).filter(Boolean);
  const review = {
    from, to,
    workouts: week.length,
    cash: results.reduce((n, r) => n + r.total, 0),
    volumeLb: results.reduce((n, r) => n + r.stats.volumeLb, 0),
    km: results.reduce((n, r) => n + r.stats.km, 0),
    prs: results.flatMap(r => r.prs),
    packages: results.flatMap(r => r.newPackages),
    topLift: favouriteLift(week),
    goalMet: week.length >= career.weeklyGoal
  };
  review.headline = headlineFor(review);
  return review;
}

function headlineFor(r) {
  if (!r.workouts) return 'Gyms stand empty as city takes a breather';
  if (r.prs.length >= 2) return `${plural(r.prs.length, 'record')} fall in ${plural(r.workouts, 'workout')}`;
  if (r.prs.length === 1) return `New record on ${getExercise(r.prs[0].exerciseId).name}`;
  if (r.packages.length) return 'Hidden package turns up downtown';
  if (r.goalMet) return 'Weekly goal met, streak lives on';
  return `${plural(r.workouts, 'workout')} on the books`;
}
