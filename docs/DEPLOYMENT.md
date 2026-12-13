[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [Security and retention](SECURITY.md)

# Hosted deployment

**Vercel** serves the React client and forwards `/api/*` and `/health` to **Render**. One Express process connects to a dedicated **MongoDB Atlas** database. The browser uses the Vercel origin for every request.

[Provider setup](#provider-configuration) · [GitHub sign-in](#github-sign-in) · [Domain changes](#changing-the-domain) · [Verification](#verify-the-deployment)

## Provider configuration

1. **Atlas** · Create a dedicated application user with `readWrite` on `tracepilot_demo`. The [hosted server](../server/src/server.ts) explicitly selects that database even if the connection URI names another one. Allow the outbound ranges of your Render region. Keep local development and test databases separate.
2. **Render** · Deploy [render.yaml](../render.yaml) from the repository root. Set the backend environment below. The blueprint builds the server workspace, runs `npm start` and checks `/health`. Copy the HTTPS service URL.
3. **Vercel** · Replace both Render destinations in [vercel.json](../vercel.json) with your service hostname before deploying a fork. Import the repository from the root. The configuration builds `client/dist` and handles API forwarding, security headers and deep links. The frontend needs no database or GitHub credentials.

### Render environment

| Setting | Value or purpose |
| --- | --- |
| `TRACEPILOT_MODE` | `hosted` on Render. The API refuses to start on Render in local mode. |
| `MONGODB_URI` | Private URI for the scoped Atlas user and deployment database |
| `PUBLIC_APP_ORIGIN` | Canonical Vercel HTTPS origin without a path or trailing slash |
| `SESSION_SECRET` | A generated private value of at least 32 characters |
| `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` | Optional pair for GitHub sign-in |
| `GITHUB_TOKEN` | Optional public-read credential for server-side discovery and imports |
| `GITHUB_MAX_FILES`, `GITHUB_MAX_REVISION_BYTES`, `GITHUB_IMPORTS_PER_MINUTE` | The blueprint sets 100 files, 1,048,576 bytes and three attempts per minute. See [limits](LIMITATIONS.md#capacity). |

Keep secrets in private backend settings. Never put them in Git, build arguments, logs, Vercel settings or `VITE_` variables. [Runtime configuration](../server/src/config.ts) validates the required hosted settings.

## GitHub sign-in

Register a [GitHub OAuth app](https://github.com/settings/developers) with your production homepage and the exact callback URL. The public TracePilot deployment uses these values.

| Field | Current value |
| --- | --- |
| Homepage and `PUBLIC_APP_ORIGIN` | `https://tracepilot-ks.vercel.app` |
| Authorization callback | `https://tracepilot-ks.vercel.app/api/v1/auth/github/callback` |

Configure both OAuth settings on Render and redeploy. Sign in and verify **My profile** shows your GitHub login. Use **Import repository** to browse public projects. Email and GitHub accounts have separate workspaces.

## Changing the domain

1. Assign the production domain in Vercel and confirm that it serves the application.
2. Update `PUBLIC_APP_ORIGIN` on Render and the homepage and callback in the GitHub OAuth app. Keep the callback path unchanged.
3. Redeploy the API and sign in on the new origin. A stale origin can cause **403** on login and other writes. Preview domains have no write access to production.

## Verify the deployment

| Check | Expected result |
| --- | --- |
| Open `/health` through Vercel | HTTP 200 and `{"ready":true}` |
| Read `/api/v1/repositories` while signed out | HTTP 401 |
| Start a guest review, compare and reload | The same saved report reopens |
| Request that report ID in a second guest workspace | HTTP 404 |
| Sign out | The workspace requires a new session |

The [hosted verification script](../tests/verify-hosted.mjs) targets the published demo. Check its destination before using it for another deployment. See [live checks](TESTING.md#live-checks) for its scope.

## Access and retention

**Try the demo** creates an isolated two-hour guest workspace and indexes the original checkout sample. Guest source files, dependency edges, reports and snapshot metadata carry an absolute expiration with MongoDB TTL indexes. Sign out invalidates the session. Expired data is removed asynchronously by MongoDB.

Email accounts use scrypt password hashing with a random per-account salt. Registration and login rotate the session identifier. Signed, host-only, Secure, HttpOnly, SameSite cookies authenticate same-origin requests. MongoDB stores sessions with hashed lookup keys and expiry. Request input cannot choose an owner. Queries scope repositories and reports to the authenticated owner and validate their parents before returning snapshot, file, graph or diff data.

GitHub import requires an account. The hosted blueprint lowers import byte/file limits. Each workspace can retain three repositories and twenty reports. Auth and import routes are rate-limited. A single Render instance handles writes and indexing.

Free services can take time to wake. The app supports retry after temporary connection failures. Keep deployment protection configured for public access to the production demo, and keep administrative dashboards private. [Render environment variables](https://render.com/docs/configure-environment-variables) · [Render outbound IPs](https://render.com/docs/outbound-ip-addresses) · [Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite)
