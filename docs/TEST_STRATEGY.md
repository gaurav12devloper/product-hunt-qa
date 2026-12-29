# Test strategy: Product Hunt

**The product's value is trust in its ranking.** Makers launch here because votes are believed to be fair, and visitors return because the daily list is worth reading. As the only QA engineer, I would spend my time where a failure breaks that trust, and accept risk elsewhere.

## Priorities

| # | Risk | Why it matters | How I cover it |
|---|---|---|---|
| 1 | Votes counted wrongly, or without an account | Damages the core promise; hard to repair afterwards | E2E on the signed-out gate now; API-level vote integrity tests in staging |
| 2 | Auth and permission gaps, web and API | Exposes accounts and private data | API tests for missing and invalid tokens; scope tests next |
| 3 | Discovery breaks: homepage, leaderboard, product page, search | This is what every visitor does | E2E on each step |
| 4 | API contract changes without notice | Breaks third-party apps we cannot see | Typed API tests on shape, paging and ordering |
| 5 | Bad URLs handled wrongly | Search engines index wrong pages | E2E on 404s and invalid dates |

## Where each check belongs

- **Unit and integration (developers, most tests):** ranking rules, date handling, vote de-duplication.
- **API (QA and developers):** contracts, permissions, paging. Fast and stable, so this is preferred over E2E.
- **E2E (QA, few tests):** only journeys that need a real browser.
- **Exploratory (QA, each release):** new features, abuse cases, accessibility.

## Release rules

- **On each pull request:** type check, API tests and E2E tests against a preview environment. A failure blocks the merge.
- **After deployment:** a small read-only smoke test in production, plus alerts on error rate, vote volume and login failures.
- **Flaky tests:** fixed or removed within a week. A suite that people ignore protects nothing.

## What I would measure

Defects that reach production by severity, time to detect them, flaky-test rate, and pipeline duration. I would not target a coverage percentage, because it rewards easy tests.

## Not covered at first

Ads, newsletters, forum content and older browsers. They matter, but a failure there is visible and reversible. Load testing needs a dedicated environment and must never run against production.
