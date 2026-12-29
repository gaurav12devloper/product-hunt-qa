# Exploratory testing and security findings

**Tested:** 29 December 2026, production, signed out, Chrome on macOS, plus the GraphQL API without a token and with a developer token. Token requests were read-only; one mutation was sent without a token to confirm that it is rejected.

**Limits I kept to:** low request volume, website tested signed out, no website forms submitted while testing, no attempt to get around bot protection, no load or brute-force testing. One harmless script-injection string was typed into search; Cloudflare blocked it and I stopped there.

**Not tested:** signed-in features on the website, API writes with a token, expired tokens, token scopes, OAuth flows, and what happens when the API rate limit is reached.

| ID | Finding | Type | Severity |
|---|---|---|---|
| BUG-1 | Impossible dates return a leaderboard page | Functional | Medium |
| BUG-2 | Signed-out vote shows a false count and is tracked as a vote | Functional, data | Medium |
| BUG-3 | Vote button and sign-up prompt are unclear to screen readers | Accessibility | Medium |
| BUG-4 | API error formats are inconsistent | API contract | Low |
| BUG-5 | API documentation links to a dead API Explorer | Docs, security | Medium |
| BUG-6 | API silently changes or ignores invalid page sizes (possible bug) | API contract | Low |
| BUG-7 | Published API schema does not match the live API | Docs, API contract | Medium |
| SEC-1 | No Content-Security-Policy on the pages checked | Security | Medium |
| SEC-2 | `csrf_token` and `visitor_id` cookies lack `Secure` | Security | Low |
| SEC-3 | HSTS asks for preload but does not qualify | Security | Low |
| SEC-4 | No `security.txt` | Security | Low |
| SEC-5 | Redacted commenter can still be identified | Privacy | Low |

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
**Compare:** the API handles this correctly. `postedAfter: "2026-13-45"` returns a clear error.
**Suggested fix:** return 404 when the date does not exist.
**Automated:** `tests/e2e/routing.spec.ts`, marked as a known failure.

### BUG-2: Signed-out vote shows a false count and is tracked as a vote
**Steps:** signed out, open `/leaderboard/daily/2026/12/1`, click the first vote button, then dismiss the prompt with Escape.
**Expected:** the count stays at 383.
**Actual:** the count becomes 384 behind the "Sign up to vote" prompt, and stays 384 after dismissal. Refreshing the page restores the real count.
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

### BUG-6: API silently changes or ignores invalid page sizes
**Status:** possible bug, to be confirmed with the API team. A page limit is normal and probably intentional. The problem is that the API does not tell the client when it changes or ignores the requested value.

**Steps:** with a valid token, send this query to `/v2/api/graphql`, then repeat it with the other values below.

```graphql
{ posts(first: 100) { edges { node { id } } pageInfo { hasNextPage } } }
```

| Requested | Expected | Actual (all HTTP 200) |
|---|---|---|
| `first: 20` | 20 posts | 20 posts |
| `first: 21` | 21 posts, or an error stating the limit | 20 posts, no error |
| `first: 100` | 100 posts, or an error stating the limit | 20 posts, no error |
| `first: -1` | An error, because the value is invalid | Empty list, no error |

**Why it may be a bug:** the response gives no error or warning, and the description of `first` in the schema says only "Returns the first _n_ elements from the list", with no maximum. A negative value can never be valid, yet it is accepted.
**Why it may be intended:** a limit protects the server, and `hasNextPage` is correctly `true`, so a careful client can see that more posts exist.
**Impact:** an integration that asks for 100 posts and does not check `hasNextPage` loses 80 of them without noticing.
**Severity:** Low, because no data is wrong and paging still returns the remaining posts.
**Suggested fix:** state the limit in the schema, and return an error for values above it and for negative values.

### BUG-7: Published API schema does not match the live API
**Compared:** `schema.graphql` in the `producthunt/producthunt-api` GitHub repository (last push August 2024) with live introspection.
- **Published but gone:** `Post.votes`, `User.followers`, `User.following`, all goal and maker-group queries, and six of the eight mutations.
- **Live but not published:** `Post.dailyRank`, `Post.reviewsCount`, `User.followersCount` and others.

**Impact:** a client generated from the published schema fails when it queries the removed fields.
**Suggested fix:** publish the schema automatically from CI on each release.

## Security observations

These are gaps in defence, not working exploits.

- **SEC-1, no Content-Security-Policy.** Missing on `/login`, `/products/notion/reviews` and the homepage. The site shows user-written content, so a policy would limit the damage of any script-injection bug. Start in report-only mode.
- **SEC-2, cookies without `Secure`.** HSTS reduces the risk, but the flag costs nothing. `csrf_token` is also readable by scripts, which is normal for some CSRF designs and should be confirmed as intended.
- **SEC-3, HSTS.** The header has `max-age=2592000` (30 days) with `preload`. The preload list requires at least one year (31536000).
- **SEC-4, `security.txt`.** `/.well-known/security.txt` returns 404, so researchers have no clear route for reporting problems.

- **SEC-5, redaction can be undone.** For the first post returned by `order: VOTES`, the API hides the commenter's name but still returns their `userId`. The same ID appears in that post's `makers` list with the name visible. Decide whether the ID should be hidden too. I checked one post and did not try to identify anyone.

## What works well

- Vote counts matched between the website and the API for the three launches I compared from 1 December 2026.
- An unknown field, a malformed date and an invalid cursor each return a clear GraphQL error.
- The API rejects missing tokens, invalid tokens and unauthenticated mutations with 401 and returns no data.
- The API allows any origin (`Access-Control-Allow-Origin: *`). This is reasonable, because it uses bearer tokens and does not allow credentials.
- The session cookie has `Secure`, `HttpOnly` and `SameSite=Lax`.
- API documentation over plain HTTP redirects to HTTPS.
- `/posts/new` sends signed-out visitors to login and keeps their destination.
- The homepage has no horizontal overflow at 390 px wide.
