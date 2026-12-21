// Data model v1 (docs/DATA_MODEL.md): what gets saved, the one-time cleanup of the
// pre-v1 database, backups, and the mechanism for future migrations.
const { test, expect } = require('@playwright/test');
const { openApp, readStore, todayOnDevice, pickDay, logSet, finishWorkout, importBackupFile } = require('./helpers');

test.describe('saving workouts in the v1 format', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); });

  test('a lifting workout is saved with routine, day, targets and units', async ({ page }) => {
    await pickDay(page, 'Mon');
    await logSet(page, { weight: 135, reps: 8 });
    await finishWorkout(page);

    const [session] = await readStore(page, 'sessions');
    expect(session).toMatchObject({
      kind: 'workout',
      routineId: 'hybrid_athlete',
      routineName: 'Hybrid Athlete',
      dayId: 'lower_a',
      dayName: 'Lower Body A',
      variant: 'gym',
      localDate: await todayOnDevice(page)
    });
    expect(typeof session.id).toBe('string');
    expect(session.endedAt).toBeGreaterThanOrEqual(session.startedAt);
    expect(session.entries).toHaveLength(1);
    expect(session.entries[0]).toMatchObject({
      exerciseId: 'back_squat',
      exerciseName: 'Barbell Back Squat',
      tracking: 'weight_reps',
      target: { reps: [6, 8], rir: [1, 2] }
    });
    expect(session.entries[0].sets).toEqual([
      expect.objectContaining({ type: 'normal', weight: 135, weightUnit: 'lb', reps: 8, done: true })
    ]);

    const meta = await readStore(page, 'meta');
    expect(meta).toContainEqual(expect.objectContaining({ name: 'schemaVersion', value: 1 }));
  });

  test('a run is saved with distance, duration in seconds and heart rate', async ({ page }) => {
    await pickDay(page, 'Wed');
    await page.locator('.cardio-duration').fill('28.5');
    await page.locator('.cardio-hr').fill('142');
    await finishWorkout(page);

    const [session] = await readStore(page, 'sessions');
    expect(session.entries[0]).toMatchObject({ exerciseId: 'run', tracking: 'distance_duration' });
    expect(session.entries[0].sets[0]).toMatchObject({
      distance: 5, distanceUnit: 'km', durationSec: 1710, avgHr: 142, done: true
    });
  });

  test('a home workout uses the home exercise and still counts as that day', async ({ page }) => {
    await pickDay(page, 'Mon');
    await page.locator('#btn-mode-home').click();
    await expect(page.locator('.exercise-card').first()).toContainText('Bulgarian Split Squat');
    await logSet(page, { weight: 30, reps: 10 });
    await finishWorkout(page);

    const [session] = await readStore(page, 'sessions');
    expect(session).toMatchObject({ dayId: 'lower_a', variant: 'home' });
    expect(session.entries[0].exerciseId).toBe('bulgarian_split_squat');
  });
});

test('the pre-v1 database and drafts are deleted on first launch', async ({ page }) => {
  // Seed the old app's storage on the same origin before v1 ever runs.
  await page.goto('/tests/fixtures/blank.html');
  await page.evaluate(() => new Promise((resolve, reject) => {
    localStorage.setItem('hat_draft_mon_gym', JSON.stringify({ dayId: 'mon', updatedAt: Date.now() }));
    localStorage.setItem('unrelated_key', 'keep me');
    const req = indexedDB.open('HybridAthleteDB', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('sessions', { keyPath: 'id' });
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').put({ id: 'sess_1', timestamp: 1 });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));

  await openApp(page);

  const state = await page.evaluate(async () => ({
    databases: (await indexedDB.databases()).map(d => d.name),
    oldDraft: localStorage.getItem('hat_draft_mon_gym'),
    unrelated: localStorage.getItem('unrelated_key')
  }));
  expect(state.databases).not.toContain('HybridAthleteDB');
  expect(state.databases).toContain('workout-tracker');
  expect(state.oldDraft).toBeNull();
  expect(state.unrelated).toBe('keep me');
});

test.describe('backups', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); });

  test('an exported backup restores everything after the database is cleared', async ({ page }) => {
    // On iPhone the app opens the share sheet, which a test browser can't answer. Use the download path.
    await page.addInitScript(() => { delete Navigator.prototype.share; delete Navigator.prototype.canShare; });
    await openApp(page);

    await pickDay(page, 'Mon');
    await logSet(page, { weight: 135, reps: 8 });
    await page.locator('#session-notes').fill('round trip');
    await finishWorkout(page);
    const before = await readStore(page, 'sessions');

    await page.locator('#nav-settings').click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export JSON Backup/ }).click();
    const download = await downloadPromise;
    const backup = JSON.parse(require('fs').readFileSync(await download.path(), 'utf8'));
    expect(backup).toMatchObject({ app: 'workout-tracker', schemaVersion: 1 });
    expect(backup.data.sessions).toHaveLength(1);

    await page.getByRole('button', { name: /Clear Local Database/ }).click();
    await page.locator('#modal-confirm-btn').click();
    await expect(page.locator('#data-session-count')).toHaveText('0');

    await importBackupFile(page, backup);
    await expect(page.locator('#toast')).toContainText('Imported 1 workout');
    expect(await readStore(page, 'sessions')).toEqual(before);
  });

  test('a backup from a newer version of the app is refused', async ({ page }) => {
    await importBackupFile(page, {
      app: 'workout-tracker', schemaVersion: 99, exportedAt: Date.now(),
      data: { sessions: [{ id: 'future', kind: 'workout', startedAt: 1, entries: [] }] }
    });
    await expect(page.locator('#toast')).toContainText('newer version');
    expect(await readStore(page, 'sessions')).toEqual([]);
  });

  test('a backup from the pre-v1 app is refused', async ({ page }) => {
    await importBackupFile(page, {
      exportedAt: new Date().toISOString(), app: 'HybridAthleteTracker',
      sessions: [{ id: 'sess_1', timestamp: 1, type: 'lifting', exercises: [] }]
    });
    await expect(page.locator('#toast')).toContainText("isn't a backup");
    expect(await readStore(page, 'sessions')).toEqual([]);
  });

  test('importing a workout that already exists asks which copy to keep', async ({ page }) => {
    await pickDay(page, 'Mon');
    await logSet(page, { weight: 135, reps: 8 });
    await page.locator('#session-notes').fill('mine');
    await finishWorkout(page);
    const [mine] = await readStore(page, 'sessions');

    await importBackupFile(page, {
      app: 'workout-tracker', schemaVersion: 1, exportedAt: Date.now(),
      data: { sessions: [{ ...mine, notes: 'from the file' }] }
    });
    await expect(page.locator('#confirm-modal')).toBeVisible();
    await expect(page.locator('#modal-message')).toContainText('1 workout');
    await page.getByRole('button', { name: "Use the file's" }).click();
    await expect(page.locator('#toast')).toContainText('Imported 1 workout');

    const [after] = await readStore(page, 'sessions');
    expect(after.notes).toBe('from the file');
  });
});

test.describe('future migrations', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); });

  // A pretend step 2 stands in for a real future breaking change.
  const PRETEND_STEPS = `({ 2: (backup) => {
    backup.data.sessions.forEach(s => { s.notes = 'upgraded to 2'; });
    return backup;
  } })`;

  test('upgrade steps run on launch and the new version is recorded', async ({ page }) => {
    await pickDay(page, 'Mon');
    await logSet(page, { weight: 135, reps: 8 });
    await finishWorkout(page);

    await page.evaluate(async (stepsSrc) => {
      const steps = eval(stepsSrc);
      await Store.close();
      await Store.open({ schemaVersion: 2, migrations: steps });
    }, PRETEND_STEPS);

    const [session] = await readStore(page, 'sessions');
    expect(session.notes).toBe('upgraded to 2');
    const meta = await readStore(page, 'meta');
    expect(meta).toContainEqual(expect.objectContaining({ name: 'schemaVersion', value: 2 }));
  });

  test('a failing upgrade step changes nothing', async ({ page }) => {
    await pickDay(page, 'Mon');
    await logSet(page, { weight: 135, reps: 8 });
    await finishWorkout(page);
    const before = await readStore(page, 'sessions');

    const error = await page.evaluate(async () => {
      await Store.close();
      try {
        await Store.open({ schemaVersion: 2, migrations: { 2: () => { throw new Error('boom'); } } });
        return null;
      } catch (e) {
        return e.message;
      }
    });
    expect(error).toContain('boom');
    expect(await readStore(page, 'sessions')).toEqual(before);
    const meta = await readStore(page, 'meta');
    expect(meta).toContainEqual(expect.objectContaining({ name: 'schemaVersion', value: 1 }));
  });

  test('the same upgrade steps run on an imported backup', async ({ page }) => {
    const upgraded = await page.evaluate((stepsSrc) => upgradeBackup({
      app: 'workout-tracker', schemaVersion: 1, exportedAt: 0,
      data: { sessions: [{ id: 'a', kind: 'workout', startedAt: 1, entries: [], notes: '' }] }
    }, { to: 2, steps: eval(stepsSrc) }), PRETEND_STEPS);

    expect(upgraded.schemaVersion).toBe(2);
    expect(upgraded.data.sessions[0].notes).toBe('upgraded to 2');
  });
});
