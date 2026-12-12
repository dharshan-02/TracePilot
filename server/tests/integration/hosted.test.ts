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
