import { catalogRouter } from './github/catalog.js'
import { markdown, pdf } from './analysis/export.js'
import express, { type ErrorRequestHandler, type Response } from 'express'
import helmet from 'helmet'
import { publicAuth } from './auth/http.js'
import { owned } from './auth/scope.js'
import { importLimits, type Hosting } from './config.js'
import { rateLimit } from 'express-rate-limit'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import mongoose from 'mongoose'
import { z } from 'zod'
import { Repo, Snapshot, File, Dependency, Analysis } from './db/models.js'
import { historyView, repositoryView, snapshotView, reportView } from './db/views.js'
import * as workspace from './db/workspace.js'
import { Problem, required } from './lib/errors.js'
import { demoRevisions } from './fixtures/demo.js'
import {
  pullRequest,
  importPullRequest,
  importGitHub,
  repositorySlug,
  reference,
} from './github/provider.js'
const objectId = z.string().regex(/^[a-f\d]{24}$/, 'Invalid resource ID.')
const empty = z.object({}).strict()
const pagination = {
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(30),
  q: z.string().max(128).default(''),
}
const search = z.object(pagination).strict()
const singleFile = z.object({ path: z.string().min(1).max(512) }).strict()
const match = (value: string) => ({
  $regex: value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  $options: 'i',
})
const historyFields =
  'repositoryId repository title baseRef targetRef createdAt result.metrics result.risk.score result.risk.band'
function send(res: Response, data: unknown, status = 200) {
  res.status(status).json({ success: true, data })
}
export function makeApp(hosted?: Hosting) {
  const app = express()
  app.disable('x-powered-by')
  if (hosted) app.set('trust proxy', 1)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'script-src': ["'self'"],
          'style-src': ["'self'", "'unsafe-inline'"],
          'font-src': ["'self'"],
          'connect-src': ["'self'"],
          'upgrade-insecure-requests': null,
        },
      },
      strictTransportSecurity: hosted ? { maxAge: 31536000 } : false,
    }),
  )
  app.use((req, res, next) => {
    const requestId = randomUUID()
    res.locals.requestId = requestId
    res.setHeader('X-Request-Id', requestId)
    if (process.env.NODE_ENV !== 'test')
      res.on('finish', () =>
        console.info(JSON.stringify({ requestId, method: req.method, status: res.statusCode })),
      )
    if (hosted) {
      res.setHeader('Cache-Control', 'private, no-store')
      res.setHeader('Vercel-CDN-Cache-Control', 'no-store')
    }
    if (!hosted && !['localhost', '127.0.0.1', '[::1]'].includes(req.hostname))
      return next(new Problem(403, 'LOCAL_ONLY', 'Use a local workspace address.'))
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin')
      if (hosted && origin !== hosted.origin)
        return next(new Problem(403, 'ORIGIN', 'Use the published TracePilot application.'))
      if (
        req.get('x-tracepilot-client') !== 'workspace' ||
        (!hosted &&
          origin &&
          !['http://' + req.get('host'), 'http://127.0.0.1:5173', 'http://localhost:5173'].includes(
            origin,
          ))
      )
        return next(
          new Problem(403, 'LOCAL_ONLY', 'Use the local TracePilot workspace to make changes.'),
        )
    }
    next()
  })
  app.use(express.json({ limit: '16kb' }))
  app.get('/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1
    res.status(ready ? 200 : 503).json({ ready })
  })
  const api = express.Router()
  api.use(
    rateLimit({
      windowMs: 60000,
      limit: 600,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: (_q, _r, next) =>
        next(new Problem(429, 'RATE_LIMIT', 'Too many requests. Retry in a minute.')),
    }),
  )
  if (hosted) api.use(publicAuth(hosted))
  else api.get('/auth/me', (_req, res) => send(res, { mode: 'local', user: null }))
  api.use('/github', catalogRouter())
  api.use((req, _res, next) => {
    if (mongoose.connection.readyState !== 1)
      throw new Problem(
        503,
        'DATABASE_UNAVAILABLE',
        'MongoDB is unavailable. Retry after reconnecting.',
      )
    if (
      !['/analyses', '/repositories'].includes(req.path) &&
      !/^\/snapshots\/[^/]+\/(files|file)$|^\/analyses\/[^/]+\/diff$/.test(req.path)
    )
      empty.parse(req.query)
    if (
      !['/repositories/import'].includes(req.path) &&
      !(req.method === 'POST' && /^\/repositories\/[^/]+\/analyses$/.test(req.path))
    )
      empty.parse(req.body ?? {})
    next()
  })
  for (const key of ['repoId', 'snapshotId', 'analysisId'])
    api.param(key, (_req, _res, next, value) => {
      objectId.parse(value)
      next()
    })
  api.get('/import-limits', (_req, res) => send(res, importLimits))
  api.get('/dashboard', async (_req, res) => {
    const [totals, reports, high, recent] = await Promise.all([
      Repo.aggregate([
        { $match: { ...owned(), status: 'ready' } },
        { $group: { _id: null, repositories: { $sum: 1 }, files: { $sum: '$sourceCount' } } },
      ]),
      Analysis.countDocuments(owned()),
      Analysis.countDocuments({ ...owned(), 'result.risk.score': { $gte: 60 } }),
      Analysis.find(owned(), historyFields).sort({ createdAt: -1 }).limit(5).lean(),
    ])
    send(res, {
      repositories: totals[0]?.repositories ?? 0,
      files: totals[0]?.files ?? 0,
      reports,
      high,
      recent: recent.map(historyView),
    })
  })
  api.post('/repositories/demo', async (req, res) => {
    empty.parse(req.query)
    send(
      res,
      repositoryView(
        await workspace.storeRepository('tracepilot/checkout-api', 'demo', async () =>
          demoRevisions(),
        ),
      ),
      201,
    )
  })
  api.post(
    '/repositories/import',
    rateLimit({
      windowMs: 60000,
      limit: importLimits.perMinute,
      handler: (_q, _r, next) =>
        next(new Problem(429, 'IMPORT_RATE', 'Try another import in a minute.')),
    }),
    async (req, res) => {
      const body = z
        .union([
          z.object({ pullRequestUrl: z.string().trim().max(300) }).strict(),
          z
            .object({
              repository: z.string().trim().min(1).max(256),
              baseRef: reference,
              targetRef: reference,
            })
            .strict(),
        ])
        .parse(req.body)
      if ('pullRequestUrl' in body) {
        const { slug, number } = pullRequest(body.pullRequestUrl)
        const repo = await workspace.storeRepository(slug + '#' + number, 'github', () =>
          importPullRequest(body.pullRequestUrl),
        )
        send(res, repositoryView(repo), 201)
        return
      }
      if (body.baseRef === body.targetRef)
        throw new Problem(400, 'IDENTICAL_REFS', 'Choose two different refs.')
      const slug = repositorySlug(body.repository)
      send(
        res,
        repositoryView(
          await workspace.storeRepository(slug, 'github', () =>
            importGitHub(slug, body.baseRef, body.targetRef),
          ),
        ),
        201,
      )
    },
  )
  api.get('/repositories', async (req, res) => {
    const { page, limit, q } = search.parse(req.query),
      filter = { ...owned(), ...(q ? { slug: match(q) } : {}) }
    const [items, total] = await Promise.all([
      Repo.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Repo.countDocuments(filter),
    ])
    send(res, { items: items.map(repositoryView), total, page, limit })
  })
  api.get('/repositories/:repoId', async (req, res) =>
    send(
      res,
      repositoryView(
        required(
          await Repo.findOne({ _id: req.params.repoId, ...owned() })
            .lean()
            .exec(),
          'Repository',
        ),
      ),
    ),
  )
  api.delete('/repositories/:repoId', async (req, res) => {
    await workspace.deleteRepository(req.params.repoId)
    res.sendStatus(204)
  })
  api.get('/repositories/:repoId/snapshots', async (req, res) => {
    await workspace.readyRepo(req.params.repoId)
    send(
      res,
      (await Snapshot.find({ repositoryId: req.params.repoId }).sort({ order: 1 }).lean()).map(
        snapshotView,
      ),
    )
  })
  api.get('/snapshots/:snapshotId/graph', async (req, res) =>
    send(res, await workspace.readGraph(req.params.snapshotId)),
  )
  api.get('/snapshots/:snapshotId/files', async (req, res) => {
    await workspace.snapshot(req.params.snapshotId)
    const { q, page, limit } = search.parse(req.query),
      filter = { snapshotId: req.params.snapshotId, ...(q ? { path: match(q) } : {}) }
    const [items, total] = await Promise.all([
      File.find(filter, 'path bytes hash isTest language unresolved parseErrors -_id')
        .sort({ path: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      File.countDocuments(filter),
    ])
    send(res, { items, total, page, limit })
  })
  api.get('/snapshots/:snapshotId/file', async (req, res) => {
    const snapshotId = req.params.snapshotId,
      { path } = singleFile.parse(req.query)
    await workspace.snapshot(snapshotId)
    const [file, imports, importers] = await Promise.all([
      File.findOne({ snapshotId, path }, '-_id -snapshotId -createdAt -updatedAt').lean(),
      Dependency.find({ snapshotId, from: path }, 'from to evidence -_id').lean(),
      Dependency.find({ snapshotId, to: path }, 'from to evidence -_id').lean(),
    ])
    send(res, { file: required(file, 'Source file'), imports, importers })
  })
  api.post('/repositories/:repoId/analyses', async (req, res) => {
    const b = z
      .object({
        baselineSnapshotId: objectId,
        targetSnapshotId: objectId,
        title: z.string().trim().min(1).max(100).optional(),
      })
      .strict()
      .parse(req.body)
    send(
      res,
      reportView(
        await workspace.createReport(
          req.params.repoId,
          b.baselineSnapshotId,
          b.targetSnapshotId,
          b.title,
        ),
      ),
      201,
    )
  })
  api.get('/analyses', async (req, res) => {
    const { page, limit, q, repositoryId, order } = z
      .object({
        ...pagination,
        repositoryId: objectId.optional(),
        order: z.enum(['newest', 'oldest']).default('newest'),
      })
      .strict()
      .parse(req.query)
    const filter = {
      ...owned(),
      ...(repositoryId ? { repositoryId } : {}),
      ...(q ? { $or: [{ title: match(q) }, { repository: match(q) }] } : {}),
    }
    const [items, total] = await Promise.all([
      Analysis.find(filter, historyFields)
        .sort({ createdAt: order === 'oldest' ? 1 : -1, _id: order === 'oldest' ? 1 : -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Analysis.countDocuments(filter),
    ])
    send(res, { items: items.map(historyView), total, page, limit })
  })
  api.get('/analyses/:analysisId', async (req, res) =>
    send(res, reportView(await workspace.getReport(req.params.analysisId))),
  )
  api.get(
    '/analyses/:analysisId/export/:format',
    rateLimit({
      windowMs: 60000,
      limit: 30,
      handler: (_q, _r, next) =>
        next(new Problem(429, 'EXPORT_LIMIT', 'Wait a minute before exporting another report.')),
    }),
    async (req, res) => {
      const format = z.enum(['md', 'pdf']).parse(req.params.format)
      const report = reportView(await workspace.getReport(req.params.analysisId))
      const file = format === 'md' ? markdown(report) : await pdf(report)
      res
        .set('Cache-Control', 'private, no-store')
        .attachment('tracepilot-' + report._id + '.' + format)
        .type(format === 'md' ? 'text/markdown' : 'application/pdf')
        .send(file)
    },
  )
  api.get('/analyses/:analysisId/graph', async (req, res) =>
    send(res, await workspace.reportGraph(req.params.analysisId)),
  )
  api.get('/analyses/:analysisId/diff', async (req, res) =>
    send(res, await workspace.reportDiff(req.params.analysisId, singleFile.parse(req.query).path)),
  )
  api.delete('/analyses/:analysisId', async (req, res) => {
    required(
      await Analysis.findOneAndDelete({ _id: req.params.analysisId, ...owned() }),
      'Analysis',
    )
    res.sendStatus(204)
  })
  app.use('/api/v1', api)
  app.use('/api', () => {
    throw new Problem(404, 'NOT_FOUND', 'Unknown API endpoint.')
  })
  const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url))
  if (existsSync(dist + 'index.html')) {
    app.use(express.static(dist))
    app.get('/{*page}', (_req, res) => res.sendFile(dist + 'index.html'))
  }
  app.use(() => {
    throw new Problem(404, 'NOT_FOUND', 'Route was not found.')
  })
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    let fault: Problem
    let details: { field: string; message: string }[] | undefined
    if (err instanceof Problem) fault = err
    else if (err instanceof z.ZodError) {
      fault = new Problem(400, 'VALIDATION_ERROR', 'Check the request fields.')
      details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
    } else if (err.type === 'entity.parse.failed')
      fault = new Problem(400, 'INVALID_JSON', 'Request body must be valid JSON.')
    else if (err.type === 'entity.too.large')
      fault = new Problem(413, 'BODY_LIMIT', 'Request body exceeds 16 KiB.')
    else if (err.code === 11000)
      fault = new Problem(409, 'DUPLICATE', 'This resource already exists.')
    else if (/MongoNetwork|MongoServerSelection|MongoNotConnected/.test(err.name))
      fault = new Problem(
        503,
        'DATABASE_UNAVAILABLE',
        'MongoDB connection interrupted. Retry shortly.',
      )
    else {
      fault = new Problem(500, 'INTERNAL_ERROR', 'The operation could not be completed.')
      console.error(JSON.stringify({ requestId: res.locals.requestId, errorType: err.name }))
    }
    res.status(fault.status).json({
      success: false,
      error: {
        code: fault.code,
        message: fault.message,
        details,
        requestId: res.locals.requestId,
      },
    })
  }
  app.use(errors)
  return app
}
