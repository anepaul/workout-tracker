// Ticking a set copies its weight and reps into the next set, so the next set is one tap.
// Numbers that were only copied, never ticked or edited, are not saved as a set.
const { test, expect } = require('@playwright/test');
const { openApp, readStore, pickDay, logSet, finishWorkout } = require('./helpers');

const rows = page => page.locator('.exercise-card').first().locator('.set-row');
const savedSets = async page => (await readStore(page, 'sessions'))[0].entries[0].sets;

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await pickDay(page, 'Mon');
});

test('ticking a set fills the next one with its weight and reps, not ticked', async ({ page }) => {
  await rows(page).nth(0).locator('.set-rir').fill('2');
  await logSet(page, { set: 0, weight: 135, reps: 8 });
  const next = rows(page).nth(1);
  await expect(next.locator('.set-weight')).toHaveValue('135');
  await expect(next.locator('.set-reps')).toHaveValue('8');
  await expect(next.locator('.set-rir')).toHaveValue('');
  await expect(next.locator('.set-check')).toHaveAttribute('aria-pressed', 'false');
  await expect(next).toHaveClass(/autofilled/); // shown dimmer, as a suggestion
  await next.locator('.set-check').click();
  await expect(next).not.toHaveClass(/autofilled/);
});

test('one more tap logs the filled set, and that fills the one after it', async ({ page }) => {
  await logSet(page, { set: 0, weight: 135, reps: 8 });
  await rows(page).nth(1).locator('.set-check').click();
  await expect(rows(page).nth(2).locator('.set-weight')).toHaveValue('135');
  await finishWorkout(page);
  const sets = await savedSets(page);
  expect(sets).toHaveLength(2);
  expect(sets[1]).toMatchObject({ weight: 135, reps: 8, done: true });
});

test('numbers already typed in the next set are left alone', async ({ page }) => {
  await rows(page).nth(1).locator('.set-weight').fill('155');
  await logSet(page, { set: 0, weight: 135, reps: 8 });
  await expect(rows(page).nth(1).locator('.set-weight')).toHaveValue('155');
  await expect(rows(page).nth(1).locator('.set-reps')).toHaveValue('');
});

test('a filled set that was never ticked or changed is not saved', async ({ page }) => {
  await logSet(page, { set: 0, weight: 135, reps: 8 });
  await finishWorkout(page);
  expect(await savedSets(page)).toHaveLength(1);
});

test('editing a filled set makes it yours', async ({ page }) => {
  await logSet(page, { set: 0, weight: 135, reps: 8 });
  await rows(page).nth(1).locator('.set-reps').fill('6');
  await expect(rows(page).nth(1)).not.toHaveClass(/autofilled/);
  await finishWorkout(page);
  const sets = await savedSets(page);
  expect(sets).toHaveLength(2);
  expect(sets[1]).toMatchObject({ weight: 135, reps: 6 });
});

test('changing a set and ticking it again updates a fill that was not touched', async ({ page }) => {
  await logSet(page, { set: 0, weight: 135, reps: 8 });
  await rows(page).nth(0).locator('.set-check').click(); // untick
  await logSet(page, { set: 0, weight: 140, reps: 8 });
  await expect(rows(page).nth(1).locator('.set-weight')).toHaveValue('140');
});

test('a filled set is still only a suggestion after a reload', async ({ page }) => {
  await logSet(page, { set: 0, weight: 135, reps: 8 });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(rows(page).nth(1).locator('.set-weight')).toHaveValue('135');
  await expect(rows(page).nth(1)).toHaveClass(/autofilled/);
  await finishWorkout(page);
  expect(await savedSets(page)).toHaveLength(1);
});
