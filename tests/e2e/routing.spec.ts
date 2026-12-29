import { test, expect } from './fixtures';

test.describe('Routing and error handling', () => {
  test('an unknown product returns a real 404 page', async ({ page, open }) => {
    const response = await open('/products/this-product-does-not-exist-qa-000');

    expect(response.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'We seem to have lost this page' })).toBeVisible();
  });

  test('an impossible calendar date is rejected', async ({ open }) => {
    const response = await open('/leaderboard/daily/2026/13/45');

    // Known bug (docs/FINDINGS.md, BUG-1). test.fail() keeps the build green while the
    // bug exists and turns it red once it is fixed, so this line gets removed.
    // It comes after open() so that a Cloudflare block still counts as a real failure.
    test.fail();
    expect(response.status()).toBe(404);
  });
});
