// The app must start and save workouts with no network once it has been opened once.
const { test, expect } = require('@playwright/test');
const { pickDay, logSet, finishWorkout } = require('./helpers');

test.use({ serviceWorkers: 'allow' });

test('the app works offline after the first visit', async ({ page, context }) => {
  await page.goto('/index.html');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  // Wait until the service worker has cached everything and controls the page.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  expect(await page.evaluate(() => typeof Chart)).toBe('function');

  await pickDay(page, 'Mon');
  await logSet(page, { weight: 135, reps: 8 });
  await finishWorkout(page);
});

test('every file the page loads is in the offline cache list', async ({ page, request }) => {
  const sw = await (await request.get('/sw.js')).text();
  const assets = [...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);
  const loaded = new Set();
  page.on('request', r => {
    const url = new URL(r.url());
    if (url.origin === new URL(page.url() || 'http://localhost').origin || url.hostname === 'localhost') loaded.add(url.pathname.replace(/^\//, ''));
  });
  await page.goto('/index.html');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  const missing = [...loaded].filter(p => p && p !== 'index.html' && p !== 'sw.js' && !assets.includes(p));
  expect(missing).toEqual([]);
});
