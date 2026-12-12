# Assessment traceability

| Requirement | Delivered implementation | Verification |
|---|---|---|
| Practical problem and core workflows | README and interview walkthrough explain a reviewer tracing changes through a checkout application | Two independent, real fixture comparisons |
| React frontend and usability | Overview, repository library/detail, dependency explorer, change analysis and history in client/src/features | 21 passing browser tests, captured desktop/tablet/mobile renders |
| Node and Express APIs | App factory, local access boundary, strict request schemas and error envelopes in server/src/app.ts | 8 passing API/DB integration tests, including error cases |
| Real MongoDB management | Repository, snapshot, sourcefile, dependency and analysis collections in server/src/db | Atlas record counts, real local DB tests and retrieval after process restart |
| Meaningful problem solving | AST indexing, union graph, multi-source reverse BFS, predecessor reconstruction and per-seed test attribution in server/src/analysis | Engine fixtures verify distances, deleted paths, cycles, overlapping seeds and scoring |
| Explainable review | Raw factors and contributions, line diffs, import evidence, test candidate reasons and scope warnings | Session fixture scores 38, checks in server/tests/unit and browser suite |
| Review extensions | PR merge base, TypeScript aliases, remapped dependency seeds, PDF and Markdown downloads | Live PR browser check, regression tests, owner isolation and downloaded file checks |
| Guided review and GitHub discovery | Dashboard walkthrough, public GitHub sign-in, repository, branch and PR selectors | Automated sign-in and guided review cases, real public branch and PR selections in Edge |
| Public repository import | Immutable SHA resolution, bounded GitHub adapter and retryable import state | Provider unit cases plus live is-stream tag comparison |
| Validation and recovery | Bounded inputs, public-host restrictions, size limits, structured errors, confirm/cancel flows, retry UI | Negative API tests, induced failed network read followed by successful UI retry |
| Maintainability and conventions | Typed npm workspaces, modular analysis/service/provider separation, public view builders, lockfile, ESLint and Prettier | Locked install, lint, typecheck and production build passed |
| Testing and debugging | Built-in Node test runner, Supertest, Playwright and separate process-restart probe | 35 unit, 8 integration, 21 E2E passed. Debugging evidence in TESTING.md |
| AI tool usage | Frigga Code0 for VS Code, its local indexer and Codex assistance | [Four development activities](../README.md#ai-development-experience) and [independent checks](TESTING.md#ai-tools) |
| GitHub and documentation | Public GitHub repository, CI workflow, real screenshots, README, API/architecture/decision/security/limitations docs | Local verification completed. Review the [published source](https://github.com/dharshan-02/TracePilot) and [CI runs](https://github.com/dharshan-02/TracePilot/actions/workflows/ci.yml). |
| Access isolation | Expiring guests, account login, MongoDB sessions, origin checks, owner and quota controls | Browser sign-in and logout, scoped API tests, two-session production smoke test |
| Independent understanding | WALKTHROUGH.md ties interview questions to actual code and reproducible fixture arithmetic | Demonstrate import evidence, reverse path, review calculation and history reopening |

The [public demo](https://tracepilot-ks.vercel.app/) uses Vercel, Render and MongoDB Atlas. The repository also supports a single-user local workspace. See [verification](TESTING.md), [trade-offs](DECISIONS.md) and [limitations](LIMITATIONS.md).
