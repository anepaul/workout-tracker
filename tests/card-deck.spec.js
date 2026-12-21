// Mission cards look like a deck and sit in the middle of the screen; sets missed last
// session are marked, in the list and on the cards.
const { test, expect } = require('@playwright/test');
const { openApp, pickDay } = require('./helpers');
const { session, seedSessions } = require('./factories');

function lastSquats() {
  const s = session({ date: '2026-12-14', entries: [{ exerciseId: 'back_squat', sets: [[300, 10], [300, 8], [300, 6]] }] });
  s.entries[0].sets[0].hitTarget = true;
  s.entries[0].sets[1].hitTarget = false;
  return s; // set 3 was logged from the list, so it has no verdict
}

async function startMission(page) {
  await page.getByRole('button', { name: 'Start mission' }).click();
  await page.locator('#mission').getByRole('button', { name: /Start mission|Resume mission/ }).click();
  await expect(page.locator('#mission-card')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => setReducedMotion(true));
});

test('the list marks the sets missed last session', async ({ page }) => {
  await seedSessions(page, [lastSquats()]);
  await pickDay(page, 'Mon');
  const card = page.locator('.exercise-card').first();
  const repeats = card.locator('.set-repeat');
  await expect(repeats.nth(0)).not.toHaveAttribute('data-missed', 'true');
  await expect(repeats.nth(1)).toHaveAttribute('data-missed', 'true');
  await expect(repeats.nth(1)).toHaveAttribute('aria-label', /missed last time/);
  await expect(repeats.nth(2)).not.toHaveAttribute('data-missed', 'true');
  await expect(card.locator('[data-missed-last]')).toHaveText('1 missed last time');
  await expect(page.locator('.exercise-card').nth(1).locator('[data-missed-last]')).toHaveCount(0);
});

test('a mission card says when that set was missed last time', async ({ page }) => {
  await seedSessions(page, [lastSquats()]);
  await pickDay(page, 'Mon');
  await startMission(page);
  const last = page.locator('#mission-card [data-last-time]');
  await expect(last).toHaveText('Last time: 300 × 10');
  await expect(last).not.toHaveAttribute('data-missed', 'true');
  await page.getByRole('button', { name: /^Hit target/ }).click();
  await expect(page.locator('#mission-progress')).toContainText('1 /');
  await expect(last).toContainText('Last time: 300 × 8');
  await expect(last).toContainText('missed');
  await expect(last).toHaveAttribute('data-missed', 'true');
});

test('the card sits on a deck that shrinks as sets run out, in the middle of the screen', async ({ page }) => {
  await pickDay(page, 'Mon');
  await startMission(page);
  await expect(page.locator('#mission [data-deck-card]')).toHaveCount(2);
  const { card, view } = await page.evaluate(() => {
    const r = document.getElementById('mission-card').getBoundingClientRect();
    return { card: r.top + r.height / 2, view: window.innerHeight / 2 };
  });
  expect(Math.abs(card - view)).toBeLessThan(60);

  // Last card of the mission: nothing left underneath.
  await page.evaluate(() => { missionPos = missionQueue.length - 1; renderMissionCard(); });
  await expect(page.locator('#mission [data-deck-card]')).toHaveCount(0);
});

test.describe('small screens', () => {
  test.use({ viewport: { width: 320, height: 568 } });
  test('the deck fits a 320px screen and the buttons stay reachable', async ({ page }) => {
    await pickDay(page, 'Mon');
    await startMission(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(await page.locator('#mission').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const hit = page.getByRole('button', { name: /^Hit target/ });
    await hit.scrollIntoViewIfNeeded();
    await expect(hit).toBeInViewport();
  });
});
