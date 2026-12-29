import { test, expect } from './fixtures';

// A finished day: its launches no longer change rank, unlike today's homepage feed.
const PAST_DAY = '/leaderboard/daily/2026/12/1';
const RANKED_PRODUCT = /^\d+\. /;

test.describe('Discovery', () => {
  test('homepage lists launches that link to product pages', async ({ page, open }) => {
    await open('/');

    const today = page.getByTestId('homepage-section-today');
    await expect(today.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(today.locator('a[href^="/products/"]').first()).toBeVisible();
  });

  test('a visitor can open a launch from the leaderboard', async ({ page, open }) => {
    await open(PAST_DAY);

    const topLaunch = page.getByRole('main').getByRole('link', { name: RANKED_PRODUCT }).first();
    await expect(topLaunch).toHaveText(/^1\. /);
    const href = await topLaunch.getAttribute('href');
    await topLaunch.click();

    await expect(page).toHaveURL((url) => url.pathname.startsWith(href!));
    await expect(page.getByTestId('visit-website-button').first()).toBeVisible();
  });

  test('leaderboard moves to the previous day across a month boundary', async ({ page, open }) => {
    await open(PAST_DAY);
    await expect(page.getByTestId('leaderboard-title')).toContainText('December 1, 2026');

    await page.getByTestId('previous-day-link').click();

    await expect(page).toHaveURL(/\/leaderboard\/daily\/2026\/11\/30$/);
    await expect(page.getByTestId('leaderboard-title')).toContainText('November 30, 2026');
  });

  test('search finds a known product', async ({ page, open }) => {
    await open('/');

    // The header input is read-only: clicking it opens the real search box.
    const searchBox = page.getByTestId('spotlight-search-input');
    await expect(async () => {
      await page.getByTestId('header-search-input').click({ timeout: 2_000 });
      await expect(searchBox).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 15_000 });
    await searchBox.fill('notion');
    await searchBox.press('Enter');

    await expect(page).toHaveURL(/\/search\?q=notion/);
    await expect(
      page.getByRole('main').getByRole('button', { name: /Notion The all-in-one workspace/ }),
    ).toBeVisible();
  });
});
