// Step 2: the game engine (docs/GAME.md). Pure calculation from sessions:
// cash, PRs, XP and rank, heat stars, weekly streak, hidden packages, chapters, turf.
const { test, expect } = require('@playwright/test');
const { openApp } = require('./helpers');
const { session, at } = require('./factories');

const squat = (sets, extra = {}) => ({ exerciseId: 'back_squat', sets, ...extra });

/** Run the engine in the page. `now` is a date string so results don't depend on today. */
function career(page, sessions, { now = '2026-12-20', weeklyGoal } = {}) {
  return page.evaluate(({ sessions, now, weeklyGoal }) => {
    const c = computeCareer(sessions, { now, weeklyGoal });
    // Maps don't survive the trip out of the page.
    return { ...c, sessions: Object.fromEntries(c.sessions) };
  }, { sessions, now: at(now, 20), weeklyGoal });
}

test.beforeEach(async ({ page }) => { await openApp(page); });

test.describe('cash', () => {
  test('a lifting workout pays the mission payout plus $1 per 10 lb lifted', async ({ page }) => {
    const s = session({ entries: [squat([[135, 8], [135, 8]])] });
    const c = await career(page, [s]);
    expect(c.sessions[s.id]).toMatchObject({ base: 250, work: 216, prBonus: 0, quickBonus: 0, total: 466 });
    expect(c.cash).toBe(466);
  });

  test('kilograms are converted so the payout is the same either way', async ({ page }) => {
    const s = session({ unit: 'kg', entries: [squat([[60, 10]])] });
    const c = await career(page, [s]);
    expect(c.sessions[s.id].work).toBe(132); // 600 kg = 1322.8 lb
  });

  test('runs pay per kilometre and minute, holds per second, bodyweight reps per rep', async ({ page }) => {
    const run = session({ entries: [{ exerciseId: 'run', tracking: 'distance_duration', sets: [[5, 1710, 142]] }] });
    const core = session({ date: '2026-12-15', entries: [
      { exerciseId: 'plank', tracking: 'duration', sets: [45, 60] },
      { exerciseId: 'pull_up', tracking: 'bodyweight_reps', sets: [[0, 10], [0, 8]] }
    ] });
    const c = await career(page, [run, core]);
    expect(c.sessions[run.id].work).toBe(528); // 5 km × 100 + 28 whole minutes
    expect(c.sessions[core.id].work).toBe(105 + 36); // 105 s + 18 reps × 2
  });

  test('a personal record pays a bonus, but the first time doing an exercise does not', async ({ page }) => {
    const first = session({ date: '2026-12-14', entries: [squat([[135, 8]])] });
    const better = session({ date: '2026-12-16', entries: [squat([[145, 8]])] });
    const worse = session({ date: '2026-12-18', entries: [squat([[135, 5]])] });
    const c = await career(page, [better, worse, first]); // any order in, oldest first inside
    expect(c.sessions[first.id].prs).toEqual([]);
    expect(c.sessions[better.id].prs).toEqual([expect.objectContaining({ exerciseId: 'back_squat', kind: 'est1RM' })]);
    expect(c.sessions[better.id].prBonus).toBe(500);
    expect(c.sessions[worse.id].prs).toEqual([]);
    expect(c.prCount).toBe(1);
  });

  test('a faster run, a longer hold and more bodyweight reps are records too', async ({ page }) => {
    const c = await career(page, [
      session({ date: '2026-12-10', entries: [{ exerciseId: 'run', tracking: 'distance_duration', sets: [[5, 1800]] }, { exerciseId: 'plank', tracking: 'duration', sets: [60] }, { exerciseId: 'pull_up', tracking: 'bodyweight_reps', sets: [[0, 8]] }] }),
      session({ date: '2026-12-12', entries: [{ exerciseId: 'run', tracking: 'distance_duration', sets: [[5, 1700]] }, { exerciseId: 'plank', tracking: 'duration', sets: [75] }, { exerciseId: 'pull_up', tracking: 'bodyweight_reps', sets: [[0, 10]] }] })
    ]);
    expect(c.prCount).toBe(3);
  });

  test('sets logged with one tap from last time earn a small bonus', async ({ page }) => {
    const s = session({ entries: [squat([[135, 8], [135, 8]], { prefilled: true })] });
    const c = await career(page, [s]);
    expect(c.sessions[s.id].quickBonus).toBe(20);
  });

  test('spending is taken off the bank balance', async ({ page }) => {
    const s = session({ entries: [squat([[135, 8], [135, 8]])] });
    const bank = await page.evaluate(({ s, now }) => bankBalance(computeCareer([s], { now }), [{ id: 'p1', itemId: 'x', price: 400, at: now }]), { s, now: at('2026-12-20') });
    expect(bank).toBe(66);
  });
});

test.describe('rank', () => {
  test('a new player is a Street Rookie on the way to the next rank', async ({ page }) => {
    const c = await career(page, []);
    expect(c.rank).toMatchObject({ name: 'Street Rookie', level: 1 });
    expect(c.rank.next).toMatchObject({ name: 'Corner Hustler' });
    expect(c.rank.progress).toBe(0);
  });

  test('XP comes from workouts and cash, and moves you up the ladder', async ({ page }) => {
    const sessions = Array.from({ length: 6 }, (_, i) => session({ date: `2026-12-0${i + 1}`, entries: [squat([[135, 8], [135, 8]])] }));
    const c = await career(page, sessions);
    // 6 × 100 per workout + total cash / 10
    expect(c.xp).toBe(600 + Math.floor(c.cash / 10));
    expect(c.rank.name).toBe('Corner Hustler');
    expect(c.rank.progress).toBeGreaterThan(0);
    expect(c.rank.progress).toBeLessThan(1);
  });
});

test.describe('heat and streaks', () => {
  test('heat is one star per different day trained in the last 7 days, up to 5', async ({ page }) => {
    const days = ['2026-12-20', '2026-12-20', '2026-12-18', '2026-12-16', '2026-12-13', '2026-12-10'];
    const c = await career(page, days.map(date => session({ date, entries: [squat([[100, 5]])] })), { now: '2026-12-20' });
    expect(c.heat).toBe(3); // the 20th counts once; the 13th and 10th are too old
  });

  test('heat tops out at five stars', async ({ page }) => {
    const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
    const c = await career(page, days.map(date => session({ date, entries: [squat([[100, 5]])] })));
    expect(c.heat).toBe(5);
  });

  test('the weekly streak counts weeks that met the goal, and this week does not break it yet', async ({ page }) => {
    // Weeks start on Monday. Goal 2. Weeks of Nov 23, Nov 30 and Dec 7 met it; Dec 14 met it; this week (Dec 21... ) is Sunday Dec 20 = end of week of Dec 14.
    const dates = ['2026-11-24', '2026-11-26', '2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10', '2026-12-15'];
    const c = await career(page, dates.map(date => session({ date, entries: [squat([[100, 5]])] })), { now: '2026-12-16', weeklyGoal: 2 });
    expect(c.streakWeeks).toBe(3); // the week of Dec 14 has 1 of 2 so far but is still in progress
    expect(c.bestStreakWeeks).toBe(3);
  });

  test('a missed week resets the streak but not the best', async ({ page }) => {
    const dates = ['2026-11-24', '2026-11-26', '2026-12-01', '2026-12-03', '2026-12-15', '2026-12-16'];
    const c = await career(page, dates.map(date => session({ date, entries: [squat([[100, 5]])] })), { now: '2026-12-17', weeklyGoal: 2 });
    expect(c.streakWeeks).toBe(1);
    expect(c.bestStreakWeeks).toBe(2);
  });
});

test.describe('hidden packages and chapters', () => {
  test('there are at least 30 packages, each with a name and a hint', async ({ page }) => {
    const packages = await page.evaluate(() => PACKAGES.map(p => ({ id: p.id, name: p.name, hint: p.hint, check: typeof p.check })));
    expect(packages.length).toBeGreaterThanOrEqual(30);
    expect(new Set(packages.map(p => p.id)).size).toBe(packages.length);
    packages.forEach(p => expect(p).toMatchObject({ name: expect.any(String), hint: expect.any(String), check: 'function' }));
  });

  test('packages are found by what you do, and remember which workout found them', async ({ page }) => {
    const early = session({ date: '2026-12-15', hour: 5, minute: 30, entries: [squat([[100, 5]])] });
    const c = await career(page, [early]);
    const found = Object.fromEntries(c.packages.map(p => [p.id, p]));
    expect(found.first_job).toMatchObject({ sessionId: early.id });
    expect(found.early_bird).toMatchObject({ sessionId: early.id });
    expect(found.night_owl).toBeUndefined();
    expect(c.sessions[early.id].newPackages).toEqual(expect.arrayContaining(['first_job', 'early_bird']));
  });

  test('chapters unlock in order as milestones are reached', async ({ page }) => {
    const one = await career(page, [session({ entries: [squat([[100, 5]])] })]);
    expect(one.chapters.filter(ch => ch.unlocked).map(ch => ch.id)).toEqual(['arrival']);
    const ten = await career(page, Array.from({ length: 10 }, (_, i) => session({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, entries: [squat([[100, 5]])] })));
    expect(ten.chapters.filter(ch => ch.unlocked).map(ch => ch.id)).toEqual(['arrival', 'making_a_name']);
    expect(ten.chapters.length).toBeGreaterThanOrEqual(6);
  });
});

test.describe('turf', () => {
  test('each set in the last 7 days claims turf for its muscles: full for primary, half for secondary', async ({ page }) => {
    const c = await career(page, [
      session({ date: '2026-12-18', entries: [squat([[100, 5], [100, 5], [100, 5], [100, 5]])] }),
      session({ date: '2026-12-01', entries: [{ exerciseId: 'bench_press', sets: [[100, 5]] }] })
    ]);
    expect(c.turf.quads).toMatchObject({ sets: 4, control: 0.4 });
    expect(c.turf.hamstrings).toMatchObject({ sets: 2, control: 0.2 });
    expect(c.turf.chest).toMatchObject({ sets: 0, control: 0 });
    expect(Object.keys(c.turf).sort()).toEqual(['back', 'biceps', 'calves', 'cardio', 'chest', 'core', 'forearms', 'glutes', 'hamstrings', 'quads', 'shoulders', 'triceps']);
  });

  test('control is capped at full', async ({ page }) => {
    const c = await career(page, [session({ date: '2026-12-19', entries: [squat(Array.from({ length: 14 }, () => [100, 5]))] })]);
    expect(c.turf.quads.control).toBe(1);
  });
});
