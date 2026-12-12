# TracePilot REST API

The local SPA and API share one loopback origin. The public SPA uses same-origin rewrites to Render and requires a session for workspace routes. Prefix the routes below with `/api/v1`. Every mutation requires `X-TracePilot-Client: workspace`. Send JSON bodies using `Content-Type: application/json`. IDs are 24 lowercase hexadecimal MongoDB ObjectIds. Resource payloads use `_id` as their public identifier.

| Method | Route | Result |
|---|---|---|
| GET | `/health` outside the prefix | 200 with `{"ready":true}` for a connected API, 503 during startup or disconnection |
| GET | `/dashboard` | Ready repositories, sum of latest revision file counts, report count, reports scored at least 60, five recent summaries |
| GET | `/import-limits` | Active GitHub file, byte and request-rate ceilings |
| POST | `/repositories/demo` | 201 with the indexed sample. Repeats return the existing ready resource. |
| POST | `/repositories/import` | 201 when both public revisions are completely fetched and indexed |
| GET | `/repositories` | Page of repositories with status, provider, revision/file/warning counts |
| GET | `/repositories/:repoId` | One repository including failed/indexing state |
| GET | `/repositories/:repoId/snapshots` | Revisions in import order with immutable identifiers and index statistics |
| GET | `/snapshots/:snapshotId/graph` | File nodes, directed edges and snapshot coverage summary |
| GET | `/snapshots/:snapshotId/files` | Searchable paginated file metadata |
| GET | `/snapshots/:snapshotId/file?path=...` | Bounded source, diagnostics, incoming/outgoing edges and evidence |
| POST | `/repositories/:repoId/analyses` | 201 with the completed immutable report |
| GET | `/analyses` | Paginated, searchable history summaries. Optional repositoryId and order=newest or oldest. |
| GET | `/analyses/:analysisId` | Full saved result, metrics, risk factors, change list, predecessor evidence and ranked tests |
| GET | `/analyses/:analysisId/export/:format` | Owner-scoped attachment. Use `md` for text/markdown or `pdf` for application/pdf. Limit 30/minute per client. JSON uses the report detail response in the UI. |
| GET | `/analyses/:analysisId/graph` | Union nodes and edges with baseline/target/both membership. Join node paths to the saved change/impact rows. |
| GET | `/analyses/:analysisId/diff?path=...` | Line chunks of kind context, added or removed for a changed path |
| DELETE | `/analyses/:analysisId` | 204 after report deletion |
| DELETE | `/repositories/:repoId` | 204 after cascading cleanup |

Paginated endpoints accept `page` (1–10,000), `limit` (1–200, default 30) and literal search `q` (up to 128 characters). Results use `{items,total,page,limit}`. Snapshot arrays have at most three entries for the demo and two per GitHub import. Analysis detail combines the bounded changes, impact and tests collections in one response. The UI confirms deletions.

## Example requests

```sh
curl -X POST http://127.0.0.1:4000/api/v1/repositories/demo -H "X-TracePilot-Client: workspace"
curl http://127.0.0.1:4000/api/v1/repositories
```

For import, POST a body such as the following to `/repositories/import`.

```json
{"repository":"sindresorhus/is-stream","baseRef":"v3.0.0","targetRef":"v4.0.0"}
```

Alternatively send a single field to the same import endpoint. The body formats are mutually exclusive. Guests cannot import. The stored slug includes the PR number, so a PR and a tag comparison can coexist. A successful response contains the repository. The UI fetches its snapshots in order and creates the report in a separate request.

```json
{"pullRequestUrl":"https://github.com/sindresorhus/is-stream/pull/17"}
```

New snapshots expose `aliasCount` and `configWarnings`. Reports expose `result.aliases` counts for both sides. A `remapped` change means the content hash matched but the resolved alias bindings changed. Historical snapshots may have no alias metadata.

For analysis, copy two different IDs from the selected repository's snapshots endpoint. The placeholders below represent those returned IDs.

```json
{"baselineSnapshotId":"<baseline ID>","targetSnapshotId":"<target ID>","title":"Session expiry review"}
```

Successful JSON responses wrap the endpoint payload in `{"success":true,"data":...}`. For example, the demo's `data.result.metrics` is `{"changed":1,"direct":1,"indirect":2,"tests":2}` for Baseline → Session expiry. Direct and indirect counts in this summary refer to unchanged production files.

Errors use `{"success":false,"error":{"code":"...","message":"...","requestId":"..."}}`. Field validation may include a `details` array with field and message. The request ID also appears in the response headers. Invalid IDs/bodies/pairs return 400. Local access violations return 403, missing resources 404, duplicates/busy states 409, large API bodies 413, unsupported source/diff bounds 422, rate limits 429, upstream failures 502, and DB disconnection 503. Unexpected failures return a sanitized 500.

## Public GitHub discovery

Signed-in accounts and local workspaces can browse. Guests receive 403. The API limits browsing to 40 requests per minute per client. Each response has `items` and `more`. Pages are numbered 1–50 with 20 upstream items each. Filtering unsupported or unavailable entries can shorten a page.

| GET path under /api/v1 | Purpose |
|---|---|
| `/github/repositories?mode=owner&q=dharshan-02&page=1` | Public repositories for a username or organization |
| `/github/repositories?mode=search&q=is-stream` | Public name search |
| `/github/options?repository=owner/repo&kind=branches` | Supported branch names and the default branch |
| `/github/options?repository=owner/repo&kind=pulls&state=closed` | Available PRs with number, title and source/target refs. State defaults to open. |

## Hosted sessions

POST `/auth/github` with an empty JSON object starts a ten-minute authorization attempt and returns a GitHub authorization URL. GET `/auth/github/callback` validates the session state and exchanges the code using PKCE. It redirects to the configured public origin on success or to `/?oauth=failed` on denial or error. The session response contains `githubEnabled` and optional `user.githubLogin`.

GET /api/v1/auth/me returns the mode and current user. For an active hosted session the user includes `expiresAt` in Unix milliseconds. Reading this endpoint does not extend the session. POST /api/v1/auth/guest opens a two-hour private session. POST /api/v1/auth/register and /api/v1/auth/login accept email and password. POST /api/v1/auth/logout destroys the session. Hosted writes require the configured HTTPS origin and X-TracePilot-Client header. The other API routes use the session workspace.
