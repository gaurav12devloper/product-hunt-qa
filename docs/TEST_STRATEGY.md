# Test strategy: Product Hunt

**Product Hunt's most important value is trust in its ranking.** If people stop believing the votes, makers have less reason to launch. As the only QA engineer, I test first where a failure would break that trust.

## Priorities

| # | Risk | Automated now | Next step |
|---|---|---|---|
| 1 | Votes or ranking are wrong or manipulated | Signed-out click sends no vote | Staging: one vote per account, undo, rank order |
| 2 | Someone reads or changes what they should not | API rejects missing and invalid tokens | Token scopes, editing another maker's launch |
| 3 | Visitors cannot find or open launches | Homepage, leaderboard, search | Mobile viewport |
| 4 | Makers cannot launch | Submission requires login | Submit and edit in staging |
| 5 | API changes break other apps | Response shape, paging, sorting | Page-size limits, schema comparison |
| 6 | Bad URLs show wrong pages | Unknown product, impossible date | More dates in unit tests |

## Where each check belongs

- **Unit and integration (developers):** vote rules, ranking and dates. Errors are cheapest to catch here, so I review the cases.
- **API:** permissions, vote integrity, contracts. Failures are easy to trace.
- **E2E:** a few journeys that need a real browser.
- **Manual:** new features, vote abuse, accessibility.
- **Security:** permissions in the API tests. Headers and cookies were checked by hand; I would automate that next.

## Release rules

- **Pull request:** type check, API tests and the vote, login and discovery E2E tests block the merge. The rest run nightly.
- **Voting, ranking or login changes:** I review them first, and we agree how to roll back.
- **After deployment:** a read-only smoke test, plus alerts on errors, login failures and votes saved by the server. Not vote clicks: signed-out clicks are tracked as votes too (BUG-2).
- **Regression:** each serious bug gets a test at the lowest level that catches it. A flaky test stops blocking that day and is fixed or deleted within a week.
- **Measures:** serious defects found by users, time to detect them, and how often a red build was a false alarm.

## Not covered at first

Forums and older browsers, until usage data says otherwise. Ads and newsletters get a short manual check when they change: ads bring revenue, and a sent email cannot be recalled. Load tests wait for their own environment.

**To confirm first:** staging and preview environments, developer-owned unit tests, and access to vote data.
