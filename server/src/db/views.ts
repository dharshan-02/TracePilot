import type { InferSchemaType, Types } from 'mongoose'
import type { Repo, Snapshot, Report } from './models.js'
type WithId = { _id: Types.ObjectId }
type RepositoryRow = InferSchemaType<typeof Repo.schema> & WithId
type SnapshotRow = InferSchemaType<typeof Snapshot.schema> & WithId
export function repositoryView(row: RepositoryRow) {
  const { _id, slug, name, provider, status, sourceCount, revisionCount, warningCount, createdAt } =
    row
  return { _id, slug, name, provider, status, sourceCount, revisionCount, warningCount, createdAt }
}
export function snapshotView(row: SnapshotRow) {
  const {
    _id,
    ref,
    revision,
    fileCount,
    edgeCount,
    skipped,
    unresolved,
    parseErrors,
    parserVersion,
  } = row
  return {
    _id,
    ref,
    revision,
    fileCount,
    edgeCount,
    skipped,
    unresolved,
    parseErrors,
    parserVersion,
    aliasCount: row.aliasCount,
    configWarnings: row.configWarnings ?? [],
  }
}
interface ReportRow extends WithId {
  repositoryId: Types.ObjectId
  repository: string
  title: string
  baseRef: string
  targetRef: string
  createdAt: Date
  baselineSnapshotId: Types.ObjectId
  targetSnapshotId: Types.ObjectId
  result: Report
  baseRevision?: string
  targetRevision?: string
}
export function historyView(row: ReportRow) {
  const { _id, repositoryId, repository, title, baseRef, targetRef, createdAt } = row
  const {
    metrics,
    risk: { score, band },
  } = row.result
  return {
    _id,
    repositoryId,
    repository,
    title,
    baseRef,
    targetRef,
    createdAt,
    result: { metrics, risk: { score, band } },
  }
}
export function reportView(row: ReportRow) {
  const { baselineSnapshotId, targetSnapshotId, baseRevision, targetRevision, result } = row
  return {
    ...historyView(row),
    baselineSnapshotId,
    targetSnapshotId,
    baseRevision,
    targetRevision,
    result,
  }
}
