# Verification record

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

## Coverage

- **Engine.** Both checkout scenarios have exact path/count expectations. Cases cover imports/re-exports, TSX, literal loads, extension and index lookup, JS→TS fallback, path escapes, syntax diagnostics, unresolved relative imports, duplicate/evidence bounds, hashes, line changes, oversized diff, rename treatment, cycles, shortest paths, multiple seeds, union provenance, deletion, excluded tests, weak naming evidence, empty results, score weights and maximum bound.
- **Provider.** Mocked HTTP responses exercise canonical slug checks, encoded refs, fixed host, redirect policy, truncated trees, private visibility, symlinks, response/file/repository limits, malformed blobs, bad refs, rate limiting, timeout and sanitized errors. Live import is an additional opt-in check.
- **HTTP and persistence.** Idempotent demo seed, actual child counts, graph projection, source line evidence, pagination, same-repository snapshot checks, report creation, on-demand diff, history lookup, disconnect/readiness/reconnect, invalid input, missing records, malformed/large bodies, local-origin rules, unique constraints, cascade cleanup, failed import retry and overlapping writes.
- **Browser.** Empty overview, demo seed, graph-node click, path search, source inspector, graph list, session comparison, weighted review band, diff, impact path and test evidence, refresh/history retrieval, cancel and confirm deletion. The second scenario checks price formatting and its catalog test. The recovery test deliberately aborts list requests, then restores the real API and retries. The main workflow asserts zero browser console or page errors and checks page width.
- **Visual inspection.** Captured and inspected actual browser renders at 1440, 768 and 360 px widths. The sidebar collapses, metric cards reflow and the primary actions remain accessible. The README images were captured from the running Atlas-backed application.

## Debugging evidence

1. The initial dependency audit flagged the MongoDB driver used by the first Mongoose major version. Updating to Mongoose 9 and fixing schema/type inference yielded a clean production audit and passing TypeScript compilation.
2. An early E2E assertion matched a test filename in both the inspector and the recommendation list. Scoping the assertion to the evidence rows made it verify the intended UI. Added isolated API cleanup after every browser test so a failed flow cannot contaminate the next case.
3. Playwright's network trace recorded GET 404s on the repository and its snapshots immediately after confirmed deletion. Invalidating every active query refetched the detail while the old view was still mounted. The deletion path now marks details stale and refreshes active collection queries. The main workflow passed on both viewports with the console assertion enabled.
4. Split graph-heavy routes into lazy bundles after the first production build emitted a large initial-chunk warning. The final production build loaded graph code separately.

## AI tools

Codex implemented and tested the project. During development the installed Frigga Code0 2.3.0 extension was activated in a VS Code extension host with `server/src/analysis/impact.ts` open. The host ran Code0's `code0.toggleInlineBlame` and `codezero.tool.tracing` (Functions) commands and confirmed that both returned with the extension active. This records extension use. Code generation and test results in this handoff are attributed to Codex and the executed test tools. No Code0 chat transcript or organization-wide analysis is claimed. [Code0 Marketplace listing](https://marketplace.visualstudio.com/items?itemName=frigga.code0)
