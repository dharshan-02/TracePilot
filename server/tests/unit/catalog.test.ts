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
test('a full page of inaccessible PRs still leads to the next public PR', async () => {
  const adapter: typeof fetch = async (input) => {
    const url = new URL(String(input))
    if (!url.pathname.endsWith('/pulls')) return Response.json(fixture)
    assert.equal(url.searchParams.get('per_page'), '20')
    const hidden = [null, { private: true }, { private: false, visibility: 'internal' }]
    const pull = (number: number, repo: (typeof hidden)[number] | typeof fixture) => ({
      number,
      title: 'Review',
      head: { ref: 'topic', repo },
      base: { ref: 'main' },
    })
    if (url.searchParams.get('page') === '1')
      return Response.json(
        Array.from({ length: 20 }, (_, i) => pull(i + 1, hidden[i % hidden.length])),
      )
    assert.equal(url.searchParams.get('page'), '2')
    return Response.json([pull(21, fixture)])
  }
  const loadPage = (page: number) => catalog('options', { ...query, kind: 'pulls', page }, adapter)
  assert.deepEqual(await loadPage(1), { items: [], more: true })
  assert.deepEqual(await loadPage(2), {
    items: [{ number: 21, title: 'Review', from: 'topic', to: 'main' }],
    more: false,
  })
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
