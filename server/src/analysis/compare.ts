import { diffLines } from 'diff'
import type { FileRecord } from './indexer.js'
import { Problem } from '../lib/errors.js'
export function lineDiff(before: string, after: string) {
  const parts = diffLines(before, after, { maxEditLength: 2400, timeout: 1500 })
  if (!parts)
    throw new Problem(
      422,
      'DIFF_LIMIT',
      'This revision pair exceeds the line-diff computation budget.',
    )
  return parts.map((p) => ({
    kind: p.added ? 'added' : p.removed ? 'removed' : 'context',
    count: p.count,
    text: p.value,
  }))
}
export function compare(base: FileRecord[], target: FileRecord[]) {
  const old = new Map(base.map((f) => [f.path, f])),
    current = new Map(target.map((f) => [f.path, f]))
  return [...new Set([...old.keys(), ...current.keys()])].sort().flatMap((path) => {
    const a = old.get(path),
      b = current.get(path)
    if (a?.hash === b?.hash && a?.aliasHash === b?.aliasHash) return []
    const parts = lineDiff(a?.content ?? '', b?.content ?? '')
    return [
      {
        path,
        type: !a ? 'added' : !b ? 'deleted' : a.hash === b.hash ? 'remapped' : 'modified',
        isTest: (a ?? b)!.isTest,
        added: parts.filter((p) => p.kind === 'added').reduce((s, p) => s + p.count, 0),
        removed: parts.filter((p) => p.kind === 'removed').reduce((s, p) => s + p.count, 0),
      },
    ]
  })
}
