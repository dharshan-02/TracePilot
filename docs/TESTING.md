# Verification record

## Interactive Code0 review · 13 December 2026

The new PR pagination regression passed. The full suite passed 36 unit, 8 integration and 21 browser tests across three viewport sizes. Lint, type checking, production build, process restart, the separate graph check and the production dependency audit passed. See [CodeZero Chat screenshots and corrections](CODE0.md).

## GitHub discovery and onboarding · 12 December 2026

Passed 35 unit, 8 integration and 21 browser tests on Windows, using real MongoDB and Edge. The browser suite covers seven workflows on desktop, tablet and mobile, including the guided review and sign-in. Automated OAuth tests use a controlled provider for the exchange and identity lookup. They exercise actual Express redirects, cookies, state rejection, session rotation, MongoDB persistence and sign-out. Live provider consent requires a separate check.

The opt-in runtime check with `--pr-ui --github` browsed repositories by owner, selected branches for TracePilot, searched by name and selected [is-stream #17](https://github.com/sindresorhus/is-stream/pull/17) from closed pull requests. The saved analysis returned one change and two candidate tests. Lint, type checking, build, restart persistence and the production dependency audit also passed.

## Previous clean build and submission checks · 12 December 2026

Exported the Git index to a new directory with no private environment file. On Windows with Node 26.14.0, npm 11.21.3, real loopback MongoDB and Microsoft Edge, ran the following.

| Command | Result |
|---|---|
| `npm ci`, `npm run lint`, `npm run typecheck` | All passed. npm printed an advisory about a future install-script policy for esbuild. |
| `npm run test:unit` | 32 passed, zero failures or skips |
| `npm run test:integration` | 7 passed, zero failures or skips |
| `npm run build` | Both workspaces compiled and Vite generated the SPA |
| `npm run test:e2e` with `PLAYWRIGHT_CHANNEL=msedge` | All 15 passed. Five workflows ran at 1440 × 900, 768 × 1024 and 360 × 800. |
| `node tests/verify-runtime.mjs` | Exact saved result retrieved after stopping and starting Express |
| `npm audit --omit=dev` | No known production dependency vulnerabilities reported |

The separate live provider check, `node tests/verify-runtime.mjs --github`, returned `GITHUB_LIMIT` on the anonymous attempt. A retry using server-side authentication in the test process succeeded with three changed files between the two is-stream tags documented below. The deployed demo uses no GitHub requests. Live GitHub import on Render depends on its own upstream allowance.

- [x] Compared the downloaded JSON with the saved report API response. Swapped revisions and restored the pair. Checked search recovery and an empty graph search.
- [x] Used actual MongoDB accounts and guest sessions in isolated browser tests. The test-only loopback listener supplies the proxy protocol header. The production cookie flags are unchanged. The hosted checks use port 4199 in addition to 4197 for local mode.
- [x] Captured and reviewed the entry, comparison and saved analysis layouts. The narrow report now starts with a list and retains the graph toggle. Set `TRACEPILOT_SCREENSHOTS=1` during browser tests to reproduce the captures in `output/playwright`.
- [x] Replaced the guest import form with account guidance. Verified that guest access omits the action and authenticated users can open the import workflow.
- [x] Closed the per-repository lock gap in quota checks with per-owner serialization for hosted writes. A regression test covers overlapping imports for one account and independent work for another.

### Pull request and export checks

- `node tests/verify-runtime.mjs --pr-ui --github` exercises GitHub over the network and stores results in a disposable MongoDB database. The browser submitted [is-stream #17](https://github.com/sindresorhus/is-stream/pull/17), reloaded the saved report, and checked the direct test recommendation. For merge base `23a6c15f8386` and head `ed0d210a79d0`, the review found one changed source, zero production dependents and two test candidates. The first run exposed a root-level test.js misclassification. A regression case now checks root test scripts and TypeScript type tests.
- Alias cases cover JSONC, exact and wildcard priority, ordered alternatives, inherited options, invalid configurations, package names, traversal boundaries and zero-line remaps. Integration tests read the catalog alias evidence back from MongoDB.
- Hosted browser tests check sidebar logout, mobile drawer dismissal with keyboard focus restoration, desktop collapse, session expiry display, guest exit cancellation, a clean guest restart and the persistent reduced-motion setting.
- The browser suite reads downloaded PDF signatures, Markdown text and JSON data. API tests cover attachment headers, invalid formats and cross-workspace denial. Rendering a sample PDF exposed an inherited cursor position that displaced later headings. Resetting the horizontal coordinate on every section corrected the layout.
- `node tests/verify-hosted.mjs` creates two temporary guests, checks the deployed demo’s resolved alias counts, exports and session boundaries, deletes its repository and logs out.

## Original baseline

Local checks were executed on 11 December 2026 with Windows, Node 26.14.0, npm 11.21.3, MongoDB Community 8.2.6, MongoDB Atlas, Playwright 1.66.0 and installed Microsoft Edge. The backend and client compile under TypeScript 5.9.3. Test databases use unique generated names on the local MongoDB service. No production data is cleared by these suites.

| Check | Actual outcome |
|---|---|
| `npm ci` | Installed the final locked dependency tree. npm reported 0 known vulnerabilities. |
| `npm run lint` | Passed with ESLint 10 |
| `npm run typecheck` | Passed for both TypeScript workspaces |
| `npm run test:unit` | 24 passed, 0 failed, 0 skipped |
| `npm run test:integration` | 4 passed, 0 failed, 0 skipped against real MongoDB |
| `npm run build` | Server compiled and Vite generated the production SPA with lazy-loaded graph and analysis code |
| `npm run test:e2e` with PLAYWRIGHT_CHANNEL=msedge | 6 passed, 0 failed. Three workflows ran at both 1440 × 900 and 360 × 800. |
| `node tests/verify-runtime.mjs` | Created a report, terminated the Express process, started a new process and verified the full result against the original JSON |
| `node tests/verify-runtime.mjs --github` | Imported two public revisions from GitHub, indexed them and persisted a real comparison in a disposable database |
| `npm audit --omit=dev` | 0 known production dependency vulnerabilities at the time of verification |
| Atlas demonstration | Authenticated, pinged, loaded demo via browser, saved report, restarted the application, reopened the same report ID, and counted 3 snapshots, 30 file records, 24 dependency records and 1 saved analysis for the demo repository |

The live import compared `sindresorhus/is-stream` at `6913e344ab2dd63041bb7c03095876ce5a7e0a8b` and `29ddffc78580fea909e06b3fc2a0b2d3ba56da85`. It produced 3 changed files, 0 unchanged direct/indirect production dependents and 0 recommended tests under the implemented resolution rules. The optional probe removed its generated database afterwards.

## Clean project verification

On 12 December 2026, exported the staged Git tree into a fresh temporary directory, verified it contained no private .env, ran npm ci and the production build, then executed the process-restart probe against real local MongoDB. All steps passed. The separately running Atlas-backed application reopened the original session-expiry report after the overnight restart.

## Hosted verification on 12 December 2026

The expanded integration suite passed all six cases, including account authentication, session rotation, origin rejection, guest expiry fields and owner isolation. The 24 unit tests and six desktop/mobile browser tests also passed. [GitHub Actions for the deployed configuration](https://github.com/dharshan-02/TracePilot/actions/runs/48929746017) reproduced the checks with MongoDB 8 and Chromium.

In Brave, opened the public Vercel address, started a guest workspace, ran the session-expiry analysis and reloaded its saved report. It showed one changed file, one direct dependent, two indirect dependents and two existing tests. Signed out to return to the demo entry screen.

Run `node tests/verify-hosted.mjs` manually to check the deployed app. It passed against production with two new guest sessions. It checks health, the public page, cookie flags, unauthenticated and cross-origin rejection, snapshot indexing, graph retrieval, persisted report equality, cross-session isolation, guest import restrictions, cleanup and logout. It deletes only its own sample repository. The script consumes live requests and stays outside CI.

## Reproduction

Start a test MongoDB service and run the commands in the [README](../README.md). Integration tests override the database name on every connection. The restart probe uses port 4198. Playwright starts the compiled Express server on port 4197 and refuses to reuse an existing server. Build before running either. E2E teardown removes the suite's generated namespace. The test service can be configured with `TEST_MONGODB_URI`.

For Windows with Edge installed, set `$env:PLAYWRIGHT_CHANNEL='msedge'` in PowerShell before `npm run test:e2e`. Otherwise install Playwright Chromium with `npx playwright install chromium`. The supplied GitHub Actions workflow uses Chromium and a MongoDB service container. Results for published commits appear in [GitHub Actions](https://github.com/dharshan-02/TracePilot/actions/workflows/ci.yml).

## Independent traversal check

After `npm run build`, run `node tests/verify-traversal.mjs`. This [standalone check](../tests/verify-traversal.mjs) passed for all 512 directed graphs on three files, including self-imports, with each of the seven nonempty sets of changes. It uses Floyd–Warshall on the original imports as an independent reference for the reverse breadth-first search. For each of the 3,584 cases it checks reachability, shortest distance, a valid nearest seed and each predecessor step. It also compares results with reversed and duplicated seeds. This check is separate from the unit test count.

## Coverage

- **Engine.** Both checkout scenarios have exact path/count expectations. Cases cover imports/re-exports, TSX, literal loads, extension and index lookup, JS→TS fallback, path escapes, syntax diagnostics, unresolved relative imports, duplicate/evidence bounds, hashes, line changes, oversized diff, rename treatment, cycles, shortest paths, multiple seeds, union provenance, deletion, excluded tests, weak naming evidence, empty results, score weights and maximum bound.
- **Provider.** Mocked HTTP responses exercise canonical slug checks, encoded refs, fixed host, redirect policy, truncated trees, private visibility, symlinks, response/file/repository limits, malformed blobs, bad refs, rate limiting, timeout and sanitized errors. Live import is an additional opt-in check.
- **HTTP and persistence.** Idempotent demo seed, actual child counts, graph projection, source line evidence, pagination, same-repository snapshot checks, report creation, on-demand diff, history lookup, disconnect/readiness/reconnect, invalid input, missing records, malformed/large bodies, local-origin rules, unique constraints, cascade cleanup, failed import retry and overlapping writes.
- **Browser.** Empty overview, demo seed, graph-node click, path search, source inspector, graph list, session comparison, weighted review band, diff, impact path and test evidence, refresh/history retrieval, cancel and confirm deletion. The second scenario checks price formatting and its catalog test. The recovery test deliberately aborts list requests, then restores the real API and retries. The main workflow asserts zero browser console or page errors and checks page width.
- **Visual inspection.** Captured and inspected actual browser renders at 1440, 768 and 360 px widths. The sidebar collapses, metric cards reflow and the primary actions remain accessible. The current README images come from the hosted-mode Playwright tests backed by a disposable local MongoDB database.

## Debugging evidence

1. The initial dependency audit flagged the MongoDB driver used by the first Mongoose major version. Updating to Mongoose 9 and fixing schema/type inference yielded a clean production audit and passing TypeScript compilation.
2. An early E2E assertion matched a test filename in both the inspector and the recommendation list. Scoping the assertion to the evidence rows made it verify the intended UI. Added isolated API cleanup after every browser test so a failed flow cannot contaminate the next case.
3. Playwright's network trace recorded GET 404s on the repository and its snapshots immediately after confirmed deletion. Invalidating every active query refetched the detail while the old view was still mounted. The deletion path now marks details stale and refreshes active collection queries. The main workflow passed on both viewports with the console assertion enabled.
4. Split graph-heavy routes into lazy bundles after the first production build emitted a large initial-chunk warning. The final production build loaded graph code separately.

## AI tools

Codex implemented and tested the project. During development the installed Frigga Code0 2.3.0 extension was activated in a VS Code extension host with `server/src/analysis/impact.ts` open. The host ran Code0's `code0.toggleInlineBlame` and `codezero.tool.tracing` (Functions) commands and confirmed that both returned with the extension active. This records extension use. Code generation and test results in this handoff are attributed to Codex and the executed test tools. The subsequent [interactive reviews](CODE0.md) used the signed-in VS Code workspace. [Code0 Marketplace listing](https://marketplace.visualstudio.com/items?itemName=frigga.code0)

### CodeZero Git Tree in VS Code

[![CodeZero showing TracePilot's main branch, review branches and commits in VS Code](images/code0-git-tree.jpg)](images/code0-git-tree.jpg)

CodeZero initially showed an empty Git history even though Git recognized the checkout. The VS Code extension host had inherited a count of process-specific Git settings without all the matching values. Reopening just the project with a clean Git environment restored the tree. No repository initialization, history rewrite or global Git configuration change was needed.

The screenshot shows [5380ff5](https://github.com/dharshan-02/TracePilot/commit/5380ff51bf6ef7d07f53caefcc4b49c27e969d1d) at the tip of both `main` and `origin/main` at review time. I checked this against `git rev-parse HEAD` and `git log --first-parent`. The tree distinguishes the review commits from the squash merges that reached production.

### Local Code0 review evidence

During submission review, the VS Code host ran Code0 commands on the cycle guard in `impact.ts`, the origin check in `app.ts` and the cleanup code in `workspace.ts`. The isolated host was signed out of CodeZero's organization service. For the substantive review, I ran the installed extension's local indexer (`frigga.code0` 2.3.2, `dist/indexer.js`) directly against [commit c55ce70](https://github.com/dharshan-02/TracePilot/tree/c55ce70ed8a66f57ba512a0d690f6581e80e72c4). This produced a local catalog of 80 parsed files, 204 symbols and 270 import edges, with 142 resolved and 128 external edges. These numbers describe Code0's view of TracePilot's own source. They are separate from TracePilot's checkout demo metrics.

| Question | Code0 catalog evidence | What was checked independently |
|---|---|---|
| Can two changed files lead to different explanations depending on input order? | The import edges led from [report.ts](../server/src/analysis/report.ts) to [impact.ts](../server/src/analysis/impact.ts) and its engine tests. The symbols located `reverseGraph` and `traverse`. | Read the sorted queue and visited map. In [engine.test.ts](../server/tests/unit/engine.test.ts), compared the full traversal for seeds b, a against a, b, a. The cycle terminates and d stays two edges from a via c. |
| Why did the changed Vercel domain break login? | The catalog matched the call in [Access.tsx](../client/src/components/Access.tsx) to POST /auth/github and GET /auth/github/callback in [github.ts](../server/src/auth/github.ts). | Verified the /api/v1 prefix and exact origin check in [app.ts](../server/src/app.ts). The published origin returned 200 for the sign-in start and the former origin returned 403. [Hosted tests](../server/tests/integration/hosted.test.ts) now check the outbound redirect and reject a mismatched origin before contacting GitHub. |
| What survives when a user deletes one report? | The catalog located `clearChildren` and `deleteRepository` in [workspace.ts](../server/src/db/workspace.ts). It inferred `analysises` for the Analysis model. | The actual Mongoose value of `Analysis.collection.name` is `analyses`. [Database tests](../server/tests/integration/workspace.test.ts) check the stored report against the API and verify report-only deletion retains the indexed data. Deleting the whole repository leaves all five workspace collections empty in the isolated test database. |
| Which picker paths require separate checks? | [actions.tsx](../client/src/components/actions.tsx) imports [GitHubPicker.tsx](../client/src/components/GitHubPicker.tsx). The index identified `RepositoryPicker`, `PullPicker`, `BranchPicker` and the server-side `catalogRouter`. | Reviewed [catalog tests](../server/tests/unit/catalog.test.ts) for public field filtering, unsupported branches and inaccessible pull requests. The live import walkthrough is recorded above. |

The index served as a navigation aid. Dynamic route construction and inferred collection names require source and runtime checks. The local catalog is excluded from the submission. The [later conversations](CODE0.md) used short public examples in the chat.
