<h1 align="center">
  <img src="docs/images/tracepilot.svg" width="100%" alt="TracePilot — Change impact for JavaScript and TypeScript">
</h1>

<p align="center">
  <strong><a href="https://tracepilot-ks.vercel.app/">Open&nbsp;live&nbsp;demo</a></strong>
  &nbsp; &nbsp; <a href="https://raw.githubusercontent.com/dharshan-02/TracePilot/main/docs/videos/tracepilot-demo.mp4">Demo&nbsp;video&nbsp;(1:36)</a>
  &nbsp; &nbsp; <a href="#run-locally">Run&nbsp;locally</a>
  &nbsp; &nbsp; <a href="#documentation">Documentation</a>
  &nbsp; &nbsp; <a href="docs/CODE0.md">Code0&nbsp;evidence</a>
</p>

<p align="center">
  <a href="https://github.com/dharshan-02/TracePilot/actions/workflows/ci.yml"><img src="https://github.com/dharshan-02/TracePilot/actions/workflows/ci.yml/badge.svg?branch=main" alt="TracePilot continuous integration on main"></a>
</p>

**TracePilot** helps developers review JavaScript and TypeScript changes before merging them.

## Problem Statement

A one-line change to a session expiry check can affect both account access and checkout, even when neither route appears in the diff. To spot that connection, a reviewer has to trace imports through shared middleware and find the tests that exercise those paths. As dependencies grow, it becomes easier to overlook an affected file.

## Solution

TracePilot compares two revisions or a public GitHub pull request. It follows imports backwards from each changed file to answer three review questions.

| Review question | What TracePilot shows |
| --- | --- |
| Which files could be affected? | An interactive graph of direct and indirect dependents, with a path back to the change |
| What deserves attention first? | A review priority score with a breakdown of dependency reach, change size, critical modules and gaps in test recommendations |
| Which tests should I run? | A ranked list of existing tests with the import path or filename match behind each suggestion |

## Try a review

[Download the silent walkthrough](https://raw.githubusercontent.com/dharshan-02/TracePilot/main/docs/videos/tracepilot-demo.mp4) (MP4, 47 MB). It shows branch selection, a guided review of the sample project, and the architecture and workflow diagrams.

[Open TracePilot](https://tracepilot-ks.vercel.app/) and choose **Try the demo → Start guided review**. No account or GitHub connection is required.

1. Select **Load sample project** and choose **Session expiry**.
2. Select **Compare and save**, then **Open saved report**.
3. Open **Impact paths** and choose `src/routes/account.ts`. Follow the route through `auth.ts` to the changed `session.ts`.

[![TracePilot session expiry report showing the dependency graph, score breakdown and source diff](docs/images/session-review.png)](docs/images/session-review.png)

The sample changes the expiry check from `>=` to `>` and rejects non-finite timestamps. One middleware file imports the changed function. The account and checkout routes both use that middleware. TracePilot finds **1 direct dependent, 2 indirect dependents and 2 candidate tests**. The [score breakdown](docs/ARCHITECTURE.md#review-heuristic) explains the **38/100** review priority.

> [!NOTE]
> The demo may take a minute to wake up. Each guest workspace lasts two hours. Download reports before signing out or starting a fresh session.

## Choose your input

| Input | Start on Overview | What gets compared |
| --- | --- | --- |
| Sample project | **Start guided review** | Baseline against Session expiry or Price formatting |
| Public repository | **Import repository** | Two branches, tags or commit SHAs |
| Public pull request | **Analyze pull request** | The merge base and the PR head |

For public GitHub imports, sign in with GitHub or email on the hosted site. Local mode works without an account. [See the import steps, example refs and troubleshooting](docs/GUIDE.md).

- **Explore dependencies.** Inspect an import at its source line, switch between graph and list views, and follow TypeScript path aliases.
- **Review the evidence.** Read the diff, check direct and indirect dependents, and see why each test was suggested.
- **Keep the result.** Reopen saved comparisons from History or download Markdown, PDF or JSON.

TracePilot reads source as text. It never runs the imported project or its tests. The score helps prioritize review. It does not measure test coverage or predict failure.

<details>
<summary><strong>View the sign-in screen and workspace</strong></summary>

[![Sign-in screen with guest and account options](docs/images/entry.png)](docs/images/entry.png)

[![Workspace overview with sample, repository and pull request options](docs/images/overview.png)](docs/images/overview.png)

</details>

## Run locally

Use **Node.js 22.13+ on the 22.x line or Node.js 24+**, npm and a running **MongoDB** server. The commands below run from the project root after cloning.

```sh
git clone https://github.com/dharshan-02/TracePilot.git
cd TracePilot
npm ci
```

Copy [`.env.example`](.env.example) to `.env` with `cp .env.example .env` on macOS/Linux or `Copy-Item .env.example .env` in PowerShell. The defaults use a local database named `tracepilot`. If you need a MongoDB server and have Docker, run `docker compose up -d mongo`.

```sh
npm run build
npm start
```

Open [localhost on port 4000](http://127.0.0.1:4000) and select **Start guided review**. Check [API readiness](http://127.0.0.1:4000/health) if the workspace does not load.

| Task | Command or guide |
| --- | --- |
| Develop with hot reload | Stop `npm start`, run `npm run dev` and open [Vite on port 5173](http://127.0.0.1:5173). |
| Use MongoDB Atlas | Set `MONGODB_URI` in the root `.env` to a dedicated database. Keep credentials server-side. |
| Verify the installation | [Run tests and check persistence](docs/TESTING.md#reproduction) |
| Deploy the hosted version | [Configure Atlas, Render and Vercel](docs/DEPLOYMENT.md) |

## How it works

```mermaid
flowchart LR
  UI["React workspace"] --> API["Express API"]
  API --> Index["Source indexer"]
  Index --> DB[(MongoDB)]
  API --> Engine["Impact analysis"]
  Engine <--> DB
```

| Layer | Technology | Responsibility |
| --- | --- | --- |
| [Interface](client/src/features) | React, Vite, TanStack Query, React Flow | Navigate repositories, inspect graphs and read reports |
| [API](server/src/app.ts) | Node.js, Express, Zod | Validate requests, enforce workspace boundaries and coordinate imports |
| [Analysis](server/src/analysis) | TypeScript compiler API, reverse breadth-first search | Resolve file imports, compare revisions, trace affected paths and rank tests |
| [Storage](server/src/db) | MongoDB, Mongoose | Persist snapshots, source files, edges and saved reports |

An arrow **A → B** in the explorer means A imports B. If B changes, TracePilot walks the arrows backwards. Combining both revisions preserves evidence for deleted dependencies. [Follow the algorithm and its trade-offs](docs/ARCHITECTURE.md).

## Testing

**72 tests passed** in the [13 December 2026 verification](docs/TESTING.md).

| [Unit](server/tests/unit) | [Integration](server/tests/integration) | [Browser](tests/e2e) |
| :---: | :---: | :---: |
| **39** | **9** | **24** |
| Analysis and GitHub adapter | Express and real MongoDB | Desktop, tablet and mobile |

A separate [graph check](tests/verify-traversal.mjs) compares traversal results against Floyd–Warshall for 3,584 small graph and change-set combinations. [Test commands and results](docs/TESTING.md) · [GitHub Actions](https://github.com/dharshan-02/TracePilot/actions/workflows/ci.yml)

## Documentation

| I want to… | Start here |
| --- | --- |
| Review a change | [User guide](docs/GUIDE.md) · [Supported inputs and limits](docs/LIMITATIONS.md) |
| Understand the design | [Architecture and scoring](docs/ARCHITECTURE.md) · [Engineering decisions](docs/DECISIONS.md) |
| Integrate with the API | [REST reference and working example](docs/API.md) |
| Operate the application | [Deployment](docs/DEPLOYMENT.md) · [Security and retention](docs/SECURITY.md) · [Report a security concern](docs/SECURITY.md#report-a-security-concern) |
| Verify the implementation | [Testing and debugging](docs/TESTING.md) · [Code0 screenshots](docs/CODE0.md) |

## AI development experience

I used [Frigga Code0 for VS Code](https://marketplace.visualstudio.com/items?itemName=frigga.code0) to trace imports with its local indexer, inspect Git history and discuss four testing questions in CodeZero Chat. The chats used free models through OpenRouter with short examples from the public project. Codex assisted with implementation, tests and documentation.

| Code0 conversation | Independent check and outcome |
| --- | --- |
| [Pull request pagination](docs/CODE0.md#1-pull-request-pagination) | I clarified the JSON response shape and added a test that keeps page two reachable when every PR on page one is filtered out. |
| [Dependency traversal](docs/CODE0.md#2-dependency-traversal) | I checked the predicted shortest path and tie-break against a cyclic fixture, then used a different algorithm to verify distances. |
| [MongoDB deletion](docs/CODE0.md#3-mongodb-deletion) | I checked that deleting a report preserves indexed files and that removing the repository clears its child records. |
| [GitHub sign-in](docs/CODE0.md#4-github-sign-in) | I checked the origin and redirect advice against Express and kept the tested HTTP 303 callback response. |

**[View the four chat screenshots and corrections](docs/CODE0.md)** · [Git Tree and local indexing evidence](docs/TESTING.md#ai-tools)
