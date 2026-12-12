import type { Edge } from './indexer.js'
export function unionEdges(base: Edge[], target: Edge[]) {
  type UnionEdge = {
    from: string
    to: string
    baseline: Edge['evidence']
    target: Edge['evidence']
  }
  const map = new Map<string, UnionEdge>()
  for (const [side, edges] of [
    ['baseline', base],
    ['target', target],
  ] as const) {
    for (const edge of edges) {
      const key = JSON.stringify([edge.from, edge.to])
      const row = map.get(key) ?? { from: edge.from, to: edge.to, baseline: [], target: [] }
      row[side] = edge.evidence
      map.set(key, row)
    }
  }
  return [...map.values()]
}
export function reverseGraph(edges: { from: string; to: string }[]) {
  const sets = new Map<string, Set<string>>()
  for (const { from, to } of edges) {
    const row = sets.get(to) ?? new Set<string>()
    row.add(from)
    sets.set(to, row)
  }
  return new Map([...sets].map(([p, s]) => [p, [...s].sort()]))
}
export interface Visit {
  path: string
  distance: number
  next: string | null
  seed: string
}
export function traverse(seeds: string[], reverse: Map<string, string[]>) {
  const queue = [...new Set(seeds)].sort()
  const visits = new Map<string, Visit>(
    queue.map((path) => [path, { path, distance: 0, next: null, seed: path }]),
  )
  for (let i = 0; i < queue.length; i++) {
    const parent = visits.get(queue[i])!
    for (const path of reverse.get(parent.path) ?? []) {
      if (visits.has(path)) continue
      visits.set(path, {
        path,
        distance: parent.distance + 1,
        next: parent.path,
        seed: parent.seed,
      })
      queue.push(path)
    }
  }
  return visits
}
