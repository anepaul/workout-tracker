// Mission mode: an overview, then one card per set. Swipe right = hit the target reps in
// reserve, swipe left = missed it; either way the set is logged and the next card comes up.
const { test, expect } = require('@playwright/test');
const { openApp, readStore, pickDay, finishWorkout } = require('./helpers');
const { session, seedSessions } = require('./factories');

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const mission = page => page.locator('#mission');
const card = page => page.locator('#mission-card');
const listRow = (page, cardIdx, setIdx) => page.locator('.exercise-card').nth(cardIdx).locator('.set-row').nth(setIdx);

async function startMission(page) {
  await page.getByRole('button', { name: 'Start mission' }).first().click();
  await expect(mission(page)).toBeVisible();
  await mission(page).getByRole('button', { name: /^(Start|Resume) mission$/ }).click();
  await expect(card(page)).toBeVisible();
}

/** Drag the card sideways with the mouse, like a thumb swipe. */
async function swipe(page, direction) {
  const box = await card(page).boundingBox();
  const y = box.y + 20; // the card's header, away from the inputs
  const x = box.x + box.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + (direction === 'right' ? 1 : -1) * i * 25, y);
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => { await openApp(page); });

test('the start button opens an overview of the whole mission', async ({ page }) => {
  await pickDay(page, 'Mon');
  await page.getByRole('button', { name: 'Start mission' }).click();
  const m = mission(page);
  await expect(m).toContainText('Operation Iron Legs');
  await expect(m).toContainText('Barbell Back Squat');
  await expect(m).toContainText('3 × 6-8');
  await expect(m).toContainText('11 sets');
  await expect(m.getByRole('button', { name: 'Alternate' })).toHaveCount(0); // no supersets on this day
});

test('each set gets a card, prefilled from last time, and a right swipe logs it as on target', async ({ page }) => {
  await seedSessions(page, [session({ date: daysAgo(7), entries: [{ exerciseId: 'back_squat', sets: [[135, 8], [135, 8], [135, 7]] }] })]);
  await pickDay(page, 'Mon');
  await startMission(page);
  await expect(card(page)).toContainText('Barbell Back Squat');
  await expect(card(page)).toContainText('Set 1 of 3');
  await expect(card(page)).toContainText('1-2 RIR');
  await expect(card(page).locator('[data-field="weight"]')).toHaveValue('135');
  await expect(card(page).locator('[data-field="reps"]')).toHaveValue('8');

  await swipe(page, 'right');
  await expect(card(page)).toContainText('Set 2 of 3');
  await expect(card(page).locator('[data-field="weight"]')).toHaveValue('135');
  await expect(page.locator('#mission-progress')).toContainText('1 / 11');

  const row = listRow(page, 0, 0);
  await expect(row.locator('.set-weight')).toHaveValue('135');
  await expect(row.locator('.set-check')).toHaveAttribute('aria-pressed', 'true');
});

test('a left swipe logs the set as it stands, marked missed', async ({ page }) => {
  await pickDay(page, 'Mon');
  await startMission(page);
  await card(page).locator('[data-field="weight"]').fill('100');
  await card(page).locator('[data-field="reps"]').fill('5');
  await swipe(page, 'left');
  await expect(card(page)).toContainText('Set 2 of 3');
  await page.getByRole('button', { name: 'Back to list' }).click();
  await finishWorkout(page);
  const [saved] = await readStore(page, 'sessions');
  expect(saved.entries[0].sets).toEqual([expect.objectContaining({ weight: 100, reps: 5, done: true, hitTarget: false })]);
});

test('buttons do the same as swipes, and the cards move on to the next exercise', async ({ page }) => {
  await pickDay(page, 'Mon');
  await startMission(page);
  await card(page).locator('[data-field="weight"]').fill('135');
  for (let i = 0; i < 3; i++) {
    await card(page).getByRole('button', { name: /Hit target/ }).click();
    await expect(page.locator('#mission-progress')).toContainText(`${i + 1} /`);
  }
  await expect(card(page)).toContainText('Seated Hamstring Curl');
  await expect(card(page)).toContainText('Set 1 of 3');
});

test('a second tap while the card flies away does not log twice or skip a card', async ({ page }) => {
  await pickDay(page, 'Mon');
  await startMission(page);
  await card(page).locator('[data-field="weight"]').fill('135');
  await page.evaluate(() => { logMissionSet(true); logMissionSet(true); });
  await expect(page.locator('#mission-progress')).toContainText('1 / 11');
  await expect(card(page)).toContainText('Set 2 of 3');
});

test('a weighted set needs a weight before it can be logged', async ({ page }) => {
  await pickDay(page, 'Mon');
  await startMission(page);
  await card(page).getByRole('button', { name: /Hit target/ }).click();
  await expect(card(page)).toContainText('Set 1 of 3');
  await expect(page.locator('#toast')).toContainText('weight');
});

test('steppers change the numbers without typing', async ({ page }) => {
  await pickDay(page, 'Mon');
  await startMission(page);
  await card(page).locator('[data-field="weight"]').fill('135');
  await card(page).getByRole('button', { name: 'More weight' }).click();
  await card(page).getByRole('button', { name: 'Fewer reps' }).click();
  await expect(card(page).locator('[data-field="weight"]')).toHaveValue('140');
  await expect(card(page).locator('[data-field="reps"]')).toHaveValue('5');
});

test('supersets alternate between exercises, or run one after the other', async ({ page }) => {
  await pickDay(page, 'Tue');
  await page.getByRole('button', { name: 'Start mission' }).click();
  await mission(page).getByRole('button', { name: 'Alternate' }).click();
  await mission(page).getByRole('button', { name: 'Start mission' }).click();
  const names = [];
  for (let i = 0; i < 3; i++) {
    names.push(await card(page).locator('[data-card-exercise]').textContent());
    await card(page).locator('[data-field="weight"]').fill('50');
    await card(page).getByRole('button', { name: /Hit target/ }).click();
    await expect(page.locator('#mission-progress')).toContainText(`${i + 1} /`);
  }
  expect(names).toEqual(['Incline Dumbbell Press', 'Seated Cable Row', 'Incline Dumbbell Press']);

  await page.getByRole('button', { name: 'Back to list' }).click();
  await page.evaluate(() => { localStorage.clear(); renderActiveWorkout(); });
  await page.getByRole('button', { name: 'Start mission' }).click();
  await mission(page).getByRole('button', { name: 'One after another' }).click();
  await mission(page).getByRole('button', { name: 'Start mission' }).click();
  const seq = [];
  for (let i = 0; i < 4; i++) {
    seq.push(await card(page).locator('[data-card-exercise]').textContent());
    await card(page).locator('[data-field="weight"]').fill('50');
    await card(page).getByRole('button', { name: /Hit target/ }).click();
    await expect(page.locator('#mission-progress')).toContainText(`${i + 1} /`);
  }
  expect(seq).toEqual(['Incline Dumbbell Press', 'Incline Dumbbell Press', 'Incline Dumbbell Press', 'Seated Cable Row']);
  expect((await readStore(page, 'settings')).find(s => s.name === 'supersetMode').value).toBe('sequential');
});

test('leaving keeps progress, and the mission resumes at the next set', async ({ page }) => {
  await pickDay(page, 'Mon');
  await startMission(page);
  await card(page).locator('[data-field="weight"]').fill('135');
  await card(page).getByRole('button', { name: /Hit target/ }).click();
  await page.getByRole('button', { name: 'Back to list' }).click();
  await expect(mission(page)).toBeHidden();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('button', { name: 'Start mission' }).click();
  await mission(page).getByRole('button', { name: 'Resume mission' }).click();
  await expect(card(page)).toContainText('Set 2 of 3');
});

test('after the last card the mission can be finished and saved', async ({ page }) => {
  await pickDay(page, 'Wed'); // one run
  await startMission(page);
  await card(page).locator('[data-field="minutes"]').fill('28.5');
  await card(page).getByRole('button', { name: /Hit target/ }).click();
  await expect(mission(page)).toContainText('All sets logged');
  await mission(page).getByRole('button', { name: 'Finish & save' }).click();
  await expect(page.locator('#mission-banner')).toBeVisible();
  const [saved] = await readStore(page, 'sessions');
  expect(saved.entries[0].sets[0]).toMatchObject({ distance: 5, durationSec: 1710, hitTarget: true });
});

test.describe('small screens', () => {
  test.use({ viewport: { width: 320, height: 568 } });
  test('the card and its buttons fit a 320px screen', async ({ page }) => {
    await pickDay(page, 'Mon');
    await startMission(page);
    await expect(card(page).getByRole('button', { name: /Hit target/ })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test('the rest timer opens from a mission, and the card can still be logged', async ({ page }) => {
    await pickDay(page, 'Mon');
    await startMission(page);
    await mission(page).getByRole('button', { name: 'Rest timer' }).click();
    await expect(page.locator('#timer-drawer')).toBeVisible();
    await card(page).locator('[data-field="weight"]').fill('135');
    await card(page).getByRole('button', { name: /Hit target/ }).click();
    await expect(page.locator('#mission-progress')).toContainText('1 /');
  });
});
