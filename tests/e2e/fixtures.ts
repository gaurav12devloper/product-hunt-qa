import { test as base, expect, type Response } from '@playwright/test';

type Fixtures = {
  /** Navigate, and fail with a clear reason if Cloudflare answers instead of the product. */
  open: (path: string) => Promise<Response>;
};

export const test = base.extend<Fixtures>({
  open: async ({ page }, use) => {
    await use(async (path) => {
      const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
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
