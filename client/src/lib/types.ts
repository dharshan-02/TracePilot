export interface Repository {
  _id: string
  name: string
  slug: string
  provider: 'demo' | 'github'
  status: 'ready' | 'failed' | 'indexing' | 'deleting'
  sourceCount: number
  revisionCount: number
  warningCount: number
  createdAt: string
}
export interface Snapshot {
  _id: string
  ref: string
  revision: string
  fileCount: number
  edgeCount: number
  aliasCount?: number
  configWarnings?: string[]
  skipped: number
  unresolved: number
  parseErrors: number
}
export interface Metrics {
  changed: number
  direct: number
  indirect: number
  tests: number
}
export interface HistoryRow {
  _id: string
  repositoryId: string
  repository: string
  title: string
  baseRef: string
  targetRef: string
  createdAt: string
  result: { metrics: Metrics; risk: { score: number | null; band: string } }
}
export interface Change {
  path: string
  type: string
  added: number
  removed: number
  isTest: boolean
}
export interface Visit {
  path: string
  distance: number
  next: string
  seed: string
  isTest: boolean
}
export interface TestCandidate {
  path: string
  reason: string
  distance: number | null
  related: string
}
export interface SavedReport extends HistoryRow {
  baseRevision?: string
  targetRevision?: string
  baselineSnapshotId: string
  targetSnapshotId: string
  result: HistoryRow['result'] & {
    impact: Visit[]
    changes: Change[]
    tests: TestCandidate[]
    engineVersion: string
    aliases?: { baseline: number | null; target: number | null }
    riskVersion: string
    warnings: string[]
    risk: {
      factors: {
        label: string
        weight: number
        value: number
        contribution: number
        detail: string
      }[]
      gap: string[]
    }
  }
}
export interface Page<T> {
  items: T[]
  page: number
  total: number
  limit: number
}
export interface Dashboard {
  repositories: number
  files: number
  reports: number
  high: number
  recent: HistoryRow[]
}
export interface ModuleNode {
  path: string
  isTest: boolean
  parseErrors: number
  unresolved: number
  presence?: string
}
export interface Relation {
  from: string
  to: string
  presence?: string
}
export interface Graph {
  nodes: ModuleNode[]
  edges: Relation[]
}
export interface EvidenceEdge extends Relation {
  evidence: { kind: string; line: number; specifier: string }[]
}
export interface FileDetail {
  file: ModuleNode & { content: string; warnings: string[] }
  imports: EvidenceEdge[]
  importers: EvidenceEdge[]
}
