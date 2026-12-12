import { posix } from 'node:path'
import { compare } from './compare.js'
import { reverseGraph, traverse, unionEdges } from './impact.js'
import type { Index } from './indexer.js'
const critical = new Set([
  'auth',
  'authentication',
  'permissions',
  'payments',
  'security',
  'database',
])
const stem = (p: string) =>
  posix
    .basename(p)
    .replace(/\.[^.]+$/, '')
    .replace(/\.(test(-d)?|spec)$/i, '')
    .toLowerCase()
export interface Recommendation {
  path: string
  related: string
  reason: string
  distance: number | null
  rank: number
}
export function analyze(base: Index, target: Index) {
  const changes = compare(base.files, target.files)
  // Keep historical snapshots consistent with the test labels stored at import time.
  const labels = new Map([...base.files, ...target.files].map((f) => [f.path, f.isTest]))
  const paths = [...labels.keys()]
  const isTest = (path: string) => labels.get(path) === true
  const seeds = changes.map((c) => c.path),
    production = changes.filter((c) => !c.isTest)
  const reverse = reverseGraph(unionEdges(base.edges, target.edges))
  const visits = traverse(seeds, reverse)
  const impact = [...visits.values()]
    .filter((v) => v.distance > 0)
    .map((v) => ({ ...v, isTest: isTest(v.path) }))
  const direct = impact.filter((v) => !v.isTest && v.distance === 1).length
  const indirect = impact.filter((v) => !v.isTest && v.distance > 1).length
  const candidates = target.files.filter((f) => f.isTest)
  const recommendations = new Map<string, Recommendation>()
  const linked = new Set<string>()
  function consider(candidate: Recommendation) {
    const old = recommendations.get(candidate.path)
    if (
      !old ||
      candidate.rank < old.rank ||
      (old.rank === candidate.rank && (candidate.distance ?? Infinity) < (old.distance ?? Infinity))
    )
      recommendations.set(candidate.path, candidate)
  }
  // Trace each seed separately for test-gap attribution when several changes reach the same test.
  for (const seed of seeds) {
    const branch = traverse([seed], reverse)
    const names = new Map<string, string>()
    for (const p of branch.keys()) if (!isTest(p) && !names.has(stem(p))) names.set(stem(p), p)
    for (const test of candidates) {
      const hit = branch.get(test.path),
        named = names.get(stem(test.path))
      if (!hit && !named) continue
      if (!isTest(seed)) linked.add(seed)
      consider({
        path: test.path,
        related: hit ? seed : named!,
        distance: hit?.distance ?? null,
        rank: hit ? Math.min(hit.distance, 2) : 3,
        reason: hit
          ? hit.distance === 0
            ? 'Changed test'
            : hit.distance === 1
              ? 'Direct import'
              : 'Transitive import'
          : 'Filename match',
      })
    }
  }
  const tests = [...recommendations.values()].sort(
    (a, b) =>
      a.rank - b.rank || (a.distance ?? 0) - (b.distance ?? 0) || a.path.localeCompare(b.path),
  )
  const eligible = paths.filter((p) => !isTest(p) && !seeds.includes(p)).length
  const lines = changes.reduce((s, c) => s + c.added + c.removed, 0)
  const criticalPaths = production
    .filter((c) =>
      [...c.path.toLowerCase().split('/').slice(0, -1), stem(c.path)].some((s) => critical.has(s)),
    )
    .map((c) => c.path)
  const gap = production.filter((c) => !linked.has(c.path)).map((c) => c.path)
  function factor(label: string, weight: number, value: number, detail: string) {
    return { label, weight, value, contribution: (value * weight) / 100, detail }
  }
  const factors = [
    factor(
      'Dependency reach',
      35,
      eligible ? (100 * (direct + indirect)) / eligible : 0,
      direct + indirect + ' of ' + eligible + ' unchanged production files',
    ),
    factor(
      'Change volume',
      25,
      Math.min(100, lines / 2),
      lines + ' source lines added or removed · cap 200',
    ),
    factor(
      'Critical modules',
      20,
      criticalPaths.length ? 100 : 0,
      criticalPaths.join(', ') || 'No critical path match',
    ),
    factor(
      'Test recommendation gap',
      20,
      production.length ? (100 * gap.length) / production.length : 0,
      gap.length + ' of ' + production.length + ' changed production files without a candidate',
    ),
  ]
  const invalid = [...base.files, ...target.files].filter((f) => f.parseErrors).length
  const unresolved = [...base.files, ...target.files].reduce((s, f) => s + f.unresolved, 0)
  const unavailable = invalid > 0 && changes.length > 0
  const warnings = [
    ...new Set([...(base.configWarnings ?? []), ...(target.configWarnings ?? [])]),
    ...(changes.some((c) => c.type === 'remapped')
      ? [
          'An unchanged file now resolves to different modules. Check both revisions in the import inspector.',
        ]
      : []),
    ...(invalid
      ? [
          invalid +
            ' file revisions have syntax diagnostics.' +
            (unavailable ? ' Review priority is unavailable.' : ''),
        ]
      : []),
    ...(unresolved
      ? [unresolved + ' unresolved local imports across both snapshots. Reach may be incomplete.']
      : []),
  ]
  const score = unavailable
    ? null
    : Math.min(100, Math.max(0, Math.round(factors.reduce((s, f) => s + f.contribution, 0))))
  return {
    engineVersion: 'file-graph-v2',
    aliases: { baseline: base.aliasCount ?? null, target: target.aliasCount ?? null },
    riskVersion: 'heuristic-v1',
    changes,
    impact,
    tests,
    warnings,
    metrics: { changed: changes.length, direct, indirect, tests: tests.length },
    risk: {
      score,
      band:
        score === null
          ? 'Unavailable'
          : score < 30
            ? 'Low'
            : score < 60
              ? 'Moderate'
              : score < 80
                ? 'High'
                : 'Critical',
      factors,
      criticalPaths,
      gap,
    },
  }
}
