# Exploratory testing and security findings

**Tested:** 29 to 31 December 2026, production, signed out, Chrome on macOS, plus the GraphQL API without a token and with a developer token. Token requests were read-only; one mutation was sent without a token to confirm that it is rejected.

**Limits I kept to:** low request volume, website tested signed out, no website forms submitted while testing, no attempt to get around bot protection, no load or brute-force testing. One harmless script-injection string was typed into search; Cloudflare blocked it and I stopped there.

**Not tested:** signed-in features on the website, API writes with a token, expired tokens, token scopes, OAuth flows, and what happens when the API rate limit is reached.

| ID | Finding | Type | Severity |
|---|---|---|---|
| BUG-1 | Impossible dates return a leaderboard page | Functional | Medium |
| BUG-4 | Malformed JSON gets an error with no explanation | API contract | Low |
| BUG-5 | API documentation links to a dead API Explorer | Docs, security | Medium |
| BUG-6 | API silently changes or ignores invalid page sizes (possible bug) | API contract | Low |
| BUG-7 | Published API schema and reference do not match the live API | Docs, API contract | Medium |
| BUG-8 | Some invalid cursors silently return the first page | API contract | Medium |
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

### BUG-4: Malformed JSON gets an error with no explanation
**Steps:** send a body that is not valid JSON.

```sh
curl -i https://api.producthunt.com/v2/api/graphql -H 'Content-Type: application/json' -d '{bad'
```

**Expected:** a JSON error that gives the reason, such as `{"errors":[{"message":"Request body is not valid JSON"}]}`.
**Actual:** HTTP 400 with content type `text/html` and an empty body. The API is right to reject the request, but it does not say why.
**Impact:** a client that expects JSON fails with a parsing error, and the developer cannot tell whether the token, the query or the server is at fault.
**Related inconsistency:** a missing or invalid token does return a JSON reason, but in `error_description`, not in the `message` field that the GraphQL specification requires. That 401 response also omits the rate-limit headers that the documentation says are on every response.
**Suggested fix:** return every error as JSON with a `message`.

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

### BUG-7: Published API schema and reference do not match the live API
**Steps:** open [`Post.votes` in the official API Reference](https://api-v2-docs.producthunt.com/object/post/#votes), then query that field:

```graphql
{ posts(first: 1) { edges { node { votes(first: 1) { edges { node { id } } } } } } }
```

**Expected:** the documented field works.
**Actual:** "Field 'votes' doesn't exist on type 'Post'".

I also compared `schema.graphql` in the `producthunt/producthunt-api` GitHub repository (last push August 2024) with live introspection:
- **Published but gone:** `Post.votes`, `User.followers`, `User.following`, all goal and maker-group queries, and six of the eight mutations. The API Reference still lists the first three as well.
- **Live but not in that file:** `Post.dailyRank`, `Post.reviewsCount`, `User.followersCount` and others.

**Impact:** a client built from either source fails when it queries the removed fields. Removing them may be intentional; the bug is that the documentation was not updated.
**Suggested fix:** publish the schema and reference automatically from CI on each release.

### BUG-8: Some invalid cursors silently return the first page
**Steps:** send `{ posts(first: 3, order: VOTES, after: "CURSOR") { edges { node { id } } } }` with the values below.

| Cursor | Expected | Actual |
|---|---|---|
| The `endCursor` of page 1 | Page 2 | Page 2 |
| `!!!` | An error | A clear error |
| `not-a-cursor`, `abc` | An error | Page 1 again, no error |

**Impact:** an integration that stores or passes on a damaged cursor gets page 1 again without knowing. It can import duplicates, or loop over the same posts.
**Suggested fix:** reject every cursor that the API did not issue, as it already does for `!!!`.

## Security observations

These are gaps in defence, not working exploits.

- **SEC-1, no Content-Security-Policy.** Missing on `/login`, `/products/notion/reviews` and the homepage. The site shows user-written content, so a policy would limit the damage of any script-injection bug. Start in report-only mode.
- **SEC-2, cookies without `Secure`.** HSTS reduces the risk, but the flag costs nothing. `csrf_token` is also readable by scripts, which is normal for some CSRF designs and should be confirmed as intended.
- **SEC-3, HSTS.** The header has `max-age=2592000` (30 days) with `preload`. The preload list requires at least one year (31536000).
- **SEC-4, `security.txt`.** `/.well-known/security.txt` returns 404, so researchers have no clear route for reporting problems.

- **SEC-5, redaction can be undone.** For the first post returned by `order: VOTES`, the API hides the commenter's name but still returns their `userId`. The same ID appears in that post's `makers` list with the name visible. Decide whether the ID should be hidden too. I checked one post and did not try to identify anyone.

## Question for the product team

**Is the temporary count after a signed-out vote intended?** (Listed as BUG-2 in an earlier version.) When a signed-out visitor clicks vote, the count on screen rises by one, for example from 383 to 384, until the page is refreshed. No vote request is sent and the saved count is correct, so I have not reported it as a bug. On the homepage, the same click also sent an analytics event named `vote`, so it is worth checking that vote reports leave these clicks out.

## Accessibility suggestion

**Give the vote button a text label for screen readers.** (Listed as BUG-3 in an earlier version.) The triangle icon makes its purpose clear to sighted visitors, so I have not reported it as a bug. The icon has no text alternative, though, so a screen reader gets only the number, such as "383". The comment button beside it has the same gap. A label such as "Upvote, 383 votes" would tell them apart. The sign-up prompt would also benefit from `role="dialog"`, so that its opening is announced.

## What works well

- Vote counts matched between the website and the API for the three launches I compared from 1 December 2026.
- The public API has no operation for voting, so a developer token cannot be used to cast votes.
- An unknown field and a malformed date each return a clear GraphQL error.
- The API rejects missing tokens, invalid tokens and unauthenticated mutations with 401 and returns no data.
- The API allows any origin (`Access-Control-Allow-Origin: *`). This is reasonable, because it uses bearer tokens and does not allow credentials.
- The session cookie has `Secure`, `HttpOnly` and `SameSite=Lax`.
- API documentation over plain HTTP redirects to HTTPS.
- `/posts/new` sends signed-out visitors to login and keeps their destination.
- The homepage has no horizontal overflow at 390 px wide.
