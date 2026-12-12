import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import { scope } from '../../src/auth/scope.js'
import { storeRepository } from '../../src/db/workspace.js'
import { demoRevisions } from '../../src/fixtures/demo.js'
import { makeApp } from '../../src/app.js'
import { prepareModels, File, Dependency, Repo, Snapshot, Analysis } from '../../src/db/models.js'
const dbName = 'tracepilot_host_test_' + randomUUID().replaceAll('-', ''),
  origin = 'https://tracepilot.example'
const headers = { 'X-Forwarded-Proto': 'https', Origin: origin, 'X-TracePilot-Client': 'workspace' }
const creds = { email: 'reviewer@example.test', password: randomBytes(20).toString('hex') }
let api: ReturnType<typeof request>
before(async () => {
  process.env.NODE_ENV = 'test'
  await mongoose.connect(process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017', { dbName })
  await prepareModels()
  api = request(makeApp({ origin, secret: randomBytes(32).toString('hex') }))
})
after(async () => {
  if (mongoose.connection.name === dbName && /^tracepilot_host_test_[a-f0-9]{32}$/.test(dbName))
    await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})
function cookie(res: request.Response) {
  const raw = String(res.headers['set-cookie'])
  assert.match(raw, /HttpOnly/)
  assert.match(raw, /Secure/)
  assert.match(raw, /SameSite=Lax/)
  return raw.split(';')[0]
}
test('anonymous, foreign origin, password rejection, session rotation and logout', async () => {
  await api.get('/api/v1/dashboard').expect(401)
  await api
    .post('/api/v1/auth/guest')
    .set({ ...headers, Origin: 'https://elsewhere.example' })
    .send({})
    .expect(403)
  await api
    .post('/api/v1/auth/register')
    .set(headers)
    .send({ ...creds, password: 'short' })
    .expect(400)
  const registered = cookie(
    await api.post('/api/v1/auth/register').set(headers).send(creds).expect(201),
  )
  await api.post('/api/v1/auth/register').set(headers).send(creds).expect(409)
  await api
    .post('/api/v1/auth/login')
    .set(headers)
    .send({ ...creds, password: 'incorrect-password' })
    .expect(401)
  const logged = cookie(
    await api
      .post('/api/v1/auth/login')
      .set({ ...headers, Cookie: registered })
      .send(creds)
      .expect(200),
  )
  assert.notEqual(logged, registered)
  await api.get('/api/v1/dashboard').set('Cookie', registered).expect(401)
  await api.get('/api/v1/dashboard').set('Cookie', logged).expect(200)
  await api
    .post('/api/v1/auth/logout')
    .set({ ...headers, Cookie: logged })
    .send({})
    .expect(204)
  await api.get('/api/v1/dashboard').set('Cookie', logged).expect(401)
})
test('private demo, source, graph, history, report and deletes stay isolated between sessions', async () => {
  const a = {
    ...headers,
    Cookie: cookie(await api.post('/api/v1/auth/guest').set(headers).send({}).expect(201)),
  }
  const b = {
    ...headers,
    Cookie: cookie(await api.post('/api/v1/auth/guest').set(headers).send({}).expect(201)),
  }
  await api.get('/api/v1/github/repositories?mode=owner&q=acme').set(a).expect(403)
  await api.get('/api/v1/github/options?kind=branches&repository=a/b').set(a).expect(403)
  const session = (await api.get('/api/v1/auth/me').set(a).expect(200)).body.data.user
  assert.equal(session.guest, true)
  assert.ok(
    session.expiresAt > Date.now() + 119 * 60000 && session.expiresAt <= Date.now() + 120 * 60000,
  )
  assert.equal(
    (await api.get('/api/v1/auth/me').set(a)).body.data.user.expiresAt,
    session.expiresAt,
  )
  const seed = async (h: typeof a) =>
    (await api.post('/api/v1/repositories/demo').set(h).send({}).expect(201)).body.data._id
  const repo = await seed(a),
    other = await seed(b)
  assert.notEqual(repo, other)
  const snaps = (
    await api
      .get('/api/v1/repositories/' + repo + '/snapshots')
      .set(a)
      .expect(200)
  ).body.data
  const report = (
    await api
      .post('/api/v1/repositories/' + repo + '/analyses')
      .set(a)
      .send({ baselineSnapshotId: snaps[0]._id, targetSnapshotId: snaps[1]._id })
      .expect(201)
  ).body.data
  for (const path of [
    '/repositories/' + repo,
    '/repositories/' + repo + '/snapshots',
    '/snapshots/' + snaps[0]._id + '/graph',
    '/snapshots/' + snaps[0]._id + '/file?path=src/auth/session.ts',
    '/analyses/' + report._id,
    '/analyses/' + report._id + '/export/pdf',
    '/analyses/' + report._id + '/export/md',
    '/analyses/' + report._id + '/diff?path=src/auth/session.ts',
  ])
    await api
      .get('/api/v1' + path)
      .set(b)
      .expect(404)
  await api
    .delete('/api/v1/analyses/' + report._id)
    .set(b)
    .expect(404)
  await api
    .delete('/api/v1/repositories/' + repo)
    .set(b)
    .expect(404)
  await api.post('/api/v1/repositories/import').set(b).send({}).expect(403)
  await api.post('/api/v1/repositories/import/').set(b).send({}).expect(403)
  const stats = await api.get('/api/v1/dashboard').set(b).expect(200)
  assert.equal(stats.body.data.repositories, 1)
  assert.equal(stats.body.data.reports, 0)
  assert.match(stats.headers['cache-control'], /no-store/)
  const list = await api.get('/api/v1/analyses').set(b).expect(200)
  assert.equal(list.body.data.total, 0)
  for (const model of [Repo, Snapshot, File, Dependency, Analysis])
    assert.equal(
      await mongoose.connection
        .collection(model.collection.name)
        .countDocuments({ expiresAt: { $exists: false } }),
      0,
    )
  await api
    .get('/api/v1/analyses/' + report._id)
    .set(a)
    .expect(200)
})

test('quota checks serialize writes per account while other owners remain independent', async () => {
  const identity = {
    owner: 'account:' + randomUUID(),
    name: 'Reviewer',
    guest: false,
    expires: Date.now() + 60000,
  }
  const store = (slug: string) =>
    storeRepository(slug, 'github', async () => demoRevisions().slice(0, 2))
  await scope.run(identity, async () => {
    await assert.rejects(store('tracepilot/checkout-api'), { code: 'DEMO_RESERVED' })
    await store('review/a')
    await store('review/b')
    const last = store('review/c')
    await assert.rejects(store('review/d'), { code: 'BUSY' })
    await scope.run({ ...identity, owner: 'account:' + randomUUID() }, () => store('review/c'))
    await last
    await assert.rejects(store('review/d'), { code: 'WORKSPACE_LIMIT' })
    assert.equal(await Repo.countDocuments({ owner: identity.owner }), 3)
  })
})

test('OAuth binds single-use state and PKCE to a session and persists a stable owner across username changes', async () => {
  let login = 'first',
    calls = 0
  let challenge = ''
  const provider: typeof fetch = async (input, init) => {
    calls++
    assert.equal(init?.redirect, 'error')
    if (String(input) === 'https://github.com/login/oauth/access_token') {
      const form = init?.body as URLSearchParams
      assert.equal(form.get('redirect_uri'), origin + '/api/v1/auth/github/callback')
      const { createHash } = await import('node:crypto')
      assert.equal(
        createHash('sha256').update(form.get('code_verifier')!).digest('base64url'),
        challenge,
      )
      return Response.json({ access_token: 'temporary-provider-token' })
    }
    assert.equal(String(input), 'https://api.github.com/user')
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer temporary-provider-token')
    return Response.json({ id: 815, login })
  }
  const client = request(
    makeApp({
      origin,
      secret: randomBytes(32).toString('hex'),
      github: {
        clientId: 'test-client',
        clientSecret: randomBytes(32).toString('hex'),
        request: provider,
      },
    }),
  )
  const callback = '/api/v1/auth/github/callback'
  await client
    .post('/api/v1/auth/github')
    .set({ ...headers, Origin: 'https://preview.example.org' })
    .send({})
    .expect(403)
  assert.equal(calls, 0)
  async function authorize() {
    const start = await client.post('/api/v1/auth/github').set(headers).send({}).expect(200)
    const url = new URL(start.body.data.url)
    assert.equal(url.origin, 'https://github.com')
    assert.equal(url.searchParams.get('redirect_uri'), origin + callback)
    assert.equal(url.searchParams.get('scope'), '')
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
    challenge = url.searchParams.get('code_challenge')!
    const query = { code: 'test-code', state: url.searchParams.get('state')! }
    const previous = cookie(start),
      h = { ...headers, Cookie: previous }
    const before = calls
    await client
      .get(callback)
      .set(h)
      .query({ ...query, state: 'a'.repeat(43) })
      .expect(303)
      .expect('location', origin + '/?oauth=failed')
    await client
      .get(callback)
      .set(headers)
      .query(query)
      .expect(303)
      .expect('location', origin + '/?oauth=failed')
    assert.equal(calls, before)
    const result = await client
      .get(callback)
      .set(h)
      .query(query)
      .expect(303)
      .expect('location', origin + '/')
    const current = cookie(result)
    assert.notEqual(current, previous)
    await client
      .get(callback)
      .set(h)
      .query(query)
      .expect(303)
      .expect('location', origin + '/?oauth=failed')
    assert.equal(calls, before + 2)
    const signed = { ...headers, Cookie: current }
    const me = await client.get('/api/v1/auth/me').set(signed).expect(200)
    assert.equal(me.body.data.user.githubLogin, login)
    assert.ok(!me.text.includes('temporary-provider-token'))
    return signed
  }
  const a = await authorize()
  const repo = await client.post('/api/v1/repositories/demo').set(a).send({}).expect(201)
  await client.post('/api/v1/auth/logout').set(a).send({}).expect(204)
  login = 'renamed'
  const b = await authorize()
  await client
    .get('/api/v1/repositories/' + repo.body.data._id)
    .set(b)
    .expect(200)
})
