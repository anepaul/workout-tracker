// Shared helpers for the browser tests.
const { expect } = require('@playwright/test');

/** Open the app and wait until startup (storage, cleanup, first render) is finished. */
async function openApp(page) {
  await page.goto('/index.html');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
}

/** Read every record of one store in the v1 database. */
async function readStore(page, storeName) {
  return page.evaluate((name) => new Promise((resolve, reject) => {
    const req = indexedDB.open('workout-tracker');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(name, 'readonly');
      const get = tx.objectStore(name).getAll();
      get.onsuccess = () => { db.close(); resolve(get.result); };
      get.onerror = () => reject(get.error);
    };
  }), storeName);
}

/** Today's date on the phone, as YYYY-MM-DD. */
async function todayOnDevice(page) {
  return page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
}

/** Pick a day by its pill label, e.g. 'Mon'. */
async function pickDay(page, label) {
  await page.locator('#day-selector button', { hasText: label }).click();
}

/** Fill one lifting set. `card` and `set` count from 0. */
async function logSet(page, { card = 0, set = 0, weight, reps, done = true }) {
  const row = page.locator('.exercise-card').nth(card).locator('.set-row').nth(set);
  if (weight !== undefined) await row.locator('.set-weight').fill(String(weight));
  if (reps !== undefined) await row.locator('.set-reps').fill(String(reps));
  if (done) await row.locator('.set-check').click();
}

/** Finish the workout and dismiss the mission banner. Returns the banner's text. */
async function finishWorkout(page) {
  await page.getByRole('button', { name: 'Finish & Save Workout' }).click();
  const banner = page.locator('#mission-banner');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Workout saved');
  const text = await banner.textContent();
  await banner.getByRole('button', { name: 'Continue' }).click();
  await expect(banner).toBeHidden();
  return text;
}

/** Give a JSON object to the backup import input as if the user picked a file. */
async function importBackupFile(page, json, name = 'backup.json') {
  await page.locator('#nav-settings').click();
  await page.locator('#import-json-input').setInputFiles({
    name,
    mimeType: 'application/json',
    buffer: Buffer.from(typeof json === 'string' ? json : JSON.stringify(json))
  });
}

module.exports = { openApp, readStore, todayOnDevice, pickDay, logSet, finishWorkout, importBackupFile };
