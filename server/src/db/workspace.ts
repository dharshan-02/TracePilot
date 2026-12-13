import mongoose from 'mongoose'
import { snapshotView } from './views.js'
import { owned, expiry, scope } from '../auth/scope.js'
import { limits } from '../config.js'
import { indexFiles, parserVersion } from '../analysis/indexer.js'
import { analyze } from '../analysis/report.js'
import { lineDiff } from '../analysis/compare.js'

import type { Revision } from '../fixtures/demo.js'
import { Problem, required } from '../lib/errors.js'
import { Repo, Snapshot, File, Dependency, Analysis } from './models.js'
const busy = new Set<string>()
// Hosted quotas span all repositories. Serialize writes per owner on our single instance.
function writerKey(slug: string) {
  const identity = scope.getStore()
  return identity ? 'owner:' + identity.owner : 'local:' + slug
}
async function exclusive<T>(key: string, action: () => Promise<T>) {
  if (busy.has(key))
    throw new Problem(409, 'BUSY', 'A workspace operation is in progress. Retry shortly.')
  busy.add(key)
  try {
    return await action()
  } finally {
    busy.delete(key)
  }
}
export async function clearChildren(id: mongoose.Types.ObjectId) {
  const ids = await Snapshot.find({ repositoryId: id }).distinct('_id')
  await Promise.all([
    File.deleteMany({ snapshotId: { $in: ids } }),
    Dependency.deleteMany({ snapshotId: { $in: ids } }),
    Analysis.deleteMany({ repositoryId: id }),
  ])
  await Snapshot.deleteMany({ repositoryId: id })
}
export async function recoverInterrupted(hosted = false) {
  // One server owns this local workspace. Interrupted imports stay visible for retry.
  const stale = hosted ? { updatedAt: { $lt: new Date(Date.now() - 5 * 60000) } } : {}
  await Repo.updateMany({ ...stale, status: 'indexing' }, { $set: { status: 'failed' } })
  for (const repo of await Repo.find({ ...stale, status: 'deleting' })) {
    await clearChildren(repo._id)
    await repo.deleteOne()
  }
}
export async function storeRepository(
  slug: string,
  provider: 'demo' | 'github',
  getRevisions: () => Promise<Revision[]>,
) {
  return exclusive(writerKey(slug), async () => {
    if (provider === 'github' && slug === 'tracepilot/checkout-api')
      throw new Problem(
        409,
        'DEMO_RESERVED',
        'This repository name is reserved for the checkout demo.',
      )
    let repo = await Repo.findOne({ ...owned(), slug })
    if (repo?.status === 'ready') {
      if (provider === 'demo') return repo
      throw new Problem(
        409,
        'DUPLICATE',
        'Repository is already indexed. Delete it before importing another revision pair.',
      )
    }
    if (repo && repo.status !== 'failed')
      throw new Problem(409, 'BUSY', 'Repository is busy. Retry shortly.')
    if (!repo && scope.getStore() && (await Repo.countDocuments(owned())) >= 3)
      throw new Problem(
        409,
        'WORKSPACE_LIMIT',
        'This workspace can hold three repositories. Remove one to continue.',
      )
    if (!repo)
      repo = await Repo.create({
        ...owned(),
        ...expiry(),
        slug,
        provider,
        name: slug.split('/').at(-1),
        status: 'indexing',
      })
    else {
      repo.status = 'indexing'
      await repo.save()
    }
    try {
      await clearChildren(repo._id)
      const revisions = await getRevisions()
      let warningCount = 0
      for (const [order, rev] of revisions.entries()) {
        const index = indexFiles(rev.files, rev.configs)
        const unresolved = index.files.reduce((s, f) => s + f.unresolved, 0),
          parseErrors = index.files.filter((f) => f.parseErrors).length
        warningCount += unresolved + parseErrors + index.configWarnings.length
        const snap = await Snapshot.create({
          repositoryId: repo._id,
          ref: rev.ref,
          revision: rev.revision,
          ...expiry(),
          order,
          skipped: rev.skipped,
          parserVersion,
          aliasCount: index.aliasCount,
          configWarnings: index.configWarnings,
          fileCount: index.files.length,
          edgeCount: index.edges.length,
          unresolved,
          parseErrors,
        })
        await File.insertMany(
          index.files.map((file) => ({ ...file, ...expiry(), snapshotId: snap._id })),
        )
        await Dependency.insertMany(
          index.edges.map((edge) => ({ ...edge, ...expiry(), snapshotId: snap._id })),
        )
      }
      repo.status = 'ready'
      repo.sourceCount = revisions.at(-1)!.files.length
      repo.revisionCount = revisions.length
      repo.warningCount = warningCount
      await repo.save()
      return repo
    } catch (err) {
      repo.status = 'failed'
      await repo.save()
      throw err
    }
  })
}
export async function readyRepo(id: string | mongoose.Types.ObjectId) {
  const repo = required(await Repo.findOne({ _id: id, ...owned() }).exec(), 'Repository')
  if (repo.status !== 'ready')
    throw new Problem(
      409,
      'NOT_READY',
      'Repository is ' + repo.status + '. Retry the import or remove the repository.',
    )
  return repo
}
export async function deleteRepository(id: string) {
  const repo = required(await Repo.findOne({ _id: id, ...owned() }).exec(), 'Repository')
  return exclusive(writerKey(repo.slug), async () => {
    repo.status = 'deleting'
    await repo.save()
    await clearChildren(repo._id)
    await repo.deleteOne()
  })
}
export async function snapshot(id: string) {
  const snap = required(await Snapshot.findById(id).exec(), 'Snapshot')
  await readyRepo(snap.repositoryId)
  return snap
}
export async function readGraph(id: string) {
  const snap = await snapshot(id)
  const [nodes, edges] = await Promise.all([
    File.find({ snapshotId: id }, 'path isTest parseErrors unresolved -_id')
      .sort({ path: 1 })
      .lean(),
    Dependency.find({ snapshotId: id }, 'from to -_id').lean(),
  ])
  return { snapshot: snapshotView(snap), nodes, edges }
}
async function readIndex(id: string) {
  const [files, edges, meta] = await Promise.all([
    File.find({ snapshotId: id }).sort({ path: 1 }).lean(),
    Dependency.find({ snapshotId: id }).lean(),
    Snapshot.findById(id, 'aliasCount configWarnings').lean(),
  ])
  return {
    files,
    edges,
    aliasCount: meta?.aliasCount ?? undefined,
    configWarnings: meta?.configWarnings,
  }
}
export async function createReport(
  repoId: string,
  baseId: string,
  targetId: string,
  title?: string,
) {
  const repo = await readyRepo(repoId)
  return exclusive(writerKey(repo.slug), async () => {
    await readyRepo(repoId)
    const snaps = await Snapshot.find({ repositoryId: repoId, _id: { $in: [baseId, targetId] } })
    if (snaps.length !== 2)
      throw new Problem(
        400,
        'SNAPSHOT_PAIR',
        'Select two different snapshots from this repository.',
      )
    const base = snaps.find((s) => String(s._id) === baseId)!,
      target = snaps.find((s) => String(s._id) === targetId)!
    if (scope.getStore() && (await Analysis.countDocuments(owned())) >= 20)
      throw new Problem(
        409,
        'WORKSPACE_LIMIT',
        'Remove a saved report before creating another (limit 20).',
      )
    const [a, b] = await Promise.all([readIndex(baseId), readIndex(targetId)])
    const result = analyze(a, b)
    if (mongoose.mongo.BSON.calculateObjectSize(result) > limits.reportBytes)
      throw new Problem(422, 'REPORT_LIMIT', 'Result exceeds the saved report size limit.')
    return Analysis.create({
      ...owned(),
      ...expiry(),
      repositoryId: repo._id,
      repository: repo.slug,
      baselineSnapshotId: base._id,
      targetSnapshotId: target._id,
      baseRef: base.ref,
      targetRef: target.ref,
      baseRevision: base.revision,
      targetRevision: target.revision,
      title: title ?? target.ref + ' review',
      result,
    })
  })
}
export async function getReport(id: string) {
  const report = required(await Analysis.findOne({ _id: id, ...owned() }).lean(), 'Report')
  await readyRepo(report.repositoryId)
  if (!report.baseRevision || !report.targetRevision) {
    const snapshots = await Snapshot.find(
      { _id: { $in: [report.baselineSnapshotId, report.targetSnapshotId] } },
      'revision',
    ).lean()
    report.baseRevision = snapshots.find((s) => s._id.equals(report.baselineSnapshotId))?.revision
    report.targetRevision = snapshots.find((s) => s._id.equals(report.targetSnapshotId))?.revision
  }
  return report
}
export async function reportGraph(id: string) {
  const r = await getReport(id)
  const [a, b] = await Promise.all([
    readGraph(String(r.baselineSnapshotId)),
    readGraph(String(r.targetSnapshotId)),
  ])
  const nodes = new Map([...a.nodes, ...b.nodes].map((n) => [n.path, n]))
  const old = new Set(a.nodes.map((n) => n.path)),
    current = new Set(b.nodes.map((n) => n.path))
  const edgesByPair = new Map<string, { from: string; to: string; presence: string }>()
  for (const [revision, graph] of [
    ['baseline', a],
    ['target', b],
  ] as const) {
    for (const { from, to } of graph.edges) {
      const key = JSON.stringify([from, to])
      edgesByPair.set(key, { from, to, presence: edgesByPair.has(key) ? 'both' : revision })
    }
  }
  const edges = [...edgesByPair.values()]
  return {
    nodes: [...nodes.values()].map((n) => ({
      ...n,
      presence: current.has(n.path) ? (old.has(n.path) ? 'both' : 'target') : 'baseline',
    })),
    edges,
  }
}
export async function reportDiff(id: string, path: string) {
  const r = await getReport(id)
  if (!r.result.changes.some((c) => c.path === path))
    throw new Problem(404, 'NOT_CHANGED', 'Path is outside this change set.')
  const [a, b] = await Promise.all([
    File.findOne({ snapshotId: r.baselineSnapshotId, path }, 'content').lean(),
    File.findOne({ snapshotId: r.targetSnapshotId, path }, 'content').lean(),
  ])
  return { path, parts: lineDiff(a?.content ?? '', b?.content ?? '') }
}
