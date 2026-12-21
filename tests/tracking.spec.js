// Step 4: easier tracking. The briefing, one-tap "same as last time",
// the getaway rest timer, and supersets shown as objectives.
const { test, expect } = require('@playwright/test');
const { openApp, readStore, pickDay, finishWorkout } = require('./helpers');
const { session, seedSessions } = require('./factories');

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test.beforeEach(async ({ page }) => { await openApp(page); });

test.describe('briefing', () => {
  test('a first-time mission says so', async ({ page }) => {
    await pickDay(page, 'Mon');
    const briefing = page.locator('#briefing');
    await expect(briefing).toContainText('Operation Iron Legs');
    await expect(briefing).toContainText('Lower Body A');
    await expect(briefing).toContainText('4 exercises · 11 sets');
    await expect(briefing).toContainText('First time on this job');
  });

  test('after hitting the top of the rep range, it asks for more weight', async ({ page }) => {
    await seedSessions(page, [session({ date: daysAgo(7), entries: [{ exerciseId: 'back_squat', sets: [[135, 8], [135, 8], [135, 8]] }] })]);
    await pickDay(page, 'Mon');
    const briefing = page.locator('#briefing');
    await expect(briefing).toContainText('Last time');
    await expect(briefing).toContainText('Barbell Back Squat 135 × 8');
    await expect(briefing).toContainText('Go for 140 × 6');
  });

  test('short of the top of the range, it asks for one more rep', async ({ page }) => {
    await seedSessions(page, [session({ date: daysAgo(7), entries: [{ exerciseId: 'back_squat', sets: [[135, 7], [135, 6], [135, 6]] }] })]);
    await pickDay(page, 'Mon');
    await expect(page.locator('#briefing')).toContainText('Go for 135 × 8');
  });

  test('a run day asks you to beat your last time', async ({ page }) => {
    await seedSessions(page, [session({ date: daysAgo(3), dayId: 'run_wed', entries: [{ exerciseId: 'run', tracking: 'distance_duration', sets: [[5, 1710]] }] })]);
    await pickDay(page, 'Wed');
    const briefing = page.locator('#briefing');
    await expect(briefing).toContainText('Night Drive');
    await expect(briefing).toContainText('Run 5 km in 28:30');
    await expect(briefing).toContainText('Beat 28:30');
  });
});

test.describe('same as last time', () => {
  test('one tap fills the set, ticks it, and earns the quick-log bonus', async ({ page }) => {
    await seedSessions(page, [session({ date: daysAgo(7), entries: [{ exerciseId: 'back_squat', sets: [[135, 8], [135, 8], [135, 7]] }] })]);
    await pickDay(page, 'Mon');
    const row = page.locator('.exercise-card').first().locator('.set-row').first();
    await row.getByRole('button', { name: 'Repeat last time for set 1' }).click();
    await expect(row.locator('.set-weight')).toHaveValue('135');
    await expect(row.locator('.set-reps')).toHaveValue('8');
    await expect(row.locator('.set-check')).toHaveAttribute('aria-pressed', 'true');

    const text = await finishWorkout(page);
    expect(text).toContain('Quick log bonus');
    const sessions = await readStore(page, 'sessions');
    const saved = sessions.find(s => !s.id.startsWith('test-'));
    expect(saved.entries[0].sets[0]).toMatchObject({ weight: 135, reps: 8, done: true, prefilled: true });
  });

  test('changing the numbers after the tap means it was not a repeat', async ({ page }) => {
    await seedSessions(page, [session({ date: daysAgo(7), entries: [{ exerciseId: 'back_squat', sets: [[135, 8]] }] })]);
    await pickDay(page, 'Mon');
    const row = page.locator('.exercise-card').first().locator('.set-row').first();
    await row.getByRole('button', { name: 'Repeat last time for set 1' }).click();
    await row.locator('.set-weight').fill('145');
    await finishWorkout(page);
    const saved = (await readStore(page, 'sessions')).find(s => !s.id.startsWith('test-'));
    expect(saved.entries[0].sets[0].prefilled).toBeUndefined();
    expect(saved.entries[0].sets[0].weight).toBe(145);
  });

  test('a repeated set survives a reload as a draft', async ({ page }) => {
    await seedSessions(page, [session({ date: daysAgo(7), entries: [{ exerciseId: 'back_squat', sets: [[135, 8]] }] })]);
    await pickDay(page, 'Mon');
    await page.locator('.exercise-card').first().getByRole('button', { name: 'Repeat last time for set 1' }).click();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
    await finishWorkout(page);
    const saved = (await readStore(page, 'sessions')).find(s => !s.id.startsWith('test-'));
    expect(saved.entries[0].sets[0].prefilled).toBe(true);
  });

  test('with no history there is nothing to repeat', async ({ page }) => {
    await pickDay(page, 'Mon');
    await expect(page.getByRole('button', { name: /Repeat last time/ })).toHaveCount(0);
  });
});

test('supersets are shown as numbered objectives', async ({ page }) => {
  await pickDay(page, 'Tue');
  const cards = page.locator('.exercise-card');
  await expect(cards.nth(0)).toContainText('Objective 1');
  await expect(cards.nth(1)).toContainText('Objective 1');
  await expect(cards.nth(2)).not.toContainText('Objective');
});

test.describe('getaway rest timer', () => {
  test('counts down and sounds the getaway chime at the end', async ({ page }) => {
    await page.clock.install();
    await openApp(page);
    await page.locator('#timer-toggle-btn').click();
    const drawer = page.locator('#timer-drawer');
    await expect(drawer).toContainText('Getaway');
    await drawer.getByRole('button', { name: '60s' }).click();
    await expect(page.locator('#header-timer-badge')).toHaveText(/00:(59|60)|01:00/);
    await page.clock.fastForward(61_000);
    await expect(page.locator('#toast')).toContainText('Clear');
    expect(await page.evaluate(() => Sound.played)).toContain('getaway');
  });
});
