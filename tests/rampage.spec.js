// Step 6: rampages. Timed challenges with a countdown and a score, saved to history as
// `kind: 'challenge'` sessions. They pay cash but never count as workouts.
const { test, expect } = require('@playwright/test');
const { openApp, readStore, importBackupFile } = require('./helpers');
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
    await page.locator('#modal-confirm-btn').click();
    await expect(page.locator('[data-replay="challenge"]')).toHaveCount(0);
  });

  test('a rampage survives a backup round trip', async ({ page }) => {
    const ch = challenge({ score: 30 });
    await importBackupFile(page, { app: 'workout-tracker', schemaVersion: 1, exportedAt: Date.now(), data: { sessions: [ch], exercises: [], routines: [], purchases: [], settings: {} } });
    await expect(page.locator('#toast')).toContainText(/Imported|import/i);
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
