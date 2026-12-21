// The core flow that every later feature must keep working:
// pick a day, log sets, finish, and see the workout in History.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#day-selector button').first()).toBeVisible();
});

test('logging a lifting workout saves it to History', async ({ page }) => {
  await page.locator('#day-selector button', { hasText: 'Mon' }).click();
  await expect(page.locator('#workout-title')).toHaveText('Lower Body A');

  const firstSet = page.locator('.exercise-card').first().locator('.set-row').first();
  await firstSet.locator('.set-weight').fill('135');
  await firstSet.locator('.set-reps').fill('8');
  await firstSet.locator('.set-check').click();

  await page.getByRole('button', { name: 'Finish & Save Workout' }).click();
  await expect(page.locator('#toast')).toContainText('Workout saved');

  await page.locator('#nav-history').click();
  await expect(page.locator('#history-count')).toHaveText('1 logged session');
  await expect(page.locator('#history-list')).toContainText('Lower Body A');
});

test('saving with nothing logged is refused', async ({ page }) => {
  await page.locator('#day-selector button', { hasText: 'Mon' }).click();
  await page.getByRole('button', { name: 'Finish & Save Workout' }).click();
  await expect(page.locator('#toast')).toContainText('Log at least one set');

  await page.locator('#nav-history').click();
  await expect(page.locator('#history-count')).toHaveText('0 logged sessions');
});

test('logging a run saves it to History', async ({ page }) => {
  await page.locator('#day-selector button', { hasText: 'Wed' }).click();
  await page.locator('#run-duration').fill('28.5');
  await page.locator('#run-hr').fill('142');
  await page.getByRole('button', { name: 'Finish & Save Workout' }).click();
  await expect(page.locator('#toast')).toContainText('Workout saved');

  await page.locator('#nav-history').click();
  await expect(page.locator('#history-list')).toContainText('5km Run');
});

test('an unfinished workout survives a reload', async ({ page }) => {
  await page.locator('#day-selector button', { hasText: 'Tue' }).click();
  const firstSet = page.locator('.exercise-card').first().locator('.set-row').first();
  await firstSet.locator('.set-weight').fill('50');
  await firstSet.locator('.set-reps').fill('7');
  await page.locator('#session-notes').fill('felt strong');
  // Autosave is debounced.
  await page.waitForTimeout(800);

  await page.reload();
  await expect(page.locator('#workout-title')).toHaveText('Upper Body A');
  const restored = page.locator('.exercise-card').first().locator('.set-row').first();
  await expect(restored.locator('.set-weight')).toHaveValue('50');
  await expect(restored.locator('.set-reps')).toHaveValue('7');
  await expect(page.locator('#session-notes')).toHaveValue('felt strong');
});

test('a saved workout shows up in Trends', async ({ page }) => {
  await page.locator('#day-selector button', { hasText: 'Mon' }).click();
  const firstSet = page.locator('.exercise-card').first().locator('.set-row').first();
  await firstSet.locator('.set-weight').fill('135');
  await firstSet.locator('.set-reps').fill('8');
  await page.getByRole('button', { name: 'Finish & Save Workout' }).click();
  await expect(page.locator('#toast')).toContainText('Workout saved');

  await page.locator('#nav-trends').click();
  await page.locator('#trend-exercise-select').selectOption('back_squat');
  await expect(page.locator('#stat-count')).toHaveText('1');
  await expect(page.locator('#stat-best')).toContainText('135');
});
