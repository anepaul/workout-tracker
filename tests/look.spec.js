// Step 3: the neon look, the HUD on the workout screen, and the mission banner.
const { test, expect } = require('@playwright/test');
const { openApp, pickDay, logSet, finishWorkout } = require('./helpers');
const { session, seedSessions } = require('./factories');

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test.beforeEach(async ({ page }) => { await openApp(page); });

test('the bundled fonts load with no network and style the headings', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(async () => {
    await document.fonts.load('16px Audiowide');
    await document.fonts.load('16px Monoton');
    return {
      audiowide: document.fonts.check('16px Audiowide'),
      monoton: document.fonts.check('16px Monoton'),
      heading: getComputedStyle(document.getElementById('header-title')).fontFamily
    };
  });
  expect(fonts).toMatchObject({ audiowide: true, monoton: true });
  expect(fonts.heading).toContain('Audiowide');
});

test('the neon scene sits behind the app', async ({ page }) => {
  const scene = page.locator('#scene');
  await expect(scene).toBeAttached();
  await expect(scene.locator('.scene-sun')).toBeAttached();
  await expect(scene.locator('.scene-grid')).toBeAttached();
  await expect(scene.locator('.scene-palms')).toBeAttached();
  expect(await scene.evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');
});

test('a new player sees an empty bank, the first rank and no heat', async ({ page }) => {
  await expect(page.locator('#hud-bank')).toHaveText('$0');
  await expect(page.locator('#hud-rank')).toHaveText('Street Rookie');
  await expect(page.locator('#hud-heat [data-lit="true"]')).toHaveCount(0);
  await expect(page.locator('#hud-heat [data-lit]')).toHaveCount(5);
  await expect(page.locator('#hud-streak')).toContainText('0');
});

test('finishing a workout shows the mission banner with the payout, then updates the HUD', async ({ page }) => {
  await pickDay(page, 'Mon');
  await logSet(page, { weight: 135, reps: 8 });
  await page.getByRole('button', { name: 'Finish & Save Workout' }).click();

  const banner = page.locator('#mission-banner');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Mission complete');
  await expect(banner).toContainText('Operation Iron Legs');
  await expect(banner.locator('[data-payout="base"]')).toContainText('$250');
  await expect(banner.locator('[data-payout="work"]')).toContainText('$108');
  await expect(banner.locator('[data-payout="total"]')).toContainText('$358');
  await expect(banner).toContainText('Hidden package found');
  await expect(banner).toContainText('First Job');
  await banner.getByRole('button', { name: 'Continue' }).click();

  await expect(page.locator('#hud-bank')).toHaveText('$358');
  await expect(page.locator('#hud-heat [data-lit="true"]')).toHaveCount(1);
});

test('a personal record gets its own call-out and bonus', async ({ page }) => {
  await seedSessions(page, [session({ date: daysAgo(3), entries: [{ exerciseId: 'back_squat', sets: [[135, 8]] }] })]);
  await pickDay(page, 'Mon');
  await logSet(page, { weight: 155, reps: 8 });
  const text = await finishWorkout(page);
  expect(text).toContain('New record');
  expect(text).toContain('Barbell Back Squat');
  expect(text).toContain('$500');
});

test('crossing a rank threshold announces the promotion', async ({ page }) => {
  // Three earlier workouts: 3 × (100 + 46) = 438 XP. One more pushes past 500.
  await seedSessions(page, [5, 4, 3].map(n => session({ date: daysAgo(n), entries: [{ exerciseId: 'back_squat', sets: [[135, 8], [135, 8]] }] })));
  await expect(page.locator('#hud-rank')).toHaveText('Street Rookie');
  await pickDay(page, 'Mon');
  await logSet(page, { weight: 135, reps: 8 });
  const text = await finishWorkout(page);
  expect(text).toContain('Promoted');
  expect(text).toContain('Corner Hustler');
  await expect(page.locator('#hud-rank')).toHaveText('Corner Hustler');
});

test('sound is on by default and plays the mission sting; turning it off is remembered', async ({ page }) => {
  await page.locator('#nav-settings').click();
  await expect(page.locator('#sound-toggle')).toBeChecked();
  await page.locator('#nav-train').click();
  await pickDay(page, 'Mon');
  await logSet(page, { weight: 135, reps: 8 });
  await finishWorkout(page);
  expect(await page.evaluate(() => Sound.played)).toContain('mission');

  await page.locator('#nav-settings').click();
  await page.locator('#sound-toggle').uncheck();
  await expect.poll(() => page.evaluate(async () => (await Store.getSettings()).sound)).toBe(false); // saved before reloading
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await page.locator('#nav-settings').click();
  await expect(page.locator('#sound-toggle')).not.toBeChecked();
  await page.locator('#nav-train').click();
  await pickDay(page, 'Tue');
  await logSet(page, { weight: 50, reps: 8 });
  await finishWorkout(page);
  expect(await page.evaluate(() => Sound.played)).toEqual([]);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('follows the phone setting', async ({ page }) => {
    await expect(page.locator('html')).toHaveClass(/reduce-motion/);
  });
});

test('reduced motion can be switched on in Settings', async ({ page }) => {
  await expect(page.locator('html')).not.toHaveClass(/reduce-motion/);
  await page.locator('#nav-settings').click();
  await page.locator('#motion-toggle').check();
  await expect(page.locator('html')).toHaveClass(/reduce-motion/);
});
