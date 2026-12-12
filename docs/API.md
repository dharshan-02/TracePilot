[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [API implementation](../server/src/app.ts)

# REST API

[Local example](#local-example) · [Sessions](#sessions) · [Repositories](#repositories) · [GitHub](#public-github-discovery) · [Reports](#reports) · [Errors](#errors)

Use `http://127.0.0.1:4000/api/v1` locally. The hosted browser uses `/api/v1` on the production origin with a session cookie. **Readiness** is separate. `GET /health` returns `200` with `{"ready":true}` when connected to MongoDB or `503` with `{"ready":false}` when unavailable.

## Local example

[Start the local app](../README.md#run-locally), save this as `review.mjs` and run `node review.mjs` in another terminal. It loads the sample, saves one comparison and reads it back. Each run creates a report in your local workspace.

```js
const base = 'http://127.0.0.1:4000/api/v1'

async function request(path, body) {
  const response = await fetch(base + path, body === undefined ? {} : {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-TracePilot-Client': 'workspace',
    },
    body: JSON.stringify(body),
  })
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error.message)
  return payload.data
}

const repo = await request('/repositories/demo', {})
const root = '/repositories/' + repo._id
const [baseline, target] = await request(root + '/snapshots')
const saved = await request(root + '/analyses', {
  baselineSnapshotId: baseline._id,
  targetSnapshotId: target._id,
  title: 'Session expiry review',
})
const { result } = await request('/analyses/' + saved._id)
console.log(result.metrics, result.risk.score)
```

Expected output for **Baseline → Session expiry** from the [sample source](../server/src/fixtures/demo.ts) is `{ changed: 1, direct: 1, indirect: 2, tests: 2 } 38`.

## Request conventions

- **Writes** require `X-TracePilot-Client: workspace`. Send JSON with `Content-Type: application/json`. Hosted writes also require the configured browser origin. Unknown fields are rejected on strict request schemas.
- **IDs** come from `_id` fields and use 24 lowercase hexadecimal characters. URL-encode file paths in query parameters.
- **Success** wraps JSON as `{"success":true,"data":…}`. Downloads, redirects, health and empty `204` responses have their own formats.
- **Lists** for repositories, files and analyses accept `page` (1–10,000), `limit` (1–200, default 30) and literal search `q` (up to 128 characters). The data contains `items`, `total`, `page` and `limit`.

## Sessions

Only `GET /auth/me` applies in local mode. Hosted users must establish a session before opening workspace resources. The GitHub routes in this table are registered only when OAuth is configured.

| Method | Route | Result |
| --- | --- | --- |
| GET | `/auth/me` | 200 with mode and user or `null`. Hosted responses include `githubEnabled`. An active user has `expiresAt` in Unix milliseconds and may have `githubLogin`. Reading this endpoint does not extend expiry. |
| POST | `/auth/guest` | Send `{}` for a two-hour guest session, 201 |
| POST | `/auth/register` | Create an account with `email` and `password` (12–128 characters), 201 |
| POST | `/auth/login` | Authenticate with email and password, 200 |
| POST | `/auth/github` | Send `{}` for a GitHub authorization URL, 200. The attempt expires after ten minutes. |
| GET | `/auth/github/callback` | Validate state and exchange the code using PKCE. Redirect with 303 to the configured origin or `/?oauth=failed` on failure. |
| POST | `/auth/logout` | Destroy the session and clear the cookie, 204 |

## Repositories

| Method | Route | Result |
| --- | --- | --- |
| GET | `/dashboard` | Ready repositories, sum of latest revision file counts, report count, reports scored at least 60, five recent summaries |
| GET | `/import-limits` | Active GitHub file, byte and request-rate ceilings |
| POST | `/repositories/demo` | 201 with the indexed sample. Repeats return the existing ready resource. |
| POST | `/repositories/import` | 201 when both public revisions are completely fetched and indexed |
| GET | `/repositories` | Page of repositories with status, provider, revision/file/warning counts |
| GET | `/repositories/:repoId` | One repository including failed/indexing state |
| GET | `/repositories/:repoId/snapshots` | Revisions in import order with immutable identifiers and index statistics |
| DELETE | `/repositories/:repoId` | 204 after cascading cleanup |

### Import bodies

For import, POST a body such as the following to `/repositories/import`.

```json
{"repository":"sindresorhus/is-stream","baseRef":"v3.0.0","targetRef":"v4.0.0"}
```

Alternatively send a single field to the same import endpoint. The body formats are mutually exclusive. Guests cannot import. The stored slug includes the PR number, so a PR and a tag comparison can coexist. A successful response contains the repository. The UI fetches its snapshots in order and creates the report in a separate request.

```json
{"pullRequestUrl":"https://github.com/sindresorhus/is-stream/pull/17"}
```

### Snapshot inspection

| Method | Route | Result |
| --- | --- | --- |
| GET | `/snapshots/:snapshotId/graph` | File nodes, directed edges and snapshot coverage summary |
| GET | `/snapshots/:snapshotId/files` | Searchable paginated file metadata |
| GET | `/snapshots/:snapshotId/file?path=...` | Bounded source, diagnostics, incoming/outgoing edges and evidence |

New snapshots expose `aliasCount` and `configWarnings`. Reports expose `result.aliases` counts for both sides. A `remapped` change means the content hash matched but the resolved alias bindings changed. Historical snapshots may have no alias metadata.

## Public GitHub discovery

Signed-in accounts and local workspaces can browse. Guests receive 403. The API limits browsing to 40 requests per minute per client. Each response has `items` and `more`. Pages are numbered 1–50 with 20 upstream items each. Filtering unsupported or unavailable entries can shorten a page.

| GET path under /api/v1 | Purpose |
|---|---|
| `/github/repositories?mode=owner&q=dharshan-02&page=1` | Public repositories for a username or organization |
| `/github/repositories?mode=search&q=is-stream` | Public name search |
| `/github/options?repository=owner/repo&kind=branches` | Supported branch names and the default branch |
| `/github/options?repository=owner/repo&kind=pulls&state=closed` | Available PRs with number, title and source/target refs. State defaults to open. |

An empty page with `more: true` still has a next page. GitHub discovery uses its own pagination contract.

## Reports

| Method | Route | Result |
| --- | --- | --- |
| POST | `/repositories/:repoId/analyses` | 201 with the completed immutable report |
| GET | `/analyses` | Paginated, searchable history summaries. Optional repositoryId and order=newest or oldest. |
| GET | `/analyses/:analysisId` | Full saved result, metrics, risk factors, change list, predecessor evidence and ranked tests |
| GET | `/analyses/:analysisId/export/:format` | Owner-scoped attachment. Use `md` for text/markdown or `pdf` for application/pdf. Limit 30/minute per client. JSON uses the report detail response in the UI. |
| GET | `/analyses/:analysisId/graph` | Union nodes and edges with baseline/target/both membership. Join node paths to the saved change/impact rows. |
| GET | `/analyses/:analysisId/diff?path=...` | Line chunks of kind context, added or removed for a changed path |
| DELETE | `/analyses/:analysisId` | 204 after report deletion |

To create a report, use two different snapshot IDs from the same ready repository. An optional `title` must contain 1–100 characters after trimming. The [local example](#local-example) shows the full request. The analysis graph combines both snapshots. Use a snapshot graph to inspect a single revision.

## Errors

A failed JSON request includes `error.code`, `error.message` and `error.requestId`. Use the `X-Request-Id` response header to correlate a failure with server logs. Validation errors may include a `details` array of field messages.

| Status | What to check |
| --- | --- |
| 400 | ObjectId syntax, request fields or snapshot pair |
| 401 / 403 | Session expiry, guest permissions, origin and required client header |
| 404 | Resource ID and current workspace. Another owner's records are hidden. |
| 409 | Duplicate repository, account conflict, capacity or concurrent operation |
| 413 / 422 | JSON body size, [source limits](LIMITATIONS.md#capacity), unsupported input or diff budget |
| 429 | Local request limit or GitHub quota. Wait before retrying. |
| 500 / 502 / 503 | Unexpected server error, upstream failure or database availability. Check health and the request ID. |
