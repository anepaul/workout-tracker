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

test('a swipe deals the next card off the deck', async ({ page }) => {
  await page.evaluate(() => setReducedMotion(false));
  await page.clock.install();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await page.clock.pauseAt(Date.now() + 60000);
  await pickDay(page, 'Mon');
  await startMission(page);
  const tones = () => page.locator('#mission [data-deck-card]').evaluateAll(els => els.map(e => `${e.dataset.depth}:${e.dataset.tone}`).sort());
  const before = await tones();
  await page.locator('#mission-card [data-field="weight"]').fill('135');
  await page.getByRole('button', { name: /^Hit target/ }).click();

  // While the card flies off, the deck moves up a place.
  await expect(page.locator('#mission .mission-deck')).toHaveClass(/dealing/);
  await page.clock.runFor(300);

  // The card that was underneath is now on top, face up; the one below it moved up, same colour.
  const card = page.locator('#mission-card');
  await expect(page.locator('#mission-progress')).toContainText('1 /');
  await expect(card).toHaveClass(/mission-card-deal/);
  await expect(card).toHaveAttribute('data-back-tone', before.find(t => t.startsWith('1:')).slice(2)); // turned over from the card that rose
  const after = await tones();
  expect(after.find(t => t.startsWith('1:'))).toBe(before.find(t => t.startsWith('2:')).replace('2:', '1:'));
  await expect(page.locator('#mission [data-deck-card][data-depth="2"]')).toHaveClass(/deck-card-new/);
});

test('dealing the next card gives a haptic tick, after the swipe\'s own buzz', async ({ page }) => {
  await page.evaluate(() => setReducedMotion(false));
  await page.addInitScript(() => {
    window.__buzz = [];
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: p => { window.__buzz.push(p); return true; } });
  });
  await page.clock.install();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await page.clock.pauseAt(Date.now() + 60000);
  await pickDay(page, 'Mon');
  await startMission(page);
  await page.locator('#mission-card [data-field="weight"]').fill('135');
  await page.evaluate(() => { window.__buzz = []; });
  await page.getByRole('button', { name: /^Hit target/ }).click();
  expect(await page.evaluate(() => window.__buzz)).toEqual([30]); // the swipe
  await page.clock.runFor(300);
  await expect(page.locator('#mission-card')).toHaveClass(/mission-card-deal/);
  expect(await page.evaluate(() => window.__buzz)).toEqual([30, await page.evaluate(() => DEAL_BUZZ)]);

  // The last card has no deck under it, so nothing is dealt and there's no tick.
  await page.evaluate(() => { missionPos = missionQueue.length - 1; renderMissionCard(); window.__buzz = []; });
  await page.locator('#mission-card [data-field="weight"]').fill('135');
  await page.getByRole('button', { name: /^Hit target/ }).click();
  await page.clock.runFor(300);
  expect(await page.evaluate(() => window.__buzz)).toEqual([30]);
});

test('with reduced motion there is no deal, so no deal tick', async ({ page }) => {
  await page.addInitScript(() => {
    window.__buzz = [];
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: p => { window.__buzz.push(p); return true; } });
  });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await pickDay(page, 'Mon');
  await startMission(page);
  await page.locator('#mission-card [data-field="weight"]').fill('135');
  await page.evaluate(() => { window.__buzz = []; });
  await page.getByRole('button', { name: /^Hit target/ }).click();
  await expect(page.locator('#mission-progress')).toContainText('1 /');
  expect(await page.evaluate(() => window.__buzz)).toEqual([30]);
});

test('with reduced motion the next card just appears, face up', async ({ page }) => {
  await pickDay(page, 'Mon');
  await startMission(page);
  await page.locator('#mission-card [data-field="weight"]').fill('135');
  await page.getByRole('button', { name: /^Hit target/ }).click();
  await expect(page.locator('#mission-progress')).toContainText('1 /');
  await expect(page.locator('#mission .mission-deck')).not.toHaveClass(/dealing/);
  await expect(page.locator('#mission-card')).not.toHaveClass(/mission-card-deal/);
  const backOpacity = await page.locator('#mission-card').evaluate(el => { el.classList.add('mission-card-deal'); return getComputedStyle(el, '::after').opacity; });
  expect(backOpacity).toBe('0'); // even if the class were there, the card back never covers the face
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
