import { test, expect } from './fixtures';

test.describe('Routing and error handling', () => {
  test('an unknown product returns a real 404 page', async ({ page, open }) => {
    const response = await open('/products/this-product-does-not-exist-qa-000');

    expect(response.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'We seem to have lost this page' })).toBeVisible();
  });

  test('an impossible calendar date is rejected', async ({ page, open }) => {
    const response = await open('/leaderboard/daily/2026/13/45');

    // Known bug (docs/FINDINGS.md, BUG-1): the date rolls over to a real-looking page.
    // Only that exact behaviour is an expected failure. A 500 or a Cloudflare block still
    // fails the test, and once the bug is fixed the test simply passes.
    const isKnownBug = response.status() === 200 && (await page.title()).includes('February 14, 2027');
    test.fail(isKnownBug, 'BUG-1');
    expect(response.status()).toBe(404);
  });
});
