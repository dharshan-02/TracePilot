[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [Architecture](ARCHITECTURE.md)

# Engineering decisions

[Runtime and storage](#runtime-and-storage) · [Analysis](#analysis) · [Interface and reports](#interface-and-reports)

## Runtime and storage

### Modular monolith

Bounded synchronous work fits one Node API. Keeping pure engine functions independent allows fast tests without databases or HTTP. The GitHub adapter is the only network dependency in analysis input.

### Local deployment

Local mode supports one user on a single workstation. Loopback binding, Host checks, a custom write header and browser origin validation keep that boundary explicit. The hosted edition adds sessions, per-owner queries, origin checks and tenancy tests. See [deployment](DEPLOYMENT.md).

### Source storage

Dedicated indexed file/edge collections avoid the MongoDB document limit for whole snapshots. Compact reports embed bounded immutable result arrays. Two MiB of measured BSON leaves headroom for document metadata. Diff text is generated from immutable files on demand.

### Coordinating writes

Local writes are serialized per slug. Hosted imports, comparisons and repository removal use a per-owner lock because capacity limits span repositories. A second concurrent operation receives a retryable 409. Status transitions, unique indexes and compensating cleanup work on a standalone MongoDB service and on Atlas. The design assumes one API process per database. Horizontal replicas would require database-coordinated leases or transactions and an import worker.

## Analysis

### File-level static analysis

TypeScript's AST describes literal module references across the supported extensions. Relative paths and a bounded subset of TypeScript aliases resolve within the snapshot map. Computed imports remain outside the graph.

### Graph union and reverse BFS

The baseline preserves removed dependencies. The target includes new imports. Unit-weight edges make breadth-first distance sufficient. Deterministic sorting and one predecessor per node make saved evidence reproducible.

### Test attribution

Additional per-seed traversals give overlapping changes independent test evidence. The trade-off is higher worst-case work than the multi-source reachability traversal. Bounded input sizes keep this suitable for a small repository.

### Rename behavior

Every displaced path is a deletion/addition. This preserves both traversal seeds. It can increase line-volume and logical change counts for pure renames. The UI discloses the rule.

### Review weights

A versioned linear heuristic makes every contribution inspectable. Filename matches are weaker test evidence than literal import chains. Actual runtime coverage and empirical failure rates are outside scope.

### PR history

Pin the merge base and head in a separate numbered import. This preserves the analyzed commits when either branch moves. The trade-off is that refreshing a PR requires removing its existing import and reports first.

## Interface and reports

### Portable reports

Render the stored result on demand with PDFKit and a Markdown formatter. This avoids browser print differences and extra database copies. Standard PDF fonts require Unicode escapes for some filenames.

### Motion

A custom layered SVG provides isometric depth. Short CSS entry and signal animations respect reduced motion and avoid a WebGL dependency.

### UI and tests

React Query handles server state, native dialogs and small typed form components handle the bounded forms, and custom CSS provides the dark theme. React Flow supplies pan/zoom/fit. Narrow report screens open the searchable list first because fitting the entire graph makes filenames too small. The JSON download serializes the same saved report data that the page displays. Node's built-in test runner covers unit and integration cases, Supertest supplies the HTTP layer, and Playwright drives real browsers.
