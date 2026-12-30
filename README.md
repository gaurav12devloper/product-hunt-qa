# Product Hunt QA assignment

Test strategy, exploratory findings and automated tests for [Product Hunt](https://www.producthunt.com).

- [Test strategy](docs/TEST_STRATEGY.md)
- [Findings](docs/FINDINGS.md)
- E2E tests: [tests/e2e](tests/e2e) (8 Playwright scenarios)
- API tests: [tests/api](tests/api) (8 tests using Bun's test runner and `fetch`)

## Setup

You need [Bun](https://bun.sh) and Google Chrome.

```sh
bun install
cp .env.example .env
```

Create a free developer token in the [API dashboard](https://www.producthunt.com/v2/oauth/applications) and add it to `.env` as `PRODUCT_HUNT_TOKEN`.

## Running the tests

| Command | What it does |
|---|---|
| `bun run test:api` | API tests. Without a token, 3 run and 5 are skipped |
| `bun run test:e2e` | E2E tests, headless. **Cloudflare blocks this on the live site;** see below |
| `bun run test:e2e:headed` | The same tests in a normal Chrome window. **Use this one to see them pass** |
| `bun run test:e2e:attended` | As above, but if Cloudflare shows a check, the test waits 60 seconds for you to complete it by hand |
| `bun run report` | Opens the last E2E report |
| `bun run test` | Type check and both suites |

In the E2E output, "an impossible calendar date is rejected" shows a ✘ but counts as passed. It is a known bug (BUG-1), marked as an expected failure. Any other wrong response, such as a 500, fails the test.

## Summary of findings

The full list, with steps and evidence, is in [docs/FINDINGS.md](docs/FINDINGS.md). The most important:

1. **Impossible dates return real pages.** `/leaderboard/daily/2026/13/45` returns 200 and shows "February 14, 2027".
2. **The API docs link to a dead API Explorer**, which may be open to takeover.
3. **The API's published schema and reference are out of date**, so clients built from them fail.
4. **Some invalid cursors return the first page again** instead of an error, so an integration can import duplicates without noticing.
5. **No Content-Security-Policy** on the pages checked, on a site full of user-written content.

## Architecture decisions

**The suite is headless by default, but Product Hunt blocks that.** Cloudflare returned a 403 challenge to every headless browser I tried, and usually lets a normal Chrome window through, so `test:e2e:headed` runs the same tests with a window. I did not use stealth plugins or disguise the browser, because getting around bot protection is outside ethical bounds. If we owned this product, I would run headless against staging (set `PRODUCT_HUNT_WEB_URL`) or have the CI runner allowlisted. I had no staging environment to try it on.

**The E2E job is red in GitHub Actions, and I left it that way.** Cloudflare blocks GitHub's runners too, and did so even when I ran a normal Chrome window there on a virtual display. The tests fail with `BLOCKED BY CLOUDFLARE` instead of being skipped, so a blocked run never looks like a pass. All 8 scenarios pass with `test:e2e:headed` on a normal home connection (macOS, Chrome), but Cloudflare can also challenge that connection after repeated runs. If it does, wait a while or use `test:e2e:attended`. The script only waits; it never answers the check itself.

**The tests do not change votes or accounts.** The voting test blocks any vote request in the browser before it can leave, then checks that none was attempted. The one API mutation is sent without a token, so it is rejected. Page visits still trigger the site's own analytics, like any visitor's.

**No fixed waits.** Tests wait for visible results. Two of them retry the first click, because the page can appear before its buttons respond.

**Stable data.** Ranking tests use a finished day (1 December 2026), because today's list changes constantly.

**Few layers.** There is one Playwright fixture and one small API client, with no page-object classes. At 8 scenarios those would add indirection without removing repetition.

**A missing token fails CI.** Locally the 5 tests that need a token are skipped; in CI the run stops with an error.

**Low load.** E2E tests run one at a time, and CI runs only on pushes to `main`, pull requests or by hand. The search test opens one `/search` page, a path that `robots.txt` asks crawlers to avoid.

## CI

[The workflow](.github/workflows/ci.yml) runs both suites as separate jobs. To run only one, choose it under **Run workflow** in the Actions tab. Add `PRODUCT_HUNT_TOKEN` as a repository secret first. The Playwright report is uploaded on every run. The E2E job is currently blocked by Cloudflare, as explained above.

## With more time

- Signed-in journeys in staging: vote, undo a vote, comment, submit a launch.
- API permission tests: a public-scope token must not read private data or write.
- Generate API types from live introspection, and alert when the schema changes.
- Automated accessibility checks with axe on the main pages.
- API lookup of a single post by slug.
- Mobile viewport, Firefox and WebKit runs.
- A scheduled production smoke test that alerts the team.

## AI usage

I used an AI assistant for exploration, code and documentation, as the assignment allows.
