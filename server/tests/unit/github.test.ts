import { test } from 'node:test'
import assert from 'node:assert/strict'
import { importGitHub, repositorySlug } from '../../src/github/provider.js'
const a = 'a'.repeat(40),
  b = 'b'.repeat(40)
test('canonical slug is normalized and hostile URLs are rejected', () => {
  assert.equal(repositorySlug('https://github.com/Org/Repo.git/'), 'org/repo')
  for (const bad of [
    'http://github.com/a/b',
    'https://github.com:443/a/b',
    'https://user@github.com/a/b',
    'https://example.com/a/b',
    '../../a',
    'a/b?q=1',
    'a/b#main',
    'a/%2e%2e',
    'a/../b',
  ])
    assert.throws(() => repositorySlug(bad))
})
function adapter(override: (path: string) => unknown = () => undefined): typeof fetch {
  return async (url, init) => {
    assert.equal(init?.redirect, 'error')
    const u = new URL(String(url))
    assert.equal(u.origin, 'https://api.github.com')
    const p = u.pathname.slice('/repos/acme/cart'.length)
    let body = override(p)
    if (body instanceof Error) throw body
    if (body instanceof Response) return body
    if (body === undefined) {
      if (!p) body = { private: false, visibility: 'public' }
      else if (p.startsWith('/commits/')) {
        const sha = p.endsWith('main') ? b : a
        body = { sha, commit: { tree: { sha } } }
      } else if (p.startsWith('/git/trees/'))
        body = {
          truncated: false,
          tree: [
            { path: 'a.ts', type: 'blob', mode: '100644', sha: a, size: 1 },
            { path: 'link.ts', type: 'blob', mode: '120000', sha: a, size: 1 },
          ],
        }
      else body = { encoding: 'base64', content: 'eA==' }
    }
    return Response.json(body)
  }
}
test('fetches immutable trees and bounded UTF-8 blobs, encodes slash refs, skips links', async () => {
  const paths: string[] = []
  const result = await importGitHub(
    'acme/cart',
    'feature/base',
    'main',
    adapter((p) => {
      paths.push(p)
    }),
  )
  assert.ok(paths.includes('/commits/feature%2Fbase'))
  assert.deepEqual(
    result.map((r) => r.revision),
    [a, b],
  )
  assert.deepEqual(result[0].files, [{ path: 'a.ts', content: 'x' }])
  assert.equal(result[0].skipped, 1)
})
for (const [name, override, expected] of [
  ['private', (p: string) => (!p ? { private: true } : undefined), 'PUBLIC_ONLY'],
  [
    'truncated',
    (p: string) => (p.startsWith('/git/trees') ? { tree: [], truncated: true } : undefined),
    'IMPORT_LIMIT',
  ],
  [
    'oversized file',
    (p: string) =>
      p.startsWith('/git/trees')
        ? {
            tree: [{ path: 'a.ts', type: 'blob', mode: '100644', sha: a, size: 200000 }],
            truncated: false,
          }
        : undefined,
    'IMPORT_LIMIT',
  ],
  [
    'oversized response',
    () => new Response('x', { headers: { 'content-length': '4000000' } }),
    'IMPORT_LIMIT',
  ],
  [
    'too many files',
    (p: string) =>
      p.startsWith('/git/trees')
        ? {
            tree: Array.from({ length: 201 }, (_, i) => ({
              path: i + '.ts',
              type: 'blob',
              mode: '100644',
              sha: a,
              size: 1,
            })),
            truncated: false,
          }
        : undefined,
    'IMPORT_LIMIT',
  ],
  ['rate limit', () => new Response('private upstream details', { status: 429 }), 'GITHUB_LIMIT'],
  [
    'bad ref',
    (p: string) =>
      p.startsWith('/commits')
        ? new Response('private upstream details', { status: 404 })
        : undefined,
    'GITHUB_NOT_FOUND',
  ],
  ['timeout', () => new DOMException('private upstream details', 'TimeoutError'), 'GITHUB_TIMEOUT'],
  [
    'bad blob size',
    (p: string) =>
      p.startsWith('/git/blobs') ? { encoding: 'base64', content: 'AAAA' } : undefined,
    'IMPORT_LIMIT',
  ],
] as const)
  test('sanitizes ' + name, async () => {
    await assert.rejects(
      importGitHub('acme/cart', 'base', 'main', adapter(override)),
      (e) =>
        e instanceof Error &&
        'code' in e &&
        e.code === expected &&
        !e.message.includes('private upstream details'),
    )
  })
