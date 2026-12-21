// Step 5: results and history. Stats screen, replay cards, neon graphs, the year heatmap,
// the weekly newspaper and the chapters screen. The clock is frozen on Monday 21 Dec 2026,
// so "last week" is 14–20 Dec.
const { test, expect } = require('@playwright/test');
const { openApp } = require('./helpers');
const { session, seedSessions, at } = require('./factories');

const NOW = '2026-12-21';
const squat = sets => ({ exerciseId: 'back_squat', sets });
const bench = sets => ({ exerciseId: 'bench_press', sets });
const run = (km, sec, hr) => ({ exerciseId: 'run', tracking: 'distance_duration', sets: [[km, sec, hr]] });

// Two workouts the week before last, two last week. Squat and bench each set a record last week.
const HISTORY = [
  session({ date: '2026-12-07', entries: [squat([[135, 8], [135, 8]])] }),
  session({ date: '2026-12-09', entries: [squat([[145, 8]]), bench([[100, 10]])] }),
  session({ date: '2026-12-14', entries: [squat([[135, 8], [155, 8]]), run(5, 1500, 150)] }),
  session({ date: '2026-12-16', notes: 'Felt strong', entries: [bench([[105, 10]])] })
];

async function openAt(page, date = NOW) {
  await page.clock.setFixedTime(new Date(at(date, 10)));
  await openApp(page);
}

test.describe('engine helpers', () => {
  test.beforeEach(async ({ page }) => { await openAt(page); });

  test('each scored session remembers the heat it was done at', async ({ page }) => {
    const heats = await page.evaluate(({ list, now }) => {
      const c = computeCareer(list, { now });
      return list.map(s => c.sessions.get(s.id).heat);
    }, { list: HISTORY, now: at(NOW, 10) });
    expect(heats).toEqual([1, 2, 2, 2]);
  });

  test('the record set is the one that set the record', async ({ page }) => {
    const index = await page.evaluate(entry => recordSetIndex(entry), HISTORY[2].entries[0]);
    expect(index).toBe(1);
  });

  test('favourite lift is the weighted lift done in the most workouts', async ({ page }) => {
    const fav = await page.evaluate(list => favouriteLift(list), HISTORY);
    expect(fav).toMatchObject({ exerciseId: 'back_squat', workouts: 3 });
  });

  test('weekly volume covers the last weeks, oldest first, in the chosen unit', async ({ page }) => {
    const weeks = await page.evaluate(({ list }) => weeklyVolume(list, 'lb', '2026-12-21', 3), { list: HISTORY });
    expect(weeks).toEqual([
      { week: '2026-12-07', volume: 135 * 16 + 145 * 8 + 1000 },
      { week: '2026-12-14', volume: 135 * 8 + 155 * 8 + 1050 },
      { week: '2026-12-21', volume: 0 }
    ]);
  });

  test('the week in review covers Monday to Sunday of last week', async ({ page }) => {
    const review = await page.evaluate(({ list, now }) => {
      const c = computeCareer(list, { now });
      const r = weekInReview(list, c, '2026-12-21');
      return { ...r, prs: r.prs.map(p => p.exerciseId) };
    }, { list: HISTORY, now: at(NOW, 10) });
    expect(review).toMatchObject({ from: '2026-12-14', to: '2026-12-20', workouts: 2, prs: ['back_squat', 'bench_press'] });
    expect(review.km).toBeCloseTo(5);
    expect(review.headline).toBeTruthy();
  });
});

test.describe('history', () => {
  test.beforeEach(async ({ page }) => {
    await openAt(page);
    await seedSessions(page, HISTORY);
    await page.locator('#nav-history').click();
  });

  test('a year heatmap lights up the days trained', async ({ page }) => {
    const map = page.locator('#heatmap');
    await expect(map).toBeVisible();
    await expect(map.locator('[data-date]')).toHaveCount(52 * 7 + 1); // 52 full weeks plus today (a Monday)
    await expect(map.locator('[data-count="1"]')).toHaveCount(4);
    await expect(map.locator('[data-date="2026-12-14"]')).toHaveAttribute('data-count', '1');
    await expect(page.locator('#heatmap-summary')).toContainText('4 workouts');
  });

  test('replay cards show the cash earned, the heat stars and the record', async ({ page }) => {
    const card = page.locator('[data-replay]').filter({ hasText: 'Dec 14' });
    await expect(card.locator('[data-cash]')).toHaveText('$1,507'); // 250 + 757 work (232 lifting, 500 km, 25 min) + 500 record
    await expect(card.locator('[data-heat]')).toHaveAttribute('data-heat', '2');
    await expect(card.locator('[data-record-count]')).toHaveText('1 record');
    await card.locator('button').first().click();
    const recordSet = card.locator('[data-record]');
    await expect(recordSet).toHaveCount(1);
    await expect(recordSet).toContainText('155 lb × 8');
  });
});

test.describe('stats screen', () => {
  test.beforeEach(async ({ page }) => {
    await openAt(page);
    await seedSessions(page, HISTORY);
    await page.locator('#nav-stats').click();
  });

  test('shows career totals, streaks, the favourite lift and fun comparisons', async ({ page }) => {
    const stats = page.locator('#tab-stats');
    await expect(stats.locator('[data-stat="workouts"]')).toHaveText('4');
    await expect(stats.locator('[data-stat="volume"]')).toHaveText('7,690 lb');
    await expect(stats.locator('[data-stat="distance"]')).toHaveText('5 km');
    await expect(stats.locator('[data-stat="records"]')).toHaveText('3');
    await expect(stats.locator('[data-stat="streak"]')).toContainText('wk');
    await expect(stats.locator('#favourite-lift')).toContainText('Barbell Back Squat');
    await expect(stats.locator('#favourite-lift')).toContainText('3 workouts');
    await expect(stats.locator('#fun-facts li').first()).toBeVisible();
  });

  test('volume follows the weight unit setting', async ({ page }) => {
    await page.evaluate(() => setWeightUnit('kg'));
    await page.locator('#nav-stats').click();
    await expect(page.locator('[data-stat="volume"]')).toHaveText('3,488 kg');
  });

  test('found packages show their name and when; the rest stay hidden', async ({ page }) => {
    const packages = page.locator('#packages');
    await expect(page.locator('#packages-count')).toHaveText(/\d+ \/ 33/);
    const found = packages.locator('[data-package-found="true"]');
    await expect(found.filter({ hasText: 'First Job' })).toContainText('Dec 7');
    await expect(packages.locator('[data-package-found="false"]').first()).toContainText('???');
  });

  test('chapters show unlocked stories and the next goal, locked ones hide their story', async ({ page }) => {
    await page.getByRole('button', { name: 'Story', exact: true }).click();
    const arrival = page.locator('[data-chapter="arrival"]');
    await expect(arrival).toHaveAttribute('data-unlocked', 'true');
    await expect(arrival).toContainText('gym bag');
    const next = page.locator('[data-chapter="making_a_name"]');
    await expect(next).toHaveAttribute('data-unlocked', 'false');
    await expect(next).toContainText('Finish 10 workouts.');
    await expect(next).not.toContainText('nodding');
  });
});

test.describe('weekly newspaper', () => {
  test('the front page reports last week and can be shared as text', async ({ page }) => {
    await page.addInitScript(() => {
      window.__shared = [];
      navigator.share = data => { window.__shared.push(data); return Promise.resolve(); };
    });
    await openAt(page);
    await seedSessions(page, HISTORY);
    await page.locator('#nav-stats').click();
    await page.getByRole('button', { name: /read last week/i }).click();
    const paper = page.locator('#newspaper');
    await expect(paper).toBeVisible();
    await expect(paper).toContainText('Dec 14');
    await expect(paper.locator('[data-paper="workouts"]')).toHaveText('2');
    await expect(paper).toContainText('Barbell Back Squat');
    await paper.getByRole('button', { name: 'Share' }).click();
    const shared = await page.evaluate(() => window.__shared);
    expect(shared).toHaveLength(1);
    expect(shared[0].text).toContain('2 workouts');
    expect(shared[0].text).toContain('2 records');
    await paper.getByRole('button', { name: 'Close' }).click();
    await expect(paper).toBeHidden();
  });

  test('an exercise with several records in the week shows its best one', async ({ page }) => {
    await openAt(page);
    await seedSessions(page, [
      session({ date: '2026-12-07', entries: [squat([[135, 8]])] }),
      session({ date: '2026-12-14', entries: [squat([[155, 8]])] }),
      session({ date: '2026-12-16', entries: [squat([[165, 8]])] })
    ]);
    await page.locator('#nav-stats').click();
    await page.getByRole('button', { name: /read last week/i }).click();
    const paper = page.locator('#newspaper');
    await expect(paper).toContainText('est. 1RM 209 lb'); // 165 × (1 + 8/30)
    await expect(paper).not.toContainText('196.5');
  });

  test('a quiet week still prints an edition', async ({ page }) => {
    await openAt(page);
    await seedSessions(page, [HISTORY[0]]);
    await page.locator('#nav-stats').click();
    await page.getByRole('button', { name: /read last week/i }).click();
    await expect(page.locator('#newspaper [data-paper="workouts"]')).toHaveText('0');
  });
});

test.describe('graphs', () => {
  test.beforeEach(async ({ page }) => {
    await openAt(page);
    await seedSessions(page, HISTORY);
  });

  test('trends shows weekly volume and run pace with heart rate', async ({ page }) => {
    await page.locator('#nav-trends').click();
    const charts = await page.evaluate(() => ['volume-canvas', 'run-canvas'].map(id => {
      const chart = Chart.getChart(document.getElementById(id));
      return chart && { type: chart.config.type, sets: chart.data.datasets.map(d => d.label) };
    }));
    expect(charts[0]).toMatchObject({ type: 'bar' });
    expect(charts[1].sets).toEqual(['Pace (min/km)', 'Avg heart rate']);
  });

  test('charts do not animate when motion is reduced', async ({ page }) => {
    await page.evaluate(() => setReducedMotion(true));
    await page.locator('#nav-trends').click();
    const animated = await page.evaluate(() => ['trends-canvas', 'volume-canvas', 'run-canvas']
      .map(id => Chart.getChart(document.getElementById(id)).options.animation));
    expect(animated).toEqual([false, false, false]);
  });
});

test.describe('small screens', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const tab of ['history', 'stats', 'trends']) {
    test(`${tab} fits a 320px screen`, async ({ page }) => {
      await openAt(page);
      await seedSessions(page, HISTORY);
      await page.locator(`#nav-${tab}`).click();
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(320);
    });
  }
});
