const backend = process.env.TRACEPILOT_API_ORIGIN
if (!backend || !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(backend))
  throw Error('Set TRACEPILOT_API_ORIGIN to the Render service HTTPS origin.')
export const config = {
  framework: 'vite',
  installCommand: 'npm ci --include=dev',
  buildCommand: 'npm run build -w client',
  outputDirectory: 'client/dist',
  rewrites: [
    { source: '/api/:path*', destination: backend + '/api/:path*' },
    { source: '/health', destination: backend + '/health' },
    { source: '/((?!assets/|mark\\.svg|api/|health).*)', destination: '/index.html' },
  ],
  headers: [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        {
          key: 'Content-Security-Policy',
          value:
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'",
        },
      ],
    },
    {
      source: '/api/:path*',
      headers: [
        { key: 'Cache-Control', value: 'private, no-store' },
        { key: 'Vercel-CDN-Cache-Control', value: 'no-store' },
      ],
    },
  ],
}
