import { defineConfig } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: 3, // This is someone else's production site: keep the load low.
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PRODUCT_HUNT_WEB_URL ?? 'https://www.producthunt.com',
    testIdAttribute: 'data-test', // Product Hunt uses data-test, not data-testid.
    channel: 'chrome',
    // Cloudflare challenges headless browsers on this site, so the default is a
    // normal Chrome window (under Xvfb in CI). See README, "Architecture decisions".
    headless: process.env.HEADLESS === '1',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
