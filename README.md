# TracePilot

[**Open the live demo**](https://tracepilot-ks.vercel.app/) · [API health](https://tracepilot-api-dharshan-02.onrender.com/health) · [Deployment guide](docs/DEPLOYMENT.md)

Choose **Try the demo → Start guided review**. A private two-hour workspace opens with three sample revisions. Start another demo whenever you like. Each session has its own reports, so download them before signing out or reaching the time limit. Select **Demo session** in the sidebar to check the expiry time or reduce motion. The free API may take a minute to wake up. Create an account only if you need persistent history or GitHub import.

Understand the impact before you ship. TracePilot helps a code reviewer trace a JavaScript or TypeScript change through the files that import it. A saved review combines the source diff, direct and indirect dependents, a reproducible priority score, and existing tests worth inspecting.

![Public entry screen with the checkout dependency example](docs/images/entry.png)

## Run locally

Use Node 22.13+ on the 22.x line, or Node 24+, npm, and a real MongoDB server. The project was built and exercised on Windows with Node 26.14.0, npm 11.21.3, MongoDB 8.2 locally and MongoDB Atlas.

1. Install the locked workspaces with `npm ci`.
2. Copy `.env.example` to `.env` at the repository root. The default configuration uses your local MongoDB service.
3. Use the default URI with a running local MongoDB service or start the supplied database with `docker compose up -d mongo`. For Atlas, put a database-specific URI in `MONGODB_URI`, percent-encode password characters and permit your machine's IP in Atlas. Keep the URI server-side.
4. Run `npm run build`, then `npm start`. Open [TracePilot on port 4000](http://127.0.0.1:4000).
5. For development, stop the production server and run `npm run dev`. Open [Vite on port 5173](http://127.0.0.1:5173). Vite proxies the API to port 4000.

Run one API process per database. Use a dedicated database named in the URI. The server binds to IPv4 loopback and serves the compiled SPA and API from the same origin. For the Vercel frontend and Render API, use the authenticated hosted mode documented in the [deployment guide](docs/DEPLOYMENT.md).

## Five-minute demonstration

Start on **Overview**. Select **Start guided review** for a walkthrough that indexes a real sample, compares your chosen revision and opens the saved report. For a self-guided review follow the steps below.

![Workspace overview with three review options](docs/images/overview.png)

1. Select **Load demo** from Overview or Repositories. The server indexes ten original source files in each of three checkout revisions. Loading the sample again reuses the same snapshots.
2. In **Dependency explorer**, select the baseline and find `src/middleware/auth.ts`. Inspect the import of `../auth/session`, its source line, and the two route importers. Use List view for keyboard navigation.
3. In **Change analysis**, compare **Baseline** with **Session expiry**. Run the analysis. The single modified module has one direct and two indirect production dependents. Select the account route to follow its two-hop path.
4. Inspect the line diff, weighted factors and recommended session and account tests. The score is 38/100 for this fixture. The separate price-formatting comparison reaches the catalog files instead.
5. Choose **PDF**, **Markdown** or **JSON** and select **Download** to save the report without source text. Open **History**, refresh, and reopen the saved comparison. Restart Express with the same MongoDB URI to retrieve it again. Deleting a report preserves snapshots. Deleting a repository cascades through all its stored data after confirmation.

![Real session-expiry report](docs/images/session-review.png)

## Review a GitHub pull request

1. Sign in on the hosted site or open the local workspace. Choose **Analyze pull request → Browse public repositories** on Overview. Search by name or owner. Pick a project, choose **Open** or **Closed**, then select a PR to fill its URL.
2. Alternatively, paste a public URL such as [is-stream PR #17](https://github.com/sindresorhus/is-stream/pull/17). Select **Analyze pull request** to save and open the report. The importer compares the PR’s merge base with its head SHA, excluding work unique to the base branch.
3. Inspect the source link, revision IDs, impact paths and suggested tests. Export the review as Markdown for a PR discussion, PDF for a handoff, or JSON for all stored result fields. No comments are posted to GitHub.

The built-in demo also exercises alias resolution. Inspect `src/routes/catalog.ts` in the explorer to see `@services/catalog` resolve through TypeScript paths. Compare **Baseline → Price formatting** to follow that edge. A configuration edit that changes an unchanged file’s resolved alias appears as `remapped` with zero line edits. See [supported settings and limits](docs/LIMITATIONS.md).

## Public repository import

Sign in with **Continue with GitHub** or an email account. The two methods use separate workspaces. Select **Import repository → Browse public repositories**. GitHub users can choose **My public repositories**. Everyone signed in can search by owner or project name. Select the baseline and target branch from the dropdowns. If a project has a single branch, type a tag or commit in the other ref field. Select **Import revisions → Compare revisions → Run analysis**.

You can also enter a public `owner/repo` or canonical GitHub HTTPS URL and two distinct branch, tag or commit refs. The adapter resolves both to immutable SHAs, fetches regular Git blobs, and indexes UTF-8 JS, JSX, TS, TSX, MJS and CJS source. The live verification compared `sindresorhus/is-stream` at `v3.0.0` and `v4.0.0`. Fetching consumes GitHub REST requests. The demo works without GitHub access.

The hosted free service limits each revision to 100 files and 1 MiB, with up to three repositories and twenty reports per workspace. The original checkout sample reserves the slug `tracepilot/checkout-api`. GitHub requests can encounter shared rate limits. Use the built-in demo for a presentation without GitHub dependency.

Local default ceilings per revision are 200 files, 128 KiB per file, 5 MiB total, and 10,000 directed edges. The app rejects incomplete trees and oversized imports and shows parser diagnostics and unresolved local imports separately. Configure an optional server-side `GITHUB_TOKEN` for a larger API allowance. Use the same slug to retry a failed import. Replacing the revisions of a ready import requires explicit repository deletion, which also removes its reports.

## Implementation

| Area | Code | Responsibility |
|---|---|---|
| React + Vite | `client/src/features`, `components`, `lib` | Overview, repositories, interactive graph/list, review inspector and history. React Router handles navigation and TanStack Query caches API responses. |
| Express + Node | `server/src/app.ts`, `server.ts` | Hosted sessions and local access boundary, Zod validation, structured errors, readiness and startup/shutdown |
| MongoDB + Mongoose | `server/src/db` | Indexed source records, import edges, snapshot metadata, immutable review results and retryable cleanup |
| Pure analysis | `server/src/analysis` | TypeScript AST parsing, path resolution, diff, deterministic reverse traversal, scoring and test ranking |
| Provider and demo | `server/src/github`, `fixtures` | Immutable GitHub revisions or original text fixtures enter the same indexing path |
| Verification | `server/tests`, `tests`, `.github/workflows` | Unit, database, browser and process-restart checks |

```mermaid
flowchart LR
  Browser[React workspace] --> API[Express API]
  API --> Services[Workspace service]
  Services --> Provider[GitHub or demo revisions]
  Services --> Engine[AST / diff / impact]
  Services <--> DB[(MongoDB)]
```

An edge A → B means A imports B. When B changes, reverse breadth-first traversal discovers its importers. Traversal starts at every change and includes dependencies from both revisions so deleted modules retain baseline evidence. A predecessor per affected path reconstructs one shortest chain. The test view ranks existing target files using graph and filename evidence. Imported source and tests are treated as text.

Review priority uses `heuristic-v1`. The rounded score combines dependency reach (35%), source-line volume (25%), critical paths (20%), and the test recommendation gap (20%). Syntax diagnostics can suppress scoring. See the complete [algorithm and storage design](docs/ARCHITECTURE.md).

## Verification and handoff

```sh
npm ci
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run build
npx playwright install chromium
npm run test:e2e
node tests/verify-runtime.mjs
node tests/verify-traversal.mjs
```

Integration, browser and restart tests use a running MongoDB instance on loopback with generated test database names. Set `TEST_MONGODB_URI` to another dedicated test server if needed. Playwright can use installed Microsoft Edge with `PLAYWRIGHT_CHANNEL=msedge`. Run `node tests/verify-runtime.mjs --github --pr-ui` to exercise public refs and the browser PR flow against GitHub, or `--pr` for the PR API alone.

The verified run passed 36 unit tests, 8 real MongoDB integration tests and 21 browser tests. Lint, typecheck, production build, live public import and restart persistence also passed. See [executed tests and debugging notes](docs/TESTING.md), [API examples](docs/API.md), [security controls](docs/SECURITY.md), [known limitations](docs/LIMITATIONS.md), [architecture decisions](docs/DECISIONS.md), [assessment checklist](docs/ASSESSMENT_CHECKLIST.md), [implementation status](docs/IMPLEMENTATION_STATUS.md), and the [interview walkthrough](docs/WALKTHROUGH.md).

## AI development experience

I used [Frigga Code0 for VS Code](https://marketplace.visualstudio.com/items?itemName=frigga.code0) to locate code with its local indexer, review the [Git history](docs/TESTING.md#codezero-git-tree-in-vs-code) and discuss four testing questions in CodeZero Chat. The interactive reviews used free models through OpenRouter. I supplied short examples from the public project and checked the answers against the implementation. Codex assisted with implementation, tests and documentation.

**[View all four chat screenshots and verification notes](docs/CODE0.md)**

| Development task | How Code0 helped | What I verified |
|---|---|---|
| [PR picker pagination](docs/CODE0.md#1-pull-request-pagination) | Identified how filtering an entire page could hide later public PRs. A follow-up corrected the assumed response shape. | Added a [two-page regression test](server/tests/unit/catalog.test.ts). Page one can have no visible items and still offer Next. Page two returns PR #21. |
| [Dependency traversal](docs/CODE0.md#2-dependency-traversal) | Predicted the winning seed and distance when two changes reach a file through a cycle. | The [engine test](server/tests/unit/engine.test.ts) confirms the tie-break. A separate [Floyd–Warshall check](tests/verify-traversal.mjs) passed all 3,584 small graph and seed combinations. |
| [MongoDB deletion](docs/CODE0.md#3-mongodb-deletion) | Suggested testing report deletion separately from deleting an entire repository. | [Database tests](server/tests/integration/workspace.test.ts) confirm one report can be removed while preserving 3 snapshots, 30 files and 24 dependencies. Repository deletion clears all five collections in the isolated fixture. |
| [GitHub sign-in](docs/CODE0.md#4-github-sign-in) | Reviewed the origin and redirect settings after the public domain changed. | Checked the response codes against [hosted tests](server/tests/integration/hosted.test.ts). The callback uses HTTP 303. I rejected the suggested 302/200 expectation. |

[![CodeZero Chat discussion of filtered PR pages and the corrected test assertions](docs/images/code0-pagination.png)](docs/CODE0.md#1-pull-request-pagination)

[Local indexing evidence](docs/TESTING.md#local-code0-review-evidence) · [GitHub Actions](https://github.com/dharshan-02/TracePilot/actions/workflows/ci.yml)
