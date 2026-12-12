[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [Deployment](DEPLOYMENT.md)

# Security and operating boundary

> [!IMPORTANT]
> Keep local mode on loopback. Any local process with access to this workspace can read its data. Use [hosted mode](DEPLOYMENT.md) for public access.

## Trust boundary

TracePilot trusts the local workstation user, the configured MongoDB server and the installed application. GitHub responses, source paths/text, HTTP bodies and browser origins are untrusted inputs.

| Surface | Control |
|---|---|
| Local API | Bind to 127.0.0.1, allowlist loopback Host names, require a custom header on every write and validate supplied browser origins. No cross-origin read permission. |
| API input | Strict Zod objects, ObjectId and field length checks, escaped literal search, bounded pagination and 16 KiB JSON bodies |
| Browser | Helmet response headers, same-origin scripts and network requests, local fonts, escaped React source/diff text, native dialog focus handling |
| External fetching | Fixed HTTPS api.github.com origin, no redirects, canonical repository slug, encoded refs, immutable validated SHAs and public visibility check |
| Resource use | Up to four blobs per batch, a 12-second request timeout, 90-second overall network deadline, bounded streamed JSON, file/byte/edge/diff/result limits, import and API rate limiting |
| Credentials | Root ignored .env or process environment only. The frontend receives neither MongoDB URI nor GitHub token. Structured request logs contain method, status and correlation ID. |
| Imported code | Read as UTF-8 text. Static parsing never installs packages, executes source/tests, loads tsconfig plugins or sends code to a model. |
| GitHub OAuth | Random session-bound state, ten-minute expiry, PKCE S256 and a fixed callback. The server reads the numeric GitHub user ID and public login, then discards the OAuth response. No extra scopes requested. Email accounts are never linked automatically. |
| GitHub catalog | Fixed API origin, no redirects, public visibility checks, limited response sizes, guest denial and explicit output projections. |
| PR and aliases | Public repository and public head checks, pinned comparison SHAs, regular files only. Config parsing has no filesystem host, compiler plugins or package loading. |
| Report export | Retrieve the report through the owner-scoped service. Use a generated filename, private no-store responses, format allowlist, rate limit and variable Markdown code fences around user-controlled text. |
| Stored data | Local mode has one workspace. Hosted reads verify the session owner of the parent repository before returning snapshot data. Reports reference validated snapshot pairs. Source and history can be removed through the confirmed cascading-delete workflow. |

## Secrets and network access

Use a dedicated database and least-privilege credentials. Keep Atlas network access restricted. Rotate credentials shared in messages and update the ignored local environment before restarting. The optional GitHub token should be scoped to public read access.

## Request limits

The API allows 600 requests per minute per client, with up to eight import attempts per minute by default. The [hosted configuration](../render.yaml) lowers imports to three per minute. Limits reset with the local process. The GitHub adapter retries a transient server error once for a GET. An upstream 403/429 produces actionable feedback and a failed parent that can be retried. GitHub sets the applicable upstream quota.

## Retention and sharing

Local and account source text remains in MongoDB until repository deletion. Guest data expires after two hours and is removed asynchronously.

Downloaded reports contain file paths, reasons, revision identifiers and analysis evidence. Keep those files private. The report download excludes source text, passwords and session cookies. Import only public repositories you have permission to store and inspect. Their original licenses and notices continue to apply. The app does not redistribute imported source as fixtures. Direct database administrators and other programs running as the same local user are inside the trust boundary.

## Deployment checks

Hosted mode adds Mongo-backed sessions, server-derived owner filters, exact origin checks and expiring demo workspaces. See [deployment](DEPLOYMENT.md) and [session handling](../server/src/auth/http.ts). Avoid tunneling this local API, binding Vite to the LAN, or configuring a public reverse proxy. Automated tests use separate randomly named database namespaces with guarded cleanup.
