import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indexFiles } from '../../src/analysis/indexer.js'
import { analyze } from '../../src/analysis/report.js'
import { unionEdges, traverse, reverseGraph } from '../../src/analysis/impact.js'
import { limits } from '../../src/config.js'
const src = (path: string, content: string) => ({ path, content })
test('enforces snapshot size and per-edge evidence bounds', () => {
  assert.throws(() => indexFiles([src('a.ts', 'a'.repeat(limits.fileBytes + 1))]), /limit/)
  assert.throws(() => indexFiles([src('a.ts', ''), src('a.ts', '')]), /duplicate/)
  const i = indexFiles([src('a.ts', 'import "./b";\n'.repeat(20)), src('b.ts', '')])
  assert.equal(i.edges.length, 1)
  assert.equal(i.edges[0].evidence.length, limits.evidence)
})
test('conservative path may cross revisions while each edge retains its own provenance', () => {
  const base = indexFiles([src('a.ts', 'export {}'), src('b.ts', 'import "./a"'), src('c.ts', '')])
  const target = indexFiles([src('a.ts', ''), src('b.ts', ''), src('c.ts', 'import "./b"')])
  const edges = unionEdges(base.edges, target.edges),
    visit = traverse(['a.ts'], reverseGraph(edges))
  assert.deepEqual(visit.get('c.ts'), { path: 'c.ts', distance: 2, next: 'b.ts', seed: 'a.ts' })
  assert.deepEqual(
    edges.map((e) => [e.from, e.baseline.length, e.target.length]),
    [
      ['b.ts', 1, 0],
      ['c.ts', 0, 1],
    ],
  )
})
test('renames conservatively expose both paths and zero-impact changes remain reviewable', () => {
  const a = indexFiles([src('before.ts', 'export {}')]),
    b = indexFiles([src('after.ts', 'export {}')])
  const r = analyze(a, b)
  assert.deepEqual(
    r.changes.map((c) => c.type),
    ['added', 'deleted'],
  )
  assert.deepEqual(r.metrics, { changed: 2, direct: 0, indirect: 0, tests: 0 })
  assert.equal(r.risk.gap.length, 2)
})
test('overall risk clamps at 100, changed tests count toward line volume', () => {
  const file = (t: string) =>
    indexFiles([src('security.ts', t), src('other.ts', 'import "./security"')])
  const r = analyze(file(''), file('// changed\n'.repeat(200)))
  assert.equal(r.risk.score, 100)
  assert.equal(r.risk.band, 'Critical')
  const testOnly = analyze(
    indexFiles([]),
    indexFiles([src('x.spec.ts', '// changed\n'.repeat(200))]),
  )
  assert.equal(testOnly.risk.score, 25)
  assert.equal(testOnly.tests[0].reason, 'Changed test')
})
