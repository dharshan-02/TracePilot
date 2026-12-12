# TracePilot — Codex Master Build Prompt

**Document type:** Product requirements + software architecture + implementation instructions + assessment acceptance criteria  
**Target:** Frigga Cloud Private Limited — Software Developer Intern technical assessment  
**Project:** TracePilot — Engineering Change Intelligence  
**Tagline:** Understand the impact before you ship.  
**Document status:** Proposed specification, not a claim of completed implementation  
**Implementation target:** A small, functional, demonstrable MERN application with one technically meaningful differentiator.

---

## 0. Instructions to Codex (read the entire document first)

Act as a senior full-stack engineer, product designer, security-minded architect, and QA engineer. Build the actual working application described below in the current workspace. Do not return only a plan, wireframe, scaffolding, or code snippets. Implement, run, debug, and document the project as far as the environment permits.

The application is for an internship technical assessment. Prioritize correctness, clarity, genuine MongoDB persistence, a complete end-to-end workflow, maintainable source code, and thoughtful UI over feature count. The student must be able to understand and explain every major architectural and algorithmic decision.

Before editing:

1. Inspect the current repository, existing files, Git status, package manager, runtime versions, and existing project instructions (including any AGENTS.md). Preserve unrelated work. If the workspace is empty, initialize the proposed structure.
2. Create a short implementation plan and a `docs/ASSESSMENT_CHECKLIST.md` that maps the employer's requirements to actual deliverables and verification steps. Continue implementing in the same task; do not stop at planning.
3. Choose compatible stable dependency versions, verify APIs against official documentation when needed, record supported Node version, and commit a lockfile to the working tree. Use npm unless the repository already uses a different package manager.
4. Execute work in vertical slices, run relevant checks after each slice, and fix failures before expanding scope. Prefer simple architecture over needless abstractions.
5. Do not invent functionality, metrics, test results, deployment URLs, screenshots, or credentials. Do not pretend hard-coded UI data or browser storage is MongoDB integration. Seed data must be clearly labeled as demo data and use the real API/database path.
6. Do not expose secrets, access unrelated private repositories, execute code imported from GitHub, or run destructive commands on the user's existing data. Do not publish, deploy, push commits, or create external accounts without the user's authorization. Use environment variables and local development configuration.
7. If tools, network, GitHub credentials, or MongoDB are unavailable, implement the correct integration, run the checks that are possible, and explicitly report what remains unverified and the exact steps needed. Never silently substitute an in-memory production database.
8. Keep a living `docs/IMPLEMENTATION_STATUS.md` with completed work, remaining tasks, verification commands and results, and decisions or blockers. When context becomes limited, preserve a useful handoff there.
9. Write original, readable code. Avoid unused dependencies, giant components, meaningless abstractions, placeholder actions, and generic AI-generated filler. Explain non-obvious logic, especially graph traversal and GitHub import limitations. Follow the assessment's actual rules on AI assistance if supplied; do not claim unaided authorship.
10. When finished, provide a concise report listing implemented functionality, files changed, run instructions, real test results, known limitations, and any remaining work. Do not mark the assessment ready if its required workflow does not work.

## 1. Employer requirements — mandatory, not optional

The following is the technical task supplied by the employer. Treat it as the source of truth over any proposed enhancement in this document.

> Please build a small, functional application of your choice using the MERN stack.
>
> Your application should demonstrate your ability to develop a full-stack solution, structure an application, implement functionality and manage data.
>
> **Required technology stack:** MongoDB, Express.js, React.js, Node.js.
>
> You are free to choose your project idea. We are more interested in how you approach the problem, structure the application, write code and use modern development tools.
>
> **1. Application Development**
> - Identify a practical problem your application will solve.
> - Define the core features and user workflows.
> - Build a functional frontend using React.js.
> - Develop backend APIs using Node.js and Express.js.
> - Integrate MongoDB for data storage.
> - Implement appropriate validations and error handling.
> - Ensure that the application is functional and easy to use.
>
> **2. Code Quality**
> - Follow a structured and maintainable project architecture.
> - Write clean and readable code.
> - Follow appropriate coding conventions.
> - Implement proper API handling and database integration.
> - Ensure that the application handles common errors appropriately.
>
> **3. Testing & Debugging**
> - Test the major application workflows.
> - Identify and fix bugs.
> - Validate API responses and database operations.
> - Document any known limitations.

The placement invitation additionally emphasizes aptitude, practical abilities, problem-solving and technical potential. It describes a role-specific assignment followed by shortlisting, but does not specify a scoring rubric, a project submission format, or an assignment submission deadline in the text supplied. The placement registration deadline (12 December 2026 at 3 PM IST) is distinct from the assignment deadline. Do not infer that the project must be completed by the registration deadline. Follow any additional submission instructions the employer supplies later.

## 2. Product definition

### 2.1 Identity

- **Name:** TracePilot
- **Category:** Developer tooling / software engineering intelligence
- **Product statement:** A lightweight change-impact analysis workspace for JavaScript and TypeScript repositories. It maps internal module dependencies, evaluates proposed changes, highlights potentially affected files, recommends existing tests, and explains review priorities using reproducible evidence.
- **Target users:** Software developers, code reviewers, QA engineers, and small engineering teams.
- **One-line pitch:** TracePilot turns a Git change into an actionable, explainable impact report before a developer merges it.

### 2.2 Practical problem

A change to a shared authentication, validation, pricing, or utility module may affect many downstream modules. In unfamiliar repositories, manually tracing imports and deciding which tests to run is time-consuming. Ordinary Git diffs show what changed, not necessarily what depends on it.

TracePilot helps a developer inspect the change, see direct and transitive dependents, and prioritize verification. It is a static-analysis decision-support tool, not a guarantee of runtime behavior, security, test coverage, or deployment safety.

### 2.3 Success scenario

A reviewer opens a built-in sample repository, selects a predefined change to its authentication module, runs an analysis, sees the changed module and the direct/transitive dependents highlighted on a graph, reads an explainable risk breakdown, identifies relevant existing test files, and saves the analysis. After refreshing or restarting the server, the saved result is retrieved from MongoDB. The same workflow should work on a small supported public GitHub repository if network access permits.

### 2.4 Product principles

- Deterministic analysis first; AI is never needed for core functionality.
- Evidence before conclusions. Show file paths, import relationships, graph distance, reasons and limitations.
- Small scope, complete workflow. No feature exists just to make the navigation look impressive.
- Real data, real persistence, real error states, real tests.
- Fast first-run experience. The built-in sample must work without a GitHub token or paid API.
- Accessible, responsive, professional developer-tool UI.

## 3. Scope and priorities

| Priority | Capability | Definition of done |
|---|---|---|
| P0 | Demo repository | One-click seeded fixture with real snapshots, dependencies and predefined changes; all analysis goes through real backend code. |
| P0 | Repository management | Create/import a supported public GitHub repository, list and inspect repositories, delete safely with its associated data. |
| P0 | Source indexing | Parse supported JS/TS files, resolve supported local imports, store module metadata and dependency edges; report skipped/unresolved files. |
| P0 | Dependency explorer | Searchable, interactive directed graph; selected-file details; incoming/outgoing dependencies and path evidence. |
| P0 | Change comparison | Compare a baseline and target snapshot (demo revisions or GitHub refs); list added, modified, deleted and supported rename information; show textual diff where available. |
| P0 | Impact engine | Reverse dependency BFS over baseline/target graph union; classify direct and indirect potential impact; handle cycles and disconnected files. |
| P0 | Review risk | Deterministic heuristic with displayed factors, score and evidence; explicitly not a failure probability. |
| P0 | Test recommendations | Suggest existing tests based on graph and naming evidence; do not claim tests have been run. |
| P0 | History and persistence | Store repositories, snapshots and analyses in MongoDB; retrieve and delete analysis history. |
| P0 | Reliability and tests | Input validation, structured errors, loading/empty/error states, automated unit and DB/API integration tests. |
| P0 conditional | Access isolation | Authentication/ownership for any public writable deployment; local-only fallback is acceptable when clearly documented. |
| P1 | Polish | Dashboard charts, responsive refinements, report download, keyboard shortcuts, theme preference, E2E browser tests. |
| P2 | Optional future work | AI summaries, GitHub App/webhooks, multi-language parsing, cross-repository graphs, real test coverage, CI annotations, team collaboration. |

Do not implement P2 until P0 is verified. Do not add microservices, Kubernetes, a separate graph database, Redis, embeddings, a paid AI provider, a terminal emulator, or a full IDE for the assessment version. Do not make unsupported navigation links visible.

### Time-constrained fallback

If a deadline is short, implement demo snapshot comparison, graph indexing, BFS, risk, test recommendations and MongoDB history first. Then add live public GitHub import and authentication/deployment hardening. If live import is unfinished, explicitly describe it as unavailable and remove the action from the submission UI rather than fake success. A local functional MERN demo is better than a broken public showcase. Keep core analysis independent of live network availability.

## 4. User journeys and functional requirements

### Journey A — First run

1. Open application; see a concise product description and clear action to load the sample workspace or import a public repository.
2. For an authenticated deployment, sign in or create an account first. The sample belongs only to the current user's workspace; loading twice is idempotent or clearly offers a new copy.
3. Demo loads actual indexed fixtures with a baseline and at least two target revisions.
4. Dashboard shows derived repository counts, source file counts, latest analysis and recent history; before data exists, show a useful empty state.

### Journey B — Import and index

1. Enter a public GitHub `owner/repo` or canonical GitHub repository URL and baseline/target branches, tags or commit refs (defaults may be offered, but require two meaningful revisions for comparison).
2. Validate input, resolve refs to immutable commit SHAs, fetch supported text source safely, then index both revisions.
3. Report progress using truthful stages (e.g., resolving refs, fetching files, indexing, saving) or an indeterminate state if precise progress is unavailable.
4. Persist snapshots and metadata; report coverage, source files scanned, skipped files, parser failures and unresolved local imports.
5. On unsupported repo, rate limit, invalid ref, network failure or size limit, provide actionable feedback. Do not mark an incomplete import complete. Allow retry.

### Journey C — Explore dependencies

1. Select a snapshot/revision and search for a file by path.
2. View graph nodes and edges with semantic labels, arrow direction, zoom, pan, fit-to-view, selection and clear legend.
3. On node selection, reveal imports, importers, parse status, optional source excerpt and evidence links.
4. Filter to changed/impacted files or an ego network for large graphs. Provide a list alternative for accessibility and crowded graphs.

### Journey D — Analyze changes

1. Choose baseline and target revisions and run analysis. A clear sample scenario must be preselected in the demo.
2. Compare indexed snapshots, show change list and available line diff. Distinguish added/deleted/modified/rename treatment.
3. Highlight changed files, direct dependents, indirect dependents and unaffected files distinctly. Changed files are not counted again as impacted dependents.
4. Select an affected file to see the shortest known dependency path to a changed file, distance, and relation evidence.
5. Show risk factor breakdown, recommended existing tests and limitations. Store completed result as an immutable historical analysis.
6. Navigate to history and reload the saved analysis. Allow deletion with confirmation. Optional export is generated from real saved data.

### Journey E — Failure and recovery

- An invalid repository URL, bad ref, duplicate import, missing file, failed fetch, expired session, bad database ID or server failure is never a silent blank screen.
- Preserve form input after a recoverable error and let users retry. Prevent duplicate submissions while pending.
- Display explicit empty states for zero changed files, zero impact, no recommended tests and no history. These are valid outcomes, not failures.
- Confirm destructive actions, then update query caches and UI to reflect the actual server result.

## 5. Technical stack and architecture

### Required MERN foundation

| Layer | Decision |
|---|---|
| MongoDB | Actual persistent datastore; local Docker MongoDB or Atlas via `MONGODB_URI` |
| Express.js | Node REST API, middleware, validation, controllers, services |
| React.js | React + Vite SPA, React Router, TypeScript |
| Node.js | Server runtime for GitHub integration, indexing, diff and impact algorithms |

### Supporting libraries (choose compatible stable releases)

- TypeScript on client/server; npm workspaces for a small monorepo; ESLint and Prettier.
- Mongoose for schemas/indexes; Zod for request validation and shared DTO schemas where sensible.
- TanStack Query for server state; React Hook Form for nontrivial forms; avoid global state libraries unless justified.
- Tailwind CSS and accessible shadcn/ui-style components or equivalent; Lucide icons; `@xyflow/react` for dependency graph; a deterministic simple layered layout or Dagre if needed.
- TypeScript compiler API (`typescript` package) for parsing JS/TS into AST without executing repository code; text diff library such as `diff` for line changes. Do not install repository dependencies or run its build scripts.
- Vitest (or an equivalent single consistent unit runner), Supertest for Express integration; Playwright for smoke/E2E tests. Use a real isolated MongoDB test instance (Docker/service container, or mongodb-memory-server if available).
- Helmet, limited JSON request sizes, rate limiting, secure sessions for a public writable deployment. Use native Node fetch with timeouts or a small maintained HTTP client.
- Optional Recharts and Monaco editor only if they add actual value; a readable syntax-aware diff and source viewer are sufficient. No AI SDK in core.

Do not replace MongoDB with SQLite/Postgres, Express with Next.js server routes, or React with a static page. TypeScript is a language/tooling choice, not a replacement for MERN.

### Architectural approach: modular layered monolith

```mermaid
flowchart TD
    UI[React SPA: Dashboard / Graph / Compare / History]
    API[Express API: Auth / Validation / Error Middleware]
    REPO[Repository Service]
    GH[GitHub API Adapter]
    INDEX[Static Source Indexer]
    DIFF[Snapshot Diff Engine]
    IMPACT[Reverse Dependency BFS]
    RISK[Risk Heuristic + Test Recommendations]
    HISTORY[Analysis Persistence Service]
    DB[(MongoDB via Mongoose)]
    UI -->|REST JSON| API
    API --> REPO
    REPO --> GH
    REPO --> INDEX
    REPO --> DB
    API --> HISTORY
    HISTORY --> DIFF
    DIFF --> IMPACT
    IMPACT --> RISK
    HISTORY --> DB
    INDEX --> DB
```

Keep HTTP concerns in routes/controllers, authorization in middleware and scoped data queries, orchestration in services, pure algorithms in `analysis/engine`, external HTTP in a provider adapter, and persistence in Mongoose models/query functions. Algorithms must not depend on Express request objects or MongoDB. Do not create a new layer merely to pass through a call.

### Processing pipeline

Resolve refs → fetch bounded source snapshots → normalize paths → parse AST → resolve relative modules → persist file metadata and directed edges → compare snapshot contents → derive changed paths → analyze impact → score risk → recommend tests → persist immutable result → render evidence.

Use synchronous request/response for small bounded demo analysis; for network imports, use a bounded operation with a timeout and status UI. If a job endpoint is necessary for deployment timeouts, persist its state in MongoDB and keep implementation honest about single-process recovery. No elaborate queue infrastructure is required. Never promise background processing unless implemented.

### Proposed project layout

```text
tracepilot/
  package.json                  # npm workspaces and root scripts
  package-lock.json
  .env.example
  .gitignore
  README.md
  docker-compose.yml            # local MongoDB (and app if useful)
  client/
    src/
      app/                      # routing, providers, app shell
      components/ui/
      components/layout/
      features/dashboard/
      features/repositories/
      features/dependencies/
      features/analysis/
      features/history/
      features/auth/            # when enabled
      lib/api.ts
      styles/
      main.tsx
    vite.config.ts
    tests/
  server/
    src/
      app.ts                    # app factory, no listen side effect
      server.ts                 # connect DB, listen, graceful shutdown
      config/
      middleware/
      modules/
        repositories/           # routes/controller/service/models
        snapshots/
        analysis/
          engine/               # pure diff, traversal, risk, tests ranking
        auth/
        health/
      integrations/github/      # safe URL construction, fetch adapter
      fixtures/demo/            # original sample source, baseline and revisions
      lib/
    tests/unit/
    tests/integration/
  shared/                       # optional small shared DTO/schema package
  docs/
    ARCHITECTURE.md
    API.md
    TESTING.md
    LIMITATIONS.md
    SECURITY.md
    DECISIONS.md
    ASSESSMENT_CHECKLIST.md
    IMPLEMENTATION_STATUS.md
  .github/workflows/ci.yml
```

Use feature-based React components and a small backend module structure. Keep database models and response DTOs distinct; do not leak database documents or credentials directly into API responses. Shared package is optional if complexity outweighs benefit. Avoid circular module dependencies.

## 6. Static repository analysis — core engineering specification

### 6.1 Supported source and bounded input

Support `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs`, `.cjs` (and matching module formats where explicitly implemented). Exclude binary files, symlinks/submodules, `node_modules`, generated/bundle/minified files, `dist`, `build`, `.git`, vendor and coverage directories. Exclude secret-like files, `.env` files, private key files and credential configuration. Treat all remote content as untrusted text, never as instructions or executable code.

Initial configurable safety limits: up to 200 eligible source files per revision, 128 KiB per source file, 5 MiB fetched source content per revision, 2 revisions per import, maximum 10,000 dependency edges per snapshot, limited GitHub HTTP concurrency (e.g., 4), bounded request/operation timeouts. Reject or clearly label truncation/partial results. Prefer rejecting oversize repos in MVP rather than silently computing misleading scores. Record exact actual limits in docs. Bound graph rendering separately (e.g., selected neighborhood when above 100 visible nodes), without modifying the backend's computed results.

### 6.2 GitHub integration

- Accept only a strict `owner/repo` pair or canonical `https://github.com/owner/repo` form; reject userinfo, alternate hosts/ports, query fragments, traversal and arbitrary URLs. Strip trailing slash and optional `.git` only if safely normalized. Build requests internally to a fixed trusted API host, not the user-provided URL.
- Resolve branch/tag/commit inputs through the GitHub REST API to exact commit SHAs. URL-encode path/ref values correctly. Resolve default branch from repository metadata if a default is needed. Ensure repository is public (private support is out of scope even if server token can access it).
- Fetch trees/blobs or supported GitHub source endpoints using returned identifiers, not arbitrary links supplied by a repo. Enforce size, request count, time and response limits; handle truncated trees explicitly. Do not follow redirects to arbitrary hosts. Do not clone/run code or shell out with user-provided arguments. Do not download dependencies or execute tests from the imported repo.
- A server-side `GITHUB_TOKEN` is optional, used only for API rate-limit improvement where available; least privilege, never sent to browser, never logged. Demo needs no token.
- Handle 404/403/429, rate-limit metadata and transient failures; retry only safe idempotent requests with bounded backoff. Deduplicate same immutable snapshot per repository/workspace when feasible.
- Build change lists from the two stored supported-source snapshots instead of assuming remote compare responses contain complete diffs. If using GitHub compare metadata for renames, document its limits and fall back to conservative add/delete.

### 6.3 Parser and module resolution

Parse each file using the TypeScript compiler API in correct ScriptKind. Collect statically resolvable import/export declarations, side-effect imports and re-exports. Support literal `require()` or dynamic `import()` only when implemented and tested. Nonliteral dynamic loads, framework-generated dependencies, unresolved aliases and external packages are not resolved as local graph edges.

Normalize source paths to repository-relative POSIX paths; case sensitivity follows repository paths. Resolve relative specifiers against the importing file's directory using an allowlisted extension order and supported `index.*` conventions. Support explicit `.js` to `.ts` mapping only if documented and tested. Never access local filesystem paths from import specifiers; resolve only against the bounded in-memory snapshot file map. Reject escapes from repository root. Do not execute `tsconfig`, build configuration or plugin hooks. Aliases/package resolution are future work unless explicitly implemented.

Edge semantics: **A → B means A imports/depends on B**. The dependency of A is B; the dependent of B is A. Store evidence such as importing path, import specifier, line number (1-based), and relation type. Deduplicate graph edges by importing/target path, preserve multiple evidence occurrences where bounded. Report unresolved relative import counts and parse diagnostics separately; external imports are intentionally excluded, not necessarily parser errors. File/module analysis is MVP; function-level and runtime call graph claims are prohibited unless really implemented.

### 6.4 Snapshot comparison

Compare normalized paths and content hashes in two complete indexed snapshots. Identical path/hash = unchanged; different hash at same path = modified; path only in baseline = deleted; path only in target = added. Exact-content rename detection is optional, only pair unambiguous equal hashes; changed-content renames may remain add/delete. Always show how renames are handled. Compute bounded line diffs from stored source text. Distinguish binary/unsupported/skipped changes from analyzed source scope; don't present the analysis as a complete repo-wide diff if exclusions exist.

For a detected rename, include both original and new paths as traversal seeds; retain both in evidence, count one logical changed file in metrics. All deleted paths must remain analyzable via baseline edges. If snapshots are partial, either block analysis or attach prominent partial-coverage warning and suppress misleading risk precision. Prefer blocking for MVP.

### 6.5 Impact algorithm (signature feature)

Build a union of baseline and target dependency edges, keeping revision provenance (baseline, target, or both). Use the union conservatively to identify paths that could be affected by removed as well as newly introduced dependencies. A path can combine edges from different revisions; label it as conservative union evidence, not necessarily a chain present in one revision. If desired, tag paths supported wholly by one revision as stronger evidence.

Use multi-source BFS over the reverse adjacency map. Seed queue with every changed path (including deleted and old/new rename paths). Visit each path once using stable sorted neighbors for deterministic tie handling. Track minimum distance to any changed path, parent/next step toward changed seed, and source seed. Direct dependents have distance 1; indirect dependents distance ≥2. Exclude seeds from impacted counts. Cycles terminate with a visited set. Disconnected nodes remain unaffected by this model. Distinguish non-test and test files in summaries.

```ts
// Pseudocode / reference logic; implement as a typed, pure, tested function.
function analyzeImpact(changedPaths, edges) {
  const reverse = new Map();
  for (const { from, to } of edges) {
    if (!reverse.has(to)) reverse.set(to, new Set());
    reverse.get(to).add(from);
  }
  const seeds = new Set([...changedPaths].sort());
  const queue = [...seeds];
  const distance = new Map(queue.map(path => [path, 0]));
  const nextTowardChange = new Map();
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const dependent of [...(reverse.get(current) ?? [])].sort()) {
      if (distance.has(dependent)) continue;
      distance.set(dependent, distance.get(current) + 1);
      nextTowardChange.set(dependent, current);
      queue.push(dependent);
    }
  }
  return { distance, nextTowardChange, seeds };
}
```

Traversal is O(V + E) time and space for an already-built adjacency map without sorting; deterministic neighbor sorting adds preprocessing cost. Explain that storing all expanded paths can cost additional space; persist predecessor references or bounded path evidence, not unbounded path lists. Use array index queue rather than repeated `shift()`. Avoid recursive depth limits. For multiple equally short routes, show one deterministic representative path and disclose that it is not exhaustive.

### 6.6 Explainable review risk (no ML or invented probabilities)

Implement a transparent, versioned heuristic on a 0–100 scale. Each factor must be inspectable and reproducible. Initial formula:

| Factor | Weight | Normalization |
|---|---:|---|
| Dependency reach | 35% | 100 × affected unchanged production source files / eligible unchanged production files in snapshot union; zero if denominator is zero |
| Change volume | 25% | min(100, 100 × total added+removed source lines / 200) |
| Critical modules | 20% | 100 if at least one changed production path matches configured critical path segments or explicit critical list; otherwise 0 |
| Test recommendation gap | 20% | 100 × changed production files with no linked existing test candidate / changed production files; zero if denominator is zero |

Critical path examples: exact segments or normalized filename stems such as `auth`, `authentication`, `permissions`, `payments`, `security`, `database`. Explain matching rules; allow a small configurable list in code, not a complex settings feature. For detected renames use logical change counts, and ensure pure renames are not incorrectly counted as large content diffs. If all files are unchanged, return risk 0 and a clear no-change outcome. Clamp and round only the final score, show raw factor values and weighted contribution. Define bands: 0–29 Low, 30–59 Moderate, 60–79 High, 80–100 Critical. Persist `riskVersion: "heuristic-v1"` plus inputs and explanations.

These weights/thresholds are proposed design choices, not empirical deployment predictors. Do not call a test recommendation gap measured test coverage. Explain that High means review priority under the heuristic, not a probability or certainty of failure. For incomplete or unparseable inputs, show warnings; if critical metrics cannot be computed reliably, mark risk unavailable rather than fabricate a score.

### 6.7 Existing test recommendations

Detect test paths by supported patterns (`*.test.*`, `*.spec.*`, `__tests__/`, `test/`, `tests/`). Recommend tests discovered among potentially impacted dependents, changed test files, and strong normalized filename/path matches with changed or impacted production modules. Prefer target-existing tests; deleted tests cannot be recommended for execution. Deduplicate and rank deterministically: direct dependency evidence, indirect evidence (distance), naming evidence, with path as stable tie-breaker. Show reason, related file, graph path/distance if applicable. Naming matches are weak evidence, not coverage. Limit visible results with a total count; preserve sufficient factor inputs for audit. Do not execute imported test code, generate fake pass rates, or claim tests have run.

### 6.8 Evidence summary

Generate a deterministic structured summary, e.g., “`src/auth/session.ts` changed; 2 direct and 1 indirect production dependents were found in the analyzed graph. Review `src/routes/account.ts` and consider `tests/session.test.ts` because they import affected modules.” Populate from actual computed data. Include source scope, unresolved imports and analysis version. No external AI required. An optional LLM summary may be future work only; if implemented, use explicit opt-in for code sharing, no automatic secrets, and never let it override evidence or scoring.

## 7. MongoDB schema and integrity

Use Mongoose timestamps, explicit collection schemas, validated enum values, bounded strings/arrays, indexes matching query patterns, and lean projections for list APIs. Store source snapshots as separate file records rather than one giant MongoDB document. No unbounded embedded graph or event arrays. All user-owned resources must be scoped by authenticated owner (or by an explicitly local-only workspace).

| Collection | Main fields | Index / integrity |
|---|---|---|
| `users` (public mode) | name, normalizedEmail, passwordHash, createdAt | unique normalizedEmail; never return hash |
| `repositories` | ownerId, provider (`demo`, `github`), name, slug, defaultBranch, status, lastErrorCode, createdAt, updatedAt | unique ownerId/provider/slug; status distinguishes indexing/ready/failed/deleting |
| `snapshots` | ownerId, repositoryId, commitSha or fixtureRevision, refLabel, status, counts, warnings, indexedAt, parserVersion | unique repositoryId/revision; ready only after complete writes |
| `sourcefiles` | ownerId, snapshotId, path, contentHash, content, byteSize, language, isTest, parseStatus, unresolvedCount | unique snapshotId/path; bounded content; source text not returned in lists |
| `dependencies` | ownerId, snapshotId, fromPath, toPath, evidence[], relationTypes | unique snapshotId/fromPath/toPath; indexes on snapshotId/toPath and snapshotId/fromPath |
| `analyses` | ownerId, repositoryId, baselineSnapshotId, targetSnapshotId, title, status, metrics, risk, riskVersion, engineVersion, warnings, createdAt | ownerId/repositoryId/createdAt; immutable completed results |
| `analysisfiles` | ownerId, analysisId, path, previousPath, changeType, impactDistance, nextTowardChange, sourceSeed, evidence, testReason, revisionPresence | unique analysisId/path; index analysisId/impactDistance; omit fields that do not apply |
| `sessions` (public mode) | session data and expiration | TTL via session store |

For the MVP, a bounded result may embed change/impact/test items inside a single analysis document instead of `analysisfiles`, provided serialized size is measured and enforced below a conservative threshold (e.g., 2 MiB) and all result sizes are bounded. Choose one consistent implementation and explain it in `docs/DECISIONS.md`. Never persist large per-path diffs or expanded path lists inside a single result. Generate diff views on demand from snapshots and paginate larger lists.

Ownership is not determined by an ID supplied by a client. Derive owner/workspace from the session or local configuration. Verify that both snapshots belong to the requested repository, are ready and share its ownership. Use database unique indexes to enforce invariants; map duplicate key errors to a readable 409. Validate references before writing. Design cleanup to be retryable: if a multi-step write fails, leave the parent in failed/indexing state, remove partial child records on retry, and never expose partial data as ready. If using transactions, document replica-set requirements and provide a compatible local setup; otherwise use explicit state transitions and compensating cleanup. Deleting a repository must remove its analyses, dependencies, file records and snapshots safely, or reject deletion with an actionable explanation until dependent resources are removed. Test the chosen policy.

## 8. REST API contract

Base path `/api/v1`. Use resource-oriented endpoints, consistent JSON, proper status codes and pagination for list endpoints. All protected queries must be ownership-scoped. Return only necessary response data; do not send entire source snapshots in dashboard or graph responses.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` (outside versioned API if preferred) | Liveness/readiness; return 503 when DB readiness fails; no sensitive info |
| POST | `/api/v1/auth/register` | Create account (public mode) |
| POST | `/api/v1/auth/login` | Establish session (public mode) |
| POST | `/api/v1/auth/logout` | Destroy session (public mode) |
| GET | `/api/v1/auth/me` | Current authenticated user (public mode) |
| GET | `/api/v1/dashboard` | Actual persisted workspace metrics and recent analyses |
| POST | `/api/v1/repositories/demo` | Seed original demo snapshots idempotently |
| POST | `/api/v1/repositories/import` | Validate and import public repo + requested refs; return completed result or real job status |
| GET | `/api/v1/repositories` | Search/list owned repositories |
| GET | `/api/v1/repositories/:repoId` | Repository details and indexing status |
| POST | `/api/v1/repositories/:repoId/snapshots` | Index another supported ref; optional if reimport covers this workflow |
| GET | `/api/v1/repositories/:repoId/snapshots` | List indexed revisions |
| GET | `/api/v1/snapshots/:snapshotId/graph` | Module nodes, directed edges, scope/coverage metadata |
| GET | `/api/v1/snapshots/:snapshotId/files` | Paginated file metadata/search |
| GET | `/api/v1/snapshots/:snapshotId/file?path=...` | One bounded source file and relation evidence |
| POST | `/api/v1/repositories/:repoId/analyses` | Analyze two ready snapshots and save result |
| GET | `/api/v1/analyses` | Paginated analysis history; optional repository filter |
| GET | `/api/v1/analyses/:analysisId` | Persisted summary, risk, counts and metadata |
| GET | `/api/v1/analyses/:analysisId/changes` | Changed files and classifications |
| GET | `/api/v1/analyses/:analysisId/impact` | Direct/indirect dependents and path evidence |
| GET | `/api/v1/analyses/:analysisId/graph` | Union graph with changed/impacted annotations; may reuse graph DTO |
| GET | `/api/v1/analyses/:analysisId/diff?path=...` | Bounded text diff, handles additions/deletions/renames |
| GET | `/api/v1/analyses/:analysisId/tests` | Recommended existing tests and reasons |
| DELETE | `/api/v1/analyses/:analysisId` | Delete saved report (confirmed) |
| DELETE | `/api/v1/repositories/:repoId` | Delete repository with documented cleanup policy |

These are proposed endpoint boundaries. Combining small analysis detail responses is acceptable if the API remains understandable and bounded. Document the final actual routes and example requests in `docs/API.md`; do not leave docs for routes that were never implemented.

Example import body:

```json
{
  "repository": "owner/repository",
  "baseRef": "v1.0.0",
  "targetRef": "main"
}
```

Example analysis body:

```json
{
  "baselineSnapshotId": "<MongoDB ObjectId>",
  "targetSnapshotId": "<MongoDB ObjectId>",
  "title": "Authentication change review"
}
```

Example success envelope (illustrative only, not hard-coded output):

```json
{
  "success": true,
  "data": {
    "id": "<analysisId>",
    "changedFiles": 1,
    "directDependents": 2,
    "indirectDependents": 1
  }
}
```

Example validation error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Check the highlighted fields.",
    "details": [{ "field": "baseRef", "message": "Baseline revision is required." }],
    "requestId": "<correlationId>"
  }
}
```

HTTP conventions: 200 read/update, 201 resource created, 202 only for a genuine queued/running operation with status lookup, 204 successful delete if no body, 400 malformed input/invalid ObjectId, 401 not signed in, 403 forbidden if appropriate, 404 missing or inaccessible owner-scoped resources, 409 duplicate/conflicting state, 413 input too large, 422 unsupported/over-limit repo or unanalyzable snapshot as appropriate, 429 rate limit, 502 upstream GitHub failure, 503 dependency unavailable, 500 unexpected error. Choose consistent codes and document them. Do not leak stack traces, tokens, raw upstream responses or MongoDB connection strings.

## 9. Product design and UI/UX specification

### 9.1 Visual direction

Create a distinctive, high-quality developer-tool workspace with the restraint of Linear, GitHub and Vercel, but original TracePilot branding. Use dark-first design; prioritize information hierarchy and technical legibility over decoration. Create an original small trace/path logo using simple SVG geometry; no copied product assets. Light theme is optional after the core works.

| Token | Suggested value / use |
|---|---|
| Canvas | `#090B10` |
| Sidebar | `#0E1118` |
| Card | `#141923` |
| Elevated surface | `#1B2230` |
| Border | `#293141` |
| Primary text | `#F0F3F8` |
| Secondary text | `#A8B3C5` |
| Muted text | `#8995A8` (check contrast on actual surfaces) |
| Accent | `#9B9CFF` (indigo) |
| Changed | `#60A5FA` (blue) |
| Direct impact | `#FBBF24` (amber) |
| Indirect impact | `#C084FC` (violet) |
| Unaffected / neutral | `#94A3B8` |
| Success | `#34D399` |
| Error/critical | `#FB7185` |
| Typography | Geist or Inter, system fallback; JetBrains Mono or monospace for source/SHAs |
| Spacing | 4/8 px base; 16–24 px panel padding; 8–12 px radius |

Check actual WCAG AA contrast for normal text and controls. Use text labels/icons/patterns in addition to color for graph states, risk and errors. Avoid gradient-heavy cards, tiny gray text, huge decorative headings, glass effects, excessive shadows, random chart colors and constant animation. Use subtle 120–180ms interactions and respect reduced motion.

### 9.2 App shell

Desktop: approximately 232px sidebar, 56–64px topbar, flexible main content, optional 300–340px inspector. Sidebar navigation: Overview, Repositories, Dependency Explorer, Change Analysis, History. Do not expose unfinished features. Topbar includes breadcrumb, active repository/revision context, and account menu if auth is enabled. Show honest indexing/connection status only if derived from actual app state.

Mobile: collapse sidebar into a menu; stack panels; make tables scrollable with meaningful headers and keep primary CTA accessible; use list-based graph alternative or bounded graph pane. Test widths around 360, 768 and 1440px. Avoid horizontal page overflow. Provide focus-visible states, keyboard operation, accessible form labels, semantic landmarks, dialog focus handling, and status announcements for asynchronous actions.

### 9.3 Screens and interaction details

**Overview / first run** — compact product heading, “Load demo” / “Import repository” CTA, derived metric cards (repositories, indexed source files, analyses, high-review-priority reports), latest analysis preview, recent history, clearly labeled sample data. No synthetic uptime graphs or random trend percentages. Before data is loaded, show a useful getting-started panel instead of meaningless zeros everywhere.

**Repository list + import** — searchable table/cards displaying repo name, provider, revisions, indexing status, source count and warnings. Import modal/form with owner/repo, baseline/target refs, inline validation, real request state, useful limits description. Repository detail shows actual indexed SHAs, coverage, snapshot list and actions. Delete confirmation states what will be removed.

**Dependency Explorer** — three-panel desktop layout: searchable file list, graph canvas, selected-file inspector. Nodes display short file names and type, tooltip/full path; edges show dependency direction. Zoom/pan/fit controls; minimap optional; layout stable, not randomly repositioned on every render. Selecting a node reveals dependencies, dependents, evidence line numbers, parse status, file source if available, and a link to analysis. Large graph defaults to bounded neighborhood or filtered mode with explicit visibility count. Provide a semantic list/table alternative.

**Change Analysis — flagship screen** — topbar with repository, baseline/target selector, run button, analysis time/SHAs. Summary tiles for changed files, direct production dependents, indirect production dependents, recommended tests. Main graph with legend and filters; changed nodes blue, direct dependents amber, indirect dependents violet, unchanged neutral. Include deleted nodes with labels and evidence. Right inspector shows risk score, named bands, weighted factor bars and selected node's path. Below or in tabs: Changes (list + readable diff), Impact (distance/path table), Recommended Tests (reason badges), Evidence & Limitations. On small screens use tabs/stacking. A score that cannot be computed must display “Unavailable” and its reason.

**History** — sortable/searchable saved reports with repository, compared refs, score/band, counts and creation time. Click opens persisted analysis detail; delete with confirmation. Refresh must not lose entries. Optional JSON or Markdown export uses the actual persisted report, not a hard-coded template.

**Authentication (public writable mode)** — straightforward accessible sign-in/sign-up with validation, neutral errors and session-aware redirects. A local-only mode can omit auth screens if public hosting is disabled and documented.

### 9.4 Flagship screen wireframe

```text
┌─────────────────────────────────────────────────────────────────────────────────┐
│ ◈ TracePilot         Workspace / checkout-api / Change analysis      [Account] │
├───────────────┬─────────────────────────────────────────────────────────────────┤
│ WORKSPACE     │ Change analysis                                [Run analysis]  │
│ Overview      │ Baseline: demo-v1       Target: demo-v2      Static analysis   │
│ Repositories  │ ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌───────────────┐   │
│ Dependencies  │ │ Changed    │ │ Direct     │ │ Indirect   │ │ Tests         │   │
│ Change impact │ │ actual #   │ │ actual #   │ │ actual #   │ │ actual #      │   │
│ History       │ └────────────┘ └────────────┘ └────────────┘ └───────────────┘   │
│               │ ┌───────────────────────────────────┬───────────────────────┐ │
│               │ │ Impact graph    [Filter] [Fit]    │ Review priority       │ │
│               │ │                                   │ Score / named band    │ │
│               │ │ [account route] → [middleware]    │ Dependency reach ▰▱▱  │ │
│               │ │                         ↓         │ Change volume    ▰▱▱  │ │
│               │ │                [session module]   │ Critical modules ▰▰▰  │ │
│               │ │                                   │ Test gap         ▰▱▱  │ │
│               │ │ Legend + visible/total counts     │ Evidence & caveats    │ │
│               │ └───────────────────────────────────┴───────────────────────┘ │
│               │ [Changes] [Impact paths] [Recommended tests] [Limitations]      │
│               │ Selected file / diff / evidence details                         │
└───────────────┴─────────────────────────────────────────────────────────────────┘
```

Wireframe values are placeholders for layout only. Actual UI must use API-derived values. Make the finished product visually coherent with consistent spacing, icon sizes, navigation states, skeletons, toasts, empty states, confirmation dialogs, tooltips, and error recovery. Avoid building an elaborate marketing site before the working app. If time allows, provide a compact product landing section or polished demo entry screen.

## 10. Security, validation, and operational behavior

- Validate every untrusted body, path param and query on the server with allowlisted schemas; client validation improves UX but never replaces server validation. Cap field lengths, query page sizes and JSON body size. Reject invalid ObjectIds before DB lookup; never pass arbitrary objects into Mongo filters or updates.
- For public writable deployment, implement session-based authentication with `express-session` and a MongoDB-backed store, password hashing (Node scrypt or a maintained bcrypt/Argon2 implementation), session rotation on login, expiration, logout, HTTP-only secure cookies in production, appropriate SameSite, CSRF protection/origin validation for state-changing requests, and login/import rate limits. Scope every resource lookup/write by current owner. Test unauthenticated and cross-account access. Prefer a same-origin production deployment and Vite API proxy for local development.
- For a local-only fallback without auth, bind to localhost by default, clearly disable public writable deployment in that mode, and document that it is a single-user workspace. Do not expose unprotected data to the internet.
- Use Helmet, restrictive CORS if cross-origin is truly needed, sensible CSP compatible with actual UI, request timeout, request IDs, structured logs and graceful shutdown. Configure reverse proxy trust correctly; never indiscriminately trust spoofable forwarded headers.
- Keep `MONGODB_URI`, `SESSION_SECRET`, optional `GITHUB_TOKEN` and production secrets server-side. Commit only `.env.example` with dummy values. Do not use `VITE_` variables for secrets. Never commit `.env`, database dumps, tokens, private source or user session data.
- Only fetch public GitHub code through fixed trusted API endpoints. Enforce SSRF and resource exhaustion protections described above. Render source/diffs as escaped text; no `dangerouslySetInnerHTML` for untrusted content. Do not execute imported source or test code. Do not send repository text to external AI by default.
- Document GitHub rate limits, supported source scope, source retention/deletion, and public repo licensing/privacy considerations. Use your own original demo repository fixtures. Import is user-initiated; don't republish arbitrary third-party code.
- Central error middleware returns sanitized envelopes, maps validation and expected errors, and logs unexpected failures without secrets. React handles network failure, timeout, auth expiration, missing resources and malformed data gracefully. Include retry buttons where appropriate.
- Keep APIs bounded and indexed. Do not fetch whole source content for dashboard, history, graph or file-list endpoints. Set configurable import rate/size limits; test oversize inputs. Avoid expensive synchronous CPU tasks on large input. Record actual measured performance only if measured.

## 11. Original demo dataset and expected behavior

Create an original miniature fictional checkout application fixture. Include baseline and at least two target revisions. Demo files are plain text source samples for static analysis; do not execute them. Ensure their imports are syntactically valid and resolvable by the implemented parser.

Example baseline file graph (A → B means A depends on B):

```text
src/routes/account.ts      → src/middleware/auth.ts
src/routes/checkout.ts     → src/middleware/auth.ts
src/middleware/auth.ts     → src/auth/session.ts
src/services/catalog.ts   → src/utils/format.ts
src/routes/catalog.ts      → src/services/catalog.ts
tests/session.test.ts      → src/auth/session.ts
tests/account.test.ts      → src/routes/account.ts
tests/catalog.test.ts      → src/services/catalog.ts
```

Scenario 1: target modifies only `src/auth/session.ts` (e.g., token expiry validation). Expected changed source files: 1. Direct production dependents: `src/middleware/auth.ts` (1). Indirect production dependents: `src/routes/account.ts`, `src/routes/checkout.ts` (2). Existing affected test recommendations include `tests/session.test.ts` and `tests/account.test.ts`; catalog-related files remain unaffected. Graph evidence must include the actual import lines. Risk score must be calculated from the real diff/factors, not prefilled. Tests should assert expected sets/distances and factor calculation.

Scenario 2: target modifies an unrelated formatting or catalog module, or demonstrates a deletion with a corresponding import update. Define exact expected graph and changed-file list in fixture tests. Make the scenario meaningfully different from Scenario 1. Include separate small test fixtures for cycles, multiple seeds, disconnected nodes, deleted modules, unresolved imports, invalid syntax and zero changes. Seed deterministic identifiers/revisions and make repeated demo loading safe. Do not hard-code the displayed demo analysis results.

## 12. Testing and debugging — assessment-critical

Use automated tests plus documented manual verification. Write tests alongside implementation, not only at the end. Use deterministic fixtures and mock external GitHub responses in tests; do not require live GitHub access or paid API credentials for CI. Test database operations against an isolated real MongoDB instance, not only mocked Mongoose. Use a random test DB name or dedicated test URI with guards preventing production deletion. Await database readiness and close connections after tests. Run checks locally and report actual results including failures/skips. Never claim tests passed without running them.

| Category | Required scenarios / expected results |
|---|---|
| Parser unit tests | imports, re-exports, extension/index resolution, external imports ignored, unresolved local imports recorded, invalid syntax warning, path escapes rejected, duplicate edge handling, supported TS/JS syntax |
| GitHub adapter unit tests | valid URL/slug, malicious URLs/hosts rejected, ref encoding, truncated tree, oversize files/repo, rate limits and timeout, public-only rule, secret token never returned |
| Diff unit tests | identical files, modified, added, deleted, optional exact-hash rename, line-count correctness, bounds |
| Impact unit tests | direct/indirect classification, edge direction, cycle termination, duplicate edges, multiple changed seeds, shortest path, disconnected nodes, deleted baseline paths, union provenance, no change |
| Risk unit tests | 0–100 bounds, zero denominators, no-change score, exact weighted factors, critical path matching, recommendation gap semantics, partial/unavailable case |
| Test-ranking unit tests | direct, indirect, naming evidence, deduplication, deleted tests excluded, stable order, no recommendations valid |
| API/DB integration | demo seed persists and is idempotent; lists and graph derived from DB; analysis persists; repeat read and history; actual source/diff data; delete cleanup; invalid inputs/IDs; missing repo; invalid snapshot pair; duplicate/index conflict; malformed payload; DB error mapping |
| Auth/ownership (public mode) | valid sign-up/login/logout, bad password, duplicate email, unauthorized API, cross-user access rejected, protected writes and session invalidation |
| UI/E2E | initial empty state → demo → graph select → compare → risk/test evidence → history → reload persists → delete; invalid import validation and API error recovery; responsive navigation/keyboard basics |
| Manual QA | real browser at desktop/mobile widths, no uncaught console errors in core flow, no clipped/overlapping UI, actual API network calls, MongoDB data present, restart persistence |

Suggested commands (make root scripts match implementation):

```bash
npm ci
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run build
npm run test:e2e
```

If browser or Mongo service is unavailable, record the exact failing command, reason and workaround. Do not silently skip tests or mislabel mocked checks as real DB verification. CI should install locked dependencies, start isolated MongoDB as needed, run lint/typecheck/unit/integration/build and optionally browser smoke tests. Keep CI free of production credentials.

`docs/TESTING.md` must include environment/runtime, actual commands, actual outcomes, test scenario coverage, bugs found and fixed (only real ones), known failures/skips and reproduction instructions. A short manual QA checklist should be checked only after actually completed.

## 13. Local setup, deployment and submission deliverables

Provide reliable first-run instructions. Suggested environment variables (adapt to actual app):

```dotenv
NODE_ENV=development
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/tracepilot
# Required for public authenticated mode; replace with a strong generated secret
SESSION_SECRET=
# Optional, server-side only
GITHUB_TOKEN=
```

Suggested run flow: copy `.env.example` to the documented location, start MongoDB (`docker compose up -d mongo` if provided, or connect Atlas), install dependencies (`npm ci`), start app (`npm run dev`), open the actual local URL, load demo, run analysis. Root scripts should start frontend/backend together or document separate terminals. Provide a `npm run build` and production start command. Prefer serving the built React SPA via Express on the same origin for an easy single-service deployment; handle SPA fallback without swallowing `/api` errors. If deployed separately, correctly configure allowed origins, session cookies and environment variables. Never hard-code localhost API URL in production.

Deployment is optional unless employer requires it. A live demo is valuable but must not compromise security. Choose hosting based on actual availability and limits; do not claim a free tier or deployed URL without verification. Use MongoDB Atlas or another genuine MongoDB service with restricted credentials/network access. Do not publish a local-only unauthenticated writable app. If public deployment is not authorized or possible, deliver a reproducible local setup and explain how to deploy safely.

### README must include

- Product name, one-line pitch, practical problem and intended users.
- Real screenshots or demo video link only if captured/created; otherwise omit or label planned assets.
- Core features and exact supported analysis scope.
- MERN stack and supporting libraries; architecture diagram and key folder descriptions.
- Quick start with prerequisites, runtime versions, environment setup and commands.
- Demo workflow, public import requirements and limits.
- API documentation link, algorithm explanation with edge direction and BFS, risk formula/version, test recommendation caveat.
- Testing commands and verified outcomes, known limitations, security/privacy notes.
- Deployment instructions or honest local-only status; no fabricated links, metrics or claims.
- Project ownership/attribution and AI-assistance disclosure if required by assessment rules. Choose a license only if appropriate and authorized; do not automatically relicense existing code.

### Supporting documentation

`docs/ARCHITECTURE.md` — diagrams (system, analysis data flow, Mongo relationships), rationale for modular monolith, indexes and persistence. `docs/API.md` — actual routes, request/response/error examples. `docs/DECISIONS.md` — choices and tradeoffs (MERN, file-level static analysis, BFS, graph union, risk heuristic, storage layout, auth scope). `docs/SECURITY.md` — threat model and controls. `docs/LIMITATIONS.md` — actual limitations including unsupported languages/aliases, static approximation, GitHub size/rate limits, no runtime call graph, no executed tests, no measured coverage/failure prediction, authentication/deployment limitations if applicable. `docs/TESTING.md` and `docs/IMPLEMENTATION_STATUS.md` — verified checks and remaining work. `docs/ASSESSMENT_CHECKLIST.md` — traceability from employer requirement to implementation path and actual test evidence.

### Optional portfolio deliverables after core completion

A 2–3 minute screen recording showing the actual workflow (problem, demo load, graph, analysis, evidence/risk, persistence, tests/architecture); a real public repository link and deployed demo only after user authorization; report export; accessible screenshot set. Never delay the working implementation for a flashy trailer. For the internship submission, obey the actual requested link/file format and deadline when supplied.

## 14. Implementation sequence — execute in this order

| Phase | Work | Exit criterion |
|---|---|---|
| 1. Foundation | inspect workspace, initialize MERN workspaces, env config, Mongo connection, app factory, error middleware, React shell and design tokens | app boots; API health reflects DB; lint/typecheck configured |
| 2. Core engine | original demo fixtures, static parser/resolver, snapshot diff, reverse BFS, risk and test ranking | pure deterministic unit tests pass; expected demo results computed |
| 3. Persistence and APIs | Mongoose schemas/indexes, demo seeding, repository/snapshot/graph/analysis/history endpoints, validation and cleanup | integration tests verify actual MongoDB reads/writes, graph, analysis and history |
| 4. Frontend vertical slice | demo entry, repository details, graph, analysis page, evidence/risk, history | complete usable React → Express → MongoDB → React flow; refresh retains data |
| 5. Public repo import | secure GitHub adapter, bounded fetching, immutable refs, errors and import UI | tested adapter; live import verified if available, else clearly documented |
| 6. Access and UX | public-mode auth/ownership, responsive design, accessibility, recovery and delete flows | public mode isolation verified or local-only mode enforced; no placeholder controls |
| 7. Final QA | run all checks, integration and browser workflows, fix defects, complete README/docs/checklist and production build | required criteria verified or clearly marked blocked; reproducible setup |
| 8. Optional polish | export, extra charts, keyboard shortcuts, deployment/demo recording | only after P0 passes; no unverified claims |

Do not implement all screens with fake data first. A real vertical slice is the first milestone. If time is short, cut optional work and stabilize the core. If an existing project uses a compatible architecture, adapt the layout rather than unnecessarily rewriting it. Record meaningful changes to this proposed plan in `docs/DECISIONS.md`.

## 15. Final definition of done and assessment traceability

| Employer requirement | TracePilot deliverable | Verification |
|---|---|---|
| Identify a practical problem | Change-impact problem statement and target user in README | Reviewer can understand why graph analysis is useful |
| Define core features/workflows | Demo, repository, graph, compare, history journeys | Core flow demonstrated end to end |
| Functional React frontend | Interactive accessible workspace with real API data | Browser workflow and responsive checks |
| Node.js + Express backend APIs | Validated versioned REST endpoints, pure analysis services | Supertest/API tests and documented routes |
| MongoDB data storage | Real persisted repositories, snapshots, graphs and analyses | Integration tests plus reload/restart persistence verification |
| Validation and error handling | Zod/schema validation, safe imports, structured errors, UI recovery | Negative tests and manual error states |
| Functional and easy to use | One-click demo, useful empty states, graph legend and clear reports | A new reviewer can complete demo without paid APIs |
| Maintainable project architecture | Feature modules, service layer, pure algorithms, docs | Code review and architecture diagram |
| Clean code/conventions | Typed source, naming, lint, formatting, lockfile | lint/typecheck/build results |
| Proper API handling and DB integration | Scoped queries, indexes, consistent statuses and client query states | API/DB tests, actual persisted data |
| Common errors handled | Missing resources, malformed IDs, invalid refs, DB/network failures, size limits | Negative test coverage, documented behavior |
| Test major workflows | Unit/integration/browser/manual tests | Actual executed test output in docs |
| Identify and fix bugs | Debugging and regression tests during implementation | Real bug/fix notes and rerun results |
| Validate API and database operations | Isolated MongoDB integration suite | Status, schema, persistence and cleanup checks |
| Document known limitations | Explicit static-analysis and implementation limits | LIMITATIONS.md and visible analysis caveats |

Final acceptance gates:

- [ ] All four required MERN technologies are actually used.
- [ ] App starts from a clean checkout following README instructions with real MongoDB.
- [ ] Demo indexing, diff, graph, BFS, risk and recommended tests are real computations.
- [ ] Analysis saved to MongoDB can be reopened after refresh and server restart (verify explicitly).
- [ ] Changed/direct/indirect classifications match known fixtures; cycles and deleted dependencies behave correctly.
- [ ] No invented test results, risk probabilities, charts, AI findings or deployment claims.
- [ ] Main navigation and visible controls work; loading, empty and error states are implemented.
- [ ] Invalid inputs and common API/database errors are handled without secret leakage.
- [ ] Public writable deployment is authenticated and scoped, or application is explicitly local-only.
- [ ] Automated tests are present and actual execution results are recorded; failures are explained.
- [ ] Documentation is accurate, including limits, setup, APIs, architecture and assessment mapping.
- [ ] Production build succeeds or exact blocker is reported.

## 16. Student handoff — be able to explain the implementation

Create a short `docs/WALKTHROUGH.md` that points to actual code locations for the following interview questions. Explain in straightforward language, not memorized marketing copy.

1. What practical problem does TracePilot solve, and why is a Git diff alone insufficient?
2. Why MERN? Why a modular monolith rather than microservices?
3. How do React API requests reach Express services and MongoDB, and how are errors handled?
4. What is an AST? How does TracePilot resolve a relative import without executing code?
5. What does an edge A → B mean? Why traverse reverse edges when B changes?
6. How does multi-source BFS find direct and indirect dependents and avoid infinite loops?
7. What is the algorithm's time/space complexity? What overhead does deterministic sorting add?
8. Why compare both baseline and target snapshots? How are deletions and renames handled?
9. How does the review-risk formula work? Why is it not a deployment failure probability?
10. Why is recommending an existing test different from proving coverage or executing it?
11. How do MongoDB models, references and indexes support storage and history? Why not a graph database?
12. How are invalid inputs, GitHub rate limits, SSRF, size limits and authentication handled?
13. What tests did you actually run? Which bug did you fix? What remains unverified?
14. What limitations does static analysis have? How would you extend the system later?

Suggested demonstration sequence: explain problem → load demo → inspect an import edge → run authentication change → show direct/indirect paths → inspect diff/risk/test reasons → open history after refresh → show real tests and architecture. Do not make claims about functionality you cannot demonstrate. Review and understand the generated code before submitting it.

---

## 17. Final directive to Codex

Build TracePilot now in the current workspace. Start with the real MERN vertical slice and deterministic graph engine. Preserve the user's existing work. Use the proposed product design and architectural rules, but choose the simplest implementation that meets the employer's actual requirements. Run the application and checks wherever possible, fix defects, and leave the repository in a usable, documented state. If a requirement cannot be completed, say exactly what is missing, why, and how to reproduce or finish it. Deliver working software, not just a beautiful mockup or a theoretical architecture.
