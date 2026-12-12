import assert from 'node:assert/strict'

// Opt-in smoke test. Only interacts with temporary guest sessions created here.
const origin = 'https://tracepilot-ks.vercel.app'
const home = await fetch(origin, { redirect: 'error' })
assert.equal(home.status, 200)
assert.match(home.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/)
assert.match(await home.text(), /TracePilot/)
assert.equal((await (await fetch(origin + '/health')).json()).ready, true)

function guestClient() {
  let cookie
  return async (method, path, expected = 200, body = {}, source = origin) => {
    const headers = { Origin: source, 'X-TracePilot-Client': 'workspace' }
    if (cookie) headers.Cookie = cookie
    if (method !== 'GET') headers['Content-Type'] = 'application/json'
    const res = await fetch(origin + '/api/v1' + path, {
      method,
      headers,
      redirect: 'error',
      body: method === 'GET' ? undefined : JSON.stringify(body),
    })
    assert.equal(res.status, expected, method + ' ' + path + ' returned ' + res.status)
    if (path === '/auth/guest' && res.ok) {
      const raw = res.headers.get('set-cookie') ?? ''
      for (const flag of ['__Host-tracepilot=', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/'])
        assert.ok(raw.includes(flag), 'Missing secure cookie attribute ' + flag)
      cookie = raw.split(';')[0]
    }
    if (res.status === 204) return
    if (res.ok && path.includes('/export/')) {
      assert.match(res.headers.get('content-disposition') ?? '', /attachment/)
      assert.match(res.headers.get('cache-control') ?? '', /no-store/)
      return Buffer.from(await res.arrayBuffer())
    }
    const payload = await res.json()
    assert.equal(payload.success, res.ok)
    if (res.ok) assert.match(res.headers.get('cache-control') ?? '', /no-store/)
    return payload.data
  }
}

const a = guestClient()
const b = guestClient()
const access = await a('GET', '/auth/me')
assert.equal(access.mode, 'hosted')
if (access.githubEnabled) {
  const login = await a('POST', '/auth/github')
  const redirect = new URL(login.url)
  assert.equal(redirect.origin, 'https://github.com')
  assert.equal(redirect.searchParams.get('redirect_uri'), origin + '/api/v1/auth/github/callback')
}
await a('GET', '/dashboard', 401)
await a('POST', '/auth/guest', 403, {}, 'https://example.org')
for (const session of [a, b]) await session('POST', '/auth/guest', 201)
const repo = await a('POST', '/repositories/demo', 201)
const base = '/repositories/' + repo._id
const snapshots = await a('GET', base + '/snapshots')
assert.equal(snapshots.length, 3)
const graph = '/snapshots/' + snapshots[0]._id + '/graph'
await a('GET', graph)
const report = await a('POST', base + '/analyses', 201, {
  baselineSnapshotId: snapshots[0]._id,
  targetSnapshotId: snapshots[1]._id,
})
const path = '/analyses/' + report._id
assert.deepEqual(await a('GET', path), report)
assert.equal((await a('GET', '/dashboard')).reports, 1)
assert.equal((await b('GET', '/dashboard')).reports, 0)
assert.deepEqual(report.result.aliases, { baseline: 1, target: 1 })
assert.match((await a('GET', path + '/export/md')).toString(), /src\/auth\/session.ts/)
assert.equal((await a('GET', path + '/export/pdf')).subarray(0, 5).toString(), '%PDF-')
for (const resource of [path, graph, base, path + '/export/pdf', path + '/export/md'])
  await b('GET', resource, 404)
await b('POST', '/repositories/import', 403)
await a('DELETE', base, 204)
await a('GET', path, 404)
for (const session of [a, b]) {
  await session('POST', '/auth/logout', 204)
  await session('GET', '/dashboard', 401)
}
console.log(
  'Hosted demo, aliases, saved analysis, Markdown and PDF, session isolation, cleanup and logout passed.',
)
