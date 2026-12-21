// Step 6: rampages. Timed challenges with a countdown and a score, saved to history as
// `kind: 'challenge'` sessions. They pay cash but never count as workouts.
const { test, expect } = require('@playwright/test');
const { openApp, readStore, importBackupFile, pickDay, logSet } = require('./helpers');
const { session, seedSessions, at } = require('./factories');

let n = 0;
function challenge({ id = 'pushup_blitz', date = '2026-12-14', score = 30, hour = 7 } = {}) {
  const startedAt = at(date, hour);
  return { id: `ch-${++n}`, kind: 'challenge', challengeId: id, challengeName: id, score, startedAt, endedAt: startedAt + 60000, localDate: date, notes: '', entries: [] };
}

function career(page, sessions, now = '2026-12-20') {
  return page.evaluate(({ sessions, now }) => {
    const c = computeCareer(sessions, { now });
    return { ...c, sessions: Object.fromEntries(c.sessions), challengeBests: Object.fromEntries(c.challengeBests) };
  }, { sessions, now: at(now, 20) });
}

test.describe('rules', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); });

  test('a rampage pays a base plus its score; beating your best pays a bonus, the first try does not', async ({ page }) => {
    const first = challenge({ date: '2026-12-10', score: 30 });
    const better = challenge({ date: '2026-12-12', score: 35 });
    const worse = challenge({ date: '2026-12-14', score: 20 });
    const c = await career(page, [first, better, worse]);
    expect(c.sessions[first.id]).toMatchObject({ base: 100, work: 150, prBonus: 0, total: 250, best: false }); // 30 push-ups × $5
    expect(c.sessions[better.id]).toMatchObject({ work: 175, prBonus: 250, total: 525, best: true });
    expect(c.sessions[worse.id]).toMatchObject({ prBonus: 0, best: false });
    expect(c.challengeBests).toEqual({ pushup_blitz: 35 });
    expect(c.cash).toBe(250 + 525 + 200);
  });

  test('only the first scoring try at a challenge each day pays; a new best still pays its bonus', async ({ page }) => {
    const first = challenge({ date: '2026-12-10', score: 30, hour: 7 });
    const zero = challenge({ date: '2026-12-11', score: 0, hour: 7 });
    const again = challenge({ date: '2026-12-11', score: 20, hour: 8 });
    const sameDay = challenge({ date: '2026-12-11', score: 25, hour: 9 });
    const best = challenge({ date: '2026-12-11', score: 40, hour: 10 });
    const c = await career(page, [first, zero, again, sameDay, best]);
    expect(c.sessions[zero.id].total).toBe(0); // a zero pays nothing and doesn't use up the day
    expect(c.sessions[again.id].total).toBe(200);
    expect(c.sessions[sameDay.id].total).toBe(0);
    expect(c.sessions[best.id]).toMatchObject({ base: 0, work: 0, prBonus: 250, total: 250 });
  });

  test('scores are capped, so a typo can\'t print money', async ({ page }) => {
    const typo = challenge({ score: 9999 });
    const c = await career(page, [typo]);
    expect(c.sessions[typo.id].work).toBe(120 * 5);
    expect(c.challengeBests).toEqual({ pushup_blitz: 120 });
  });

  test('a rest timer ending mid-rampage keeps the screen awake', async ({ page }) => {
    const held = await page.evaluate(async () => {
      let released = 0;
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => ({ release: async () => { released++; }, addEventListener() {} }) } });
      await requestWakeLock('rampage');
      await requestWakeLock('rest');
      releaseWakeLock('rest');
      const afterRest = { held: !!wakeLock, released };
      releaseWakeLock('rampage');
      return { afterRest, afterRampage: { held: !!wakeLock, released } };
    });
    expect(held).toEqual({ afterRest: { held: true, released: 0 }, afterRampage: { held: false, released: 1 } });
  });

  test('rampages are not workouts: no workout count, heat, streak or packages', async ({ page }) => {
    const c = await career(page, [challenge({ date: '2026-12-18' }), challenge({ date: '2026-12-19', hour: 5 })]);
    expect(c.workouts).toBe(0);
    expect(c.heat).toBe(0);
    expect(c.streakWeeks).toBe(0);
    expect(c.packages).toEqual([]);
    expect(c.chapters[0].unlocked).toBe(false);
    expect(c.xp).toBeGreaterThan(0); // their cash still earns XP
  });

  test('a rampage between workouts does not change the workouts\' packages', async ({ page }) => {
    const c = await career(page, [
      session({ date: '2026-12-01', entries: [{ exerciseId: 'back_squat', sets: [[135, 8]] }] }),
      challenge({ date: '2026-12-16' }),
      session({ date: '2026-12-16', entries: [{ exerciseId: 'back_squat', sets: [[135, 8]] }] })
    ]);
    expect(c.packages.map(p => p.id)).toContain('comeback_kid'); // 15 days between the two workouts
    expect(c.packages.map(p => p.id)).not.toContain('double_shift');
  });
});

test.describe('playing a rampage', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date(at('2026-12-21', 9)) });
    await openApp(page);
    await page.clock.pauseAt(new Date(at('2026-12-21', 10))); // only runFor moves time from here
  });

  async function start(page, name) {
    await page.locator('#rampages').getByRole('button', { name }).click();
    const r = page.locator('#rampage');
    await expect(r).toBeVisible();
    await r.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(r.locator('#rampage-countdown')).toHaveText('3');
    await page.clock.runFor(3000);
    return r;
  }

  test('count reps against the clock, then save the score', async ({ page }) => {
    const r = await start(page, /Push-Up Blitz/);
    await expect(r.locator('#rampage-clock')).toHaveText('01:00');
    const tap = r.getByRole('button', { name: /Count a rep/ });
    for (let i = 0; i < 12; i++) await tap.click();
    await r.getByRole('button', { name: 'Undo a rep' }).click();
    await expect(r.locator('#rampage-score')).toHaveText('11');
    await page.clock.runFor(30000);
    await expect(r.locator('#rampage-clock')).toHaveText('00:30');
    await page.clock.runFor(31000);
    await expect(r).toContainText('Time!');
    await expect(r.locator('[data-field="score"]')).toHaveValue('11');
    await r.locator('[data-field="score"]').fill('25'); // fix a miscount
    await r.getByRole('button', { name: 'Save' }).click();
    await expect(r).toContainText('+$225');
    const [saved] = await readStore(page, 'sessions');
    expect(saved).toMatchObject({ kind: 'challenge', challengeId: 'pushup_blitz', score: 25, entries: [] });
    await r.getByRole('button', { name: 'Done' }).click();
    await expect(r).toBeHidden();
    await expect(page.locator('#hud-bank')).toHaveText('$225');
  });

  test('a hold runs until you stop it', async ({ page }) => {
    const r = await start(page, /Plank Standoff/);
    await page.clock.runFor(95000);
    await expect(r.locator('#rampage-clock')).toHaveText('01:35');
    await r.getByRole('button', { name: 'Stop' }).click();
    await expect(r.locator('[data-field="score"]')).toHaveValue('95');
    await r.getByRole('button', { name: 'Save' }).click();
    const [saved] = await readStore(page, 'sessions');
    expect(saved).toMatchObject({ challengeId: 'plank_standoff', score: 95 });
  });

  test('a score over the cap is refused', async ({ page }) => {
    const r = await start(page, /Push-Up Blitz/);
    await page.clock.runFor(61000);
    await r.locator('[data-field="score"]').fill('500');
    await r.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#toast')).toContainText('120 reps');
    expect(await readStore(page, 'sessions')).toEqual([]);
  });

  test('playing a rampage mid-workout leaves the logged sets alone', async ({ page }) => {
    await pickDay(page, 'Mon');
    await logSet(page, { set: 0, weight: 135, reps: 8 });
    const row = page.locator('.set-row').first();
    const r = await start(page, /Push-Up Blitz/);
    await r.getByRole('button', { name: /Count a rep/ }).click();
    await page.clock.runFor(61000);
    await r.getByRole('button', { name: 'Save' }).click();
    await r.getByRole('button', { name: 'Done' }).click();
    await expect(row.locator('.set-weight')).toHaveValue('135');
    await expect(row.locator('.set-reps')).toHaveValue('8');
    await expect(row.locator('.set-check')).toHaveAttribute('data-done', 'true');
  });

  test('discarding asks first and saves nothing', async ({ page }) => {
    const r = await start(page, /Push-Up Blitz/);
    await r.getByRole('button', { name: 'End early' }).click();
    await r.getByRole('button', { name: 'Discard' }).click();
    await page.locator('#modal-confirm-btn').click();
    await expect(r).toBeHidden();
    expect(await readStore(page, 'sessions')).toEqual([]);
  });

  test('the list shows your best and the intro says what beats it', async ({ page }) => {
    await seedSessions(page, [challenge({ score: 30 })]);
    await expect(page.locator('#rampages')).toContainText('Best 30 reps');
    await page.locator('#rampages').getByRole('button', { name: /Push-Up Blitz/ }).click();
    await expect(page.locator('#rampage')).toContainText('Beat 30 reps');
  });
});

test.describe('in history and backups', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); });

  test('history shows a rampage as its own card, and it can be deleted', async ({ page }) => {
    await seedSessions(page, [challenge({ score: 30 }), session({ date: '2026-12-10', entries: [{ exerciseId: 'back_squat', sets: [[135, 8]] }] })]);
    await page.locator('#nav-history').click();
    const card = page.locator('[data-replay="challenge"]');
    await expect(card).toContainText('Push-Up Blitz');
    await expect(card).toContainText('30 reps');
    await expect(card).toContainText('Rampage');
    await expect(page.locator('#heatmap [data-count="1"]')).toHaveCount(1); // the heatmap counts workouts only
    await card.locator('button').first().click();
    await card.getByRole('button', { name: 'Delete Entry' }).click();
    await expect(page.locator('#modal-title')).toHaveText('Delete Rampage?');
    await page.locator('#modal-confirm-btn').click();
    await expect(page.locator('[data-replay="challenge"]')).toHaveCount(0);
  });

  test('CSV export has a row for each rampage', async ({ page }) => {
    await seedSessions(page, [challenge({ score: 30 }), challenge({ id: 'plank_standoff', score: 95, date: '2026-12-15' })]);
    const csv = await page.evaluate(async () => {
      let out = '';
      saveOrShareFile = async content => { out = content; return 'saved'; };
      await exportCSV();
      return out;
    });
    const lines = csv.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('2026-12-14,Rampage,Push-Up Blitz'); // oldest first
    expect(lines[1].split(',')[9]).toBe('30');  // Reps
    expect(lines[2]).toContain('2026-12-15,Rampage,Plank Standoff');
    expect(lines[2].split(',')[13]).toBe('95'); // Duration (s)
  });

  test('a rampage survives a backup round trip', async ({ page }) => {
    const ch = challenge({ score: 30 });
    await importBackupFile(page, { app: 'workout-tracker', schemaVersion: 1, exportedAt: Date.now(), data: { sessions: [ch], exercises: [], routines: [], purchases: [], settings: {} } });
    await expect(page.locator('#toast')).toContainText('Imported 1 rampage');
    const [saved] = await readStore(page, 'sessions');
    expect(saved).toEqual(ch);
  });
});

test.describe('small screens', () => {
  test.use({ viewport: { width: 320, height: 568 } });
  test('the rampage screen fits a 320px screen', async ({ page }) => {
    await page.clock.install({ time: new Date(at('2026-12-21', 9)) });
    await openApp(page);
    await page.locator('#rampages').getByRole('button', { name: /Push-Up Blitz/ }).click();
    await page.locator('#rampage').getByRole('button', { name: 'Start', exact: true }).click();
    await page.clock.runFor(3000);
    await expect(page.locator('#rampage').getByRole('button', { name: /Count a rep/ })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
