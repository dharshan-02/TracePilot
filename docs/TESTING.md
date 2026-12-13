[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [GitHub Actions](https://github.com/dharshan-02/TracePilot/actions/workflows/ci.yml)

# Testing and debugging

[Run locally](#reproduction) · [Live checks](#live-checks) · [Coverage](#coverage) · [Fixes](#debugging-evidence) · [Code0 evidence](#ai-tools)

## Verification record

**13 December 2026** · The full suite passed after the [dependency indexing and recovery fixes](#debugging-evidence). It includes the [PR pagination regression](CODE0.md#1-pull-request-pagination).

| Suite | Passed | What it verifies |
| --- | ---: | --- |
| [Unit](../server/tests/unit) | 39 | Indexing, alias resolution, impact, scoring and GitHub response handling |
| [Integration](../server/tests/integration) | 9 | Express routes, MongoDB writes, ownership, auth and cleanup |
| [Browser](../tests/e2e) | 24 | Eight workflows at 1440 × 900, 768 × 1024 and 360 × 800 |
| **Total** | **72** | **Automated test cases** |

Lint, type checking, the production build, restart persistence and the independent graph check passed separately. At verification time `npm audit --omit=dev` reported no known production dependency vulnerabilities. See the [workflow](../.github/workflows/ci.yml) for checks run on each push and pull request.

## Reproduction

Follow [local setup](../README.md#run-locally) through `npm ci`. Use a test MongoDB service on loopback or set `TEST_MONGODB_URI` for a dedicated test server. The suites generate database names and clean up their own namespaces. Reserve ports 4197 and 4199 for browser tests and 4198 for the restart check.

```sh
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run build
node tests/verify-runtime.mjs
npx playwright install chromium
npm run test:e2e
```

On Windows with Edge installed, you can skip the Chromium download and set `$env:PLAYWRIGHT_CHANNEL='msedge'` in PowerShell before running the browser suite. Set `TRACEPILOT_SCREENSHOTS=1` to capture layouts in `output/playwright`.

The [restart probe](../tests/verify-runtime.mjs) saves a report, stops Express, starts a new process and compares the entire retrieved result with the original. The hosted browser tests use a loopback listener that supplies the proxy protocol header. The OAuth integration test controls the provider exchange and exercises Express redirects, state rejection, session rotation, cookies and MongoDB. Real GitHub consent requires a separate browser check.

### Additional local checks

```sh
node tests/verify-traversal.mjs
npm audit --omit=dev
```

## Live checks

These optional commands use external services and stay outside CI. The GitHub checks require available API quota. The hosted check creates two temporary guest sessions on the public demo.

| Command | Verification |
| --- | --- |
| `node tests/verify-runtime.mjs --github` | Import two public tags into a disposable local database. An anonymous run hit `GITHUB_LIMIT`. A server-authenticated retry compared is-stream v3.0.0 and v4.0.0 and found three changed files. |
| `node tests/verify-runtime.mjs --pr-ui --github` | Browse public repositories and branches, select [is-stream #17](https://github.com/sindresorhus/is-stream/pull/17), save a review and reload it. The recorded merge base `23a6c15f8386` and head `ed0d210a79d0` yielded one change and two candidate tests. |
| `node tests/verify-hosted.mjs` | Check public health, authentication boundaries, guest indexing, exports and saved results. The script deletes its own sample repository and signs out. |

On 12 December 2026 the published demo reopened a saved session-expiry report in Brave. A separate Atlas check confirmed the sample stored three snapshots, 30 file records, 24 edges and one analysis. These checks cover specific runs. Live quota, availability and upstream repository contents can change.

## Independent traversal check

After `npm run build`, run `node tests/verify-traversal.mjs`. This [standalone check](../tests/verify-traversal.mjs) passed for all 512 directed graphs on three files, including self-imports, with each of the seven nonempty sets of changes. It uses Floyd–Warshall on the original imports as an independent reference for the reverse breadth-first search. For each of the 3,584 cases it checks reachability, shortest distance, a valid nearest seed and each predecessor step. It also compares results with reversed and duplicated seeds. This check is separate from the unit test count.

## Coverage

- **Aliases.** JSONC, exact and wildcard priority, ordered alternatives, inheritance, invalid configurations, traversal boundaries, zero-line remaps and persisted catalog evidence.
- **Access and downloads.** Sign-in, sidebar logout, guest restart, focus restoration, reduced motion, owner isolation, invalid export formats, PDF signatures, Markdown text and downloaded JSON equality.
- **Engine.** Both checkout scenarios have exact path/count expectations. Cases cover imports/re-exports, TSX, literal loads, extension and index lookup, JS→TS fallback, path escapes, syntax diagnostics, unresolved relative imports, duplicate/evidence bounds, hashes, line changes, oversized diff, rename treatment, cycles, shortest paths, multiple seeds, union provenance, deletion, excluded tests, weak naming evidence, empty results, score weights and maximum bound.
- **Provider.** Mocked HTTP responses exercise canonical slug checks, encoded refs, fixed host, redirect policy, truncated trees, private visibility, symlinks, response/file/repository limits, malformed blobs, bad refs, rate limiting, timeout and sanitized errors. Live import is an additional opt-in check.
- **HTTP and persistence.** Idempotent demo seed, actual child counts, graph projection, source line evidence, pagination, same-repository snapshot checks, report creation, on-demand diff, history lookup, disconnect/readiness/reconnect, invalid input, missing records, malformed/large bodies, local-origin rules, unique constraints, cascade cleanup, failed import retry and overlapping writes.
- **Browser.** Empty overview, demo seed, graph-node click, path search, source inspector, graph list, session comparison, weighted review band, diff, impact path and test evidence, refresh/history retrieval, cancel and confirm deletion. The second scenario checks price formatting and its catalog test. The recovery test deliberately aborts list requests, then restores the real API and retries. The main workflow asserts zero browser console or page errors and checks page width.
- **Visual inspection.** Captured and inspected actual browser renders at 1440, 768 and 360 px widths. The sidebar collapses, metric cards reflow and the primary actions remain accessible. The current README images come from the hosted-mode Playwright tests backed by a disposable local MongoDB database.

## Debugging evidence

| Problem | Diagnosis and correction |
| --- | --- |
| A TSX component was missing from a review or linked to compiled output | An explicit `.jsx` import could miss its `.tsx` source. [Parser tests](../server/tests/unit/engine.test.ts) cover competing source, emitted and directory paths. The [database test](../server/tests/integration/workspace.test.ts) verifies that alias evidence and test recommendations survive a reload. |
| Pasting a repository URL with surrounding spaces failed validation | The branch picker trimmed the URL but the import form checked the raw value. Both now normalize it. [Browser tests](../tests/e2e/workspace.spec.ts) also check blank and equivalent revision names while retaining the original input for editing. |
| A TypeScript import assignment silently lost a dependency | The parser represents `import x = require("./dep")` as a separate syntax node. The [indexer](../server/src/analysis/indexer.ts) now follows its external module reference while ignoring namespace aliases. |
| A lazy import stopped contributing an edge when options were added | Literal `import("./dep", {})` now records the same dependency as the single-argument form. The [MongoDB regression](../server/tests/integration/workspace.test.ts) combines both import forms with a path alias, reloads the report and checks the two-hop test recommendation. |
| The library appeared empty after a committed write lost its response | The [browser regression](../tests/e2e/workspace.spec.ts) lets Express save the sample, then drops the response. Workspace lists now refresh on error without reissuing the write. The repository appears without a page reload. |
| An empty PR page could hide later results | Public-head filtering removed every row. The regression checks that a full upstream page still offers the next page. |
| A root-level test was missing in a live review | The filename classifier missed `test.js`. Added cases for root test scripts and TypeScript type tests. |
| Two imports could exceed a hosted quota | A per-repository lock allowed concurrent writes to the same account. Hosted writes now serialize by owner. The regression also checks another owner can proceed. |
| PDF headings drifted across sections | The renderer inherited the previous cursor position. Resetting the horizontal coordinate for each section fixed the layout. |

### Other fixes

1. The initial dependency audit flagged the MongoDB driver used by the first Mongoose major version. Updating to Mongoose 9 and fixing schema/type inference yielded a clean production audit and passing TypeScript compilation.
2. An early E2E assertion matched a test filename in both the inspector and the recommendation list. Scoping the assertion to the evidence rows made it verify the intended UI. Added isolated API cleanup after every browser test so a failed flow cannot contaminate the next case.
3. Playwright's network trace recorded GET 404s on the repository and its snapshots immediately after confirmed deletion. Invalidating every active query refetched the detail while the old view was still mounted. The deletion path now marks details stale and refreshes active collection queries. The main workflow passed on both viewports with the console assertion enabled.
4. Split graph-heavy routes into lazy bundles after the first production build emitted a large initial-chunk warning. The final production build loaded graph code separately.

## AI tools

Codex implemented and tested the project. During development the installed Frigga Code0 2.3.0 extension was activated in a VS Code extension host with `server/src/analysis/impact.ts` open. The host ran Code0's `code0.toggleInlineBlame` and `codezero.tool.tracing` (Functions) commands and confirmed that both returned with the extension active. This records extension use. The subsequent [interactive reviews](CODE0.md) used the signed-in VS Code workspace. [Code0 Marketplace listing](https://marketplace.visualstudio.com/items?itemName=frigga.code0)

### CodeZero Git Tree in VS Code

[![CodeZero Git Tree in VS Code showing TracePilot’s main and origin/main at the same commit alongside the review branches](images/code0-git-tree.png)](images/code0-git-tree.png)

CodeZero initially showed an empty Git history even though Git recognized the checkout. The VS Code extension host had inherited a count of process-specific Git settings without all the matching values. Reopening just the project with a clean Git environment restored the tree. No repository initialization, history rewrite or global Git configuration change was needed.

At capture time, both `main` and `origin/main` pointed to [6fc9d32](https://github.com/dharshan-02/TracePilot/commit/6fc9d32d26720b61f67c2dfa7ae0a0ac2a3fafa6). I verified both references with `git rev-parse` and checked the merge history with `git log --first-parent`. The graph shows the review branches alongside their squash commits on `main`.

### Local Code0 review evidence

During code review, the VS Code host ran Code0 commands on the cycle guard in `impact.ts`, the origin check in `app.ts` and the cleanup code in `workspace.ts`. The isolated host was signed out of CodeZero's organization service. For the substantive review, I ran the installed extension's local indexer (`frigga.code0` 2.3.2, `dist/indexer.js`) directly against [commit c55ce70](https://github.com/dharshan-02/TracePilot/tree/c55ce70ed8a66f57ba512a0d690f6581e80e72c4). This produced a local catalog of 80 parsed files, 204 symbols and 270 import edges, with 142 resolved and 128 external edges. These numbers describe Code0's view of TracePilot's own source. They are separate from TracePilot's checkout demo metrics.

| Question | Code0 catalog evidence | What was checked independently |
|---|---|---|
| Can two changed files lead to different explanations depending on input order? | The import edges led from [report.ts](../server/src/analysis/report.ts) to [impact.ts](../server/src/analysis/impact.ts) and its engine tests. The symbols located `reverseGraph` and `traverse`. | Read the sorted queue and visited map. In [engine.test.ts](../server/tests/unit/engine.test.ts), compared the full traversal for seeds b, a against a, b, a. The cycle terminates and d stays two edges from a via c. |
| Why did the changed Vercel domain break login? | The catalog matched the call in [Access.tsx](../client/src/components/Access.tsx) to POST /auth/github and GET /auth/github/callback in [github.ts](../server/src/auth/github.ts). | Verified the /api/v1 prefix and exact origin check in [app.ts](../server/src/app.ts). The published origin returned 200 for the sign-in start and the former origin returned 403. [Hosted tests](../server/tests/integration/hosted.test.ts) now check the outbound redirect and reject a mismatched origin before contacting GitHub. |
| What survives when a user deletes one report? | The catalog located `clearChildren` and `deleteRepository` in [workspace.ts](../server/src/db/workspace.ts). It inferred `analysises` for the Analysis model. | The actual Mongoose value of `Analysis.collection.name` is `analyses`. [Database tests](../server/tests/integration/workspace.test.ts) check the stored report against the API and verify report-only deletion retains the indexed data. Deleting the whole repository leaves all five workspace collections empty in the isolated test database. |
| Which picker paths require separate checks? | [actions.tsx](../client/src/components/actions.tsx) imports [GitHubPicker.tsx](../client/src/components/GitHubPicker.tsx). The index identified `RepositoryPicker`, `PullPicker`, `BranchPicker` and the server-side `catalogRouter`. | Reviewed [catalog tests](../server/tests/unit/catalog.test.ts) for public field filtering, unsupported branches and inaccessible pull requests. The live import walkthrough is recorded above. |

The index served as a navigation aid. Dynamic route construction and inferred collection names require source and runtime checks. The local catalog stays outside the repository. The [later conversations](CODE0.md) used short public examples in the chat.
