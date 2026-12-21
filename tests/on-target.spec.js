// Mission follow-ups: the rest timer starts itself after a swipe, on-target and missed sets
// show in History and Stats, and the briefing holds the target after a missed set.
const { test, expect } = require('@playwright/test');
const { openApp, pickDay } = require('./helpers');
const { session, seedSessions } = require('./factories');

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A session whose sets carry mission verdicts, e.g. hits = [true, true, false]. */
function judged(opts, hits) {
  const s = session(opts);
  s.entries[0].sets.forEach((set, i) => { if (hits[i] !== undefined) set.hitTarget = hits[i]; });
  return s;
}

const card = page => page.locator('#mission-card');

async function startMission(page, day) {
  await pickDay(page, day);
  await page.getByRole('button', { name: 'Start mission' }).click();
  await page.locator('#mission').getByRole('button', { name: /^(Start|Resume) mission$/ }).click();
}

async function hit(page, weight = '135') {
  const done = await page.locator('#mission-progress').textContent().then(t => parseInt(t, 10));
  await card(page).locator('[data-field="weight"]').fill(weight);
  await card(page).getByRole('button', { name: /Hit target/ }).click();
  await expect(page.locator('#mission-progress')).toContainText(`${done + 1} /`);
}

const timerRunning = page => page.evaluate(() => timerRunning);

test.beforeEach(async ({ page }) => { await openApp(page); });

test.describe('rest timer in a mission', () => {
  test('starts by itself after a set, with the exercise\'s rest time, and shows on the mission screen', async ({ page }) => {
    await startMission(page, 'Mon');
    expect(await timerRunning(page)).toBe(false);
    await hit(page);
    expect(await timerRunning(page)).toBe(true);
    expect(await page.evaluate(() => timerSeconds)).toBe(150); // back squat rests 150 s
    await expect(page.locator('#mission-timer-badge')).toHaveText(/^0[12]:\d\d$/);
    await expect(page.locator('#timer-drawer')).toBeHidden(); // never covers the card
  });

  test('in an alternating superset it waits until both exercises are done', async ({ page }) => {
    await startMission(page, 'Tue');
    await hit(page, '50');
    expect(await timerRunning(page)).toBe(false); // straight on to the row
    await hit(page, '50');
    expect(await timerRunning(page)).toBe(true);
  });

  test('can be switched off, and the choice is kept', async ({ page }) => {
    await pickDay(page, 'Mon');
    await page.getByRole('button', { name: 'Start mission' }).click();
    await page.locator('#mission').getByLabel('Start the rest timer after each set').uncheck();
    await page.locator('#mission').getByRole('button', { name: 'Start mission' }).click();
    await hit(page);
    expect(await timerRunning(page)).toBe(false);
    expect(await page.evaluate(() => settings.autoRest)).toBe(false);
  });

  test('does not start after the last set', async ({ page }) => {
    await startMission(page, 'Wed');
    await card(page).locator('[data-field="minutes"]').fill('28');
    await card(page).getByRole('button', { name: /Hit target/ }).click();
    await expect(page.locator('#mission')).toContainText('All sets logged');
    expect(await timerRunning(page)).toBe(false);
  });
});

test.describe('on target in results', () => {
  test.beforeEach(async ({ page }) => {
    await seedSessions(page, [
      judged({ date: daysAgo(3), entries: [{ exerciseId: 'back_squat', sets: [[135, 8], [135, 8], [135, 6]] }] }, [true, true, false]),
      session({ date: daysAgo(5), entries: [{ exerciseId: 'back_squat', sets: [[130, 8]] }] })
    ]);
  });

  test('replay cards mark each judged set and count the hits', async ({ page }) => {
    await page.locator('#nav-history').click();
    const replay = page.locator('[data-replay]').first();
    await expect(replay.locator('[data-on-target]')).toHaveText('2/3 on target');
    await replay.locator('button').first().click();
    await expect(replay.locator('[data-hit="true"]')).toHaveCount(2);
    await expect(replay.locator('[data-hit="false"]')).toHaveCount(1);
    await expect(page.locator('[data-replay]').nth(1).locator('[data-on-target]')).toHaveCount(0); // logged from the list
  });

  test('stats show the share of judged sets that hit the target', async ({ page }) => {
    await page.locator('#nav-stats').click();
    await expect(page.locator('[data-stat="on-target"]')).toHaveText('67%');
    await expect(page.locator('#tab-stats')).toContainText('of 3 judged sets');
  });
});

test.describe('briefing after a missed set', () => {
  test('holds the weight and reps instead of moving on', async ({ page }) => {
    await seedSessions(page, [judged({ date: daysAgo(7), entries: [{ exerciseId: 'back_squat', sets: [[135, 8], [135, 8], [135, 8]] }] }, [true, true, false])]);
    await pickDay(page, 'Mon');
    await expect(page.locator('#briefing')).toContainText('Repeat 135 × 8, on target');
  });

  test('all on target at the top of the range still adds weight', async ({ page }) => {
    await seedSessions(page, [judged({ date: daysAgo(7), entries: [{ exerciseId: 'back_squat', sets: [[135, 8], [135, 8], [135, 8]] }] }, [true, true, true])]);
    await pickDay(page, 'Mon');
    await expect(page.locator('#briefing')).toContainText('Go for 140 × 6');
  });
});
