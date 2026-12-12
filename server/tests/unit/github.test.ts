import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  importGitHub,
  repositorySlug,
  importPullRequest,
  pullRequest,
} from '../../src/github/provider.js'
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
  assert.equal(paths.filter((p) => p.startsWith('/git/blobs/')).length, 1)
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
const url = 'https://github.com/acme/cart/pull/18'
test('pull request links accept only canonical HTTPS public GitHub paths', () => {
  assert.deepEqual(pullRequest(url + '/files'), { slug: 'acme/cart', number: 18 })
  for (const input of [
    url + '?x=1',
    url + '/commits',
    url.replace('18', '0'),
    url.replace('https', 'http'),
    url.replace('github.com', 'github.com.example.org'),
    url.replace('acme', '..'),
  ])
    assert.throws(() => pullRequest(input))
})
const baseTip = 'c'.repeat(40)
const pr = {
  number: 18,
  base: { sha: baseTip, ref: 'main' },
  head: { sha: b, ref: 'topic', repo: { private: false } },
}
test('PR pins merge base and head, and indexes config separately from source', async () => {
  const revisions = await importPullRequest(
    url,
    adapter((p) => {
      if (p === '/pulls/18') return pr
      if (p === '/compare/' + baseTip + '...' + b) return { merge_base_commit: { sha: a } }
      if (p === '/commits/' + b) return { sha: b, commit: { tree: { sha: b } } }
      if (p.startsWith('/git/trees/'))
        return {
          truncated: false,
          tree: ['a.ts', 'tsconfig.json'].map((path) => ({
            path,
            mode: '100644',
            type: 'blob',
            sha: a,
            size: 1,
          })),
        }
    }),
  )
  assert.deepEqual(
    revisions.map((r) => r.revision),
    [a, b],
  )
  assert.equal(revisions[1].ref, 'PR #18 · topic')
  assert.equal(revisions[0].files.length, 1)
  assert.equal(revisions[0].configs?.[0].path, 'tsconfig.json')
})
test('PR rejects deleted and private sources, or a mismatched pinned commit', async () => {
  for (const repo of [null, { private: true }])
    await assert.rejects(
      importPullRequest(
        url,
        adapter((p) => (p === '/pulls/18' ? { ...pr, head: { ...pr.head, repo } } : undefined)),
      ),
      { code: 'PR_SOURCE' },
    )
  await assert.rejects(
    importPullRequest(
      url,
      adapter((p) =>
        p === '/pulls/18'
          ? pr
          : p.startsWith('/compare/')
            ? { merge_base_commit: { sha: a } }
            : undefined,
      ),
    ),
    { code: 'PR_COMMIT' },
  )
})
