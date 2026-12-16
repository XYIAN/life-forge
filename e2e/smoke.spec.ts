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

// Six of these pages run an anime.js entrance animation on mount (issue #17:
// it used to throw "is not a function"). Any uncaught error fails the test.
for (const route of ROUTES) {
  test(`${route} renders without a page error`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));

    const response = await page.goto(route);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Life Forge' }).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });
}

const ANIMATED_ROUTES = [
  '/dashboard/goals',
  '/dashboard/meditation',
  '/dashboard/nutrition',
  '/dashboard/settings',
  '/dashboard/sleep',
  '/dashboard/workouts',
];

for (const route of ANIMATED_ROUTES) {
  test(`${route} plays its entrance animation and ends fully visible`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));

    await page.goto(route);

    // anime.js writes an inline transform on its targets, so finding one proves
    // the animation ran. The first match is the page container.
    const container = page.locator('[style*="translateY"]').first();
    await expect(container).toBeVisible();
    // 1 s animation: it must finish at full opacity and its resting position.
    await expect.poll(() => container.evaluate(el => getComputedStyle(el).opacity)).toBe('1');
    await expect
      .poll(() => container.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42))
      .toBe(0);
    expect(errors).toEqual([]);
  });
}

test('an unknown path returns 404', async ({ page }) => {
  const response = await page.goto('/no-such-page');

  expect(response?.status()).toBe(404);
});

test('saved goals and the saved theme are restored from localStorage after hydration', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem(
      'goals',
      JSON.stringify([
        {
          id: '1',
          title: 'Restored goal title',
          description: '',
          type: 'daily',
          category: 'health',
          target: 1,
          current: 0,
          unit: 'x',
          deadline: new Date(2030, 0, 1).toISOString(),
          status: 'active',
          priority: 'low',
          createdAt: new Date(2026, 0, 1).toISOString(),
        },
      ])
    );
    localStorage.setItem('life-forge-dark-mode', 'true');
  });

  await page.goto('/dashboard/goals');

  await expect(page.getByText('Restored goal title').first()).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/dark/);
  expect(errors).toEqual([]);
});

test.describe('mobile menu navigation', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  for (const [label, path] of [
    ['Dashboard', '/dashboard'],
    ['About', '/about'],
  ] as const) {
    test(`the ${label} button lands on ${path}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      // Start somewhere that is neither target.
      await page.goto('/dashboard/goals');
      await page.getByLabel('Open navigation menu').click();
      await page
        .getByRole('complementary')
        .getByRole('button', { name: label, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`${path}/?$`));
      expect(errors).toEqual([]);
    });
  }
});
