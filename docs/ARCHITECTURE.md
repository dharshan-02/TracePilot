# Architecture

TracePilot is one TypeScript application with two npm workspaces. Express is the boundary for the filesystem-independent analyzer, GitHub adapter and MongoDB services. The browser reads and writes through the API. React Query's memory cache is disposable.

```mermaid
flowchart TD
  A[Original checkout text] --> I[Bounded indexer]
  B[Public GitHub refs] --> C[Commit and tree SHA]
  C --> D[Regular UTF-8 blobs]
  D --> I
  I --> S[Snapshot / source files / directed edges]
  S --> H[Path and content-hash comparison]
  H --> U[Union of revision edges]
  U --> V[Multi-source reverse BFS]
  V --> T[Test evidence and risk factors]
  T --> R[Immutable MongoDB analysis]
  R --> UI[Report / history]
  S --> Diff[On-demand line diff and import evidence]
```

## Request boundary

```mermaid
flowchart LR
  Client[Browser] --> Web[Vercel React assets and rewrites]
  Web --> API[Render Express]
  API --> Session[MongoDB sessions]
  API --> Services[Owner-scoped workspace]
  Services --> DB[(MongoDB Atlas)]
  Services --> Public[Public GitHub API]
```

In local mode the loopback Express server serves the built SPA and API directly. Hosted mode resolves a signed session before resource access. Repository and analysis queries use a server-derived owner. File and dependency reads pass through the snapshot's owning repository. The API never accepts an owner from the request body.

## Pull requests and revision identity

The GitHub adapter accepts a canonical public PR URL. Only the validated owner, repository and integer number enter fixed GitHub API paths. It verifies public visibility, asks GitHub for the merge base of the pinned base and head, then verifies the resolved commit SHAs before indexing both trees. A per-import blob cache avoids downloading identical content again. The UI uses the existing comparison API so ownership checks, persistence and scoring stay identical.

## Source indexing

`analysis/indexer.ts` identifies the TypeScript compiler's source kind from the filename. It iteratively walks the parsed syntax tree. Import declarations, re-exports, side-effect imports, literal require calls and literal dynamic imports contribute edges. A set of snapshot paths bounds all resolution. Candidates include the literal POSIX path, supported extensions in the order ts, tsx, js, jsx, mjs, cjs, and their directory indexes. An explicit .js specifier can fall back to .ts or .tsx. External names and nonliteral expressions have no resolved edge.

Each file carries a SHA-256 content hash, byte count, test marker and diagnostics. Each importer/dependency pair is unique within a snapshot. Up to eight occurrences preserve 1-based line numbers, literal specifiers and relation kinds. Unresolved relative and matched alias imports increment a separate counter. No compiler configuration or repository plugin runs.

### TypeScript resolution

For each revision the importer reads up to 16 regular tsconfig JSON files (64 KiB each, within the revision byte cap). The closest ancestor `tsconfig.json` governs each importer. The JSONC parser reads data only. Local relative `extends` can inherit a loaded configuration. A cycle guard and depth limit of 12 bound inheritance. The resolver checks exact paths before single-wildcard matches, prefers the longest prefix and tries replacement targets in order. Unmapped bare specifiers can resolve against baseUrl. All candidates must exist in the in-memory source set.

Resolution evidence includes the original specifier, line and mechanism. A second SHA-256 hash covers resolved alias specifier/target pairs. A binding change with equal source hashes becomes a `remapped` seed. Diagnostics and alias reference counts are saved alongside each snapshot. Existing snapshots retain their labels, edges and historical results.

## Impact and ranking

1. Compare paths and hashes across the two ready snapshots. A path present on just one side becomes an addition or deletion. A same-path hash difference becomes a modification. Count added and removed lines with the diff library. Generate display chunks from the stored source on demand.
2. Merge edge pairs by importer and dependency. Keep membership in baseline, target or both. Reverse adjacency maps each dependency to its sorted set of importers.
3. Seed a queue with all sorted changed paths at distance zero. Visit each path on first discovery with an advancing array index. Record distance, predecessor toward the seed and the changed seed. Cycles and duplicate paths terminate. The queue layers produce minimum distances and deterministic tie handling.
4. Separate production and test paths. Distance one is direct. Larger distances are indirect. Seeds are excluded from dependent counts. Complete graph computation is independent of the 80-node display limit. Graph filter and list controls preserve access to individual files.
5. For each changed seed, trace reachability again to attribute test candidates. This prevents another equally close seed from consuming all test credit. Changed tests, direct imports, transitive imports and matching normalized filename stems supply ranked evidence. Only target-existing tests qualify. A test can support several seeds but appears once in the recommendation list.

One multi-source traversal takes O(V + E) time and space after the graph is built. Sorting seeds and importer lists costs O(S log S + Σ d log d). The separate attribution pass costs up to O(S × (V + E + T)) for S seeds and T target tests, plus stable sorting of recommendations. The input ceilings keep this bounded. Stored predecessors cost O(V). The browser expands an individual chain as needed.

A conservative union path can use an edge removed in one revision and an edge introduced in the other. The report shows edge membership and revision-specific import lines. Static reach indicates potential impact. Execution behavior, measured coverage and failure prediction require different evidence.

## Review heuristic

| Factor | Raw value on a 0–100 scale | Weight |
|---|---|---|
| Dependency reach | 100 × affected unchanged production files / eligible unchanged production files in the union | .35 |
| Change volume | min(100, 100 × all added and removed indexed source lines / 200) | .25 |
| Critical modules | 100 when any changed production directory segment or normalized filename stem exactly matches auth, authentication, permissions, payments, security or database | .20 |
| Test recommendation gap | 100 × changed production paths without a linked target test / changed production paths | .20 |

Zero denominators produce zero. Round and clamp the final sum to 0–100. Bands are Low (0–29), Moderate (30–59), High (60–79) and Critical (80–100). An identical source comparison scores zero. A changed comparison with syntax diagnostics has an unavailable score. Unresolved local imports produce a visible scope warning. Thresholds are design choices. Stored factors include raw values, contributions, inputs, matching critical paths and uncovered-by-recommendation paths. The fixture's session change contributes 17.5 + 0.25 + 20 + 0 = 37.75, rounded to 38.

## MongoDB integrity

```mermaid
erDiagram
  REPOSITORY ||--o{ SNAPSHOT : owns
  SNAPSHOT ||--o{ SOURCEFILE : contains
  SNAPSHOT ||--o{ DEPENDENCY : indexes
  REPOSITORY ||--o{ ANALYSIS : retains
  SNAPSHOT ||--o{ ANALYSIS : compared_by
```

Unique keys cover owner plus repository slug, repository/revision, snapshot/path and snapshot/from/to. The reverse edge index accelerates the inspector's incoming lookups. Report history indexes support owner/time, repository/time and global time. Public view builders select response fields. Source and full evidence are retrieved for individual file views. Graph/list/history requests use database projections.

A repository transitions through indexing, ready, failed and deleting. The parent becomes ready after all child records succeed. Starting a retry cleans children of the failed attempt. Deletion removes source and edge records before snapshot references. In one API process, imports, comparisons and repository deletions use a per-owner lock in hosted mode and a per-slug lock locally. On startup, interrupted indexing becomes failed and interrupted deletion resumes. Hosted cleanup checks for operations at least five minutes old at startup and every five minutes. Immutable analyses reference two validated snapshots in the same repository. The service measures the BSON payload and enforces a 2 MiB maximum. Diffs and expanded chains stay out of the persisted report.

The server requires one active process per database. Use a different database for verification and additional instances. See [decisions](DECISIONS.md) and [security](SECURITY.md).
