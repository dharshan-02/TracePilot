import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import { makeApp } from '../../src/app.js'
import { prepareModels, Repo, Snapshot, File, Dependency, Analysis } from '../../src/db/models.js'
import { storeRepository, recoverInterrupted } from '../../src/db/workspace.js'
import { demoRevisions } from '../../src/fixtures/demo.js'
process.env.NODE_ENV = 'test'
const name = 'tracepilot_test_' + randomUUID().replaceAll('-', '')
const api = request(makeApp()),
  header = { 'x-tracepilot-client': 'workspace' }
const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017'
before(async () => {
  await mongoose.connect(uri, { dbName: name, serverSelectionTimeoutMS: 5000 })
  await prepareModels()
})
after(async () => {
  if (mongoose.connection.name === name && /^tracepilot_test_[a-f0-9]{32}$/.test(name))
    await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})
test('database lifecycle, source evidence, immutable history and cascading deletes', async () => {
  await api.get('/health').expect(200)
  const demo = await api.post('/api/v1/repositories/demo').set(header).expect(201)
  const repo = demo.body.data._id,
    root = '/api/v1/repositories/' + repo
  assert.equal((await api.post('/api/v1/repositories/demo').set(header)).body.data._id, repo)
  assert.equal(await File.countDocuments(), 30)
  assert.equal(await Dependency.countDocuments(), 24)
  const snaps = (await api.get(root + '/snapshots').expect(200)).body.data
  const base = snaps[0]._id,
    target = snaps[1]._id
  const graph = (await api.get('/api/v1/snapshots/' + base + '/graph')).body.data
  assert.equal(graph.nodes.length, 10)
  assert.equal(graph.edges.length, 8)
  assert.equal(graph.nodes[0].content, undefined)
  const file = (
    await api.get('/api/v1/snapshots/' + base + '/file').query({ path: 'src/middleware/auth.ts' })
  ).body.data
  assert.equal(file.imports[0].evidence[0].line, 1)
  assert.equal(file.importers.length, 2)
  assert.equal(
    (await api.get('/api/v1/snapshots/' + base + '/files').query({ q: 'session', limit: 1 })).body
      .data.total,
    2,
  )
  const report = (
    await api
      .post(root + '/analyses')
      .set(header)
      .send({ baselineSnapshotId: base, targetSnapshotId: target })
      .expect(201)
  ).body.data
  const detail = '/api/v1/analyses/' + report._id
  const stored = await Analysis.findById(report._id).lean().orFail()
  assert.equal(String(stored.repositoryId), repo)
  assert.deepEqual(stored.result.metrics, report.result.metrics)
  assert.deepEqual(report.result.aliases, { baseline: 1, target: 1 })
  const evidence = await api
    .get('/api/v1/snapshots/' + base + '/file')
    .query({ path: 'src/routes/catalog.ts' })
    .expect(200)
  assert.equal(evidence.body.data.imports[0].evidence[0].kind, 're-export via paths')
  const md = await api
    .get(detail + '/export/md')
    .expect(200)
    .expect('Content-Type', /text\/markdown/)
  assert.match(md.text, /Session expiry review/)
  assert.match(md.text, /tests\/session.test.ts/)
  assert.match(md.headers['content-disposition'], /attachment;.*\.md/)
  assert.doesNotMatch(md.text, /Number\.isFinite/)
  const pdf = await api
    .get(detail + '/export/pdf')
    .buffer()
    .expect(200)
    .expect('Content-Type', /application\/pdf/)
  assert.equal(pdf.body.subarray(0, 5).toString(), '%PDF-')
  assert.match(pdf.headers['cache-control'], /no-store/)
  await api.get(detail + '/export/xml').expect(400)
  assert.equal(
    (await api.get(detail + '/diff').query({ path: 'src/auth/session.ts' })).body.data.parts.some(
      (p: { kind: string }) => p.kind === 'added',
    ),
    true,
  )
  assert.equal((await api.get(detail + '/graph')).body.data.edges[0].presence, 'both')
  await mongoose.disconnect()
  await api.get('/health').expect(503)
  await api.get('/api/v1/dashboard').expect(503)
  await mongoose.connect(uri, { dbName: name })
  assert.deepEqual((await api.get(detail).expect(200)).body.data.result.metrics, {
    changed: 1,
    direct: 1,
    indirect: 2,
    tests: 2,
  })
  assert.equal((await api.get('/api/v1/analyses?q=Session')).body.data.total, 1)
  assert.equal((await api.get('/api/v1/dashboard')).body.data.files, 10)
  await api
    .post(root + '/analyses')
    .set(header)
    .send({ baselineSnapshotId: base, targetSnapshotId: base })
    .expect(400)
  await api
    .post(root + '/analyses')
    .set(header)
    .send({ baselineSnapshotId: base, targetSnapshotId: new mongoose.Types.ObjectId() })
    .expect(400)
  await api.delete(detail).set(header).expect(204)
  await api.get(detail).expect(404)
  assert.equal(await Analysis.countDocuments({ repositoryId: repo }), 0)
  assert.equal(await Snapshot.countDocuments({ repositoryId: repo }), 3)
  assert.equal(await File.countDocuments(), 30)
  assert.equal(await Dependency.countDocuments(), 24)
  await api
    .post(root + '/analyses')
    .set(header)
    .send({ baselineSnapshotId: base, targetSnapshotId: target })
    .expect(201)
  await api.delete(root).set(header).expect(204)
  for (const model of [Repo, Snapshot, File, Dependency, Analysis])
    assert.equal(await mongoose.connection.collection(model.collection.name).countDocuments(), 0)
})
test('input errors, local origin, malformed requests and database invariants', async () => {
  await api.get('/api/v1/repositories/nope').expect(400)
  await api.get('/api/v1/repositories/' + new mongoose.Types.ObjectId()).expect(404)
  await api.get('/api/v1/repositories?limit=201').expect(400)
  await api
    .post('/api/v1/repositories/import')
    .set(header)
    .send({ repository: 'bad', baseRef: 'a', targetRef: 'b' })
    .expect(400)
  await api
    .post('/api/v1/repositories/demo')
    .set(header)
    .set('content-type', 'application/json')
    .send('{')
    .expect(400)
  await api
    .post('/api/v1/repositories/demo')
    .set(header)
    .send({ large: 'a'.repeat(17000) })
    .expect(413)
  await api.post('/api/v1/repositories/demo').expect(403)
  await api
    .post('/api/v1/repositories/demo')
    .set(header)
    .set('origin', 'https://example.com')
    .expect(403)
  await api.get('/health').set('Host', 'example.com').expect(403)
  await api.get('/api/missing').expect(404)
  const repo = await storeRepository('acme/cart', 'github', async () => demoRevisions())
  await assert.rejects(
    storeRepository('acme/cart', 'github', async () => demoRevisions()),
    /already indexed/,
  )
  await assert.rejects(
    Repo.create({ slug: repo.slug, name: repo.name, provider: 'github', status: 'ready' }),
    { code: 11000 },
  )
})
test('import assignment and lazy import evidence survive indexing, analysis and reload', async () => {
  const repo = await storeRepository('acme/imports', 'github', async () =>
    ['base', 'head'].map((ref, i) => ({
      ref,
      revision: ref,
      skipped: 0,
      configs: [
        { path: 'tsconfig.json', content: '{"compilerOptions":{"paths":{"@lib/*":["./lib/*"]}}}' },
      ],
      files: [
        { path: 'lib/dep.tsx', content: 'export = ' + i },
        {
          path: 'consumer.ts',
          content: 'import dep = require("@lib/dep.jsx"); export const id = dep',
        },
        { path: 'test.ts', content: 'void import("./consumer", {})' },
      ],
    })),
  )
  const root = '/api/v1/repositories/' + repo._id
  const [base, head] = (await api.get(root + '/snapshots').expect(200)).body.data
  assert.equal(head.parserVersion, 'ts-ast-v4')
  assert.equal(head.aliasCount, 1)
  const file = await api
    .get('/api/v1/snapshots/' + head._id + '/file')
    .query({ path: 'consumer.ts' })
    .expect(200)
  assert.equal(file.body.data.imports[0].evidence[0].kind, 'import equals via paths')
  assert.equal(file.body.data.imports[0].evidence[0].specifier, '@lib/dep.jsx')
  assert.equal(file.body.data.importers[0].evidence[0].kind, 'dynamic import')
  const report = await api
    .post(root + '/analyses')
    .set(header)
    .send({ baselineSnapshotId: base._id, targetSnapshotId: head._id })
    .expect(201)
  const saved = (await api.get('/api/v1/analyses/' + report.body.data._id).expect(200)).body.data
  assert.deepEqual(saved.result.metrics, { changed: 1, direct: 1, indirect: 0, tests: 1 })
  assert.equal(saved.result.tests[0].reason, 'Transitive import')
  assert.equal(saved.result.tests[0].distance, 2)
  await api.delete(root).set(header).expect(204)
})

test('failed imports cannot be analyzed and retry clears partial records', async () => {
  const revisions = demoRevisions()
  await assert.rejects(
    storeRepository('acme/retry', 'github', async () => [
      revisions[0],
      { ...revisions[1], files: [{ path: '../x.ts', content: '' }] },
    ]),
  )
  const failed = await Repo.findOne({ slug: 'acme/retry' }).orFail()
  assert.equal(failed.status, 'failed')
  await api.get('/api/v1/repositories/' + failed._id + '/snapshots').expect(409)
  const retried = await storeRepository('acme/retry', 'github', async () => revisions)
  assert.equal(retried.status, 'ready')
  assert.equal(await Snapshot.countDocuments({ repositoryId: retried._id }), 3)
  retried.status = 'deleting'
  await retried.save()
  await recoverInterrupted()
  assert.equal(await Snapshot.countDocuments({ repositoryId: retried._id }), 0)
})
test('overlapping seed requests have a single writer and a repeat read is idempotent', async () => {
  let release!: () => void, entered!: () => void
  const gate = new Promise<void>((r) => {
      release = r
    }),
    started = new Promise<void>((r) => {
      entered = r
    })
  const first = storeRepository('demo/concurrent', 'demo', async () => {
    entered()
    await gate
    return demoRevisions()
  })
  await started
  try {
    await assert.rejects(
      storeRepository('demo/concurrent', 'demo', async () => demoRevisions()),
      { code: 'BUSY' },
    )
  } finally {
    release()
  }
  const repo = await first
  const repeated = await storeRepository('demo/concurrent', 'demo', async () => {
    throw Error('must reuse ready snapshots')
  })
  assert.equal(String(repo._id), String(repeated._id))
  assert.equal(await Snapshot.countDocuments({ repositoryId: repo._id }), 3)
})
