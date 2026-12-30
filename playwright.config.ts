import { defineConfig } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // One browser at a time: this is someone else's production site, and in local headed runs
  // Cloudflare's challenges appeared only when several browsers ran at once.
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [['list'], ['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PRODUCT_HUNT_WEB_URL ?? 'https://www.producthunt.com',
    testIdAttribute: 'data-test', // Product Hunt uses data-test, not data-testid.
    channel: 'chrome',
    // Headless by default. Cloudflare blocks headless browsers on the live site, so
    // HEADED=1 opens a normal Chrome window. See README, "Architecture decisions".
    headless: process.env.HEADED !== '1',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
