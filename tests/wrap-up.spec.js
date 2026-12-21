// Step 7: end-to-end checks across every feature: a backup that holds one of everything
// restores exactly, the installed app works offline on every screen, and cached files
// can't change without a CACHE bump.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { openApp, readStore, importBackupFile, pickDay, logSet, finishWorkout } = require('./helpers');
const { session, at } = require('./factories');

const STORES = ['exercises', 'routines', 'sessions', 'purchases', 'settings'];
const sortById = list => [...list].sort((a, b) => String(a.id || a.name).localeCompare(String(b.id || b.name)));

test.describe('a backup with one of everything', () => {
  test('restores every store exactly, and the bank, rank and look come back', async ({ page }) => {
    await page.addInitScript(() => { delete Navigator.prototype.share; delete Navigator.prototype.canShare; });
    await openApp(page);

    // A custom exercise and a custom routine that uses it.
    await page.evaluate(async () => {
      await Store.put('exercises', { id: 'custom-sled', name: 'Sled Push', tracking: 'weight_reps', muscles: { primary: ['quads'], secondary: ['calves'] }, equipment: 'sled' });
      const copy = JSON.parse(JSON.stringify(getRoutine('push_pull_legs')));
      copy.id = 'custom-plan';
      copy.name = 'My Plan';
      copy.days[0].blocks[0].items[0].exerciseId = 'custom-sled';
      await Store.put('routines', copy);
    });
    // Every kind of session: lifting with a superset, mission swipes and a quick-log copy, a run, a rampage.
    const lift = session({ date: '2026-12-07', notes: 'heavy day', entries: [
      { exerciseId: 'back_squat', sets: [[300, 10], [300, 10]], prefilled: true, blockId: 'ss1' },
      { exerciseId: 'pull_up', tracking: 'bodyweight_reps', sets: [[0, 10]], blockId: 'ss1' },
      { exerciseId: 'plank', tracking: 'duration', sets: [60] }
    ] });
    lift.entries[0].sets[0].hitTarget = true;
    lift.entries[0].sets[1].hitTarget = false;
    lift.entries[0].sets[1].rir = '1-2';
    const run = session({ date: '2026-12-09', dayId: 'run', dayName: 'Run', entries: [{ exerciseId: 'run', tracking: 'distance_duration', sets: [[5, 1710, 142]] }] });
    const start = at('2026-12-10', 7);
    const rampage = { id: 'ch-1', kind: 'challenge', challengeId: 'plank_standoff', challengeName: 'Plank Standoff', score: 95, startedAt: start, endedAt: start + 95000, localDate: '2026-12-10', notes: '', entries: [] };
    await page.evaluate(async sessions => {
      await Store.putMany('sessions', sessions);
      await Store.put('purchases', { id: 'p1', itemId: 'theme_midnight', price: 4000, at: Date.now() });
      for (const [name, value] of Object.entries({
        weightUnit: 'kg', weeklyGoal: 4, sound: false, supersetMode: 'sequential', autoRest: false,
        equipped: { theme: 'theme_midnight' }, activeRoutineId: 'custom-plan'
      })) await Store.setSetting(name, value);
    }, [lift, run, rampage]);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');

    const before = {};
    for (const name of STORES) before[name] = sortById(await readStore(page, name));
    const bank = await page.evaluate(() => formatCash(bankBalance(career, purchases)));
    expect(bank).toBe('−$2,077'); // more spent than earned: owned items stay, the bank shows the debt
    await expect(page.locator('#hud-bank')).toHaveText(bank);
    const rank = await page.locator('#hud-rank').textContent();
    expect(before.sessions).toHaveLength(3);
    await expect(page.locator('html')).toHaveClass(/theme-midnight/);

    await page.locator('#nav-settings').click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export JSON Backup/ }).click();
    const backup = JSON.parse(fs.readFileSync(await (await downloadPromise).path(), 'utf8'));
    expect(backup.data.sessions).toHaveLength(3);

    await page.getByRole('button', { name: /Clear Local Database/ }).click();
    await page.locator('#modal-confirm-btn').click();
    await expect(page.locator('#data-session-count')).toHaveText('0');
    await expect(page.locator('html')).not.toHaveClass(/theme-midnight/);

    await importBackupFile(page, backup);
    await expect(page.locator('#toast')).toContainText('Imported 2 workouts and 1 rampage');
    for (const name of STORES) expect(sortById(await readStore(page, name)), name).toEqual(before[name]);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
    await expect(page.locator('#hud-bank')).toHaveText(bank);
    await expect(page.locator('#hud-rank')).toHaveText(rank);
    await expect(page.locator('html')).toHaveClass(/theme-midnight/);
    await expect(page.locator('#header-subtitle, header').first()).toContainText('My Plan');
  });
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('every screen works offline once installed, and only the current cache is kept', async ({ page, context }) => {
    const failed = [];
    page.on('requestfailed', r => failed.push(r.url()));
    await page.goto('/index.html');
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
    const cacheName = sw.match(/const CACHE = '([^']+)'/)[1];
    expect(await page.evaluate(() => caches.keys())).toEqual([cacheName]);

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');

    // A workout through mission mode.
    await pickDay(page, 'Mon');
    await page.getByRole('button', { name: 'Start mission' }).click();
    await page.locator('#mission').getByRole('button', { name: /Start mission|Resume mission/ }).click();
    await page.locator('#mission-card [data-field="weight"]').fill('135');
    await page.getByRole('button', { name: 'Hit target (1-2 RIR)' }).click();
    await expect(page.locator('#mission-progress')).toContainText('1 /');
    await page.getByRole('button', { name: 'Back to list' }).click();
    await finishWorkout(page);

    // A rampage.
    await page.locator('#rampages').getByRole('button', { name: /Push-Up Blitz/ }).click();
    await page.locator('#rampage').getByRole('button', { name: 'Start', exact: true }).click();
    await page.locator('#rampage').getByRole('button', { name: 'End early' }).click({ timeout: 10000 });
    await page.locator('#rampage').getByRole('button', { name: 'Discard' }).click();
    await page.locator('#modal-confirm-btn').click();

    // The shop, and every tab and view.
    await page.getByRole('button', { name: 'Open the shop' }).click();
    await page.locator('#shop').getByRole('button', { name: 'Close' }).click();
    for (const tab of ['history', 'stats', 'trends', 'settings', 'train']) {
      await page.locator(`#nav-${tab}`).click();
      await expect(page.locator(`#tab-${tab}`)).toBeVisible();
    }
    await page.locator('#nav-stats').click();
    for (const view of ['turf', 'story', 'career']) {
      await page.locator(`#stats-view-${view}`).click();
      await expect(page.locator(`#stats-${view}`)).toBeVisible();
    }
    await page.getByRole('button', { name: /Read last week's paper/ }).click();
    await expect(page.locator('#newspaper')).toBeVisible();

    expect(failed).toEqual([]);
    expect(await readStore(page, 'sessions')).toHaveLength(1);
  });
});

test.describe('cache version', () => {
  // Installed copies only pick up changed files promptly when CACHE changes (AGENTS.md).
  // Compared with what's live (origin/main): if any cached file differs, CACHE must too.
  test('cached files never change without a CACHE bump', async ({}, testInfo) => {
    test.skip(testInfo.project.name !== 'phone-chromium', 'a file check, once is enough');
    const root = path.join(__dirname, '..');
    const live = file => {
      try { return execFileSync('git', ['show', `origin/main:${file}`], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); } catch (e) { return null; }
    };
    const liveSw = live('sw.js');
    test.skip(!liveSw, 'no origin/main to compare with');
    const cacheOf = text => String(text).match(/const CACHE = '([^']+)'/)[1];
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const assets = [...sw.matchAll(/'\.\/([^']*)'/g)].map(m => m[1]).filter(Boolean);
    const changed = assets.filter(a => { const old = live(a); return !old || !old.equals(fs.readFileSync(path.join(root, a))); });
    if (changed.length) {
      expect(cacheOf(sw), `These cached files differ from what's live, so bump CACHE in sw.js: ${changed.join(', ')}`).not.toBe(cacheOf(liveSw));
    }
  });
});
