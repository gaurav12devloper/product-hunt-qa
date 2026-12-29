import { test, expect } from './fixtures';

test.describe('Signed-out access control', () => {
  test('voting asks for sign-up and records no vote', async ({ page, open }) => {
    // Block vote operations, so that a regression here can never alter real rankings.
    // The site sends persisted queries (a name and a hash), so the name is all we can match.
    const voteRequests: string[] = [];
    await page.route('**/frontend/graphql', async (route) => {
      const body = route.request().postData() ?? '';
      if (/"operationName":"[^"]*vote[^"]*"/i.test(body)) {
        voteRequests.push(body);
        return route.abort();
      }
      return route.continue();
    });

    await open('/leaderboard/daily/2026/12/1');
    const voteButton = page.getByTestId('vote-button').first();
    await expect(voteButton).toHaveText(/\d/);
    const votesBefore = await voteButton.innerText();

    const signUpPrompt = page.getByText('Sign up to vote');
    await expect(async () => {
      if (!(await signUpPrompt.isVisible())) {
        await voteButton.click({ timeout: 2_000 });
      }
      await expect(signUpPrompt).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 15_000 });

    await expect(page.getByTestId('login-with-github')).toBeVisible();
    expect(voteRequests).toEqual([]);

    // The count on screen goes up by one (docs/FINDINGS.md, BUG-2). A reload shows the server's count.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(voteButton).toHaveText(votesBefore);
  });

  test('submitting a product requires login, which hands over to GitHub', async ({ page, open }) => {
    await open('/posts/new');

    await expect(page).toHaveURL(
      (url) => url.pathname === '/login' && url.searchParams.get('origin') === '/posts/new',
    );
    await expect(page.getByRole('heading', { name: 'Sign up on Product Hunt' })).toBeVisible();

    // Stop at GitHub's door: no credentials are entered and no account is used.
    const isGitHubLogin = (url: URL) =>
      url.hostname === 'github.com' && url.pathname === '/login/oauth/authorize';
    const [request] = await Promise.all([
      page.waitForRequest((req) => isGitHubLogin(new URL(req.url())), { timeout: 15_000 }),
      page.getByTestId('login-with-github').click(),
    ]);

    const params = new URL(request.url()).searchParams;
    expect(new URL(params.get('redirect_uri')!).hostname).toBe('www.producthunt.com');
    expect(params.get('response_type')).toBe('code');
    expect(params.get('state'), 'state protects the login against CSRF').toBeTruthy();
  });
});
