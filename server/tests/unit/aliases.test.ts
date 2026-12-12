import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indexFiles, configPath } from '../../src/analysis/indexer.js'
import { analyze } from '../../src/analysis/report.js'

const source = (path: string, content = '') => ({ path, content })
const config = (content: string) => source('tsconfig.json', content)
test('JSONC paths prefer exact matches, then longest wildcard prefix and target order', () => {
  const index = indexFiles(
    [
      source(
        'page.ts',
        `import '@lib/a';import '@lib/ui/a';import '@lib/ui/b';import 'tools'; import 'external'`,
      ),
      ...[
        'src/a.ts',
        'src/ui/a.ts',
        'src/ui/b.ts',
        'src/exact.ts',
        'src/components/b/index.tsx',
        'src/tools.js',
      ].map((p) => source(p)),
    ],
    [
      config(`{ // project
 "compilerOptions":{"baseUrl":"./src","paths":{"@lib/*":["*"],"@lib/ui/*":["missing/*","components/*"],"@lib/ui/a":["exact"],},}}`),
    ],
  )
  assert.deepEqual(index.configWarnings, [])
  assert.equal(index.aliasCount, 4)
  assert.deepEqual(index.edges.map((e) => e.to).sort(), [
    'src/a.ts',
    'src/components/b/index.tsx',
    'src/exact.ts',
    'src/tools.js',
  ])
  assert.equal(
    index.edges.find((e) => e.to === 'src/tools.js')?.evidence[0].kind,
    'import via baseUrl',
  )
})
test('nested project inherits relative configuration and never borrows unrelated aliases', () => {
  const index = indexFiles(
    [source('pkg/a.ts', "import 'shared'; import 'root'"), source('shared.ts'), source('root.ts')],
    [
      config('{"compilerOptions":{"paths":{"root":["./root"]}}}'),
      source('tsconfig.base.json', '{"compilerOptions":{"paths":{"shared":["./shared"]}}}'),
      source('pkg/tsconfig.json', '{"extends":"../tsconfig.base"}'),
    ],
  )
  assert.deepEqual(
    index.edges.map((e) => e.to),
    ['shared.ts'],
  )
  assert.equal(configPath('dist/tsconfig.json'), false)
  assert.equal(configPath('pkg/tsconfig.base.json'), true)
})
test('broken configs, unsafe targets, missing aliases and cycles are bounded', () => {
  const files = [source('x.ts', "import 'lib';import './y'"), source('y.ts')]
  for (const value of [
    '{',
    '{"extends":"./tsconfig.json"}',
    '{"extends":"external"}',
    '{"compilerOptions":{"paths":{"lib":["/y"]}}}',
  ]) {
    const index = indexFiles(files, [config(value)])
    assert.equal(index.edges.length, 1)
    assert.ok(index.configWarnings.length)
  }
  const unresolved = indexFiles(files, [config('{"compilerOptions":{"paths":{"lib":["../y"]}}}')])
  assert.equal(unresolved.files[0].unresolved, 1)
})
test('an alias-only change seeds impact traversal without inventing line edits', () => {
  const files = [
    source('app.ts', "import 'lib'"),
    source('old.ts'),
    source('new.ts'),
    source('page.ts', "import './app'"),
  ]
  const rev = (target: string) =>
    indexFiles(files, [config(JSON.stringify({ compilerOptions: { paths: { lib: [target] } } }))])
  const result = analyze(rev('./old'), rev('./new'))
  assert.deepEqual(result.changes, [
    { path: 'app.ts', type: 'remapped', isTest: false, added: 0, removed: 0 },
  ])
  assert.equal(result.metrics.direct, 1)
  assert.equal(result.impact[0].path, 'page.ts')
  assert.equal(analyze(rev('./old'), rev('./old')).changes.length, 0)
})
