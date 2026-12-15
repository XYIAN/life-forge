import { expect, test, type Page } from '@playwright/test';

const ROUTES = [
  '/',
  '/about',
  '/dashboard',
  '/dashboard/analytics',
  '/dashboard/daily-goals',
  '/dashboard/goals',
  '/dashboard/meditation',
  '/dashboard/nutrition',
  '/dashboard/settings',
  '/dashboard/sleep',
  '/dashboard/social',
  '/dashboard/workouts',
];

const savedWater = (page: Page) =>
  page.evaluate(() => {
    const raw = localStorage.getItem('life-forge-data');
    const entries: { amount: number }[] = raw ? JSON.parse(raw).waterEntries : [];
    return entries.map(entry => entry.amount);
  });

test('logs a cup of water from the dashboard and keeps it after a reload', async ({ page }) => {
  await page.goto('/dashboard');

  // First visit: the personalisation dialog asks for a name.
  await page.getByPlaceholder('Enter your name').fill('Test User');
  await page.getByRole('button', { name: 'Save & Continue' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('heading', { name: /Test User/ })).toBeVisible();

  await page.getByRole('heading', { name: 'Water Tracker' }).first().click();
  await page.getByRole('button', { name: '250ml' }).click();

  await expect.poll(() => savedWater(page)).toEqual([250]);

  await page.reload();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect.poll(() => savedWater(page)).toEqual([250]);
});

// These pages call useAnime, which uses the animejs v3 API against animejs v4
// and throws "is not a function" (issue #17). The pages still render. Remove a
// route from this list when it is fixed: test.fail() then reports the pass.
const KNOWN_PAGE_ERRORS = new Set([
  '/dashboard/goals',
  '/dashboard/meditation',
  '/dashboard/nutrition',
  '/dashboard/settings',
  '/dashboard/sleep',
  '/dashboard/workouts',
]);

for (const route of ROUTES) {
  test(`${route} renders without a page error`, async ({ page }) => {
    test.fail(KNOWN_PAGE_ERRORS.has(route), 'useAnime throws on animejs v4, see issue #17');

    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));

    const response = await page.goto(route);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Life Forge' }).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });
}

test('an unknown path returns 404', async ({ page }) => {
  const response = await page.goto('/no-such-page');

  expect(response?.status()).toBe(404);
});
