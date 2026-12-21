// Step 6: the shop. Spend cash on cosmetics: scene themes, rest timer sounds and banner styles.
// Purchases are stored; what's equipped is a setting; balance = cash earned − purchases.
const { test, expect } = require('@playwright/test');
const { openApp, readStore, pickDay, logSet, finishWorkout } = require('./helpers');
const { session, seedSessions } = require('./factories');

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 20 × 300 lb × 10 = 60,000 lb → $6,000 work + $250 mission = $6,250 in the bank.
const RICH = session({ date: daysAgo(10), entries: [{ exerciseId: 'back_squat', sets: Array.from({ length: 20 }, () => [300, 10]) }] });

const shop = page => page.locator('#shop');
const item = (page, id) => page.locator(`[data-shop-item="${id}"]`);

async function openShop(page) {
  await page.getByRole('button', { name: /Open the shop/ }).click();
  await expect(shop(page)).toBeVisible();
}

async function buy(page, id) {
  await item(page, id).getByRole('button', { name: /^Buy/ }).click();
  await page.locator('#modal-confirm-btn').click();
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => setReducedMotion(true));
});

test('tapping the bank opens the shop, with the free items already equipped', async ({ page }) => {
  await openShop(page);
  await expect(shop(page)).toContainText('Themes');
  await expect(shop(page)).toContainText('Timer sounds');
  await expect(shop(page)).toContainText('Banner styles');
  for (const id of ['theme_sunset', 'sound_getaway', 'banner_neon']) await expect(item(page, id)).toContainText('Equipped');
});

test('buying takes the price off the bank, saves the purchase and equips the item', async ({ page }) => {
  await seedSessions(page, [RICH]);
  await expect(page.locator('#hud-bank')).toHaveText('$6,250');
  await openShop(page);
  await buy(page, 'theme_midnight');
  await expect(item(page, 'theme_midnight')).toContainText('Equipped');
  await expect(page.locator('html')).toHaveClass(/theme-midnight/);
  await expect(page.locator('#hud-bank')).toHaveText('$2,250');
  const [purchase] = await readStore(page, 'purchases');
  expect(purchase).toMatchObject({ itemId: 'theme_midnight', price: 4000 });
  expect((await readStore(page, 'settings')).find(s => s.name === 'equipped').value).toMatchObject({ theme: 'theme_midnight' });
});

test('buying asks first, and cancelling spends nothing', async ({ page }) => {
  await seedSessions(page, [RICH]);
  await openShop(page);
  await item(page, 'theme_midnight').getByRole('button', { name: /^Buy/ }).click();
  await expect(page.locator('#modal-message')).toContainText('$4,000');
  await page.locator('#modal-cancel-btn').click();
  expect(await readStore(page, 'purchases')).toEqual([]);
});

test('items you can\'t afford say how much more you need', async ({ page }) => {
  await seedSessions(page, [RICH]);
  await openShop(page);
  const heatwave = item(page, 'theme_inferno');
  await expect(heatwave).toContainText('Need $5,750 more');
  await expect(heatwave.getByRole('button', { name: /^Buy/ })).toHaveCount(0);
});

test('owned items can be switched, and the free one equipped again', async ({ page }) => {
  await seedSessions(page, [RICH]);
  await openShop(page);
  await buy(page, 'theme_midnight');
  await item(page, 'theme_sunset').getByRole('button', { name: 'Equip' }).click();
  await expect(page.locator('html')).not.toHaveClass(/theme-midnight/);
  await item(page, 'theme_midnight').getByRole('button', { name: 'Equip' }).click();
  await expect(page.locator('html')).toHaveClass(/theme-midnight/);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('html')).toHaveClass(/theme-midnight/);
});

test('the rest timer plays the equipped sound', async ({ page }) => {
  await seedSessions(page, [RICH]);
  await openShop(page);
  await buy(page, 'sound_siren');
  await expect(item(page, 'sound_siren')).toContainText('Equipped');
  const played = await page.evaluate(() => {
    const names = [];
    Sound.play = name => names.push(name);
    finishTimer();
    return names;
  });
  expect(played).toEqual(['siren']);
});

test('sounds can be previewed before buying', async ({ page }) => {
  await openShop(page);
  await page.evaluate(() => { window.__played = []; Sound.play = name => window.__played.push(name); });
  await item(page, 'sound_arcade').getByRole('button', { name: 'Preview' }).click();
  expect(await page.evaluate(() => window.__played)).toEqual(['arcade']);
});

test('the mission banner uses the equipped style', async ({ page }) => {
  await seedSessions(page, [RICH]);
  await openShop(page);
  await buy(page, 'banner_gold');
  await shop(page).getByRole('button', { name: 'Close' }).click();
  await pickDay(page, 'Mon');
  await logSet(page, { set: 0, weight: 135, reps: 8 });
  await page.getByRole('button', { name: 'Finish & Save Workout' }).click();
  await expect(page.locator('#banner-title')).toHaveClass(/banner-gold/);
});

test('an equipped item with no purchase behind it falls back to the free one', async ({ page }) => {
  await page.evaluate(() => updateSetting('equipped', { theme: 'theme_inferno' }));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('html')).not.toHaveClass(/theme-inferno/);
});

test('the shop is also in Settings', async ({ page }) => {
  await page.locator('#nav-settings').click();
  await page.getByRole('button', { name: /^Shop/ }).click();
  await expect(shop(page)).toBeVisible();
});

test.describe('small screens', () => {
  test.use({ viewport: { width: 320, height: 568 } });
  test('a big bank, or one below zero, stays inside the HUD', async ({ page }) => {
    for (const price of [0, 1234567]) { // $0, then -$1,234,567: the widest a bank gets
      await page.evaluate(p => Store.put('purchases', { id: 'big', itemId: 'theme_midnight', price: p, at: 1 }), price);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
      const fits = await page.evaluate(() => {
        const hud = document.getElementById('hud').getBoundingClientRect();
        return ['hud-bank', 'hud-heat'].every(id => document.getElementById(id).getBoundingClientRect().right <= hud.right);
      });
      expect(fits).toBe(true);
    }
  });

  test('the shop fits a 320px screen', async ({ page }) => {
    await openShop(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(await shop(page).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
});
