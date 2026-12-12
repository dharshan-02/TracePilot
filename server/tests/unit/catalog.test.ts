import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../../src/github/catalog.js'

const fixture = {
  private: false,
  full_name: 'owner/shop',
  description: 'a public repo',
  language: 'TypeScript',
  default_branch: 'main',
}
const query = { repository: 'owner/shop' }
test('repository search and owner lists keep only public fields and use fixed GitHub origins', async () => {
  const urls: URL[] = []
  const adapter: typeof fetch = async (input, options) => {
    const url = new URL(String(input))
    urls.push(url)
    assert.equal(url.origin, 'https://api.github.com')
    assert.equal(options?.redirect, 'error')
    const items = [
      { ...fixture, unused: 'metadata' },
      { ...fixture, private: true },
      { ...fixture, visibility: 'internal' },
    ]
    return Response.json(url.pathname.startsWith('/search') ? { items } : items)
  }
  for (const mode of ['owner', 'search']) {
    const data = await catalog('repositories', { mode, q: 'owner', page: '2' }, adapter)
    assert.deepEqual(data.items, [
      { slug: 'owner/shop', description: 'a public repo', language: 'TypeScript' },
    ])
  }
  assert.equal(urls[0].pathname, '/users/owner/repos')
  assert.equal(urls[0].searchParams.get('page'), '2')
  assert.match(urls[1].searchParams.get('q')!, /is:public/)
})
test('picker returns valid branches and filters PRs without a public head', async () => {
  const adapter: typeof fetch = async (input) => {
    const url = new URL(String(input))
    if (url.pathname.endsWith('/branches'))
      return Response.json([{ name: 'main' }, { name: 'topic/new' }, { name: '../bad' }])
    if (url.pathname.endsWith('/pulls')) {
      assert.equal(url.searchParams.get('state'), 'closed')
      return Response.json(
        [null, { private: true }, { private: false }].map((repo, i) => ({
          number: i + 1,
          title: 'Review',
          head: { ref: 'topic', repo },
          base: { ref: 'main' },
        })),
      )
    }
    return Response.json(fixture)
  }
  assert.deepEqual((await catalog('options', { ...query, kind: 'branches' }, adapter)).items, [
    'main',
    'topic/new',
  ])
  assert.deepEqual(
    (await catalog('options', { ...query, kind: 'pulls', state: 'closed' }, adapter)).items,
    [{ number: 3, title: 'Review', from: 'topic', to: 'main' }],
  )
})
test('private projects, arbitrary hosts, query injection and excessive pages cannot reach picker data', async () => {
  let calls = 0
  const adapter: typeof fetch = async () => {
    calls++
    return Response.json({ ...fixture, private: true })
  }
  await assert.rejects(catalog('options', { ...query, kind: 'pulls' }, adapter), {
    code: 'PUBLIC_ONLY',
  })
  await assert.rejects(
    catalog('options', { kind: 'branches', repository: 'https://example.com/a/b' }, adapter),
  )
  await assert.rejects(catalog('repositories', { mode: 'search', q: 'is:private' }, adapter))
  await assert.rejects(catalog('repositories', { mode: 'search', q: 'test', page: 51 }, adapter))
  assert.equal(calls, 1)
})
