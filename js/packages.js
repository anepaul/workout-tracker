/* Hidden packages (secret achievements) and story chapters (docs/GAME.md).
   To add a package, append to PACKAGES with a new id. Never reuse or rename an id.
   `check(ctx)` runs after each session, oldest first, until it returns true once.
   ctx: { session, previous, stats, prs, payout, totals, heat, streak, rank } (see computeCareer). */

const PACKAGES = [
  // Showing up
  { id: 'first_job', name: 'First Job', hint: 'Finish a workout.', check: c => c.totals.workouts >= 1 },
  { id: 'on_the_payroll', name: 'On the Payroll', hint: 'Finish 10 workouts.', check: c => c.totals.workouts >= 10 },
  { id: 'seasoned_pro', name: 'Seasoned Pro', hint: 'Finish 50 workouts.', check: c => c.totals.workouts >= 50 },
  { id: 'century_club', name: 'Century Club', hint: 'Finish 100 workouts.', check: c => c.totals.workouts >= 100 },
  { id: 'lifer', name: 'Lifer', hint: 'Finish 250 workouts.', check: c => c.totals.workouts >= 250 },

  // When and how often
  { id: 'early_bird', name: 'Dawn Patrol', hint: 'Start a workout before 6 am.', check: c => new Date(c.session.startedAt).getHours() < 6 },
  { id: 'night_owl', name: 'Graveyard Shift', hint: 'Start a workout after 10 pm.', check: c => new Date(c.session.startedAt).getHours() >= 22 },
  { id: 'weekend_warrior', name: 'Weekend Warrior', hint: 'Train on a Saturday and the Sunday after it.', check: c => parseLocalDate(c.session.localDate).getDay() === 0 && c.totals.dateSet.has(addDays(c.session.localDate, -1)) },
  { id: 'double_shift', name: 'Double Shift', hint: 'Finish two workouts on the same day.', check: c => c.previous && c.previous.localDate === c.session.localDate },
  { id: 'fresh_start', name: 'Fresh Start', hint: 'Train on New Year\'s Day.', check: c => c.session.localDate.endsWith('-01-01') },
  { id: 'comeback_kid', name: 'Comeback Kid', hint: 'Come back after two weeks or more away.', check: c => c.previous && daysBetween(c.previous.localDate, c.session.localDate) >= 14 },
  { id: 'long_night', name: 'Long Night', hint: 'Spend 90 minutes on one workout.', check: c => c.session.endedAt - c.session.startedAt >= 90 * 60 * 1000 },
  { id: 'five_alarm', name: 'Five Alarm', hint: 'Reach five heat stars.', check: c => c.heat >= GAME_RULES.maxHeat },
  { id: 'steady_hustle', name: 'Steady Hustle', hint: 'Keep a 4-week streak.', check: c => c.streak >= 4 },
  { id: 'quarter_of_iron', name: 'Quarter of Iron', hint: 'Keep a 12-week streak.', check: c => c.streak >= 12 },

  // Lifting
  { id: 'heavy_haul', name: 'Heavy Haul', hint: 'Move 10,000 lb in one workout.', check: c => c.stats.volumeLb >= 10000 },
  { id: 'armored_truck', name: 'Armored Truck', hint: 'Move 25,000 lb in one workout.', check: c => c.stats.volumeLb >= 25000 },
  { id: 'six_figures', name: 'Six Figures', hint: 'Move 100,000 lb in total.', check: c => c.totals.volumeLb >= 100000 },
  { id: 'million_pound_club', name: 'Million Pound Club', hint: 'Move 1,000,000 lb in total.', check: c => c.totals.volumeLb >= 1000000 },
  { id: 'rep_machine', name: 'Rep Machine', hint: 'Do 100 reps in one workout.', check: c => c.stats.reps >= 100 },
  { id: 'tag_team', name: 'Tag Team', hint: 'Log a superset.', check: c => {
    const perBlock = {};
    c.session.entries.forEach(e => { if (e.blockId) perBlock[e.blockId] = (perBlock[e.blockId] || 0) + 1; });
    return Object.values(perBlock).some(n => n >= 2);
  } },

  // Records
  { id: 'breaking_records', name: 'Breaking Records', hint: 'Set a personal record.', check: c => c.totals.prCount >= 1 },
  { id: 'record_collector', name: 'Record Collector', hint: 'Set 10 personal records.', check: c => c.totals.prCount >= 10 },
  { id: 'hat_trick', name: 'Hat Trick', hint: 'Set three records in one workout.', check: c => c.prs.length >= 3 },

  // Cardio and holds
  { id: 'getaway_driver', name: 'Getaway Driver', hint: 'Run 5 km at under 5 minutes per km.', check: c => c.stats.fastestPaceSecPerKm < 300 },
  { id: 'long_haul', name: 'Long Haul', hint: 'Cover 10 km in one go.', check: c => c.stats.longestRunKm >= 10 },
  { id: 'coast_to_coast', name: 'Coast to Coast', hint: 'Cover 50 km in total.', check: c => c.totals.km >= 50 },
  { id: 'iron_core', name: 'Iron Core', hint: 'Hold a timed exercise for 2 minutes.', check: c => c.stats.maxHoldSec >= 120 },

  // Habits
  { id: 'house_calls', name: 'House Calls', hint: 'Finish 10 home workouts.', check: c => c.totals.homeSessions >= 10 },
  { id: 'field_notes', name: 'Field Notes', hint: 'Write notes on 10 workouts.', check: c => c.totals.notes >= 10 },
  { id: 'explorer', name: 'Explorer', hint: 'Log 25 different exercises.', check: c => c.totals.exercises.size >= 25 },
  { id: 'free_agent', name: 'Free Agent', hint: 'Train with three different routines.', check: c => c.totals.routines.size >= 3 },
  { id: 'quick_draw', name: 'Quick Draw', hint: 'Log 20 sets with "same as last time".', check: c => c.totals.quickSets >= 20 }
];

/* Rampages: timed challenges (docs/GAME.md, "Rampages"). Never rename or reuse an id.
   mode 'reps': count reps until the clock runs out. mode 'hold': the clock runs until you stop it.
   maxScore caps what a score can pay (a typo can't print money). */
const CHALLENGES = [
  { id: 'pushup_blitz', name: 'Push-Up Blitz', mode: 'reps', durationSec: 60, maxScore: 120, cashPerPoint: 5, blurb: 'As many push-ups as you can in 60 seconds.' },
  { id: 'squat_storm', name: 'Squat Storm', mode: 'reps', durationSec: 90, maxScore: 150, cashPerPoint: 3, blurb: 'Bodyweight squats for 90 seconds. Full depth counts.' },
  { id: 'burpee_breakout', name: 'Burpee Breakout', mode: 'reps', durationSec: 120, maxScore: 60, cashPerPoint: 8, blurb: 'Two minutes of burpees. Chest to floor, jump at the top.' },
  { id: 'plank_standoff', name: 'Plank Standoff', mode: 'hold', maxScore: 600, cashPerPoint: 1, blurb: 'Hold a plank as long as you can. Stop when your hips drop.' }
];

/* Story chapters unlock in order: a chapter opens only after the one before it. */
const LIFTING_GROUPS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'core', 'quads', 'hamstrings', 'glutes', 'calves'];

const CHAPTERS = [
  { id: 'arrival', title: 'Arrival', goal: 'Finish your first workout.',
    blurb: 'You roll into town with a gym bag and a plan. The city doesn\'t know your name yet.',
    unlock: c => c.workouts >= 1 },
  { id: 'making_a_name', title: 'Making a Name', goal: 'Finish 10 workouts.',
    blurb: 'People at the gym have started nodding at you. Word is getting around.',
    unlock: c => c.workouts >= 10 },
  { id: 'heat_is_on', title: 'The Heat Is On', goal: 'Finish 25 workouts and reach five heat stars.',
    blurb: 'Five days in a week. You\'re impossible to miss now.',
    unlock: (c, t) => c.workouts >= 25 && t.maxHeat >= GAME_RULES.maxHeat },
  { id: 'turf_war', title: 'Turf War', goal: 'Finish 50 workouts and train every muscle group.',
    blurb: 'Every district of the city has seen you work. No weak spots.',
    unlock: (c, t) => c.workouts >= 50 && LIFTING_GROUPS.every(g => t.muscles.has(g)) },
  { id: 'big_money', title: 'Big Money', goal: 'Earn $100,000.',
    blurb: 'The cash is stacking up faster than you can spend it.',
    unlock: c => c.cash >= 100000 },
  { id: 'empire', title: 'Empire', goal: 'Reach the rank of Harbor Captain.',
    blurb: 'You don\'t follow the routine anymore. The routine follows you.',
    unlock: c => c.rank.level >= 6 },
  { id: 'legend', title: 'Legend of the Coast', goal: 'Finish 200 workouts.',
    blurb: 'They\'ll be talking about this run for years.',
    unlock: c => c.workouts >= 200 }
];
