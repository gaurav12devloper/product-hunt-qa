# Exploratory testing and security findings

**Tested:** 29 December 2026, production, signed out, Chrome on macOS, plus the public API without a token.

**Limits I kept to:** low request volume, no account created, no forms submitted, no attempt to get around bot protection, no load or brute-force testing. One harmless script-injection string was typed into search; Cloudflare blocked it and I stopped there.

**Not tested:** signed-in features, and API behaviour behind a valid token.

| ID | Finding | Type | Severity |
|---|---|---|---|
| BUG-1 | Impossible dates return a leaderboard page | Functional | Medium |
| BUG-2 | Signed-out vote shows a false count and is tracked as a vote | Functional, data | Medium |
| BUG-3 | Vote button and sign-up prompt are unclear to screen readers | Accessibility | Medium |
| BUG-4 | API error formats are inconsistent | API contract | Low |
| BUG-5 | API documentation links to a dead API Explorer | Docs, security | Medium |
| SEC-1 | No Content-Security-Policy on the pages checked | Security | Medium |
| SEC-2 | `csrf_token` and `visitor_id` cookies lack `Secure` | Security | Low |
| SEC-3 | HSTS asks for preload but does not qualify | Security | Low |
| SEC-4 | No `security.txt` | Security | Low |

## Bugs

### BUG-1: Impossible dates return a leaderboard page
**Steps:** open `/leaderboard/daily/2026/13/45`.
**Expected:** 404. `/leaderboard/daily/abc/1/1` already does this correctly.
**Actual:** HTTP 200, titled "February 14, 2027". The page lists launches, starting with Wordware at 9,778 votes, under a date that has not happened.

| URL date | Page shows |
|---|---|
| `2026/13/45` | February 14, 2027 |
| `2026/2/30` | March 2, 2026 |
| `2026/0/1` | January 1, 2026 |

**Impact:** none of these pages has a `noindex` tag, and the first names itself as the canonical URL. Search engines can therefore index many wrong or duplicate pages.
**Suggested fix:** return 404 when the date does not exist.
**Automated:** `tests/e2e/routing.spec.ts`, marked as a known failure.

### BUG-2: Signed-out vote shows a false count and is tracked as a vote
**Steps:** signed out, open `/leaderboard/daily/2026/12/1`, click the first vote button, then dismiss the prompt with Escape.
**Expected:** the count stays at 383.
**Actual:** the count becomes 384 behind the "Sign up to vote" prompt, and stays 384 after dismissal.
**What is not wrong:** no vote request reaches the server, so rankings are safe.
**Impact:** the visitor may believe the vote counted. On the homepage, the same click also triggered an analytics event named `vote`, so vote metrics may include people who never voted. Whether reporting filters these out needs checking with the data team.
**Suggested fix:** check sign-in before updating the count, and track this as `vote_attempt`.

### BUG-3: Vote button and sign-up prompt are unclear to screen readers
- The vote button's accessible name is only its number, such as "242". The comment button beside it has the same problem, so the two cannot be told apart.
- The sign-up prompt has no `role="dialog"` or `aria-modal`, so a screen reader is not told that it opened.

**Suggested fix:** add a label such as "Upvote Notion, 242 votes", and use dialog semantics.

### BUG-4: API error formats are inconsistent

| Request to `/v2/api/graphql` | Response |
|---|---|
| Missing or invalid token | 401, JSON with `error` and `error_description`, but not the `message` field the GraphQL specification requires |
| Malformed JSON | 400, `text/html`, empty body |
| `GET` | 404, HTML page, although CORS headers list `GET` as allowed |

The 401 response also omits the rate-limit headers that the documentation says are on every response.
**Impact:** client libraries that expect GraphQL errors fail with a confusing parsing error instead of the real reason.

### BUG-5: API documentation links to a dead API Explorer
**Steps:** open the API docs and follow "API Explorer".
**Actual:** the hosting provider answers "No such app".
**Security angle:** if the provider lets someone else register that unused name, they could host a fake explorer that official documentation links to, and collect developer tokens. I did not test whether the name can be registered.
**Suggested fix:** remove the link today, then reclaim the name or retire it.

## Security observations

These are gaps in defence, not working exploits.

- **SEC-1, no Content-Security-Policy.** Missing on `/login`, `/products/notion/reviews` and the homepage. The site shows user-written content, so a policy would limit the damage of any script-injection bug. Start in report-only mode.
- **SEC-2, cookies without `Secure`.** HSTS reduces the risk, but the flag costs nothing. `csrf_token` is also readable by scripts, which is normal for some CSRF designs and should be confirmed as intended.
- **SEC-3, HSTS.** The header has `max-age=2592000` (30 days) with `preload`. The preload list requires at least one year (31536000).
- **SEC-4, `security.txt`.** `/.well-known/security.txt` returns 404, so researchers have no clear route for reporting problems.

## What works well

- The API rejects missing tokens, invalid tokens and unauthenticated mutations with 401 and returns no data.
- The API allows any origin (`Access-Control-Allow-Origin: *`). This is reasonable, because it uses bearer tokens and does not allow credentials.
- The session cookie has `Secure`, `HttpOnly` and `SameSite=Lax`.
- API documentation over plain HTTP redirects to HTTPS.
- `/posts/new` sends signed-out visitors to login and keeps their destination.
- The homepage has no horizontal overflow at 390 px wide.
