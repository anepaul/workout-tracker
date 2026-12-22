// Step 1: configurable routines. Pick a starter routine, copy and edit one,
// build one from scratch, and keep custom routines in backups.
const { test, expect } = require('@playwright/test');
const { openApp, readStore, pickDay, logSet, finishWorkout, importBackupFile } = require('./helpers');

async function openSettings(page) {
  await page.locator('#nav-settings').click();
  await expect(page.locator('#routine-list')).toBeVisible();
}

/** Save the routine editor and wait until saving has finished: the app makes the routine
    active and redraws the list before the toast, so a tap before then can hit a list being redrawn. */
async function saveRoutine(page) {
  await page.evaluate(() => document.getElementById('toast').classList.add('hidden')); // so an earlier toast can't count
  await page.locator('#routine-editor').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#toast')).toBeVisible();
  await expect(page.locator('#toast')).toHaveText('Routine saved.');
}

function routineRow(page, name) {
  return page.locator('#routine-list [data-routine-id]', { hasText: name });
}

async function useRoutine(page, name) {
  await openSettings(page);
  await routineRow(page, name).getByRole('button', { name: 'Use' }).click();
  await page.locator('#nav-train').click();
}

test.beforeEach(async ({ page }) => { await openApp(page); });

test('three starter routines are offered, with Hybrid Athlete active', async ({ page }) => {
  await openSettings(page);
  await expect(page.locator('#routine-list [data-routine-id]')).toHaveCount(3);
  await expect(routineRow(page, 'Hybrid Athlete')).toContainText('Active');
  await expect(routineRow(page, 'Full Body 3-Day')).toBeVisible();
  await expect(routineRow(page, 'Push Pull Legs')).toBeVisible();
});

test('switching routines changes the workout screen and keeps history', async ({ page }) => {
  await pickDay(page, 'Mon');
  await logSet(page, { weight: 135, reps: 8 });
  await finishWorkout(page);

  await useRoutine(page, 'Push Pull Legs');
  await expect(page.locator('#header-subtitle')).toHaveText('Push Pull Legs');
  await expect(page.locator('#day-selector button')).toHaveText(['Push', 'Pull', 'Legs']);
  await pickDay(page, 'Push');
  await expect(page.locator('.exercise-card').first()).toContainText('Barbell Bench Press');
  await logSet(page, { weight: 185, reps: 6 });
  await finishWorkout(page);

  await page.locator('#nav-history').click();
  await expect(page.locator('#history-count')).toHaveText('2 logged sessions');
  const sessions = await readStore(page, 'sessions');
  expect(sessions.map(s => s.routineId).sort()).toEqual(['hybrid_athlete', 'push_pull_legs']);

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#header-subtitle')).toHaveText('Push Pull Legs');
});

test('a starter routine can be copied, edited and used', async ({ page }) => {
  await openSettings(page);
  await routineRow(page, 'Hybrid Athlete').getByRole('button', { name: 'Copy' }).click();
  const editor = page.locator('#routine-editor');
  await expect(editor).toBeVisible();
  await expect(editor.locator('#editor-name')).toHaveValue('Hybrid Athlete (copy)');

  await editor.locator('#editor-name').fill('My Plan');
  const day1 = editor.locator('.editor-day').first();
  await expect(day1.locator('.editor-day-name')).toHaveValue('Lower Body A');
  await day1.locator('.editor-item').first().locator('.editor-item-sets').fill('4');
  await day1.locator('.editor-item').nth(1).getByRole('button', { name: 'Remove exercise' }).click();
  await day1.getByRole('button', { name: 'Add exercise' }).click();
  await day1.locator('.editor-item').last().locator('.editor-item-exercise').selectOption({ label: 'Goblet Squat' });
  await saveRoutine(page);
  await expect(editor).toBeHidden();

  await expect(routineRow(page, 'My Plan')).toContainText('Active');
  await page.locator('#nav-train').click();
  await expect(page.locator('#header-subtitle')).toHaveText('My Plan');
  await pickDay(page, 'Mon');
  const cards = page.locator('.exercise-card');
  await expect(cards.first()).toContainText('Barbell Back Squat');
  await expect(cards.first().locator('.set-row')).toHaveCount(4);
  await expect(page.locator('#workout-exercises')).not.toContainText('Seated Hamstring Curl');
  await expect(cards.last()).toContainText('Goblet Squat');

  // The original is untouched, and the copy survives a reload.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#header-subtitle')).toHaveText('My Plan');
  await openSettings(page);
  await expect(page.locator('#routine-list [data-routine-id]')).toHaveCount(4);
  await useRoutine(page, 'Hybrid Athlete');
  await pickDay(page, 'Mon');
  await expect(page.locator('.exercise-card').first().locator('.set-row')).toHaveCount(3);
});

test('a routine can be built from scratch with timed, distance and superset exercises', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('button', { name: 'New routine' }).click();
  const editor = page.locator('#routine-editor');
  await editor.locator('#editor-name').fill('Quick Circuit');
  const day = editor.locator('.editor-day').first();
  await day.locator('.editor-day-name').fill('Engine Day');
  await day.locator('.editor-day-short').fill('Eng');

  await day.locator('.editor-item').first().locator('.editor-item-exercise').selectOption({ label: 'Push-Up' });
  await day.getByRole('button', { name: 'Add exercise' }).click();
  const plank = day.locator('.editor-item').nth(1);
  await plank.locator('.editor-item-exercise').selectOption({ label: 'Plank' });
  await plank.locator('.editor-item-seconds').fill('45');
  await plank.locator('.editor-item-superset').check();
  await day.getByRole('button', { name: 'Add exercise' }).click();
  const run = day.locator('.editor-item').nth(2);
  await run.locator('.editor-item-exercise').selectOption({ label: 'Run' });
  await run.locator('.editor-item-distance').fill('3');
  await saveRoutine(page);
  await expect(editor).toBeHidden();

  await page.locator('#nav-train').click();
  await expect(page.locator('#day-selector button')).toHaveText(['Eng']);
  await expect(page.locator('#workout-title')).toHaveText('Engine Day');
  const cards = page.locator('.exercise-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText('Objective 1');
  await expect(cards.nth(1)).toContainText('Objective 1');
  await expect(cards.nth(1)).toContainText('45 s');
  await expect(cards.nth(2).locator('.cardio-distance')).toHaveValue('3');

  await cards.nth(1).locator('.set-row').first().locator('.set-duration').fill('50');
  await cards.nth(1).locator('.set-row').first().locator('.set-check').click();
  await finishWorkout(page);
  const [session] = await readStore(page, 'sessions');
  expect(session.routineName).toBe('Quick Circuit');
  expect(session.entries[0]).toMatchObject({ exerciseId: 'plank', tracking: 'duration' });
  expect(session.entries[0].sets[0]).toMatchObject({ durationSec: 50, done: true });
});

test('a routine without a name is not saved', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('button', { name: 'New routine' }).click();
  await page.locator('#editor-name').fill('');
  await page.locator('#routine-editor').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#toast')).toContainText('name');
  await expect(page.locator('#routine-editor')).toBeVisible();
  await page.locator('#routine-editor').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#routine-list [data-routine-id]')).toHaveCount(3);
});

test('a custom routine can be deleted, and the app falls back to the default', async ({ page }) => {
  await openSettings(page);
  await routineRow(page, 'Push Pull Legs').getByRole('button', { name: 'Copy' }).click();
  await page.locator('#editor-name').fill('Temp');
  await saveRoutine(page);
  await expect(routineRow(page, 'Temp')).toContainText('Active');

  await routineRow(page, 'Temp').getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('#modal-title')).toHaveText('Delete Temp?');
  await page.locator('#modal-confirm-btn').click();
  await expect(routineRow(page, 'Temp')).toHaveCount(0);
  await expect(routineRow(page, 'Hybrid Athlete')).toContainText('Active');
});

test('custom routines are included in backups', async ({ page }) => {
  await page.addInitScript(() => { delete Navigator.prototype.share; delete Navigator.prototype.canShare; });
  await openApp(page);
  await openSettings(page);
  await routineRow(page, 'Full Body 3-Day').getByRole('button', { name: 'Copy' }).click();
  await page.locator('#editor-name').fill('Backed Up');
  await saveRoutine(page);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export JSON Backup/ }).click();
  const backup = JSON.parse(require('fs').readFileSync(await (await downloadPromise).path(), 'utf8'));
  expect(backup.data.routines.map(r => r.name)).toEqual(['Backed Up']);

  await page.getByRole('button', { name: /Clear Local Database/ }).click();
  await page.locator('#modal-confirm-btn').click();
  await expect(routineRow(page, 'Backed Up')).toHaveCount(0);

  await importBackupFile(page, backup);
  await expect(routineRow(page, 'Backed Up')).toBeVisible();
});

test('weights can be logged in kilograms', async ({ page }) => {
  await openSettings(page);
  await page.locator('#unit-kg').click();
  await page.locator('#nav-train').click();
  await pickDay(page, 'Mon');
  await expect(page.locator('.exercise-card').first()).toContainText('kg');
  await logSet(page, { weight: 60, reps: 8 });
  await finishWorkout(page);
  const [session] = await readStore(page, 'sessions');
  expect(session.entries[0].sets[0]).toMatchObject({ weight: 60, weightUnit: 'kg' });
});

test('editing a custom routine reorders days and keeps earlier workouts', async ({ page }) => {
  await openSettings(page);
  await routineRow(page, 'Push Pull Legs').getByRole('button', { name: 'Copy' }).click();
  await page.locator('#editor-name').fill('My PPL');
  await saveRoutine(page);
  await page.locator('#nav-train').click();
  await pickDay(page, 'Push');
  await logSet(page, { weight: 185, reps: 6 });
  await finishWorkout(page);

  await openSettings(page);
  await routineRow(page, 'My PPL').getByRole('button', { name: 'Edit' }).click();
  const editor = page.locator('#routine-editor');
  await expect(editor.locator('h2')).toHaveText('Edit routine');
  await editor.locator('.editor-day').nth(2).getByRole('button', { name: 'Move day up' }).click();
  await expect.poll(() => editor.locator('.editor-day-name').evaluateAll(els => els.map(e => e.value))).toEqual(['Push', 'Legs', 'Pull']);
  await saveRoutine(page);

  await page.locator('#nav-train').click();
  await expect(page.locator('#day-selector button')).toHaveText(['Push', 'Legs', 'Pull']);
  const sessions = await readStore(page, 'sessions');
  const routines = await readStore(page, 'routines');
  expect(routines).toHaveLength(1);
  expect(sessions[0].routineId).toBe(routines[0].id);
  expect(routines[0].days.map(d => d.id)).toEqual(['push', 'legs', 'pull']);
  await page.locator('#nav-history').click();
  await expect(page.locator('#history-list')).toContainText('Push');
});
