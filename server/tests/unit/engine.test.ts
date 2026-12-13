import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoRevisions } from '../../src/fixtures/demo.js'
import { indexFiles, eligible } from '../../src/analysis/indexer.js'
import { analyze } from '../../src/analysis/report.js'
import { reverseGraph, traverse, unionEdges } from '../../src/analysis/impact.js'
import { compare, lineDiff } from '../../src/analysis/compare.js'
const index = (entries: Record<string, string>) =>
  indexFiles(Object.entries(entries).map(([path, content]) => ({ path, content })))
const [base, auth, price] = demoRevisions().map((r) => indexFiles(r.files, r.configs))
test('session scenario has one direct and two indirect production dependents and stable test reasons', () => {
  const r = analyze(base, auth)
  assert.deepEqual(r.metrics, { changed: 1, direct: 1, indirect: 2, tests: 2 })
  assert.deepEqual(
    r.changes.map((c) => c.path),
    ['src/auth/session.ts'],
  )
  assert.deepEqual(
    r.impact.filter((v) => !v.isTest).map((v) => [v.path, v.distance]),
    [
      ['src/middleware/auth.ts', 1],
      ['src/routes/account.ts', 2],
      ['src/routes/checkout.ts', 2],
    ],
  )
  assert.deepEqual(
    r.tests.map((t) => [t.path, t.distance]),
    [
      ['tests/session.test.ts', 1],
      ['tests/account.test.ts', 3],
    ],
  )
  assert.deepEqual(
    r.risk.factors.map((f) => f.value),
    [50, 1, 100, 0],
  )
  assert.equal(r.risk.score, 38)
  assert.equal(r.risk.band, 'Moderate')
})
test('root test scripts and type tests are not counted as production dependents', () => {
  const rev = (value: string) =>
    index({
      'index.js': value,
      'test.js': "require('./index')",
      'index.test-d.ts': "import './index'",
      'contest.js': "require('./index')",
    })
  const report = analyze(rev('export default 1'), rev('export default 2'))
  assert.deepEqual(report.metrics, { changed: 1, direct: 1, indirect: 0, tests: 2 })
  assert.deepEqual(report.tests.map((t) => t.path).sort(), ['index.test-d.ts', 'test.js'])
})
test('independent price scenario traverses only catalog imports', () => {
  const r = analyze(base, price)
  assert.deepEqual(
    r.changes.map((c) => c.path),
    ['src/utils/format.ts'],
  )
  assert.deepEqual(r.impact.map((v) => v.path).sort(), [
    'src/routes/catalog.ts',
    'src/services/catalog.ts',
    'tests/catalog.test.ts',
  ])
})
test('AST collects re-exports, side effects, TSX, index resolution, JS remapping and literal loads', () => {
  const i = index({
    'src/a.tsx':
      'import "./dir";\nexport * from "./dir/index.js";\nrequire("./dir"); import("./dir");\nimport x from "external"; import(someName);\nimport "../../escape"; const ui=<div/>;',
    'src/dir/index.ts': 'export const x=1;',
  })
  assert.equal(i.edges.length, 1)
  assert.deepEqual(
    i.edges[0].evidence.map((e) => [e.kind, e.line]),
    [
      ['import', 1],
      ['re-export', 2],
      ['require', 3],
      ['dynamic import', 3],
    ],
  )
  assert.equal(i.files[0].unresolved, 1)
  assert.equal(i.files[0].parseErrors, 0)
})
test('TypeScript resolves emitted extensions to source before JavaScript or directory lookalikes', () => {
  const snapshot = index({
    'view.tsx': 'import "./card.jsx"; import "./card.js"; import "./panel.jsx"; import "./icon.js"',
    'card.tsx': '',
    'card.ts': '',
    'card.js': '',
    'card.jsx': '',
    'panel.tsx': '',
    'panel.jsx/index.ts': '',
    'icon.jsx': '',
    'runtime.js': 'import "./card.js"; import "./card.jsx"',
  })
  assert.deepEqual(
    snapshot.edges.map(({ from, to }) => [from, to]),
    [
      ['view.tsx', 'card.tsx'],
      ['view.tsx', 'card.ts'],
      ['view.tsx', 'panel.tsx'],
      ['view.tsx', 'icon.jsx'],
      ['runtime.js', 'card.js'],
      ['runtime.js', 'card.jsx'],
    ],
  )
})
test('TypeScript import assignments resolve external module references but skip namespace aliases', () => {
  const snapshot = index({
    'dep.ts': 'export = 42',
    'consumer.ts': [
      'import dep = require("./dep")',
      'import missing = require("./absent")',
      'import external = require("external")',
      'import alias = Namespace.Value',
    ].join('\n'),
  })
  assert.deepEqual(snapshot.edges, [
    {
      from: 'consumer.ts',
      to: 'dep.ts',
      evidence: [{ kind: 'import equals', line: 1, specifier: './dep' }],
    },
  ])
  const consumer = snapshot.files.find((f) => f.path === 'consumer.ts')!
  assert.equal(consumer.parseErrors, 0)
  assert.equal(consumer.unresolved, 1)
  assert.match(consumer.warnings[0], /Line 2 .*unresolved .\/absent/)
})

test('dynamic import accepts options without treating computed paths or multi-argument require as imports', () => {
  const snapshot = index({
    'dep.ts': 'export const id = 42',
    'consumer.ts': [
      'const load = () => import("./dep", { with: {} })',
      'import(name, {})',
      'require("./dep", {})',
      'import("./dep", {}, {})',
    ].join('\n'),
  })
  assert.deepEqual(snapshot.edges, [
    {
      from: 'consumer.ts',
      to: 'dep.ts',
      evidence: [{ kind: 'dynamic import', line: 1, specifier: './dep' }],
    },
  ])
})

test('scope rejects escapes and generated files, malformed syntax suppresses risk', () => {
  for (const p of ['../a.ts', 'a\\b.js', 'dist/a.ts', 'a.min.js', '.env.ts', 'credentials.js'])
    assert.equal(eligible(p), false)
  const bad = index({ 'x.ts': 'export const = ;' })
  assert.ok(bad.files[0].parseErrors)
  assert.equal(analyze(base, bad).risk.score, null)
})
test('zero changes, additions, deletions and exact line counts', () => {
  assert.equal(analyze(base, base).risk.score, 0)
  const a = index({ 'a.ts': 'one\ntwo\n', 'b.ts': 'gone\n' }),
    b = index({ 'a.ts': 'one\nthree\n', 'c.ts': 'new' })
  assert.deepEqual(
    compare(a.files, b.files).map((c) => [c.type, c.added, c.removed]),
    [
      ['modified', 1, 1],
      ['deleted', 0, 1],
      ['added', 1, 0],
    ],
  )
  assert.throws(
    () =>
      lineDiff(
        Array.from({ length: 3000 }, (_, i) => 'old' + i).join('\n'),
        Array.from({ length: 3000 }, (_, i) => 'new' + i).join('\n'),
      ),
    /budget/,
  )
})
test('multi-source BFS terminates cycles, ignores duplicates and deterministically selects shortest path', () => {
  const reverse = reverseGraph(
    [
      ['c', 'b'],
      ['c', 'a'],
      ['c', 'a'],
      ['d', 'c'],
      ['a', 'd'],
    ].map(([from, to]) => ({ from, to })),
  )
  const v = traverse(['b', 'a'], reverse)
  assert.deepEqual(traverse(['a', 'b', 'a'], reverse), v)
  assert.equal(v.size, 4)
  assert.deepEqual(v.get('d'), { path: 'd', distance: 2, next: 'c', seed: 'a' })
  assert.equal(v.get('a')?.distance, 0)
  assert.equal(v.has('disconnected'), false)
})
test('deleted modules use baseline evidence and target tests only', () => {
  const old = index({
      'a.ts': 'export {}',
      'b.ts': 'import "./a"',
      'a.test.ts': 'import "./a"',
      'b.test.ts': 'import "./b"',
    }),
    now = index({ 'b.ts': 'import "./a"', 'b.test.ts': 'import "./b"' })
  const r = analyze(old, now)
  assert.equal(r.impact.find((v) => v.path === 'b.ts')?.distance, 1)
  assert.deepEqual(
    r.tests.map((t) => t.path),
    ['b.test.ts'],
  )
  const edges = unionEdges(old.edges, now.edges)
  assert.equal(edges.find((e) => e.to === 'a.ts')?.target.length, 0)
  assert.equal(edges.find((e) => e.to === 'b.ts')?.baseline[0].line, 1)
})
test('overlapping seeds each receive test credit, naming-only evidence is ranked last', () => {
  const before = index({
    'a.ts': '',
    'b.ts': '',
    'c.ts': 'import "./a"; import "./b"',
    'work.test.ts': 'import "./c"',
    'a.spec.ts': '',
  })
  const after = index({
    'a.ts': 'export {}',
    'b.ts': 'export {}',
    'c.ts': 'import "./a"; import "./b"',
    'work.test.ts': 'import "./c"',
    'a.spec.ts': '',
  })
  const r = analyze(before, after)
  assert.deepEqual(r.risk.gap, [])
  assert.deepEqual(
    r.tests.map((t) => t.reason),
    ['Transitive import', 'Filename match'],
  )
})
test('zero denominators and exact critical stems, saturating change volume', () => {
  const r = analyze(index({}), index({ 'reauth.ts': Array(300).fill('// line').join('\n') }))
  assert.deepEqual(
    r.risk.factors.map((f) => f.value),
    [0, 100, 0, 100],
  )
  assert.equal(r.risk.score, 45)
  assert.equal(analyze(index({}), index({ 'auth.test.ts': 'export {}' })).risk.score, 0)
})
