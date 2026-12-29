import { test as base, expect, type Response } from '@playwright/test';

// ATTENDED=1: a person is watching and completes Cloudflare's check by hand. Scripts never do.
const ATTENDED = process.env.ATTENDED === '1';
const ATTENDED_WAIT = 60_000;

type Fixtures = {
  /** Navigate, and fail with a clear reason if Cloudflare answers instead of the product. */
  open: (path: string) => Promise<Response>;
};

export const test = base.extend<Fixtures>({
  open: async ({ page }, use, testInfo) => {
    await use(async (path) => {
      let response = await page.goto(path, { waitUntil: 'domcontentloaded' });
      if (ATTENDED && response?.headers()['cf-mitigated']) {
        console.log(`Cloudflare check on ${path}: complete it in the Chrome window.`);
        testInfo.setTimeout(testInfo.timeout + ATTENDED_WAIT);
        await page.bringToFront();
        // Once the check is passed, the browser loads the real page.
        response = await page
          .waitForResponse(
            (r) =>
              r.request().isNavigationRequest() &&
              r.frame() === page.mainFrame() &&
              !r.headers()['cf-mitigated'],
            { timeout: ATTENDED_WAIT },
          )
          .catch(() => response);
        await page.waitForLoadState('domcontentloaded');
      }
      if (!response) throw new Error(`No response for ${path}`);
      if (response.headers()['cf-mitigated']) {
        throw new Error(
          `BLOCKED BY CLOUDFLARE on ${path} (HTTP ${response.status()}). ` +
            'This is an environment problem, not a product failure. See README.',
        );
      }
      return response;
    });
  },
});

export { expect };
