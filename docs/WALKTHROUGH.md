# Interview walkthrough

For the public demo, choose **Try the demo → Start guided review**. Use **Continue with GitHub** on the entry page to demonstrate the public repository, branch and PR pickers. Locally, choose **Load demo** on Overview. Open Dependency explorer. Inspect the import line in the auth middleware. Run Baseline → Session expiry, select the account route, and open the suggested session test. Refresh History and reopen the report. The distinct price-formatting scenario is a second check on the algorithm.

| Interview question | Explanation and source |
|---|---|
| What problem does this solve? | A reviewer can see a change to session expiry in a diff. Finding which routes rely on that behavior requires tracing imports. TracePilot supplies paths, diff and existing tests together. See the [original fixture](../server/src/fixtures/demo.ts). |
| Why MERN and one service? | React implements interactive review, Express exposes bounded resource endpoints, Node parses JS/TS, and MongoDB stores indexed documents and immutable reports. The bounded workload can run synchronously in one service. See [architecture](ARCHITECTURE.md). |
| How does a request travel? | A React Query mutation calls the [API client](../client/src/lib/api.ts). The [Express app](../server/src/app.ts) validates the header, origin, IDs and body. The [workspace service](../server/src/db/workspace.ts) verifies repository membership and runs the engine. Success returns a DTO. A failure returns a sanitized code, message and request ID. |
| What is an AST? | An abstract syntax tree represents a program's grammatical structure. The [indexer](../server/src/analysis/indexer.ts) walks nodes and recognizes literal module references. It joins the importer's directory with a relative specifier and checks paths within the snapshot. |
| Which direction do edges point? | An account route imports auth middleware, which imports session. Those forward edges answer what the route needs. To find who may be affected by session, the engine follows the reverse mapping. See [impact.ts](../server/src/analysis/impact.ts). |
| Why breadth-first traversal? | Initial queue entries are changed files at distance zero. When a parent is expanded, each previously unseen importer receives distance plus one and a pointer to that parent. The first visit has minimum distance. Marking on enqueue terminates cycles. Sorted seeds and importers break ties. |
| What does it cost? | The BFS itself is O(V + E) time and space. Sorting adjacency adds Σ d log d. Per-seed test attribution repeats traversal to credit overlapping changes individually. Predecessor storage avoids persisting an expanded path for every node. See [report.ts](../server/src/analysis/report.ts). |
| Why use both revisions? | A deleted dependency disappears in the target. Including baseline edges preserves evidence of its importers. Membership identifies which revision supports each step. A rename conservatively produces an addition and deletion in [compare.ts](../server/src/analysis/compare.ts). |
| Can you reproduce the score? | For the session change, 3 of 6 unchanged production modules are reached, two lines change, auth is critical, and a target test links to the changed module. Contributions are 17.5, 0.25, 20 and 0. Rounding gives 38, Moderate. These weights encode review preferences. Predicting failure would require empirical outcomes. |
| Does recommending a test establish coverage? | A target test importing the changed module provides structural evidence. An indirect path or a matching stem provides weaker evidence. Assertions and runtime branches determine actual coverage. The application never executes imported code. |
| How does history persist? | [Mongoose models](../server/src/db/models.ts) index repository slugs, revisions, paths, directed edges and history time. A bounded report stores changes, factors, candidate reasons and predecessor pointers. The client can later request it by ID. The graph fits in memory for traversal, so ordinary indexed document storage suffices. |
| How do you constrain untrusted inputs? | The [GitHub adapter](../server/src/github/provider.ts) builds fixed-host URLs, validates commit SHAs, checks public visibility, bounds response bytes and import time, and rejects truncated trees. Express constrains bodies, IDs, queries and write origins. Local mode trusts a single workstation user. Hosted mode uses [Mongo-backed sessions](../server/src/auth/http.ts), exact-origin writes and a [server-derived owner](../server/src/auth/scope.ts). A guest cannot import GitHub repositories. Expiring guest records have MongoDB TTL indexes. |
| Which bug did testing catch? | After a repository deletion, cache invalidation refetched its removed detail and snapshots, producing two browser 404s. The client now marks details stale and refreshes collection views. The [browser suite](../tests/e2e/workspace.spec.ts) checks console errors, graph selection, history, deletion and mobile behavior. See [executed checks](TESTING.md). |
| Why use a merge base? | A direct comparison to the latest base tip could attribute unrelated work to the PR. The common ancestor isolates changes introduced on the head side. |
| How can an unchanged file affect the report? | A paths edit can change the target of an import. A separate hash of the resolved bindings seeds reverse traversal with zero line edits. Inspect the catalog route in the demo for an alias example. |
| What would you extend? | Public hosting already uses authenticated sessions, owner-scoped queries and isolation tests. Scaling to multiple writers would require database-coordinated locks or jobs. Runtime coverage would require a separately authorized execution environment. See [limitations](LIMITATIONS.md). |

## Two-minute rehearsal

1. **0–20 seconds.** Explain why a one-line session expiry change deserves a review beyond its diff. Start the demo.
2. **20–50 seconds.** Run the preselected comparison. Point out the highlighted session module. Follow account → auth → session. Explain why the algorithm walks these arrows backwards.
3. **50–80 seconds.** Explain the four contributions to 38. Open the session test reason and distinguish recommended tests from executed tests.
4. **80–100 seconds.** Refresh History, reopen the saved result and download the JSON. Explain what the report stores and how it reconstructs diffs.
5. **100–120 seconds.** Demonstrate the independent price-formatting scenario. Name a limitation and show the actual regression test for it.

Try these follow-ups without reading the answers first.

- **Why does the graph show more highlighted files than the two impact tiles count?** The tiles count unchanged production files. Tests have a separate count, and a changed file is a seed.
- **What if the import was removed?** Baseline edges keep the previous dependency available. A path can mix revisions, so it indicates potential impact.
- **What happens during simultaneous imports?** The API rejects a competing write for the same hosted owner with 409. Separate users work independently. See the [concurrency test](../server/tests/integration/hosted.test.ts).
- **What if the GitHub quota is exhausted?** Explain the upstream error and retry path. The checkout demo uses original fixture text and needs no GitHub connection.
- **What did AI contribute?** Read the [tool log](TESTING.md). Explain the changes you personally reviewed and reproduce the algorithm with a small graph by hand.

For the handoff, distinguish the tool-assisted implementation from your own review. Read through the small fixture, trace the BFS by hand, and reproduce the two scenarios before presenting.
