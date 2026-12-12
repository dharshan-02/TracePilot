# Hosted deployment

The React application runs on Vercel. Its same-origin API and health routes forward to one Render web service. Render runs Express and connects to the separate Atlas database `tracepilot_demo`. The local edition continues to bind to loopback and use its original database.

## Provider configuration

1. Create a dedicated Atlas application user with `readWrite` on `tracepilot_demo`. Keep the local administrator URI on the workstation. In the Atlas project network settings, allow the outbound ranges for the selected Render region.
2. Use the repository's `render.yaml` blueprint on Render. It requests one free Node web service, a generated session secret and the production Vercel origin. Enter the dedicated URI in Render's secret environment setting `MONGODB_URI`. Keep the value out of Git, build arguments, logs, Vercel settings and the browser. Obtain the exact HTTPS endpoint from the deployed service.
3. Import the GitHub repository into Vercel with the repository root as project root. Set the production build environment variable `TRACEPILOT_API_ORIGIN` to the exact Render HTTPS origin without a trailing slash. Root `vercel.ts` configures the client-only build, API rewrites, deep links and security headers.
4. On Render, set `PUBLIC_APP_ORIGIN` to the canonical production Vercel HTTPS origin without a trailing slash. The API verifies this exact origin and the application's custom header for every state change. Preview URLs have no write access unless separately configured in an isolated environment.
5. Verify public Vercel access in a signed-out browser. Try the demo, run a comparison and reload the saved report. Use a second browser session to confirm that the first session's report returns 404. Direct unauthenticated API reads return 401. Health reports database readiness.

## Access and retention

**Try the demo** creates an isolated two-hour guest workspace and indexes the original checkout sample. Guest source files, dependency edges, reports and snapshot metadata carry an absolute expiration with MongoDB TTL indexes. Sign out invalidates the session. Expired data is removed asynchronously by MongoDB.

Accounts use scrypt password hashing with a random per-account salt. Registration and login rotate the session identifier. Signed, host-only, Secure, HttpOnly, SameSite cookies authenticate same-origin requests. MongoDB stores sessions with hashed lookup keys and expiry. Request input cannot choose an owner. Queries scope repositories and reports to the authenticated owner and validate their parents before returning snapshot, file, graph or diff data.

GitHub import requires an account. The hosted blueprint lowers import byte/file limits. Each workspace can retain three repositories and twenty reports. Auth and import routes are rate-limited. A single Render instance handles writes and indexing.

Free services can take time to wake. The app supports retry after temporary connection failures. Keep deployment protection configured for public access to the production demo, and keep administrative dashboards private. [Render environment variables](https://render.com/docs/configure-environment-variables) · [Render outbound IPs](https://render.com/docs/outbound-ip-addresses) · [Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite)
