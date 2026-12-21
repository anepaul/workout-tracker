// Step 6: the turf map. One district per muscle group in an original neon city.
// A district lights up with sets from the last 7 days and is held at 10 sets.
const { test, expect } = require('@playwright/test');
const { openApp } = require('./helpers');
const { session, seedSessions } = require('./factories');

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const squats = n => ({ exerciseId: 'back_squat', sets: Array.from({ length: n }, () => [135, 8]) });

async function openTurf(page) {
  await page.locator('#nav-stats').click();
  await page.getByRole('button', { name: 'Turf', exact: true }).click();
}

test.beforeEach(async ({ page }) => { await openApp(page); });

test('the city has a district for every muscle group', async ({ page }) => {
  await openTurf(page);
  const map = page.locator('#turf-map');
  await expect(map.locator('[data-district]')).toHaveCount(12);
  for (const g of ['chest', 'back', 'forearms', 'cardio']) await expect(map.locator(`[data-district="${g}"]`)).toHaveCount(1);
  await expect(page.locator('#turf-held')).toHaveText('0 / 12 districts held');
});

test('training this week lights districts up; 10 sets holds one', async ({ page }) => {
  await seedSessions(page, [session({ date: daysAgo(1), entries: [squats(10)] })]);
  await openTurf(page);
  const quads = page.locator('[data-district="quads"]');
  await expect(quads).toHaveAttribute('data-control', '1');
  await expect(quads).toHaveAttribute('data-held', 'true');
  await expect(page.locator('[data-district="hamstrings"]')).toHaveAttribute('data-control', '0.5'); // secondary muscle: half a set each
  await expect(page.locator('[data-district="chest"]')).toHaveAttribute('data-control', '0');
  await expect(page.locator('#turf-held')).toHaveText('2 / 12 districts held'); // quads and glutes
});

test('sets older than a week have faded', async ({ page }) => {
  await seedSessions(page, [session({ date: daysAgo(9), entries: [squats(10)] })]);
  await openTurf(page);
  await expect(page.locator('[data-district="quads"]')).toHaveAttribute('data-control', '0');
});

test('tapping a district shows how it stands', async ({ page }) => {
  await seedSessions(page, [session({ date: daysAgo(1), entries: [squats(4)] })]);
  await openTurf(page);
  await page.locator('[data-district="quads"]').click();
  const detail = page.locator('#turf-detail');
  await expect(detail).toContainText('Quad Plaza');
  await expect(detail).toContainText('Quads');
  await expect(detail).toContainText('4 sets this week');
  await expect(detail).toContainText('6 more sets to hold it');
});

test.describe('small screens', () => {
  test.use({ viewport: { width: 320, height: 568 } });
  test('the map fits a 320px screen', async ({ page }) => {
    await openTurf(page);
    await expect(page.locator('#turf-map svg')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
