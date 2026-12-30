# Test strategy: Product Hunt

**What matters most is trust in the ranking.** If people stop believing the votes, makers have less reason to launch. As the only QA engineer, I start where a failure would break that trust.

## What matters, and why

| # | What matters | Why | Automated now | Next |
|---|---|---|---|---|
| 1 | Votes and ranking are honest | Fake votes make the ranking worthless | Signed-out click sends no vote; API has no way to vote | Staging: one vote per account, undo |
| 2 | Data access is controlled | A leak or an unwanted edit is hard to undo | API rejects missing and invalid tokens | Token scopes, edit rights |
| 3 | Visitors can find and open launches | A launch nobody can find gets no votes | Homepage, leaderboard, search | Mobile viewport |
| 4 | Makers can submit a launch | Without new launches there is nothing to rank | Submission requires login | Submit and edit in staging |
| 5 | The API stays stable | Other apps depend on it | Response shape, paging, sorting | Page-size limits, invalid cursors |
| 6 | Bad URLs fail clearly | Wrong pages mislead people | Unknown product, impossible date | More dates in unit tests |

## How I would test it: cheapest level first

- **Unit tests (developers):** vote rules, ranking and dates. I review the cases.
- **API tests:** permissions, vote integrity and response shape. They are fast, and failures are easy to trace.
- **E2E tests:** only the few journeys that need a real browser, because they are slow to run and maintain.
- **By hand:** new features, vote abuse, accessibility, security headers and cookies.

## How I would protect releases

- **Before merge:** type check, API tests, and the vote, login and discovery E2E tests. The rest run nightly.
- **After deployment:** a read-only smoke test, plus alerts on errors, login failures and saved votes.
- **Upkeep:** each serious bug gets a test. A flaky test is fixed or deleted within a week.
- **Is it working?** I would track serious bugs found by users, time to detect them, and false alarms.

## What I would leave out at first, and why

- **Forums, older browsers and load tests:** lower risk, until usage data says otherwise.
- **Ads and newsletters:** a quick manual check when they change. Voting matters more for my limited time.

**To confirm first:** staging environment, existing unit tests, access to vote data.
