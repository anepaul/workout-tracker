/* The game engine (docs/GAME.md). Everything here is calculated from saved sessions
   and never stored, so changing a rule re-scores the whole history. Pure functions only. */

const GAME_RULES = {
  missionPayout: 250,      // every finished workout
  cashPerLb: 0.1,          // $1 per 10 lb lifted (weight × reps)
  cashPerBodyweightRep: 2,
  cashPerSecondHeld: 1,
  cashPerKm: 100,
  cashPerCardioMinute: 1,
  prBonus: 500,
  quickLogBonus: 10,       // per set logged with "same as last time"
  rampagePayout: 100,      // every saved rampage (timed challenge)
  rampageBestBonus: 250,   // beating your best score at a rampage
  xpPerWorkout: 100,
  xpPerDollar: 0.1,
  heatWindowDays: 7,
  maxHeat: 5,
  turfFullSets: 10,        // weekly sets for a muscle group to fully control its district
  weeklyGoal: 3
};

const RANKS = [
  { name: 'Street Rookie', minXp: 0 },
  { name: 'Corner Hustler', minXp: 500 },
  { name: 'Boardwalk Runner', minXp: 1500 },
  { name: 'Neon Enforcer', minXp: 3500 },
  { name: 'Boulevard Boss', minXp: 7000 },
  { name: 'Harbor Captain', minXp: 12000 },
  { name: 'Skyline Mogul', minXp: 20000 },
  { name: 'Sunset Kingpin', minXp: 32000 }
];

const KM_PER_MI = 1.609344;
const DAY_MS = 24 * 60 * 60 * 1000;

/* ---- Dates (local calendar days as YYYY-MM-DD) --------------------------- */

function parseLocalDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(str, n) {
  const d = parseLocalDate(str);
  d.setDate(d.getDate() + n);
  return localDateStr(d);
}

/** The Monday of the week a date falls in. */
function weekStart(str) {
  const d = parseLocalDate(str);
  return addDays(str, -((d.getDay() + 6) % 7));
}

function daysBetween(a, b) {
  return Math.round((parseLocalDate(b) - parseLocalDate(a)) / DAY_MS);
}

/* ---- Per-session numbers ------------------------------------------------- */

function toKm(distance, unit) {
  return unit === 'mi' ? distance * KM_PER_MI : distance;
}

/** The number a record is measured by, for one set. Higher is always better. */
function setRecordValue(tracking, s) {
  switch (tracking) {
    case 'duration': return s.durationSec || 0;
    case 'bodyweight_reps': return s.reps || 0;
    case 'distance_duration': return s.distance > 0 && s.durationSec > 0 ? toKm(s.distance, s.distanceUnit) / s.durationSec : 0; // km per second
    default: return estimatedOneRepMax(convertWeight(s.weight || 0, s.weightUnit || 'lb', 'lb'), s.reps || 0);
  }
}

const RECORD_KINDS = { duration: 'duration', bodyweight_reps: 'reps', distance_duration: 'pace' };

/** An entry's best set by the record measure. */
function recordValue(entry) {
  return { kind: RECORD_KINDS[entry.tracking] || 'est1RM', value: Math.max(0, ...entry.sets.map(s => setRecordValue(entry.tracking, s))) };
}

/** Which set of an entry holds its record value (the first one if tied). */
function recordSetIndex(entry) {
  const values = entry.sets.map(s => setRecordValue(entry.tracking, s));
  return values.indexOf(Math.max(...values));
}

/** What one session did, in game terms (before records and bonuses). */
function sessionStats(session) {
  const stats = { volumeLb: 0, reps: 0, bodyweightReps: 0, seconds: 0, km: 0, cardioMinutes: 0, quickSets: 0, maxHoldSec: 0, longestRunKm: 0, fastestPaceSecPerKm: Infinity };
  session.entries.forEach(entry => entry.sets.forEach(s => {
    if (s.prefilled) stats.quickSets++;
    switch (entry.tracking) {
      case 'duration':
        stats.seconds += s.durationSec || 0;
        stats.maxHoldSec = Math.max(stats.maxHoldSec, s.durationSec || 0);
        break;
      case 'distance_duration': {
        const km = toKm(s.distance || 0, s.distanceUnit);
        stats.km += km;
        stats.cardioMinutes += Math.floor((s.durationSec || 0) / 60);
        stats.longestRunKm = Math.max(stats.longestRunKm, km);
        if (km >= 5 && s.durationSec) stats.fastestPaceSecPerKm = Math.min(stats.fastestPaceSecPerKm, s.durationSec / km);
        break;
      }
      default:
        stats.reps += s.reps || 0;
        stats.volumeLb += convertWeight(s.weight || 0, s.weightUnit || 'lb', 'lb') * (s.reps || 0);
        if (entry.tracking === 'bodyweight_reps') stats.bodyweightReps += s.reps || 0;
    }
  }));
  return stats;
}

function workCash(stats) {
  return Math.floor(
    stats.volumeLb * GAME_RULES.cashPerLb +
    stats.bodyweightReps * GAME_RULES.cashPerBodyweightRep +
    stats.seconds * GAME_RULES.cashPerSecondHeld +
    stats.km * GAME_RULES.cashPerKm +
    stats.cardioMinutes * GAME_RULES.cashPerCardioMinute
  );
}

/* ---- Rank, heat, streaks, turf ------------------------------------------- */

function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].minXp) i++;
  const next = RANKS[i + 1] || null;
  return {
    name: RANKS[i].name, level: i + 1, minXp: RANKS[i].minXp, next,
    progress: next ? (xp - RANKS[i].minXp) / (next.minXp - RANKS[i].minXp) : 1
  };
}

/** Stars: different days trained in the window ending on `today`. */
function heatOn(dates, today) {
  const from = addDays(today, -(GAME_RULES.heatWindowDays - 1));
  return Math.min(GAME_RULES.maxHeat, [...dates].filter(d => d >= from && d <= today).length);
}

/** Current and best run of consecutive weeks that met the goal. The current week can only add, never break. */
function weeklyStreaks(dates, today, goal) {
  const perWeek = new Map();
  dates.forEach(d => { const w = weekStart(d); perWeek.set(w, (perWeek.get(w) || 0) + 1); });
  const thisWeek = weekStart(today);
  let best = 0;
  let run = 0;
  let current = 0;
  const first = [...perWeek.keys()].sort()[0];
  if (!first) return { current: 0, best: 0 };
  for (let w = first; w <= thisWeek; w = addDays(w, 7)) {
    const met = (perWeek.get(w) || 0) >= goal;
    if (w === thisWeek) {
      current = met ? run + 1 : run;
      if (met) run++;
    } else {
      run = met ? run + 1 : 0;
    }
    best = Math.max(best, run);
  }
  return { current, best };
}

/** Sets per muscle group in the heat window: 1 for a primary muscle, 0.5 for secondary. */
function turfOn(sessions, today) {
  const from = addDays(today, -(GAME_RULES.heatWindowDays - 1));
  const sets = Object.fromEntries(MUSCLE_GROUPS.map(g => [g, 0]));
  sessions.filter(s => s.localDate >= from && s.localDate <= today).forEach(s => s.entries.forEach(e => {
    const muscles = getExercise(e.exerciseId).muscles || { primary: [], secondary: [] };
    const n = e.sets.length;
    muscles.primary.forEach(m => { if (m in sets) sets[m] += n; });
    muscles.secondary.forEach(m => { if (m in sets) sets[m] += n / 2; });
  }));
  return Object.fromEntries(Object.entries(sets).map(([g, n]) => [g, { sets: n, control: Math.min(1, n / GAME_RULES.turfFullSets) }]));
}

/* ---- The whole career ----------------------------------------------------- */

/**
 * Score every session, oldest first. Returns totals and, per session id, its payout
 * breakdown, records and newly found packages.
 */
function computeCareer(allSessionList, { now = Date.now(), weeklyGoal = GAME_RULES.weeklyGoal } = {}) {
  const today = localDateStr(new Date(now));
  const sessions = [...allSessionList].sort((a, b) => a.startedAt - b.startedAt);
  const best = new Map(); // exerciseId -> best record value so far
  const found = new Map(); // package id -> { id, sessionId, at }
  const perSession = new Map();
  const totals = {
    workouts: 0, cash: 0, volumeLb: 0, km: 0, prCount: 0, quickSets: 0, notes: 0, homeSessions: 0,
    exercises: new Set(), routines: new Set(), dates: [], dateSet: new Set(), muscles: new Set(), maxHeat: 0, bestStreak: 0
  };

  const challengeBests = new Map(); // challengeId -> best score so far
  const paidChallengeDays = new Set(); // "challengeId|localDate" that already paid
  let previous = null;
  sessions.forEach(session => {
    if (session.kind === 'challenge') {
      perSession.set(session.id, scoreChallenge(session, challengeBests, paidChallengeDays, totals));
      return; // not a workout: no count, heat, streak, packages, and not "previous" for the next workout
    }
    const stats = sessionStats(session);
    const prs = [];
    session.entries.forEach(entry => {
      if (!entry.sets.length) return;
      const { kind, value } = recordValue(entry);
      const before = best.get(entry.exerciseId);
      if (before !== undefined && value > before) prs.push({ exerciseId: entry.exerciseId, name: entry.exerciseName, kind, value });
      if (before === undefined || value > before) best.set(entry.exerciseId, value);
      totals.exercises.add(entry.exerciseId);
      const muscles = getExercise(entry.exerciseId).muscles;
      if (muscles) muscles.primary.forEach(m => totals.muscles.add(m));
    });

    const payout = {
      base: GAME_RULES.missionPayout,
      work: workCash(stats),
      prBonus: prs.length * GAME_RULES.prBonus,
      quickBonus: stats.quickSets * GAME_RULES.quickLogBonus
    };
    payout.total = payout.base + payout.work + payout.prBonus + payout.quickBonus;

    totals.workouts++;
    totals.cash += payout.total;
    totals.volumeLb += stats.volumeLb;
    totals.km += stats.km;
    totals.prCount += prs.length;
    totals.quickSets += stats.quickSets;
    if (session.notes) totals.notes++;
    if (session.variant === 'home') totals.homeSessions++;
    if (session.routineId) totals.routines.add(session.routineId);
    totals.dates.push(session.localDate);
    totals.dateSet.add(session.localDate);
    const heatThen = heatOn(totals.dateSet, session.localDate);
    totals.maxHeat = Math.max(totals.maxHeat, heatThen);
    const streakThen = weeklyStreaks(totals.dates, session.localDate, weeklyGoal);
    totals.bestStreak = Math.max(totals.bestStreak, streakThen.best);

    const ctx = { session, previous, stats, prs, payout, totals, heat: heatThen, streak: streakThen.current, rank: rankFor(xpFor(totals)) };
    const newPackages = [];
    PACKAGES.forEach(p => {
      if (found.has(p.id)) return;
      let hit = false;
      try { hit = !!p.check(ctx); } catch (e) {}
      if (hit) {
        found.set(p.id, { id: p.id, sessionId: session.id, at: session.startedAt });
        newPackages.push(p.id);
      }
    });

    perSession.set(session.id, { ...payout, prs, newPackages, stats, heat: heatThen });
    previous = session;
  });

  const xp = xpFor(totals);
  const streaks = weeklyStreaks(totals.dates, today, weeklyGoal);
  const career = {
    cash: totals.cash, xp, rank: rankFor(xp), workouts: totals.workouts, prCount: totals.prCount,
    volumeLb: Math.round(totals.volumeLb), km: totals.km,
    heat: heatOn(totals.dateSet, today), streakWeeks: streaks.current, bestStreakWeeks: Math.max(streaks.best, totals.bestStreak),
    weeklyGoal, turf: turfOn(sessions, today), packages: [...found.values()], records: best,
    challengeBests, sessions: perSession
  };
  career.chapters = chaptersFor(career, totals);
  return career;
}

/** A rampage's payout (docs/GAME.md, "Rampages"). Only the first scoring try at a challenge each day
    pays the base and the score; a new best always pays its bonus. Scores are capped at maxScore. */
function scoreChallenge(session, bests, paidDays, totals) {
  const challenge = CHALLENGES.find(c => c.id === session.challengeId);
  const score = Math.min(Math.max(0, Math.floor(Number(session.score)) || 0), challenge ? challenge.maxScore : 0);
  const before = bests.get(session.challengeId);
  const isBest = before !== undefined && score > before;
  if (before === undefined || score > before) bests.set(session.challengeId, score);
  const dayKey = `${session.challengeId}|${session.localDate}`;
  const pays = score > 0 && !paidDays.has(dayKey);
  if (pays) paidDays.add(dayKey);
  const payout = {
    base: pays ? GAME_RULES.rampagePayout : 0,
    work: pays ? Math.floor(score * challenge.cashPerPoint) : 0,
    prBonus: isBest ? GAME_RULES.rampageBestBonus : 0,
    quickBonus: 0
  };
  payout.total = payout.base + payout.work + payout.prBonus;
  totals.cash += payout.total;
  return { ...payout, best: isBest, prs: [], newPackages: [], stats: sessionStats(session), heat: heatOn(totals.dateSet, session.localDate) };
}

function xpFor(totals) {
  return Math.floor(totals.workouts * GAME_RULES.xpPerWorkout + totals.cash * GAME_RULES.xpPerDollar);
}

/** Cash earned minus cash spent in the shop. */
function bankBalance(career, purchases) {
  return career.cash - (purchases || []).reduce((sum, p) => sum + (p.price || 0), 0);
}

function chaptersFor(career, totals) {
  let open = true;
  return CHAPTERS.map(ch => {
    const unlocked = open && !!ch.unlock(career, totals);
    open = unlocked;
    return { id: ch.id, title: ch.title, blurb: ch.blurb, goal: ch.goal, unlocked };
  });
}
