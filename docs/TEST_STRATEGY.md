# Test strategy: Product Hunt

**The product's value is trust in its ranking.** Makers launch here because votes are believed to be fair. As the only QA engineer, I would spend my time where a failure breaks that trust, and accept risk elsewhere.

## Priorities, highest risk first

| # | Risk | Why it matters | How I cover it |
|---|---|---|---|
| 1 | Votes counted wrongly, or without an account | Damages the core promise; hard to repair | E2E on the signed-out gate; vote integrity tests in staging |
| 2 | Auth and permission gaps | Exposes accounts and private data | API tests for missing and invalid tokens; scopes next |
| 3 | Discovery breaks | Every visitor uses it | E2E on homepage, leaderboard, search |
| 4 | API contract changes unnoticed | Breaks third-party apps | Typed API tests on shape, paging, ordering |
| 5 | Bad URLs handled wrongly | Search engines index wrong pages | E2E on 404s and invalid dates |

## Where each check belongs

- **Unit and integration (developers, most tests):** ranking rules, dates, vote de-duplication.
- **API (QA and developers):** contracts, permissions, paging. Faster and more stable than E2E, so preferred.
- **E2E (QA, few tests):** only journeys that need a real browser.
- **Manual (QA, each release):** new features, abuse cases, accessibility. These need judgement.
- **Security:** access checks run in the API suite; headers, cookies and data exposure are reviewed each release.

## Release rules

- **Each pull request:** type check, API and E2E tests on a preview environment. A failure blocks the merge.
- **After deployment:** a read-only smoke test, plus alerts on errors, vote volume and login failures.
- **Regression:** every serious bug gets a test at the lowest level that can catch it.
- **Flaky tests:** fixed or removed within a week.

## What I would measure

Production defects by severity, time to detect them, flaky-test rate and pipeline duration. Not a coverage percentage, because it rewards easy tests.

## Not covered at first

Ads, newsletters, forums and older browsers: failures there are visible and reversible. Load testing needs its own environment, never production.
