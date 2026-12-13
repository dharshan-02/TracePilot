[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [Deployment](DEPLOYMENT.md) · [Test evidence](TESTING.md)

# TracePilot security policy

[Report a concern](#report-a-security-concern) · [Workspace access](#workspace-access) · [Database access](#database-access) · [Data retention](#data-retention) · [Controls](#application-controls) · [Operators](#operator-checklist) · [Verification](#verify-the-controls)

## Report a security concern

> [!IMPORTANT]
> Keep vulnerability details, source code, credentials, cookies, OAuth codes and database URLs out of public issues and pull requests.

Use **Report a vulnerability** on the [GitHub Security page](https://github.com/dharshan-02/TracePilot/security) if that option is available. Otherwise, [open a public issue requesting a private contact](https://github.com/dharshan-02/TracePilot/issues/new) with only the subject **Request for private security contact**. Wait for a private channel before sharing details. See [GitHub’s reporting guidance](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability).

In the private report, include the commit or deployment, local or hosted mode, approximate time, expected and observed behavior, and potential impact. Include a redacted `X-Request-Id` if available. Use your own test workspace and synthetic data for reproduction. Stop if you encounter someone else’s data.

The [main branch](https://github.com/dharshan-02/TracePilot/tree/main) is the current development target. Older snapshots preserve their original parser output. A software update does not rewrite stored reports.

## Workspace access

| Mode | Access | Lifetime |
| --- | --- | --- |
| Local | One workspace on `127.0.0.1`. No login. Local programs can access the API. | Stored data persists across restarts. |
| Hosted guest | Isolated checkout sample. GitHub discovery and import are disabled. | Two hours from session creation. Starting another demo creates a different workspace. |
| Hosted account | Email/password or GitHub identity. Each identity owns a separate workspace. | Seven-day session. Signing out ends access to the session and keeps account history. |

Keep local mode on loopback. Do not expose it through a tunnel, LAN binding or public proxy. Use [hosted mode](DEPLOYMENT.md) for public access.

In hosted mode, the [session middleware](../server/src/auth/http.ts) checks the identity and expiry. The server derives the [workspace owner](../server/src/auth/scope.ts) from that identity. [Repository and report queries](../server/src/db/workspace.ts) filter by owner. Snapshot, file and graph reads also check the parent repository. A missing session returns `401`. A resource outside the current workspace returns `404`.

## Database access

TracePilot uses separate MongoDB Atlas users for local development and the hosted application. Each user has the `readWrite` role on one database and is restricted to the application cluster. Neither server uses an administrator account.

| Environment | Database access | Where the credential belongs |
| --- | --- | --- |
| Local development with Atlas | Development database only, selected by the local connection string | `MONGODB_URI` in the ignored root `.env`, with restricted file permissions |
| Hosted application | Hosted database only, selected by the [Express server](../server/src/server.ts) | `MONGODB_URI` in Render's private environment settings |
| Automated tests | Disposable databases on an isolated MongoDB instance | Test-only settings, with a fresh password for each CI job |

Atlas enforces these permissions. Changing the database name in a connection string does not grant access to another environment. When setting up a new deployment, configure both the database role and the cluster restriction in [Atlas](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/).

### Network access

The [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/) permits the backend's outbound ranges and a single approved development address. Keep unrestricted internet access disabled. [Render shares outbound ranges](https://render.com/docs/outbound-ip-addresses) across services in a region, so each connection still needs its own valid database credentials.

Visitors connect to the hosted API through Vercel. Only the backend connects to Atlas on their behalf. Visitors never need database credentials or an IP access list entry.

## Data retention

| Data | Where it goes | Removal |
| --- | --- | --- |
| Imported source and configuration evidence | MongoDB stores eligible source text, paths, hashes, diagnostics and dependency evidence. | Deleting the repository removes its files, edges, snapshots and reports. Failed imports may retain partial data until retry or removal. |
| Saved analysis | MongoDB stores revision identifiers, changes, impact paths, score factors and test recommendations. | Deleting a report keeps the indexed revisions. |
| Guest workspace | MongoDB records carry an absolute expiration. | Access expires after two hours. [MongoDB TTL cleanup](https://www.mongodb.com/docs/manual/core/index-ttl/) runs asynchronously. Logging out ends the session without immediately erasing all records. |
| Downloads | Markdown, PDF and JSON contain paths, revision details and findings. | Local copies remain after server deletion. Review their contents before sharing. |

Only import public code you have permission to store. Filename exclusions cannot detect every secret. Database administrators and users with direct database access are inside the trust boundary.

## Application controls

- **Sign-in.** Email passwords use scrypt with random per-account salts and timing-safe comparison. Login rotates the session ID. MongoDB session keys are hashed. The `__Host-tracepilot` cookie uses `Secure`, `HttpOnly`, `SameSite=Lax` and path `/`. Logout destroys the session.
- **GitHub OAuth.** [The callback](../server/src/auth/github.ts) checks a ten-minute session-bound state and uses PKCE S256. The server requests no additional scopes, reads the numeric GitHub ID and public login, and does not persist the provider token. Email and GitHub identities are never linked automatically.
- **Requests.** [Express](../server/src/app.ts) requires the exact configured origin on hosted writes and `X-TracePilot-Client: workspace` on writes in both modes. Local requests have a loopback host allowlist and supplied origins are checked. Zod validates request fields, IDs and pagination. JSON bodies are limited to 16 KiB. Search input is treated literally.
- **Browser and logs.** Hosted API responses use private, no-store caching. [Frontend headers](../vercel.json) and Helmet constrain browser resources. React renders source and diffs as text. The application’s request log records a request ID, HTTP method and status. Unexpected errors return a generic message.
- **Imports.** The [GitHub adapter](../server/src/github/provider.ts) uses fixed GitHub API endpoints, refuses redirects, checks repository and PR head visibility, pins commits and reads bounded regular UTF-8 blobs. Requests time out after 12 seconds, with a 90-second overall import deadline and batches of up to four blobs. A failed GET with a server error can be retried once.
- **Analysis and downloads.** [Static indexing](../server/src/analysis/indexer.ts) reads code as text. It does not install packages, execute imported code or tests, load project plugins or send source to AI services. [Server exports](../server/src/analysis/export.ts) use an owner-checked report, allowed formats and generated filenames. The browser serializes JSON from the saved report.

### Request limits

These are per-client limits in the current server process. Restarts reset the counters. GitHub applies its own quotas.

| Scope | Default |
| --- | ---: |
| All API routes | 600 per minute |
| Hosted authentication routes | 60 per minute |
| Hosted session creation and OAuth routes | 20 per 15 minutes |
| GitHub discovery | 40 per minute |
| GitHub imports | 8 per minute locally, 3 on the hosted blueprint |
| Markdown and PDF exports | 30 per minute |

The [import and storage limits](LIMITATIONS.md#capacity) also bound file counts, source size, graph edges and report size. The application assumes one API process per database. In-memory write locks and rate limits are not coordinated across replicas.

## Operator checklist

- Commit only [the example](../.env.example). Keep real credentials out of client-visible `VITE_` variables, logs, screenshots and support requests. Check that [Git](../.gitignore) and [Vercel](../.vercelignore) exclude local secret files.
- Reserve administrator credentials for maintenance. Rotate each application password independently, update only the affected environment and restart its API. Confirm the effective role and database before resuming normal use.
- When a development address changes, verify the new address, replace the obsolete entry and check that the backend's outbound ranges remain intact. The access list applies to the entire Atlas project.
- Set a generated `SESSION_SECRET` of at least 32 characters. Keep the GitHub OAuth secret separate from the optional public-read `GITHUB_TOKEN` used for imports.
- Match `PUBLIC_APP_ORIGIN` to the production HTTPS origin and update the OAuth callback when [changing domains](DEPLOYMENT.md#changing-the-domain).
- If a secret is exposed, [revoke or rotate it at the provider](https://docs.github.com/en/code-security/secret-scanning/working-with-secret-scanning-and-push-protection/remediating-a-leaked-secret), update affected backend settings and restart the service. Review access logs, verify the replacement and remove exposed material from shared artifacts. Changing the session signing secret invalidates current signed cookies.

## Verify the controls

**Database access check · 13 December 2026.** After switching the local API to its dedicated account, we verified its effective role and tested create, read, update and delete operations in a temporary collection. A new report survived an API restart. Removing that report left the original saved report and dashboard unchanged. A separate [hosted check](../tests/verify-hosted.mjs) verified report storage, downloads, guest isolation and logout without changing production credentials.

Use a dedicated test MongoDB instance. Follow the [test instructions](TESTING.md#reproduction) from the repository root.

The [GitHub Actions workflow](../.github/workflows/ci.yml) binds its disposable MongoDB container to loopback and generates a masked password for each job. Tests create and drop databases on that container. Keep Atlas credentials out of CI. The workflow pins actions to commit hashes and disables persisted checkout credentials. Review changes to the version-specific npm install script policy in [package.json](../package.json) alongside lockfile updates.

| Check | Evidence |
| --- | --- |
| Cookie flags, origin rejection, session rotation, workspace isolation and OAuth state | [Hosted integration tests](../server/tests/integration/hosted.test.ts) |
| Input validation, import recovery, persisted results and deletion | [Workspace integration tests](../server/tests/integration/workspace.test.ts) |
| Public visibility, redirects and response size limits | [GitHub adapter tests](../server/tests/unit/github.test.ts) |
| Production dependencies | `npm audit --omit=dev` |
| Optional hosted verification | [Two temporary guest sessions](../tests/verify-hosted.mjs) check the deployed site, cross-session isolation, downloads, logout and cleanup. This consumes live requests. |

These checks exercise specific controls. Email verification, password recovery and shared team accounts are outside the current implementation. See [known limitations](LIMITATIONS.md).
