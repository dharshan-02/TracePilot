import mongoose, { Schema, model } from 'mongoose'
import type { FileRecord, Edge } from '../analysis/indexer.js'
import type { analyze } from '../analysis/report.js'
const opts = { versionKey: false, timestamps: true } as const
const id = { type: Schema.Types.ObjectId, required: true, index: true } as const
const owner = { type: String, default: null, index: true }
const expiresAt = { type: Date, expires: 0 }
const short = { type: String, required: true, maxlength: 512 } as const
const repoSchema = new Schema(
  {
    name: short,
    slug: short,
    owner,
    expiresAt,
    provider: { type: String, enum: ['github', 'demo'], required: true },
    status: { type: String, enum: ['indexing', 'ready', 'failed', 'deleting'], required: true },
    sourceCount: { type: Number, default: 0 },
    revisionCount: { type: Number, default: 0 },
    warningCount: { type: Number, default: 0 },
  },
  opts,
)
repoSchema.index({ owner: 1, slug: 1 }, { unique: true })
export const Repo = model('Repository', repoSchema)
const snapSchema = new Schema(
  {
    repositoryId: id,
    expiresAt,
    ref: short,
    revision: short,
    fileCount: { type: Number, required: true },
    edgeCount: Number,
    skipped: Number,
    unresolved: Number,
    parseErrors: Number,
    order: Number,
    aliasCount: Number,
    configWarnings: [String],
    parserVersion: { type: String, default: 'ts-ast-v1' },
  },
  opts,
)
snapSchema.index({ repositoryId: 1, revision: 1 }, { unique: true })
export const Snapshot = model('Snapshot', snapSchema)
type StoredFile = FileRecord & { expiresAt?: Date; snapshotId: mongoose.Types.ObjectId }
const fileSchema = new Schema<StoredFile>(
  {
    snapshotId: id,
    expiresAt,
    path: short,
    hash: short,
    aliasHash: String,
    bytes: Number,
    isTest: Boolean,
    language: String,
    parseErrors: Number,
    unresolved: Number,
    warnings: [String],
    content: { type: String, default: '' },
  },
  opts,
)
fileSchema.index({ snapshotId: 1, path: 1 }, { unique: true })
export const File = model('SourceFile', fileSchema)
const evidence = new Schema({ line: Number, specifier: String, kind: String }, { _id: false })
const edgeSchema = new Schema<Edge & { expiresAt?: Date; snapshotId: mongoose.Types.ObjectId }>(
  { expiresAt, snapshotId: id, from: short, to: short, evidence: [evidence] },
  opts,
)
edgeSchema.index({ snapshotId: 1, from: 1, to: 1 }, { unique: true })
edgeSchema.index({ snapshotId: 1, to: 1 })
export const Dependency = model('Dependency', edgeSchema)
export type Report = ReturnType<typeof analyze>
interface Saved {
  owner?: string | null
  expiresAt?: Date
  repositoryId: mongoose.Types.ObjectId
  baselineSnapshotId: mongoose.Types.ObjectId
  targetSnapshotId: mongoose.Types.ObjectId
  title: string
  repository: string
  baseRef: string
  targetRef: string
  baseRevision?: string
  targetRevision?: string
  result: Report
  createdAt: Date
}
const analysisSchema = new Schema<Saved>(
  {
    repositoryId: id,
    owner,
    expiresAt,
    baselineSnapshotId: id,
    targetSnapshotId: id,
    title: short,
    repository: short,
    baseRef: short,
    targetRef: short,
    baseRevision: String,
    targetRevision: String,
    result: { type: Schema.Types.Mixed, required: true, immutable: true },
  },
  opts,
)
analysisSchema.index({ repositoryId: 1, createdAt: -1 })
analysisSchema.index({ createdAt: -1 })
analysisSchema.index({ owner: 1, createdAt: -1, _id: -1 })
export const Analysis = model('Analysis', analysisSchema)
export async function prepareModels() {
  await Promise.all([Repo.init(), Snapshot.init(), File.init(), Dependency.init(), Analysis.init()])
}
